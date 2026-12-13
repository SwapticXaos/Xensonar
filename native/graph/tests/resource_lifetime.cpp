// Resource & ScriptHost/Worklet lifetime invariants (P01 + P11c).
// Checks:
//  1. Buffers and periodic waves outlive JS handles while playing and are freed off the audio thread.
//  2. Instrumented ScriptHost tracks every processor handle's identity, thread, last use, and host liveness across:
//     - normal end (process -> 0)
//     - constructor error (construct -> nullptr)
//     - processing error (process -> -1)
//     - port messages queued before first construct()
//     - disconnect while running
//     - context close while running (host outlives every processor destroy)
//     - dead[4096] / retiredRing[4096] ring saturation (overflow drains safely with zero double-free / leak).
#include "xg_engine.h"
#include "xg_script.h"
#include <atomic>
#include <cstdio>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace
{
int failures = 0;

void check (bool cond, const char* msg)
{
    if (! cond)
    {
        std::fprintf (stderr, "FAIL: %s\n", msg);
        ++failures;
    }
}

struct HandleRecord
{
    int handleId = 0;
    int nodeId = 0;
    std::string name;
    std::thread::id constructThread;
    std::thread::id lastUseThread;
    std::thread::id destroyThread;
    int constructCalls = 0;
    int processCalls = 0;
    int destroyCalls = 0;
    bool destroyedWhileHostAlive = false;
    bool usedAfterDestroy = false;
    std::vector<std::string> messages;
};

struct HostLog
{
    std::mutex mu;
    bool hostAlive = false;
    int hostConstructed = 0;
    int hostDestroyed = 0;
    int nextHandleId = 1;
    std::map<int, HandleRecord> handles;
    bool destroyWhileHostDead = false;
    bool doubleDestroy = false;
    bool useAfterDestroy = false;
};

struct FakeProc
{
    int handleId = 0;
    int nodeId = 0;
    std::string name;
    int remainingQuanta = 0;
    bool throwOnProcess = false;
};

class TrackingScriptHost : public xg::ScriptHost
{
public:
    explicit TrackingScriptHost (std::shared_ptr<HostLog> logIn) : log (std::move (logIn))
    {
        std::lock_guard<std::mutex> g (log->mu);
        log->hostAlive = true;
        ++log->hostConstructed;
    }

    ~TrackingScriptHost() override
    {
        std::lock_guard<std::mutex> g (log->mu);
        log->hostAlive = false;
        ++log->hostDestroyed;
    }

    bool evaluate (const std::string&, std::string&) override { return true; }

    void* construct (int nodeId, const std::string& name, const std::string&, std::string& error) override
    {
        if (name == "ctor-fail")
        {
            error = "simulated constructor failure";
            return nullptr;
        }
        auto* p = new FakeProc();
        p->nodeId = nodeId;
        p->name = name;
        if (name == "oneshot") p->remainingQuanta = 1;
        else if (name == "proc-fail") p->throwOnProcess = true;
        else p->remainingQuanta = 1000000;

        std::lock_guard<std::mutex> g (log->mu);
        p->handleId = log->nextHandleId++;
        HandleRecord rec;
        rec.handleId = p->handleId;
        rec.nodeId = nodeId;
        rec.name = name;
        rec.constructThread = std::this_thread::get_id();
        rec.lastUseThread = rec.constructThread;
        rec.constructCalls = 1;
        log->handles[p->handleId] = rec;
        return p;
    }

    int process (void* handle, xg::WorkletIO& io, std::string& error) override
    {
        auto* p = static_cast<FakeProc*> (handle);
        {
            std::lock_guard<std::mutex> g (log->mu);
            auto& rec = log->handles[p->handleId];
            if (rec.destroyCalls > 0) { rec.usedAfterDestroy = true; log->useAfterDestroy = true; }
            ++rec.processCalls;
            rec.lastUseThread = std::this_thread::get_id();
        }
        if (p->throwOnProcess)
        {
            if (! io.outputs.empty() && io.outputs[0])
            {
                io.outputs[0]->setChannels (1);
                io.outputs[0]->silent = false;
                float* ch = io.outputs[0]->ch (0);
                for (int i = 0; i < xg::kQuantum; ++i) ch[i] = 0.9f;
            }
            error = "simulated process throw";
            return -1;
        }
        if (! io.outputs.empty() && io.outputs[0])
        {
            io.outputs[0]->setChannels (1);
            io.outputs[0]->silent = false;
            float* ch = io.outputs[0]->ch (0);
            for (int i = 0; i < xg::kQuantum; ++i) ch[i] = 0.5f;
        }
        if (p->remainingQuanta > 0)
        {
            --p->remainingQuanta;
            return p->remainingQuanta > 0 ? 1 : 0;
        }
        return 0;
    }

    void message (void* handle, const std::string& json) override
    {
        auto* p = static_cast<FakeProc*> (handle);
        std::lock_guard<std::mutex> g (log->mu);
        auto& rec = log->handles[p->handleId];
        if (rec.destroyCalls > 0) { rec.usedAfterDestroy = true; log->useAfterDestroy = true; }
        rec.lastUseThread = std::this_thread::get_id();
        rec.messages.push_back (json);
    }

    void destroy (void* handle) override
    {
        auto* p = static_cast<FakeProc*> (handle);
        {
            std::lock_guard<std::mutex> g (log->mu);
            auto& rec = log->handles[p->handleId];
            ++rec.destroyCalls;
            rec.destroyThread = std::this_thread::get_id();
            rec.destroyedWhileHostAlive = log->hostAlive;
            if (! log->hostAlive) log->destroyWhileHostDead = true;
            if (rec.destroyCalls > 1) log->doubleDestroy = true;
        }
        delete p;
    }

    void setTime (uint64_t) override {}

private:
    std::shared_ptr<HostLog> log;
};

std::string workletCreateBatch (int id, const char* name, bool connectToDest = true)
{
    std::string spec = std::string ("{\\\"name\\\":\\\"") + name + "\\\",\\\"numberOfInputs\\\":0,\\\"numberOfOutputs\\\":1,\\\"params\\\":[],\\\"parameterData\\\":{},\\\"processorOptions\\\":\\\"{}\\\"}";
    std::string batch = "[[\"create\"," + std::to_string (id) + ",\"worklet\",{\"spec\":\"" + spec + "\"}]";
    if (connectToDest) batch += ",[\"connect\"," + std::to_string (id) + ",0,0,0]";
    batch += "]";
    return batch;
}

void testBufferAndWaveLifetime()
{
    xg::Engine engine (48000, 1);
    auto& ctx = engine.context();
    auto data = std::make_shared<xg::BufferData>();
    data->sampleRate = 48000;
    data->length = 512;
    data->channels.emplace_back (512, 0.25f);
    engine.uploadBuffer (1, data);
    std::weak_ptr<const xg::BufferData> buffer = data;
    data.reset();
    check (engine.post (R"([["wave",2,[0,0],[0,1],false],
                            ["create",3,"buffersource",{}],["prop",3,"buffer",1],
                            ["connect",3,0,0,0],["start",3,0],
                            ["create",4,"oscillator",{}],["prop",4,"periodicWave",2]])"),
           "post initial buffer/wave batch");
    engine.applyPending();
    engine.collect();
    std::weak_ptr<const xg::PeriodicWaveTables> wave = ctx.wave (2);
    check (! wave.expired() && ! buffer.expired(), "initial buffer & wave alive");

    check (engine.post (R"([["release",1],["release",2]])"), "post release 1 & 2");
    float samples[xg::kQuantum] {};
    float* out[] = { samples };
    engine.renderQuantum (out, 1);
    engine.collect();
    check (! ctx.buffer (1) && ! ctx.wave (2), "resource IDs released from context tables");
    check (! buffer.expired() && ! wave.expired(), "active playing buffer/wave stay alive");
    for (float sample : samples)
        if (sample != 0.25f) { check (false, "playing buffer interrupted"); break; }

    check (engine.post (R"([["disconnect",3,-1,-1,-1],["release",3],["release",4]])"), "disconnect & release sources");
    engine.renderQuantum (out, 1);
    engine.collect();
    check (buffer.expired() && wave.expired(), "unused buffer & wave freed");

    check (engine.post (R"([["buffer",5,48000,2,[[1,0]]],["wave",6,[0,0],[0,1],false]])"), "post unused buffer/wave");
    engine.applyPending();
    engine.collect();
    buffer = ctx.buffer (5);
    wave = ctx.wave (6);
    check (engine.post (R"([["release",5],["release",6]])"), "release unused buffer/wave");
    engine.applyPending();
    check (! buffer.expired() && ! wave.expired(), "not freed on audio thread");
    engine.collect();
    check (buffer.expired() && wave.expired(), "freed on collect()");
}

void testWorkletLifecycles()
{
    auto log = std::make_shared<HostLog>();
    float samples[xg::kQuantum] {};
    float* out[] = { samples };

    {
        xg::Engine engine (48000, 1);
        engine.context().scriptFactory = [log] (xg::Context&) {
            return std::make_unique<TrackingScriptHost> (log);
        };

        // 1. Message before start + normal end (oneshot returns 0 on first quantum)
        check (engine.post (workletCreateBatch (10, "oneshot")), "create oneshot");
        check (engine.post (R"([["port",10,"{\"seq\":1}"],["port",10,"{\"seq\":2}"]])"), "queue messages before start");
        engine.renderQuantum (out, 1);
        auto ev1 = engine.takeEvents();
        bool sawDone = false;
        for (const auto& e : ev1)
            if (e.node == 10 && e.text.find ("\"k\":\"done\"") != std::string::npos) sawDone = true;
        check (sawDone, "oneshot emits done");
        check (samples[0] == 0.5f, "oneshot rendered its final quantum");

        // Second quantum must NOT reconstruct or re-process finished oneshot
        std::fill_n (samples, xg::kQuantum, 1.0f);
        engine.renderQuantum (out, 1);
        check (samples[0] == 0.0f, "finished oneshot outputs silence");
        check (engine.post (R"([["release",10]])"), "release oneshot");
        engine.renderQuantum (out, 1);
        engine.collect();

        // 2. Constructor error (must emit processorerror once, 0 destroy, no second construct)
        check (engine.post (workletCreateBatch (11, "ctor-fail")), "create ctor-fail");
        check (engine.post (R"([["port",11,"{\"ignored\":true}"]])"), "queue message for ctor-fail");
        engine.renderQuantum (out, 1);
        auto ev2 = engine.takeEvents();
        int ctorErrCount = 0;
        for (const auto& e : ev2)
            if (e.node == 11 && e.text.find ("\"k\":\"processorerror\"") != std::string::npos) ++ctorErrCount;
        check (ctorErrCount == 1, "ctor-fail emits processorerror exactly once");
        engine.renderQuantum (out, 1);
        auto ev2b = engine.takeEvents();
        check (ev2b.empty(), "ctor-fail does not retry or emit second error");
        check (engine.post (R"([["release",11]])"), "release ctor-fail");
        engine.renderQuantum (out, 1);
        engine.collect();

        // 3. Process error (must zero output, emit processorerror once, destroy handle once)
        check (engine.post (workletCreateBatch (12, "proc-fail")), "create proc-fail");
        engine.renderQuantum (out, 1);
        check (samples[0] == 0.0f, "proc-fail zeroes output buffer");
        auto ev3 = engine.takeEvents();
        int procErrCount = 0;
        for (const auto& e : ev3)
            if (e.node == 12 && e.text.find ("\"k\":\"processorerror\"") != std::string::npos) ++procErrCount;
        check (procErrCount == 1, "proc-fail emits processorerror exactly once");
        check (engine.post (R"([["release",12]])"), "release proc-fail");
        engine.renderQuantum (out, 1);
        engine.collect();

        // 4. Disconnect while running + Context close while still running
        check (engine.post (workletCreateBatch (13, "continuous")), "create continuous");
        engine.renderQuantum (out, 1);
        check (samples[0] == 0.5f, "continuous produces audio");
        check (engine.post (R"([["disconnect",13,-1,-1,-1],["release",13]])"), "disconnect and release running worklet");
        engine.renderQuantum (out, 1);
        engine.collect();
        {
            std::lock_guard<std::mutex> g (log->mu);
            bool foundRunning = false;
            for (const auto& [hid, rec] : log->handles)
                if (rec.nodeId == 13 && rec.destroyCalls == 0 && rec.processCalls >= 2) foundRunning = true;
            check (foundRunning, "running worklet stays alive after disconnect+release until finished or context close");
        }
        // Now Engine destructs here (simulating context close after rendering stops)
    }

    // Verify all ScriptHost invariants after Engine destruction
    std::lock_guard<std::mutex> g (log->mu);
    check (log->hostConstructed == 1 && log->hostDestroyed == 1, "ScriptHost constructed and destroyed exactly once");
    check (! log->hostAlive, "ScriptHost destroyed with Engine");
    check (! log->destroyWhileHostDead, "no processor destroyed after ScriptHost death");
    check (! log->doubleDestroy, "no processor destroyed more than once");
    check (! log->useAfterDestroy, "no processor used after destroy");
    check (log->handles.size() == 3, "exactly 3 constructed handles (oneshot, proc-fail, continuous)");
    for (const auto& [hid, rec] : log->handles)
    {
        check (rec.constructCalls == 1, "handle constructed once");
        check (rec.destroyCalls == 1, "handle destroyed once");
        check (rec.destroyedWhileHostAlive, "handle destroyed while host alive");
        if (rec.nodeId == 10)
        {
            check (rec.messages.size() == 2 && rec.messages[0] == "{\"seq\":1}" && rec.messages[1] == "{\"seq\":2}",
                   "pre-start messages delivered in FIFO order right after construct");
        }
    }
}

void testRingSaturationAndShutdown()
{
    auto log = std::make_shared<HostLog>();
    float samples[xg::kQuantum] {};
    float* out[] = { samples };

    {
        xg::Engine engine (48000, 1);
        engine.context().scriptFactory = [log] (xg::Context&) {
            return std::make_unique<TrackingScriptHost> (log);
        };

        // Saturate dead[4096] and retiredRing[4096] with 4240 transient gain nodes + 40 oneshot worklets.
        // Post all batches BEFORE rendering so Engine::post()'s eager collect() does not drain the rings.
        int nextId = 100;
        for (int batch = 0; batch < 265; ++batch)
        {
            std::string js = "[";
            for (int j = 0; j < 16; ++j)
            {
                if (j > 0) js += ",";
                const int id = nextId++;
                if (j == 0 && batch < 40)
                {
                    js += "[\"create\"," + std::to_string (id) + ",\"worklet\",{\"spec\":\"{\\\"name\\\":\\\"oneshot\\\",\\\"numberOfInputs\\\":0,\\\"numberOfOutputs\\\":1,\\\"params\\\":[],\\\"parameterData\\\":{},\\\"processorOptions\\\":\\\"{}\\\"}\"}],[\"release\"," + std::to_string (id) + "]";
                }
                else
                {
                    js += "[\"create\"," + std::to_string (id) + ",\"gain\",{}],[\"release\"," + std::to_string (id) + "]";
                }
            }
            js += "]";
            check (engine.post (js), "post ring saturation batch");
        }
        // Now render 270 quanta with NO post()/collect() calls: Context::collect() detaches 16 nodes/quantum
        // (4320 > 4095) and we also retire 4200 shared_ptrs so BOTH dead[4096] and retiredRing[4096] saturate!
        for (int q = 0; q < 270; ++q)
        {
            for (int r = 0; r < 16; ++r)
                engine.context().retire (std::make_shared<int> (q * 16 + r));
            engine.renderQuantum (out, 1);
            if (q % 32 == 0) engine.takeEvents();
        }

        // Verify dead[4096] and retiredRing[4096] both saturated and held overflow safely in ctx.garbage / ctx.retired
        check (! engine.context().garbage.empty(), "dead[4096] ring saturated and held overflow in ctx.garbage");
        check (! engine.context().retired.empty(), "retiredRing[4096] saturated and held overflow in ctx.retired");

        // Drain via collect() and verify remaining quanta flush overflow cleanly
        engine.collect();
        engine.renderQuantum (out, 1);
        engine.collect();
        check (engine.context().garbage.empty(), "dead overflow drained cleanly after collect()");
        check (engine.context().retired.empty(), "retired overflow drained cleanly after collect()");
    }

    std::lock_guard<std::mutex> g (log->mu);
    check (! log->destroyWhileHostDead, "saturation: no destroy after host death");
    check (! log->doubleDestroy, "saturation: no double destroy");
    check (! log->useAfterDestroy, "saturation: no use after destroy");
    check (log->handles.size() == 40, "saturation: all 40 oneshot worklets constructed");
    for (const auto& [hid, rec] : log->handles)
        check (rec.destroyCalls == 1 && rec.destroyedWhileHostAlive, "saturation: every worklet handle destroyed once while host alive");
}
} // namespace

int main()
{
    testBufferAndWaveLifetime();
    testWorkletLifecycles();
    testRingSaturationAndShutdown();
    if (failures > 0)
    {
        std::fprintf (stderr, "resource_lifetime: %d failure(s)\n", failures);
        return 1;
    }
    std::puts ("resource_lifetime: PASS");
    return 0;
}
