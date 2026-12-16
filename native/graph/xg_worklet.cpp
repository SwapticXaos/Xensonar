// AudioWorkletNode: a port of Blink's AudioWorkletHandler (audio_worklet_handler.cc) on top of a ScriptHost.
#include "xg_script.h"
#include "xg_native_worklets.h"
#include <limits>

namespace xg
{
ScriptHost* Context::script()
{
    if (! scriptHost && scriptFactory) scriptHost = scriptFactory (*this);
    return scriptHost.get();
}

WorkletNode::WorkletNode (Context& c, std::string name, int numInputs, int numOutputs, std::vector<int> outCount,
                          std::vector<ParamSpec> specs, std::map<std::string, float> parameterData, std::string processorOptions)
    : Node (c, numInputs, numOutputs), processorName (std::move (name)), options (std::move (processorOptions)),
      dynamicChannels (numInputs == 1 && numOutputs == 1 && outCount.empty())
{
    type = "worklet";
    for (int i = 0; i < numOutputs; ++i)
        outputs[(size_t) i].setChannels (i < (int) outCount.size() ? std::max (1, outCount[(size_t) i]) : 1);
    for (auto& s : specs)
    {
        auto& p = addParam (std::make_unique<Param> (s.name, s.def, s.min, s.max, s.audioRate));
        if (auto it = parameterData.find (s.name); it != parameterData.end()) p.setValue (it->second);
        paramList.push_back ({ s.name, &p });
        paramValues.emplace_back (kQuantum, 0.0f);
    }
    io.inputs.resize ((size_t) numInputs);
    io.outputs.resize ((size_t) numOutputs);
    io.outUsed.resize ((size_t) numOutputs, 1);
    io.params.resize (paramList.size());
    pendingMessages.reserve (8);
}

WorkletNode::~WorkletNode()
{
    nativeProc.reset();
    if (processor && ctx.scriptHost)
    {
        ctx.scriptHost->destroy (processor);
        processor = nullptr;
    }
}

double WorkletNode::tailTime() const
{
    return state == State::Finished ? 0.0 : std::numeric_limits<double>::infinity();
}

bool WorkletNode::propagatesSilence() const
{
    return state == State::Finished && Node::propagatesSilence();
}

bool WorkletNode::prepareNative()
{
    if (nativeProc) return true;
    if (! isNativeWorkletName (processorName)) return false;
    nativeProc = createNativeWorkletProcessor (ctx, id, processorName, options);
    return nativeProc != nullptr;
}

void WorkletNode::construct()
{
    if (! nativeProc)
        nativeProc = createNativeWorkletProcessor (ctx, id, processorName, options);
    if (nativeProc)
    {
        state = State::Running;
        ctx.startedSource (this);
        nativeProc->onStart();
        if (! pendingMessages.empty())
        {
            const uint64_t f = frame();
            for (auto& m : pendingMessages)
            {
                if (m.parsed) nativeProc->portMessageParsed (*m.parsed, f);
                else nativeProc->portMessage (m.json, f);
            }
            pendingMessages.clear();
        }
        return;
    }
    ScriptHost* host = ctx.script();
    std::string error;
    processor = host ? host->construct (id, processorName, options, error) : nullptr;
    if (! processor)
    {
        finish (true, host ? error : std::string ("AudioWorklet is not available in this build"));
        return;
    }
    state = State::Running;
    ctx.startedSource (this);   // Blink: NotifySourceNodeStartedProcessing when the processor is set
    if (! pendingMessages.empty())
    {
        host->setTime (frame());
        for (auto& m : pendingMessages) host->message (processor, m.json);
        pendingMessages.clear();
    }
}

void WorkletNode::finish (bool error, const std::string& message)
{
    if (state == State::Finished) return;
    const bool wasRunning = state == State::Running;
    state = State::Finished;
    pendingMessages.clear();
    if (error)
    {
        OutEvent e { OutEvent::Kind::Message };
        e.node = id;
        e.text = std::string ("{\"k\":\"processorerror\",\"m\":") + "\"" + [&] {
            std::string s;
            for (char ch : message) { if (ch == '"' || ch == '\\') s += '\\'; s += (ch == '\n' || ch == '\r') ? ' ' : ch; }
            return s; }() + "\"}";
        ctx.emit (std::move (e));
    }
    else
    {
        OutEvent e { OutEvent::Kind::Message };   // the page may let the node go now
        e.node = id;
        e.text = "{\"k\":\"done\"}";
        ctx.emit (std::move (e));
    }
    if (wasRunning) ctx.finishedSource (this);
    if (nativeProc) ctx.retire (std::move (nativeProc));
    if (processor && ctx.scriptHost) ctx.scriptHost->destroy (processor);
    processor = nullptr;
}

void WorkletNode::portMessage (const std::string& json, const std::shared_ptr<const JVal>& parsed)
{
    if (state == State::Running && nativeProc)
    {
        if (parsed) nativeProc->portMessageParsed (*parsed, frame());
        else nativeProc->portMessage (json, frame());
    }
    else if (state == State::Running && processor)
    {
        ctx.scriptHost->setTime (frame());
        ctx.scriptHost->message (processor, json);
    }
    else if (state == State::Pending)
    {
        pendingMessages.push_back ({ json, parsed });
    }
}

void WorkletNode::process()
{
    if (state == State::Pending) construct();
    if (state != State::Running)
    {
        for (auto& o : outputs) o.zero();
        return;
    }
    if (dynamicChannels) outputs[0].setChannels (inputConnected (0) ? inputBus[0].channels : 1);
    for (size_t i = 0; i < io.inputs.size(); ++i) io.inputs[i] = inputConnected ((int) i) ? &inputBus[i] : nullptr;
    for (size_t i = 0; i < io.outputs.size(); ++i)
    {
        outputs[i].silent = true;
        io.outputs[i] = &outputs[i];
        io.outUsed[i] = outputFanout[i] > 0 ? 1 : 0;
    }
    for (size_t k = 0; k < paramList.size(); ++k)
    {
        Param& p = *paramList[k].second;
        float* v = paramValues[k].data();
        size_t count = 1;
        if (p.isAudioRate() && p.hasSampleAccurateValues (frame(), sampleRate()))
        {
            p.sampleAccurateValues (v, frame(), sampleRate(), ctx.quantum);
            // Blink passes one element when all samples in the quantum agree.
            for (size_t i = 1; i < (size_t) kQuantum; ++i)
                if (v[i] != v[0]) { count = kQuantum; break; }
        }
        else
            v[0] = p.finalValue (frame(), sampleRate(), ctx.quantum);
        io.params[k] = { &paramList[k].first, v, count };
    }
    std::string error;
    int r = 1;
    if (nativeProc)
    {
        r = nativeProc->process (io, frame());
    }
    else
    {
        ctx.scriptHost->setTime (frame());
        r = ctx.scriptHost->process (processor, io, error);
    }
    if (r < 0)
        for (auto& o : outputs) o.zero();
    if (r <= 0) finish (r < 0, error);
}
}

namespace xg
{
// ------------------------------------------------------------------ media streams

StreamOutNode::StreamOutNode (Context& c) : Node (c, 1, 0), chunk ((size_t) kChunk * 2, 0.0f)
{
    type = "streamout";
    channelCount = 2;
    countMode = CountMode::Explicit;
    c.initPcmPool ((size_t) kChunk * 2);
}

bool StreamOutNode::setProp (const std::string& name, Value& v)
{
    if (name == "active") { active = v.truthy(); fill = 0; return true; }
    return Node::setProp (name, v);
}

void StreamOutNode::process()
{
    if (! active) return;
    const Bus& in = inputBus[0];
    const float* l = in.ch (0);
    const float* r = in.channels > 1 ? in.ch (1) : in.ch (0);
    for (int i = 0; i < kQuantum; ++i)
    {
        chunk[(size_t) fill * 2] = in.silent ? 0.0f : l[i];
        chunk[(size_t) fill * 2 + 1] = in.silent ? 0.0f : r[i];
        if (++fill == kChunk)
        {
            std::vector<float> nextChunk;
            if (ctx.acquirePcmChunk (nextChunk))
            {
                OutEvent e { OutEvent::Kind::Pcm };
                e.node = id;
                e.data.swap (chunk);
                chunk.swap (nextChunk);
                ctx.emit (std::move (e));
            }
            else
            {
                const uint64_t dropped = ctx.pcmDroppedChunks.fetch_add (1, std::memory_order_relaxed) + 1;
                if (dropped == 1 || (dropped & 15) == 0)
                {
                    OutEvent err { OutEvent::Kind::Message };
                    err.node = id;
                    err.text = "{\"k\":\"pcmoverflow\",\"dropped\":" + std::to_string (dropped) + "}";
                    ctx.emit (std::move (err));
                }
            }
            fill = 0;
        }
    }
}

StreamInNode::StreamInNode (Context& c) : Node (c, 0, 1), ring ((size_t) kRing * 2, 0.0f)
{
    type = "streamin";
    outputs[0].setChannels (2);
}

void StreamInNode::push (const std::vector<float>& x)
{
    const size_t frames = x.size() / 2;
    for (size_t i = 0; i < frames; ++i)
    {
        if (writePos - readPos >= (size_t) kRing) ++readPos;   // overrun: drop the oldest
        const size_t w = (writePos % kRing) * 2;
        ring[w] = x[i * 2];
        ring[w + 1] = x[i * 2 + 1];
        ++writePos;
    }
}

void StreamInNode::process()
{
    Bus& out = outputs[0];
    out.setChannels (2);
    const size_t available = writePos - readPos;
    if (! primed && available >= (size_t) kCushion) primed = true;
    if (! primed || available < (size_t) kQuantum)
    {
        primed = primed && available > 0;
        out.zero();
        return;
    }
    float* l = out.ch (0);
    float* r = out.ch (1);
    for (int i = 0; i < kQuantum; ++i, ++readPos)
    {
        const size_t p = (readPos % kRing) * 2;
        l[i] = ring[p];
        r[i] = ring[p + 1];
    }
    out.silent = false;
}
}
