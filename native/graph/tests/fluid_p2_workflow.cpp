// FLUID-08 & FLUID-12: Non-blocking async shutdown + concurrent epoch-based room retirement
// alongside live musical scheduling integrity on a real two-thread audio/message simulation.
#include "xg_engine.h"
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <memory>
#include <string>
#include <thread>
#include <vector>

static int failures = 0;

static void check (bool cond, const char* msg)
{
    if (! cond)
    {
        std::fprintf (stderr, "FAIL: %s\n", msg);
        ++failures;
    }
}

static std::shared_ptr<xg::BufferData> makeImpulseBuffer (size_t length, double sr)
{
    auto b = std::make_shared<xg::BufferData>();
    b->sampleRate = sr;
    b->length = length;
    std::vector<float> ch (length, 0.0f);
    if (length > 0) ch[0] = 0.8f;
    for (size_t i = 1; i < length; ++i)
        ch[i] = 0.25f * std::exp (-6.0f * (float) i / (float) length) * std::sin (0.13f * (float) i);
    b->channels.push_back (ch);
    b->channels.push_back (ch);
    return b;
}

static void testAsyncShutdownNonBlocking()
{
    auto eng = std::make_unique<xg::Engine> (48000.0, 2);
    eng->setLiveMode (true);
    eng->setAsyncConvolverPrepare (true);

    eng->uploadBuffer (1, makeImpulseBuffer (16384, 48000.0));
    eng->uploadBuffer (2, makeImpulseBuffer (16384, 48000.0));
    eng->post (R"([["create",10,"convolver",{}],["connect",10,0,0,0]])");

    // Queue multiple large convolver prepares and immediately request async shutdown.
    eng->post (R"([["prop",10,"buffer",1]])");
    eng->post (R"([["prop",10,"buffer",2]])");
    eng->post (R"([["prop",10,"buffer",1]])");

    const auto t0 = std::chrono::steady_clock::now();
    eng->beginAsyncShutdown();
    const double shutdownCallMs = std::chrono::duration<double, std::milli> (
        std::chrono::steady_clock::now() - t0).count();

    check (eng->isAsyncShutdownRequested(), "beginAsyncShutdown sets asyncShutdownRequested");
    check (shutdownCallMs < 15.0, "beginAsyncShutdown returns promptly without joining worker");

    const uint64_t jobsBefore = eng->asyncConvolverJobs();
    eng->post (R"([["prop",10,"buffer",2]])");
    check (eng->asyncConvolverJobs() == jobsBefore,
           "no new async convolver jobs scheduled after beginAsyncShutdown");

    // Destroying Engine joins the already-signalled worker cleanly with zero deadlock.
    eng.reset();
}

static void testConcurrentEpochRetirementAndLiveNotes()
{
    constexpr int kSlots = 8;
    constexpr double kSr = 48000.0;
    std::array<std::atomic<xg::Engine*>, kSlots> table {};
    for (auto& s : table) s.store (nullptr, std::memory_order_relaxed);

    std::atomic<uint64_t> callbackEpoch { 0 };
    std::atomic<bool> stopAudio { false };
    std::atomic<uint64_t> audioQuanta { 0 };
    std::atomic<double> liveRoomPeak { 0.0 };

    // Slot 0: continuously playing Live Room.
    auto liveRoom = std::make_unique<xg::Engine> (kSr, 2);
    liveRoom->setLiveMode (true);
    liveRoom->setAsyncConvolverPrepare (true);
    liveRoom->post (R"([["create",100,"gain",{}],["param",100,"gain","set",0.5],["connect",100,0,0,0]])");
    table[0].store (liveRoom.get(), std::memory_order_seq_cst);

    std::thread audioThread ([&] {
        float l[xg::kQuantum] {}, r[xg::kQuantum] {};
        float* out[2] = { l, r };
        while (! stopAudio.load (std::memory_order_acquire))
        {
            callbackEpoch.fetch_add (1, std::memory_order_seq_cst); // ODD: inside callback
            for (int i = 0; i < kSlots; ++i)
            {
                xg::Engine* e = table[(size_t) i].load (std::memory_order_acquire);
                if (! e) continue;
                e->render (out, 2, xg::kQuantum);
                if (i == 0)
                {
                    double p = liveRoomPeak.load (std::memory_order_relaxed);
                    for (int k = 0; k < xg::kQuantum; ++k)
                    {
                        const double a = std::fabs ((double) l[k]);
                        if (a > p) p = a;
                    }
                    liveRoomPeak.store (p, std::memory_order_relaxed);
                }
            }
            callbackEpoch.fetch_add (1, std::memory_order_seq_cst); // EVEN: outside callback
            audioQuanta.fetch_add (1, std::memory_order_relaxed);
            std::this_thread::sleep_for (std::chrono::microseconds (400));
        }
    });

    // Wait for audio thread to start rendering.
    while (audioQuanta.load (std::memory_order_relaxed) < 5)
        std::this_thread::sleep_for (std::chrono::milliseconds (1));

    struct Retiring { std::unique_ptr<xg::Engine> eng; uint64_t snap; };
    std::vector<Retiring> retiring;
    auto sharedIr = makeImpulseBuffer (8192, kSr);

    double maxRetireMs = 0.0;
    int reapedCount = 0;

    auto reapOne = [&] {
        const uint64_t cur = callbackEpoch.load (std::memory_order_acquire);
        for (auto it = retiring.begin(); it != retiring.end(); ++it)
        {
            if (((it->snap & 1u) == 0) || (cur != it->snap))
            {
                auto victim = std::move (it->eng);
                retiring.erase (it);
                victim.reset();
                ++reapedCount;
                break;
            }
        }
    };

    // Rapidly switch rooms on slots 1..3 while scheduling live notes on slot 0.
    int nextLiveNode = 200;
    for (int round = 0; round < 12; ++round)
    {
        const int slot = 1 + (round % 3);
        auto room = std::make_unique<xg::Engine> (kSr, 2);
        room->setLiveMode (true);
        room->setAsyncConvolverPrepare (true);
        room->uploadBuffer (1, sharedIr);
        room->post (R"([["create",1,"convolver",{}],["connect",1,0,0,0],["prop",1,"buffer",1]])");
        table[(size_t) slot].store (room.get(), std::memory_order_seq_cst);

        // Schedule a real live musical note on Slot 0 concurrently with room churn.
        const double nowSec = (double) liveRoom->framesRendered() / kSr;
        const int oscId = nextLiveNode++;
        const std::string noteJson =
            "[[\"create\"," + std::to_string (oscId) + ",\"oscillator\",{}],"
            "[\"param\"," + std::to_string (oscId) + ",\"frequency\",\"set\",440],"
            "[\"connect\"," + std::to_string (oscId) + ",100,0,0],"
            "[\"start\"," + std::to_string (oscId) + "," + std::to_string (nowSec + 0.002) + ",null,null],"
            "[\"stop\"," + std::to_string (oscId) + "," + std::to_string (nowSec + 0.025) + "]]";
        liveRoom->post (noteJson);

        std::this_thread::sleep_for (std::chrono::milliseconds (2));

        // Non-blocking retirement mirroring NativeAudioHost::remove(c, false).
        const auto rt0 = std::chrono::steady_clock::now();
        table[(size_t) slot].store (nullptr, std::memory_order_seq_cst);
        room->beginAsyncShutdown();
        const uint64_t snap = callbackEpoch.load (std::memory_order_seq_cst);
        retiring.push_back ({ std::move (room), snap });
        const double retireMs = std::chrono::duration<double, std::milli> (
            std::chrono::steady_clock::now() - rt0).count();
        if (retireMs > maxRetireMs) maxRetireMs = retireMs;

        liveRoom->collect();
        reapOne();
    }

    // Let remaining notes render and reap remaining retired contexts on timer ticks.
    for (int tick = 0; tick < 40 && ! retiring.empty(); ++tick)
    {
        std::this_thread::sleep_for (std::chrono::milliseconds (2));
        liveRoom->collect();
        reapOne();
    }

    stopAudio.store (true, std::memory_order_release);
    audioThread.join();

    table[0].store (nullptr, std::memory_order_seq_cst);
    liveRoom->collect();

    check (retiring.empty() && reapedCount == 12,
           "all 12 retired room engines safely reaped via callbackEpoch handshake");
    check (maxRetireMs < 15.0,
           "live non-blocking room retirement never spin-waits on audio callback");
    check (liveRoomPeak.load (std::memory_order_relaxed) > 0.2,
           "live musical notes on active room rendered cleanly during 12 concurrent room switches");
    check (liveRoom->droppedControlBatches() == 0,
           "zero dropped control batches on active live room during concurrent room teardown");
}

int main()
{
    testAsyncShutdownNonBlocking();
    testConcurrentEpochRetirementAndLiveNotes();
    if (failures == 0)
    {
        std::printf ("PASS fluid_p2_workflow (all checks ok)\n");
        return 0;
    }
    std::fprintf (stderr, "FAIL fluid_p2_workflow (%d failures)\n", failures);
    return 1;
}
