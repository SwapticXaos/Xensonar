// Command layer: a small JSON reader, command building on the message thread, application on the audio thread.
#include "xg_engine.h"
#include "xg_json.h"
#include <chrono>
#include "xg_script.h"
#include "xg_native_worklets.h"
#include <cstdlib>
#include <cstring>
#include <array>
#include <limits>

namespace xg
{
// ------------------------------------------------------------------ JSON

namespace
{
struct Json
{
    enum class T { Null, Num, Str, Bool, Arr, Obj } t = T::Null;
    double n = 0;
    std::string s;
    std::vector<Json> a;
    std::vector<std::pair<std::string, Json>> o;

    double num (double d = 0) const { return t == T::Num ? n : t == T::Bool ? n : d; }
    int i (int d = -1) const { return t == T::Num ? (int) n : d; }
    const Json* at (size_t k) const { return t == T::Arr && k < a.size() ? &a[k] : nullptr; }
    double numAt (size_t k, double d = std::numeric_limits<double>::quiet_NaN()) const { auto* j = at (k); return j ? j->num (d) : d; }
    int intAt (size_t k, int d = -1) const { auto* j = at (k); return j ? j->i (d) : d; }
    std::string strAt (size_t k) const { auto* j = at (k); return j && j->t == T::Str ? j->s : std::string(); }
    const Json* get (const char* k) const
    {
        if (t != T::Obj || ! k) return nullptr;
        for (const auto& kv : o) if (kv.first == k) return &kv.second;
        return nullptr;
    }
};

// P15.1: JSON parsing delegates to shared xg::json::parse in xg_json.h.

std::vector<float> floats (const Json* j)
{
    std::vector<float> f;
    if (! j || j->t != Json::T::Arr) return f;
    f.reserve (j->a.size());
    for (auto& x : j->a) f.push_back ((float) x.num (0));
    return f;
}

Value toValue (const Json& j)
{
    switch (j.t)
    {
        case Json::T::Num: return Value::number (j.n);
        case Json::T::Str: return Value::string (j.s);
        case Json::T::Bool: return Value::boolean (j.n != 0);
        case Json::T::Arr: return Value::array (floats (&j));
        default: return {};
    }
}
}

// ------------------------------------------------------------------ node factory

std::unique_ptr<Node> createNode (Context& ctx, const std::string& type, std::map<std::string, Value>& o)
{
    auto num = [&] (const char* k, double d) { auto it = o.find (k); return it != o.end() && it->second.kind == Value::Kind::Number ? it->second.num : d; };
    if (type == "gain") return std::make_unique<GainNode> (ctx);
    if (type == "oscillator") return std::make_unique<OscillatorNode> (ctx);
    if (type == "buffersource") return std::make_unique<AudioBufferSourceNode> (ctx);
    if (type == "constant") return std::make_unique<ConstantSourceNode> (ctx);
    if (type == "biquad") return std::make_unique<BiquadFilterNode> (ctx);
    if (type == "delay") return std::make_unique<DelayNode> (ctx, std::clamp (num ("maxDelayTime", 1.0), 1e-6, 180.0));
    if (type == "stereopanner") return std::make_unique<StereoPannerNode> (ctx);
    if (type == "waveshaper") return std::make_unique<WaveShaperNode> (ctx);
    if (type == "compressor") return std::make_unique<DynamicsCompressorNode> (ctx);
    if (type == "splitter") return std::make_unique<ChannelSplitterNode> (ctx, std::clamp ((int) num ("numberOfOutputs", 6), 1, kMaxChannels));
    if (type == "merger") return std::make_unique<ChannelMergerNode> (ctx, std::clamp ((int) num ("numberOfInputs", 6), 1, kMaxChannels));
    if (type == "analyser") return std::make_unique<AnalyserNode> (ctx);
    if (type == "convolver") return std::make_unique<ConvolverNode> (ctx);
    if (type == "streamout") return std::make_unique<StreamOutNode> (ctx);
    if (type == "streamin") return std::make_unique<StreamInNode> (ctx);
    if (type == "worklet")
    {
        // the shim sends the whole AudioWorkletNode description as one JSON text in "spec"
        auto it = o.find ("spec");
        if (it == o.end() || it->second.kind != Value::Kind::String) return nullptr;
        const std::string& text = it->second.str;
        Json j;
        if (! xg::json::parse (text, j) || j.t != Json::T::Obj) return nullptr;
        auto field = [&] (const char* k) -> const Json* { for (auto& [key, v] : j.o) if (key == k) return &v; return nullptr; };
        auto str = [&] (const char* k) { auto* v = field (k); return v && v->t == Json::T::Str ? v->s : std::string(); };
        auto integer = [&] (const char* k, int d) { auto* v = field (k); return v ? v->i (d) : d; };
        std::vector<int> outCount;
        if (auto* oc = field ("outputChannelCount"); oc && oc->t == Json::T::Arr)
            for (auto& x : oc->a) outCount.push_back (std::clamp (x.i (1), 1, kMaxChannels));
        std::vector<WorkletNode::ParamSpec> specs;
        if (auto* ps = field ("params"); ps && ps->t == Json::T::Arr)
            for (auto& x : ps->a)
                if (x.t == Json::T::Arr && x.a.size() >= 5)
                    specs.push_back ({ x.strAt (0), (float) x.numAt (1, 0), (float) x.numAt (2, -3.4028235e38), (float) x.numAt (3, 3.4028235e38), x.strAt (4) != "k-rate" });
        std::map<std::string, float> data;
        if (auto* pd = field ("parameterData"); pd && pd->t == Json::T::Obj)
            for (auto& [k, v] : pd->o) data[k] = (float) v.num (0);
        return std::make_unique<WorkletNode> (ctx, str ("name"), std::clamp (integer ("numberOfInputs", 1), 0, 32),
                                              std::clamp (integer ("numberOfOutputs", 1), 0, 32), std::move (outCount),
                                              std::move (specs), std::move (data), str ("processorOptions"));
    }
    return nullptr;
}

// ------------------------------------------------------------------ commands

struct Command
{
    enum class Op { Create, Release, Connect, ConnectParam, Disconnect, DisconnectParam, Param, Prop, Start, Stop,
                    Wave, Buffer, Blob, Analyse, Module, Port, Pcm, Stamp, Close } op;
    int a = -1, b = -1, c = -1, d = -1;
    double x = 0, y = 0, z = 0, w = 0;
    bool flag = false;
    bool skipped = false;
    bool isResidentState = false;
    std::string name, method;
    Value value;
    std::unique_ptr<Node> node;
    std::shared_ptr<const PeriodicWaveTables> wave;
    std::shared_ptr<const BufferData> buffer;
    std::shared_ptr<const JVal> parsedPort;
    std::shared_ptr<Context::BlobStorage> blob;

    Command (Op o) : op (o) {}
    ~Command() = default;
    Command (Command&&) noexcept = default;
    Command& operator= (Command&&) noexcept = default;
    Command (const Command&) = delete;
    Command& operator= (const Command&) = delete;
};

struct Engine::Batch
{
    std::vector<Command> commands;
    bool hasStamp = false;
    bool droppable = true;                                     // true iff batch carries only continuous control / analyse / RFL state
    bool musicalOnly = false;                                  // true iff batch carries live musical/control ops without structural changes
    bool raisesShift = false;                                  // true iff batch carries timing-sensitive commands that may adjust timeShift
};

Engine::Engine (double sr, int ch) : ctx (sr, ch), channels (ch)
{
    ctx.garbage.reserve (4096);
    ctx.events.reserve (1024);
    pendingEvents.reserve (256);
    PeriodicWaveTables::prewarm ((float) sr);
    WaveShaperNode::prewarmKernels();
}

void Engine::beginAsyncShutdown()
{
    asyncShutdownRequested.store (true, std::memory_order_release);
    {
        std::lock_guard<std::mutex> l (convolverMutex);
        convolverStop = true;
        convolverJobs.clear();
        convolverReady.clear();
    }
    convolverCv.notify_all();
}

Engine::~Engine()
{
    beginAsyncShutdown();
    if (convolverThread.joinable())
        convolverThread.join();

    collect();
    for (size_t i = toTail.load(); i != toHead.load(); i = (i + 1) % kRing) delete toAudio[i];
    for (Batch* b : backlog) delete b;
    {
        std::lock_guard<std::mutex> l (stagedBlobMutex);
        stagedBlobs.clear();
    }
}

void Engine::convolverWorkerLoop()
{
    struct ActiveGuard
    {
        std::atomic<bool>& flag;
        ~ActiveGuard() { flag.store (false, std::memory_order_release); }
    } activeGuard { convolverActive };

    for (;;)
    {
        ConvolverJob job;
        {
            std::unique_lock<std::mutex> l (convolverMutex);
            convolverCv.wait (l, [this] { return convolverStop || ! convolverJobs.empty(); });
            if (convolverStop) return;
            job = std::move (convolverJobs.front());
            convolverJobs.pop_front();
            auto it = convolverLatestGen.find (job.nodeId);
            if (it != convolverLatestGen.end() && job.gen < it->second)
            {
                asyncConvolverCancelledCount.fetch_add (1, std::memory_order_relaxed);
                continue;
            }
        }
        // Pure CPU FFT / FDL build off the message thread and off the audio thread.
        auto prepared = ConvolverNode::prepare (job.buffer.get(), job.normalize);
        {
            std::lock_guard<std::mutex> l (convolverMutex);
            if (convolverStop) return;
            auto it = convolverLatestGen.find (job.nodeId);
            if (it != convolverLatestGen.end() && job.gen < it->second)
            {
                asyncConvolverCancelledCount.fetch_add (1, std::memory_order_relaxed);
                continue;
            }
            convolverReady.push_back ({ job.nodeId, job.gen, std::move (prepared) });
        }
    }
}

void Engine::scheduleConvolverPrepare (int nodeId, std::shared_ptr<const BufferData> buffer, bool normalize)
{
    if (asyncShutdownRequested.load (std::memory_order_acquire))
        return;
    const uint64_t gen = ++convolverGen[nodeId];
    asyncConvolverJobsCount.fetch_add (1, std::memory_order_relaxed);
    {
        std::lock_guard<std::mutex> l (convolverMutex);
        if (convolverStop)
            return;
        convolverLatestGen[nodeId] = gen;
        for (auto it = convolverJobs.begin(); it != convolverJobs.end(); )
        {
            if (it->nodeId == nodeId)
            {
                it = convolverJobs.erase (it);
                asyncConvolverCancelledCount.fetch_add (1, std::memory_order_relaxed);
            }
            else
            {
                ++it;
            }
        }
        convolverJobs.push_back ({ nodeId, gen, std::move (buffer), normalize });
        if (! convolverThread.joinable())
        {
            convolverActive.store (true, std::memory_order_release);
            convolverThread = std::thread (&Engine::convolverWorkerLoop, this);
        }
    }
    convolverCv.notify_one();
}

void Engine::cancelConvolverNode (int nodeId)
{
    const uint64_t gen = ++convolverGen[nodeId];
    std::lock_guard<std::mutex> l (convolverMutex);
    convolverLatestGen[nodeId] = gen;
    for (auto it = convolverJobs.begin(); it != convolverJobs.end(); )
    {
        if (it->nodeId == nodeId)
        {
            it = convolverJobs.erase (it);
            asyncConvolverCancelledCount.fetch_add (1, std::memory_order_relaxed);
        }
        else
        {
            ++it;
        }
    }
}

void Engine::drainReadyConvolvers()
{
    std::vector<ConvolverResult> ready;
    {
        std::lock_guard<std::mutex> l (convolverMutex);
        if (convolverReady.empty()) return;
        ready.swap (convolverReady);
    }
    for (auto& res : ready)
    {
        auto ti = types.find (res.nodeId);
        auto gi = convolverGen.find (res.nodeId);
        if (ti == types.end() || ti->second != "convolver" || gi == convolverGen.end() || res.gen != gi->second)
        {
            asyncConvolverCancelledCount.fetch_add (1, std::memory_order_relaxed);
            continue;
        }
        auto* b = new Batch;
        b->droppable = false;
        b->musicalOnly = false;
        b->raisesShift = false;
        Command c { Command::Op::Prop };
        c.a = res.nodeId;
        c.name = "kernel";
        c.value.kind = Value::Kind::Object;
        c.value.object = std::move (res.prepared);
        b->commands.push_back (std::move (c));
        enqueue (b);
    }
}

void Engine::uploadBuffer (int id, std::shared_ptr<BufferData> data)
{
    collect();
    buffers[id] = data;
    auto* b = new Batch;
    b->droppable = false;
    b->musicalOnly = false;
    b->raisesShift = false;
    Command c { Command::Op::Buffer };
    c.a = id;
    c.buffer = std::move (data);
    b->commands.push_back (std::move (c));
    enqueue (b);
}

void Engine::uploadBlob (int id, const void* data, size_t size)
{
    auto blob = Context::BlobStorage::allocate (size);
    if (size > 0 && data) std::memcpy (blob->data(), data, size);
    std::lock_guard<std::mutex> l (stagedBlobMutex);
    stagedBlobs.push_back ({ id, std::move (blob) });
}

void Engine::recordBacklogBatch (const Batch* b)
{
    for (const auto& c : b->commands)
    {
        if (c.op == Command::Op::Module || c.op == Command::Op::Close)
            backlogBarrier = true;
        if (c.op == Command::Op::Stamp) continue;
        if (c.a >= 0) backlogTouchedIds.insert (c.a);
        if (c.b >= 0) backlogTouchedIds.insert (c.b);
        if (c.op == Command::Op::Prop && c.value.kind == Value::Kind::Number
            && (c.name == "buffer" || c.name == "periodicWave"))
            backlogTouchedIds.insert ((int) c.value.num);
    }
}

bool Engine::canBypassBacklog (const Batch* b) const
{
    if (backlogBarrier || ! b->musicalOnly) return false;
    for (const auto& c : b->commands)
    {
        if (c.op == Command::Op::Stamp) continue;
        if (c.a >= 0 && backlogTouchedIds.count (c.a) != 0) return false;
        if (c.b >= 0 && backlogTouchedIds.count (c.b) != 0) return false;
    }
    return true;
}

void Engine::enqueue (Batch* b, bool fromBacklog)
{
    // Bouncer ("Türsteher") policy: under live queue pressure, immediately reject and discard
    // continuous-control batches (mouse-move setTarget/set, RFL state, analyser polls) instead of
    // letting them pile up into backlog and stall the audio thread. Structural/note batches are lossless.
    const size_t h = toHead.load (std::memory_order_relaxed);
    const size_t t = toTail.load (std::memory_order_acquire);
    const size_t queued = (h + kRing - t) % kRing;
    if (b->hasStamp && b->droppable && (! backlog.empty() || queued >= kLiveDroppableHighWater))
    {
        delete b;
        droppedDroppable.fetch_add (1, std::memory_order_relaxed);
        return;
    }
    const bool hasRingRoom = ((h + 1) % kRing != t);
    // Reserve kLiveHeadroom slots at the top of toAudio so structural floods / backlog drains
    // always leave immediate ring room for causally independent live musical batches.
    const size_t maxQueued = (! b->musicalOnly || fromBacklog) ? (kRing - 1 - kLiveHeadroom) : (kRing - 1);
    const bool hasLaneRoom = hasRingRoom && queued < maxQueued;
    // Order is kept causally: when backlog is non-empty, independent live musical batches on
    // already-live nodes whose IDs are untouched by backlog may safely bypass into toAudio.
    if (backlog.empty())
    {
        if (hasLaneRoom)
        {
            toAudio[h] = b;
            toHead.store ((h + 1) % kRing, std::memory_order_release);
            return;
        }
    }
    else if (! fromBacklog && hasRingRoom && canBypassBacklog (b))
    {
        toAudio[h] = b;
        toHead.store ((h + 1) % kRing, std::memory_order_release);
        bypassedBacklogCount.fetch_add (1, std::memory_order_relaxed);
        return;
    }
    recordBacklogBatch (b);
    backlog.push_back (b);
}

bool Engine::post (const std::string& text, std::string* error)
{
    // Eagerly reclaim spent batches & dead nodes on every post so heavy WebKitGTK mousemove IPC
    // can never starve fromAudio/dead rings when JUCE timers lag behind.
    collect();
    Json root;
    if (! xg::json::parse (text, root) || root.t != Json::T::Arr) { if (error) *error = "bad json"; return false; }
    auto batch = std::make_unique<Batch>();
    // Drain any HTTP-uploaded binary blobs into this batch. Blobs referenced as $f32blob curves
    // are consumed directly here on the message thread (zero RT allocation, immediate release);
    // remaining blobs are forwarded lock-free to the audio thread before batch commands.
    std::vector<StagedBlob> incomingBlobs;
    {
        std::lock_guard<std::mutex> l (stagedBlobMutex);
        if (! stagedBlobs.empty()) incomingBlobs.swap (stagedBlobs);
    }
    auto consumeFloat32Blob = [&] (const Json* node, std::vector<float>& out) -> bool
    {
        if (! node || node->t != Json::T::Obj) return false;
        const Json* bidNode = node->get ("$f32blob");
        if (! bidNode || bidNode->t != Json::T::Num) return false;
        const int bid = (int) bidNode->n;
        const Json* offNode = node->get ("byteOffset");
        const Json* lenNode = node->get ("length");
        const double rawOff = offNode ? offNode->num (0) : 0.0;
        if (! std::isfinite (rawOff) || rawOff < 0.0) { out.clear(); return true; }
        const size_t byteOffset = (size_t) rawOff;
        if ((byteOffset & 3u) != 0) { out.clear(); return true; }
        auto readBlob = [&] (const std::shared_ptr<Context::BlobStorage>& storage)
        {
            if (byteOffset <= storage->size)
            {
                const size_t avail = (storage->size - byteOffset) / sizeof (float);
                size_t count = avail;
                if (lenNode && lenNode->t == Json::T::Num)
                {
                    const double rawLen = lenNode->n;
                    count = (std::isfinite (rawLen) && rawLen >= 0.0)
                        ? std::min (avail, (size_t) rawLen) : (size_t) 0;
                }
                out.resize (count);
                if (count > 0)
                    std::memcpy (out.data(), storage->data() + byteOffset, count * sizeof (float));
            }
            else
            {
                out.clear();
            }
        };
        for (auto& sb : incomingBlobs)
        {
            if (sb.id == bid && sb.blob)
            {
                auto storage = std::move (sb.blob);            // consume & free on message thread
                readBlob (storage);
                return true;
            }
        }
        for (auto it = recentStagedBlobs.begin(); it != recentStagedBlobs.end(); ++it)
        {
            if (it->id == bid && it->blob)
            {
                auto storage = std::move (it->blob);
                recentStagedBlobs.erase (it);
                readBlob (storage);
                return true;
            }
        }
        out.clear();
        return true;
    };
    std::vector<Command> parsedCommands;
    parsedCommands.reserve (root.a.size());
    double stampTime = -1.0;  // stamps precede commands in live batches
    bool hasMusicalOp = false;
    bool hasStructuralOp = false;
    bool hasTimingOp = false;
    for (auto& j : root.a)
    {
        if (j.t != Json::T::Arr || j.a.empty() || j.a[0].t != Json::T::Str) continue;
        const std::string& op = j.a[0].s;
        Command c { Command::Op::Close };
        if (op == "create")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            hasTimingOp = true;
            c.op = Command::Op::Create;
            c.a = j.intAt (1);
            const std::string type = j.strAt (2);
            std::map<std::string, Value> options;
            if (auto* o = j.at (3); o && o->t == Json::T::Obj)
            {
                for (auto& [k, v] : o->o)
                {
                    std::vector<float> curveBuf;
                    if (k == "curve" && consumeFloat32Blob (&v, curveBuf))
                        options[k] = Value::array (std::move (curveBuf));
                    else
                        options[k] = toValue (v);
                }
            }
            c.node = createNode (ctx, type, options);
            if (! c.node) { if (error) *error = "unknown node type " + type; continue; }
            c.node->id = c.a;
            types[c.a] = type;
            if (type == "worklet")
            {
                auto& node = static_cast<WorkletNode&> (*c.node);
                if (isNativeWorkletName (node.getProcessorName()))
                {
                    nativeWorklets[c.a] = true;
                    // FLUID-06: Pre-construct C++ native worklet off the audio thread to eliminate RT allocs/XRuns.
                    if (node.prepareNative())
                        prebuiltNativeWorkletsCount.fetch_add (1, std::memory_order_relaxed);
                }
            }
            else if (type == "analyser")
            {
                size_t fft = 2048;
                if (auto it = options.find ("fftSize"); it != options.end() && it->second.kind == Value::Kind::Number)
                    fft = (size_t) std::clamp (it->second.num, 32.0, 32768.0);
                analyserFftSize[c.a] = fft;
            }
            // options that are plain properties (channelCount, type, curve, ...): applied right after creation
            for (auto& [k, v] : options)
            {
                if (k == "maxDelayTime" || k == "numberOfInputs" || k == "numberOfOutputs") continue;
                if (type == "convolver" && (k == "buffer" || k == "disableNormalization")) continue;
                if (c.node->params.count (k)) { c.node->params[k]->setValue ((float) v.num); continue; }
                c.node->setProp (k, v);
            }
            if (type == "convolver")
            {
                bool norm = true;
                if (auto it = options.find ("disableNormalization"); it != options.end()) norm = ! it->second.truthy();
                convolverNormalize[c.a] = norm;
                if (auto it = options.find ("buffer"); it != options.end() && it->second.kind == Value::Kind::Number)
                {
                    auto bi = buffers.find ((int) it->second.num);
                    auto bufPtr = (bi == buffers.end()) ? std::shared_ptr<BufferData>() : bi->second;
                    if (asyncConvolverPrepare && bufPtr && bufPtr->length > kAsyncConvolverMinFrames)
                    {
                        scheduleConvolverPrepare (c.a, std::move (bufPtr), norm);
                    }
                    else
                    {
                        cancelConvolverNode (c.a);
                        Value v; v.kind = Value::Kind::Object;
                        v.object = ConvolverNode::prepare (bufPtr.get(), norm);
                        c.node->setProp ("kernel", v);
                    }
                }
            }
        }
        else if (op == "release")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            c.op = Command::Op::Release;
            c.a = j.intAt (1);
            if (types.erase (c.a) == 0)
            {
                buffers.erase (c.a);
                c.value.object = std::make_shared<Context::ReleasedResource>();
            }
            if (convolverNormalize.erase (c.a) > 0 || convolverGen.count (c.a) > 0)
            {
                cancelConvolverNode (c.a);
                convolverGen.erase (c.a);
            }
            nativeWorklets.erase (c.a);
            analyserFftSize.erase (c.a);
        }
        else if (op == "connect") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::Connect; c.a = j.intAt (1); c.b = j.intAt (2); c.c = j.intAt (3, 0); c.d = j.intAt (4, 0); }
        else if (op == "connectParam") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::ConnectParam; c.a = j.intAt (1); c.b = j.intAt (2); c.name = j.strAt (3); c.c = j.intAt (4, 0); }
        else if (op == "disconnect") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::Disconnect; c.a = j.intAt (1); c.b = j.intAt (2); c.c = j.intAt (3); c.d = j.intAt (4); }
        else if (op == "disconnectParam") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::DisconnectParam; c.a = j.intAt (1); c.b = j.intAt (2); c.name = j.strAt (3); c.c = j.intAt (4); }
        else if (op == "param")
        {
            hasMusicalOp = true;
            c.op = Command::Op::Param;
            c.a = j.intAt (1);
            c.name = j.strAt (2);
            c.method = j.strAt (3);
            // Preserve offline automation and scheduled targets, even when two batches arrive
            // in the same quantum. The shim marks lookahead at the call site; by flush time a
            // scheduled target can already be within the 15 ms live window. Older logs have no flag.
            const bool liveTarget = c.method == "setTarget" && stampTime >= 0.0
                                 && j.numAt (7, 0) == 0 && j.numAt (5) <= stampTime + 0.015;
            if (c.method != "set" && ! liveTarget) { batch->droppable = false; hasTimingOp = true; }
            if (c.method == "setValueCurve")
            {
                std::vector<float> curveBuf;
                if (consumeFloat32Blob (j.at (4), curveBuf))
                    c.value = Value::array (std::move (curveBuf));
                else
                    c.value = Value::array (floats (j.at (4)));
                c.x = j.numAt (5); c.y = j.numAt (6);
            }
            else if (c.method == "rate") c.flag = j.strAt (4) != "k-rate";
            else { c.x = j.numAt (4); c.y = j.numAt (5); c.z = j.numAt (6); c.w = j.numAt (7); }
        }
        else if (op == "prop")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            c.op = Command::Op::Prop;
            c.a = j.intAt (1);
            c.name = j.strAt (2);
            if (auto* v = j.at (3))
            {
                std::vector<float> curveBuf;
                if (c.name == "curve" && consumeFloat32Blob (v, curveBuf))
                    c.value = Value::array (std::move (curveBuf));
                else
                    c.value = toValue (*v);
            }
            auto t = types.find (c.a);
            if (t != types.end() && t->second == "convolver" && (c.name == "buffer" || c.name == "normalize"))
            {
                // the convolver kernel (FFTs of the response) is built off the audio thread (and off the message thread in live mode)
                if (c.name == "normalize") { convolverNormalize[c.a] = c.value.truthy(); continue; }
                const bool norm = convolverNormalize.count (c.a) ? convolverNormalize[c.a] : true;
                std::shared_ptr<BufferData> bufPtr;
                if (c.value.kind == Value::Kind::Number)
                    if (auto bi = buffers.find ((int) c.value.num); bi != buffers.end()) bufPtr = bi->second;
                if (asyncConvolverPrepare && bufPtr && bufPtr->length > kAsyncConvolverMinFrames)
                {
                    scheduleConvolverPrepare (c.a, std::move (bufPtr), norm);
                    continue;
                }
                cancelConvolverNode (c.a);
                c.name = "kernel";
                c.value = Value();
                c.value.kind = Value::Kind::Object;
                c.value.object = ConvolverNode::prepare (bufPtr.get(), norm);
            }
            else if (t != types.end() && t->second == "oscillator" && c.name == "type" && c.value.kind == Value::Kind::String)
            {
                // resolve built-in PeriodicWaveTables here so OscillatorNode::setProp never locks a mutex on the audio thread
                const int shape = c.value.str == "square" ? 1 : c.value.str == "sawtooth" ? 2 : c.value.str == "triangle" ? 3 : c.value.str == "sine" ? 0 : -1;
                if (shape >= 0)
                    c.value.object = std::const_pointer_cast<PeriodicWaveTables> (PeriodicWaveTables::basic ((float) ctx.sampleRate, shape));
            }
            else if (t != types.end() && t->second == "waveshaper" && c.name == "oversample" && (c.value.str == "2x" || c.value.str == "4x"))
            {
                // pre-allocate stereo oversampling FIR buffers off the audio thread
                c.value.object = WaveShaperNode::prepareOversample (2);
            }
            else if (t != types.end() && t->second == "analyser" && c.name == "fftSize" && c.value.kind == Value::Kind::Number)
            {
                analyserFftSize[c.a] = (size_t) std::clamp (c.value.num, 32.0, 32768.0);
            }
        }
        else if (op == "start")
        {
            batch->droppable = false;
            hasMusicalOp = true;
            hasTimingOp = true;
            c.op = Command::Op::Start;
            c.a = j.intAt (1);
            c.x = j.numAt (2, 0);
            c.y = j.numAt (3);                                 // NaN: no offset given
            c.z = j.numAt (4);
            c.flag = ! std::isnan (c.z);
        }
        else if (op == "stop") { batch->droppable = false; hasMusicalOp = true; hasTimingOp = true; c.op = Command::Op::Stop; c.a = j.intAt (1); c.x = j.numAt (2, 0); }
        else if (op == "wave")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            c.op = Command::Op::Wave;
            c.a = j.intAt (1);
            auto real = floats (j.at (2)), imag = floats (j.at (3));
            const size_t n = std::max (real.size(), imag.size());
            real.resize (n, 0.0f); imag.resize (n, 0.0f);
            c.wave = PeriodicWaveTables::create ((float) ctx.sampleRate, real, imag, j.numAt (4, 0) != 0);
        }
        else if (op == "buffer")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            c.op = Command::Op::Buffer;
            c.a = j.intAt (1);
            auto data = std::make_shared<BufferData>();
            const double rawSr = j.numAt (2, ctx.sampleRate);
            data->sampleRate = (std::isfinite (rawSr) && rawSr > 0.0) ? rawSr : ctx.sampleRate;
            const double rawLen = j.numAt (3, 0);
            constexpr double kMaxJsonBufferFrames = 64.0 * 1024.0 * 1024.0;
            data->length = (std::isfinite (rawLen) && rawLen >= 0.0 && rawLen <= kMaxJsonBufferFrames)
                ? (size_t) rawLen : (size_t) 0;
            if (auto* chs = j.at (4); chs && chs->t == Json::T::Arr)
                for (auto& ch : chs->a) { auto f = floats (&ch); f.resize (data->length, 0.0f); data->channels.push_back (std::move (f)); }
            if (data->channels.empty()) data->channels.assign (1, std::vector<float> (data->length, 0.0f));
            buffers[c.a] = data;
            c.buffer = data;
        }
        else if (op == "analyse")
        {
            c.op = Command::Op::Analyse;
            c.a = j.intAt (1);
            auto it = analyserFftSize.find (c.a);
            c.value.floats.reserve (it != analyserFftSize.end() ? it->second : (size_t) 2048);
        }
        else if (op == "module") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::Module; c.name = j.strAt (1); }
        else if (op == "port")
        {
            hasMusicalOp = true;
            c.op = Command::Op::Port;
            c.a = j.intAt (1);
            c.name = j.strAt (2);
            c.isResidentState = c.name.find ("\"type\":\"state\"") != std::string::npos
                                 && c.name.find ("\"program\":") != std::string::npos;
            if (! c.isResidentState) { batch->droppable = false; hasTimingOp = true; }
            // Pre-parse JSON off the audio thread for C++ native worklets (zero audio-thread heap allocs).
            if (nativeWorklets.find (c.a) != nativeWorklets.end())
                c.parsedPort = parseWorkletJson (c.name);
        }
        else if (op == "pcm")
        {
            batch->droppable = false;
            hasStructuralOp = true;
            // base64 of interleaved stereo float32, decoded here (message thread)
            c.op = Command::Op::Pcm;
            c.a = j.intAt (1);
            const std::string b = j.strAt (2);
            const auto bytes = xg::json::decodeBase64 (b);
            c.value.floats.resize (bytes.size() / 4);
            if (! c.value.floats.empty())
                std::memcpy (c.value.floats.data(), bytes.data(), c.value.floats.size() * 4);
        }
        else if (op == "stamp")
        {
            batch->hasStamp = true;
            c.op = Command::Op::Stamp;
            c.x = j.numAt (1, 0);
            stampTime = c.x / ctx.sampleRate;
            const double sent = j.numAt (2);
            if (! std::isnan (sent))
            {
                const double nowMs = (double) std::chrono::duration_cast<std::chrono::microseconds> (
                    std::chrono::system_clock::now().time_since_epoch()).count() / 1000.0;
                maxBridgeMs = std::max (maxBridgeMs, nowMs - sent);
            }
        }
        else if (op == "close") { batch->droppable = false; hasStructuralOp = true; c.op = Command::Op::Close; }
        else continue;
        parsedCommands.push_back (std::move (c));
    }
    batch->commands.reserve (parsedCommands.size() + incomingBlobs.size());
    for (auto& sb : incomingBlobs)
    {
        if (! sb.blob) continue;
        // Retain a bounded message-thread reference so an HTTP /__xen_blob curve upload
        // racing ahead of an earlier queued post() is still found by consumeFloat32Blob().
        recentStagedBlobs.push_back (StagedBlob { sb.id, sb.blob });
        while (recentStagedBlobs.size() > kMaxRecentStagedBlobs)
            recentStagedBlobs.pop_front();
        Command bc { Command::Op::Blob };
        bc.a = sb.id;
        bc.blob = std::move (sb.blob);
        batch->droppable = false;
        hasStructuralOp = true;
        batch->commands.push_back (std::move (bc));
    }
    for (auto& cmd : parsedCommands)
        batch->commands.push_back (std::move (cmd));
    batch->musicalOnly = hasMusicalOp && ! hasStructuralOp;
    batch->raisesShift = ! batch->droppable && hasTimingOp;
    if (batch->commands.empty()) return true;
    enqueue (batch.release());
    return true;
}

void Engine::apply (Command& c)
{
    using Op = Command::Op;
    const double now = ctx.currentTime();
    auto isFutureScheduled = [now, this] (double t) -> bool
    {
        if (std::isnan (t)) return false;
        // Any timestamp at or ahead of the audio clock (or from an unstamped/offline batch) will still
        // trigger on its exact sample frame without truncation. Never shift on-time lookahead musical
        // events (RFL, drums, bass, sequencer) onto a delayed grid.
        return batchStampTime <= 0.0 || t >= now;
    };
    auto atFor = [&] (Node* n, double t, bool allowAssign = true) -> double
    {
        if (std::isnan (t)) return t;
        if (n && n->liveShift > 0.0 && n->liveShiftBatch == batchSeq) return t + n->liveShift;
        if (isFutureScheduled (t)) return t;
        // Rescue only genuinely overdue events created near this batch's stamp (not Web Audio
        // "immediate from 0" idioms like start(0) or cancelScheduledValues(0)). Shift only by the
        // event's actual overshoot (now - t) so a slightly-late note starts right at `now` with its
        // envelope intact instead of being thrown forward by a stale global timeShift.
        if (! allowAssign || t < batchStampTime - 0.015) return t;
        const double overdue = std::min (kShiftMax, now - t);
        if (overdue <= 0.0) return t;
        if (n) { n->liveShift = overdue; n->liveShiftBatch = batchSeq; }
        return t + overdue;
    };
    switch (c.op)
    {
        case Op::Create: ctx.addNode (std::move (c.node)); break;
        case Op::Release:
            if (c.value.object) ctx.releaseResource (c.a, *static_cast<Context::ReleasedResource*> (c.value.object.get()));
            else ctx.release (c.a);
            break;
        case Op::Connect: ctx.connect (c.a, c.c, c.b, c.d); break;
        case Op::ConnectParam: ctx.connectParam (c.a, c.c, c.b, c.name); break;
        case Op::Disconnect: ctx.disconnect (c.a, c.c, c.b, c.d); break;
        case Op::DisconnectParam: ctx.disconnectParam (c.a, c.c, c.b, c.name); break;
        case Op::Param:
        {
            Node* n = ctx.node (c.a);
            if (! n) break;
            auto it = n->params.find (c.name);
            if (it == n->params.end()) break;
            Param& p = *it->second;
            const std::string& m = c.method;
            // value setter: the intrinsic value, plus setValueAtTime(value, currentTime) as Blink does
            if (m == "set") { p.setValue ((float) c.x); if (! std::isnan (c.y)) p.setValueAtTime (p.value(), currentBatchDroppable ? std::max (c.y, now) : atFor (n, c.y), now); }
            else if (m == "setValueAtTime") p.setValueAtTime ((float) c.x, atFor (n, c.y), now);
            else if (m == "linearRamp") { const double t0 = std::isnan (c.w) ? now : atFor (n, c.w); p.linearRampToValueAtTime ((float) c.x, atFor (n, c.y), std::isnan (c.z) ? p.value() : (float) c.z, t0, now); }
            else if (m == "expRamp") { const double t0 = std::isnan (c.w) ? now : atFor (n, c.w); p.exponentialRampToValueAtTime ((float) c.x, atFor (n, c.y), std::isnan (c.z) ? p.value() : (float) c.z, t0, now); }
            else if (m == "setTarget") p.setTargetAtTime ((float) c.x, currentBatchDroppable ? std::max (c.y, now) : atFor (n, c.y), c.z, now);
            else if (m == "setValueCurve") p.setValueCurveAtTime (std::move (c.value.floats), atFor (n, c.x), c.y, now);
            else if (m == "cancel") p.cancelScheduledValues (atFor (n, c.x, false), now);
            else if (m == "cancelAndHold") p.cancelAndHoldAtTime (atFor (n, c.x, false), now);
            else if (m == "rate") p.setAutomationRate (c.flag);
            break;
        }
        case Op::Prop: if (Node* n = ctx.node (c.a)) n->setProp (c.name, c.value); break;
        case Op::Start: if (Node* n = ctx.node (c.a)) n->start (atFor (n, c.x), c.y, c.z, c.flag); break;
        case Op::Stop: if (Node* n = ctx.node (c.a)) n->stop (atFor (n, c.x)); break;
        case Op::Wave: ctx.swapWave (c.a, c.wave); break;
        case Op::Buffer: ctx.swapBuffer (c.a, c.buffer); break;
        case Op::Blob: ctx.addBlobAudioThread (c.a, std::move (c.blob)); break;
        case Op::Analyse:
            if (auto* an = dynamic_cast<AnalyserNode*> (ctx.node (c.a)))
            {
                if (c.value.floats.capacity() > 0)
                    an->pendingSnapshotBuf.swap (c.value.floats);
                an->snapshotRequested = true;
            }
            break;
        case Op::Module:
        {
            ScriptHost* host = ctx.script();
            std::string error = host ? std::string() : std::string ("AudioWorklet is not available in this build");
            if (! host || ! host->evaluate (c.name, error))
            {
                OutEvent e { OutEvent::Kind::Message };
                std::string m;
                for (char ch : error) { if (ch == '"' || ch == '\\') m += '\\'; m += (ch == '\n' || ch == '\r') ? ' ' : ch; }
                e.text = "{\"k\":\"moduleerror\",\"m\":\"" + m + "\"}";
                ctx.emit (std::move (e));
            }
            break;
        }
        case Op::Pcm: if (auto* s = dynamic_cast<StreamInNode*> (ctx.node (c.a))) s->push (c.value.floats); break;
        case Op::Port: if (! c.name.empty()) { if (auto* w = dynamic_cast<WorkletNode*> (ctx.node (c.a))) w->portMessage (c.name, c.parsedPort); } break;
        case Op::Stamp:
        {
            if (c.x <= 0.0) break;   // page has not received its first clock stamp yet; never poison timeShift at boot
            batchStampTime = c.x / ctx.sampleRate;
            const double shift = timeShift.load (std::memory_order_relaxed);
            const double late = now - batchStampTime;          // > 0: the batch arrived after the time it was made for
            double s = std::max (0.0, shift - kShiftRelax * std::max (0.0, now - lastStampTime));
            // Only timing-sensitive note/control batches raise timeShift; continuous mouse-move sweeps
            // and pure resource maintenance (buffer/wave/release/kernel) relax it instead.
            if (currentBatchRaisesShift)
                s = std::min (kShiftMax, std::max (s, late));
            lastStampTime = now;
            timeShift.store (s, std::memory_order_relaxed);
            if (currentBatchRaisesShift && late * 1000.0 > maxLateMs.load (std::memory_order_relaxed))
                maxLateMs.store (late * 1000.0, std::memory_order_relaxed);
            break;
        }
        case Op::Close: break;
    }
}

void Engine::renderQuantum (float* const* out, int ch)
{
    applyPendingImpl (liveMode.load (std::memory_order_relaxed));
    ctx.render (out, ch);
    for (auto& n : ctx.garbage)
    {
        const size_t h = deadHead.load (std::memory_order_relaxed);
        if ((h + 1) % 4096 == deadTail.load (std::memory_order_acquire)) break;   // full: try again next quantum
        dead[h] = n.release();
        deadHead.store ((h + 1) % 4096, std::memory_order_release);
    }
    ctx.garbage.erase (std::remove (ctx.garbage.begin(), ctx.garbage.end(), nullptr), ctx.garbage.end());
    if (! ctx.retired.empty())
    {
        size_t rh = retiredHead.load (std::memory_order_relaxed);
        const size_t rt = retiredTail.load (std::memory_order_acquire);
        size_t moved = 0;
        for (auto& obj : ctx.retired)
        {
            if ((rh + 1) % 4096 == rt) break;
            retiredRing[rh] = std::move (obj);
            rh = (rh + 1) % 4096;
            ++moved;
        }
        if (moved > 0)
        {
            retiredHead.store (rh, std::memory_order_release);
            ctx.retired.erase (ctx.retired.begin(), ctx.retired.begin() + (std::ptrdiff_t) moved);
        }
    }
    rendered.fetch_add (kQuantum, std::memory_order_release);
    if (! ctx.events.empty() && eventLock.try_lock())
    {
        static constexpr size_t kMaxPendingPcm = 24;
        size_t pendingPcm = 0;
        for (const auto& pe : pendingEvents)
            if (pe.kind == OutEvent::Kind::Pcm) ++pendingPcm;
        size_t keep = 0;
        for (size_t ei = 0; ei < ctx.events.size(); ++ei)
        {
            auto& e = ctx.events[ei];
            if (e.kind == OutEvent::Kind::Analyser)
            {
                bool merged = false;
                for (auto& pe : pendingEvents)
                {
                    if (pe.kind == OutEvent::Kind::Analyser && pe.node == e.node)
                    {
                        if (pe.data.size() == e.data.size())
                            std::memcpy (pe.data.data(), e.data.data(), sizeof (float) * e.data.size());
                        else
                            pe.data.swap (e.data);
                        merged = true;
                        break;
                    }
                }
                if (! merged && pendingEvents.size() < 64)
                {
                    pendingEvents.push_back (std::move (e));
                }
                else if (! e.data.empty())
                {
                    if (auto* an = dynamic_cast<AnalyserNode*> (ctx.node (e.node)); an && an->pendingSnapshotBuf.empty())
                        an->pendingSnapshotBuf.swap (e.data);
                }
            }
            else if (e.kind == OutEvent::Kind::Pcm)
            {
                if (pendingPcm < kMaxPendingPcm && pendingEvents.size() < 4096)
                {
                    pendingEvents.push_back (std::move (e));
                    ++pendingPcm;
                }
                else
                {
                    ctx.returnPcmChunkAudioThread (std::move (e.data));
                    const uint64_t dropped = ctx.pcmDroppedChunks.fetch_add (1, std::memory_order_relaxed) + 1;
                    if ((dropped == 1 || (dropped & 15) == 0) && pendingEvents.size() < 4096)
                    {
                        OutEvent err { OutEvent::Kind::Message };
                        err.node = e.node;
                        err.text = "{\"k\":\"pcmoverflow\",\"dropped\":" + std::to_string (dropped) + "}";
                        pendingEvents.push_back (std::move (err));
                    }
                }
            }
            else if (pendingEvents.size() < 4096)
            {
                pendingEvents.push_back (std::move (e));
            }
            else
            {
                // Retain undelivered protocol-critical Message/Ended/Error events for the next drain.
                if (keep != ei) ctx.events[keep] = std::move (e);
                ++keep;
            }
        }
        ctx.events.resize (keep);
        eventLock.unlock();
    }
}

void Engine::applyPending()
{
    applyPendingImpl (false);
}

void Engine::applyPendingImpl (bool budgeted)
{
    if (ctx.scriptHost) ctx.scriptHost->setTime (ctx.frame);   // port messages see this quantum's currentFrame
    const size_t startTail = toTail.load (std::memory_order_relaxed);
    const size_t endHead = toHead.load (std::memory_order_acquire);
    if (startTail == endHead) return;

    // Pre-compute the exact batch window that will run in THIS quantum (respecting both back-ring
    // capacity and the live per-quantum command budget) BEFORE coalescing, so massive structural
    // bursts never incur O(N^2) RT audio-thread re-scans or prematurely skip commands in early quanta
    // because of later deferred batches.
    const size_t backH = backHead.load (std::memory_order_relaxed);
    const size_t backT = backTail.load (std::memory_order_acquire);
    const size_t backAvail = (backT + kRing - 1 - backH) % kRing;
    if (backAvail == 0) return;

    size_t windowEnd = startTail;
    size_t windowBatches = 0;
    size_t estCommands = 0;
    bool hitBudget = false;
    while (windowEnd != endHead && windowBatches < backAvail)
    {
        Batch* b = toAudio[windowEnd];
        if (budgeted && windowBatches > 0)
        {
            if (estCommands >= kLiveQuantumHardCap
                || (estCommands >= kLiveQuantumCmdBudget && ! b->musicalOnly))
            {
                hitBudget = true;
                break;
            }
        }
        estCommands += b->commands.size();
        ++windowBatches;
        windowEnd = (windowEnd + 1) % kRing;
    }

    // Coalesce superseded resident RFL state port messages and continuous param updates strictly
    // within [startTail, windowEnd) so only batches executing in this quantum coalesce.
    if (windowBatches > 1)
    {
        struct LatestState { int nodeId; Command* cmd; };
        struct LatestParam { int nodeId; const std::string* param; Command* cmd; };
        LatestState seen[8] {};
        size_t seenCount = 0;
        LatestParam seenParams[64] {};
        size_t seenParamCount = 0;
        for (size_t s = startTail; s != windowEnd; s = (s + 1) % kRing)
        {
            Batch* b = toAudio[s];
            for (auto& c : b->commands)
            {
                if (c.op == Command::Op::Port)
                {
                    bool found = false;
                    for (size_t i = 0; i < seenCount; ++i)
                    {
                        if (seen[i].nodeId == c.a)
                        {
                            if (c.isResidentState)
                            {
                                if (seen[i].cmd != nullptr) seen[i].cmd->skipped = true;
                                seen[i].cmd = &c;
                            }
                            else
                            {
                                // Non-state port message acts as an ordering barrier for this node.
                                seen[i].cmd = nullptr;
                            }
                            found = true;
                            break;
                        }
                    }
                    if (! found && c.isResidentState && seenCount < 8)
                        seen[seenCount++] = { c.a, &c };
                }
                else if (c.op == Command::Op::Param)
                {
                    const bool isContinuous = b->droppable && (c.method == "setTarget" || c.method == "set");
                    bool found = false;
                    for (size_t i = 0; i < seenParamCount; ++i)
                    {
                        if (seenParams[i].nodeId == c.a && *seenParams[i].param == c.name)
                        {
                            if (isContinuous)
                            {
                                // Only coalesce identical methods: set (intrinsic) and setTarget (timeline event)
                                // have distinct Web Audio semantics (e.g. gain.value = 0; gain.setTargetAtTime(...)).
                                if (seenParams[i].cmd != nullptr && seenParams[i].cmd->method == c.method)
                                    seenParams[i].cmd->skipped = true;
                                seenParams[i].cmd = &c;
                            }
                            else
                            {
                                // Non-continuous ramp/curve/cancel breaks coalescing for this param
                                seenParams[i].cmd = nullptr;
                            }
                            found = true;
                            break;
                        }
                    }
                    if (! found && isContinuous && seenParamCount < 64)
                        seenParams[seenParamCount++] = { c.a, &c.name, &c };
                }
            }
        }
    }
    // apply queued batches in [startTail, windowEnd), hand spent ones back
    if (hitBudget)
        quantumDeferredCount.fetch_add (1, std::memory_order_relaxed);
    for (size_t t = startTail; t != windowEnd; )
    {
        Batch* b = toAudio[t];
        ++batchSeq;
        batchStampTime = -1.0;
        currentBatchDroppable = b->droppable;
        currentBatchRaisesShift = b->raisesShift;
        bool hasModule = false;
        for (const auto& c : b->commands) if (c.op == Command::Op::Module) { hasModule = true; break; }
        for (auto& c : b->commands)
        {
            if (c.skipped) continue;
            if (hasModule && c.op == Command::Op::Stamp) continue;
            apply (c);
        }
        currentBatchDroppable = false;
        currentBatchRaisesShift = false;
        t = (t + 1) % kRing;
        toTail.store (t, std::memory_order_release);
        const size_t h = backHead.load (std::memory_order_relaxed);
        fromAudio[h] = b;                                      // the back ring has room: bounded by backAvail
        backHead.store ((h + 1) % kRing, std::memory_order_release);
    }
}

void Engine::render (float* const* out, int ch, int frames)
{
    if (frames <= 0) return;
    // Keep the entire configured output in the partial quantum even when a host only
    // consumes a subset of channels on the first read. Never index past rest[].
    const int count = std::clamp (channels, 1, kMaxChannels);
    for (int c = count; c < ch; ++c) std::fill_n (out[c], frames, 0.0f);
    ch = std::min (ch, count);
    int done = 0;
    while (done < frames)
    {
        if (restPos == kQuantum)
        {
            float* ptrs[kMaxChannels] {};
            for (int c = 0; c < count; ++c) ptrs[c] = rest[c];
            renderQuantum (ptrs, count);
            restPos = 0;
        }
        const int n = std::min (frames - done, kQuantum - restPos);
        for (int c = 0; c < ch; ++c) std::memcpy (out[c] + done, rest[c] + restPos, sizeof (float) * (size_t) n);
        restPos += n;
        done += n;
    }
}

std::vector<OutEvent> Engine::takeEvents()
{
    std::lock_guard<std::mutex> l (eventLock);
    std::vector<OutEvent> e;
    e.swap (pendingEvents);
    pendingEvents.reserve (256);
    return e;
}

void Engine::collect()
{
    drainReadyConvolvers();
    if (! backlog.empty())
    {
        auto waiting = std::move (backlog);
        backlog.clear();
        backlogTouchedIds.clear();
        backlogBarrier = false;
        for (Batch* b : waiting) enqueue (b, true);
    }
    for (size_t t = backTail.load (std::memory_order_relaxed); t != backHead.load (std::memory_order_acquire); )
    {
        delete fromAudio[t];
        t = (t + 1) % kRing;
        backTail.store (t, std::memory_order_release);
    }
    for (size_t t = deadTail.load (std::memory_order_relaxed); t != deadHead.load (std::memory_order_acquire); )
    {
        delete dead[t];
        t = (t + 1) % 4096;
        deadTail.store (t, std::memory_order_release);
    }
    for (size_t t = retiredTail.load (std::memory_order_relaxed); t != retiredHead.load (std::memory_order_acquire); )
    {
        retiredRing[t].reset();
        t = (t + 1) % 4096;
        retiredTail.store (t, std::memory_order_release);
    }
}
}
