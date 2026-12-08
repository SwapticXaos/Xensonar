// AudioWorkletNode: a port of Blink's AudioWorkletHandler (audio_worklet_handler.cc) on top of a ScriptHost.
#include "xg_script.h"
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
    io.params.resize (paramList.size());
    pendingMessages.reserve (8);
}

WorkletNode::~WorkletNode()
{
    if (processor && ctx.scriptHost) ctx.scriptHost->destroy (processor);
}

double WorkletNode::tailTime() const
{
    return state == State::Finished ? 0.0 : std::numeric_limits<double>::infinity();
}

bool WorkletNode::propagatesSilence() const
{
    return state == State::Finished && Node::propagatesSilence();
}

void WorkletNode::construct()
{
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
    for (auto& m : pendingMessages) host->message (processor, m);
    pendingMessages.clear();
}

void WorkletNode::finish (bool error, const std::string& message)
{
    const bool wasRunning = state == State::Running;
    state = State::Finished;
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
    if (processor && ctx.scriptHost) ctx.scriptHost->destroy (processor);
    processor = nullptr;
}

void WorkletNode::portMessage (std::string json)
{
    if (state == State::Running && processor) ctx.scriptHost->message (processor, json);
    else if (state == State::Pending) pendingMessages.push_back (std::move (json));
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
        outputs[i].zero();
        outputs[i].silent = false;
        io.outputs[i] = &outputs[i];
    }
    for (size_t k = 0; k < paramList.size(); ++k)
    {
        Param& p = *paramList[k].second;
        float* v = paramValues[k].data();
        if (p.hasSampleAccurateValues (frame(), sampleRate()) && p.isAudioRate())
            p.sampleAccurateValues (v, frame(), sampleRate(), ctx.quantum);
        else
            std::fill (v, v + kQuantum, p.finalValue (frame(), sampleRate(), ctx.quantum));
        // a value that stays the same over the quantum is handed over as one number (Blink: array of length 1)
        bool constant = true;
        for (size_t i = 1; i < (size_t) kQuantum && constant; ++i) constant = v[i] == v[0];
        io.params[k] = { &paramList[k].first, v, constant ? (size_t) 1 : (size_t) kQuantum };
    }
    ctx.scriptHost->setTime (frame());
    std::string error;
    const int r = ctx.scriptHost->process (processor, io, error);
    if (r <= 0) finish (r < 0, error);
}
}
