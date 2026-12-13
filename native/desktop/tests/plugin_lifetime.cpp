#ifdef NDEBUG
#undef NDEBUG // Keep test checks and their setup active in Release builds.
#endif
#include "../Source/PluginLifecycleHelpers.h"
#include <atomic>
#include <cassert>
#include <cmath>
#include <condition_variable>
#include <deque>
#include <iostream>
#include <limits>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace
{

struct ThreadDispatcher
{
    std::mutex mutex;
    std::condition_variable cv;
    std::deque<std::function<void()>> queue;
    bool stopping = false;
    bool reject = false;
    std::thread::id ownerThreadId;
    std::thread thread;

    ThreadDispatcher()
    {
        std::mutex startMtx;
        std::condition_variable startCv;
        bool started = false;
        thread = std::thread ([&]
        {
            ownerThreadId = std::this_thread::get_id();
            {
                std::lock_guard<std::mutex> lock (startMtx);
                started = true;
            }
            startCv.notify_all();

            for (;;)
            {
                std::function<void()> fn;
                {
                    std::unique_lock<std::mutex> lock (mutex);
                    cv.wait (lock, [&] { return stopping || ! queue.empty(); });
                    if (stopping && queue.empty())
                        break;
                    fn = std::move (queue.front());
                    queue.pop_front();
                }
                fn();
            }
        });
        std::unique_lock<std::mutex> lock (startMtx);
        startCv.wait (lock, [&] { return started; });
    }

    ~ThreadDispatcher()
    {
        stop();
    }

    void stop()
    {
        {
            std::lock_guard<std::mutex> lock (mutex);
            stopping = true;
        }
        cv.notify_all();
        if (thread.joinable())
            thread.join();
    }

    xen::AsyncDispatcher make()
    {
        return [this] (std::function<void()> fn) -> bool
        {
            std::lock_guard<std::mutex> lock (mutex);
            if (reject || stopping)
                return false;
            queue.push_back (std::move (fn));
            cv.notify_all();
            return true;
        };
    }

    void runSync (std::function<void()> fn)
    {
        std::mutex doneMtx;
        std::condition_variable doneCv;
        bool done = false;
        {
            std::lock_guard<std::mutex> lock (mutex);
            queue.push_back ([&]
            {
                fn();
                {
                    std::lock_guard<std::mutex> dlock (doneMtx);
                    done = true;
                }
                doneCv.notify_all();
            });
        }
        cv.notify_all();
        std::unique_lock<std::mutex> lock (doneMtx);
        doneCv.wait (lock, [&] { return done; });
    }
};

struct LifetimeCounters
{
    std::thread::id expectedOwnerThread;
    std::atomic<int> created { 0 };
    std::atomic<int> prepared { 0 };
    std::atomic<int> released { 0 };
    std::atomic<int> destroyed { 0 };
    std::atomic<int> wrongThreadEvents { 0 };
};

struct FakePlugin
{
    std::shared_ptr<LifetimeCounters> counters;
    int mainInCh = 2;
    int mainOutCh = 2;
    int auxInCh = 0;
    int auxOutCh = 0;
    int latencySamples = 0;
    double tailSec = 0.0;
    bool injectNonFinite = false;
    bool sawNonZeroAuxInput = false;
    std::vector<std::vector<float>> delayLine;
    int delayPos = 0;

    explicit FakePlugin (std::shared_ptr<LifetimeCounters> c)
        : counters (std::move (c))
    {
        counters->created.fetch_add (1);
        if (std::this_thread::get_id() != counters->expectedOwnerThread)
            counters->wrongThreadEvents.fetch_add (1);
    }

    ~FakePlugin()
    {
        counters->destroyed.fetch_add (1);
        if (std::this_thread::get_id() != counters->expectedOwnerThread)
            counters->wrongThreadEvents.fetch_add (1);
    }

    void prepareToPlay (double, int)
    {
        counters->prepared.fetch_add (1);
        if (std::this_thread::get_id() != counters->expectedOwnerThread)
            counters->wrongThreadEvents.fetch_add (1);
        delayLine.assign ((size_t) mainOutCh, std::vector<float> ((size_t) std::max (1, latencySamples), 0.0f));
        delayPos = 0;
    }

    void releaseResources()
    {
        counters->released.fetch_add (1);
        if (std::this_thread::get_id() != counters->expectedOwnerThread)
            counters->wrongThreadEvents.fetch_add (1);
    }

    xen::BusLayoutPlan makePlan() const
    {
        xen::BusLayoutPlan p;
        if (mainInCh < 1 || mainInCh > 2 || mainOutCh < 1 || mainOutCh > 2)
        {
            p.error = "Unsupported plug-in bus layout";
            return p;
        }
        p.valid = true;
        p.mainInCh = mainInCh;
        p.mainOutCh = mainOutCh;
        p.totalBufCh = std::max (mainInCh + auxInCh, mainOutCh + auxOutCh);
        for (int c = 0; c < mainInCh; ++c) p.mainInOffset[(size_t) c] = c;
        for (int c = 0; c < mainOutCh; ++c) p.mainOutOffset[(size_t) c] = c;
        return p;
    }

    void processBlock (std::vector<std::vector<float>>& buf, int n)
    {
        // Check that auxiliary/sidechain input buses are strictly zero-muted.
        for (int ch = mainInCh; ch < mainInCh + auxInCh; ++ch)
            for (int i = 0; i < n; ++i)
                if (buf[(size_t) ch][(size_t) i] != 0.0f)
                    sawNonZeroAuxInput = true;

        std::vector<std::vector<float>> out ((size_t) mainOutCh, std::vector<float> ((size_t) n, 0.0f));
        for (int i = 0; i < n; ++i)
        {
            float in0 = buf[0][(size_t) i];
            float in1 = (mainInCh >= 2) ? buf[1][(size_t) i] : in0;

            float y0 = 0.0f, y1 = 0.0f;
            if (mainInCh == 1 && mainOutCh == 1)      { y0 = in0 * 0.5f; }
            else if (mainInCh == 1 && mainOutCh == 2) { y0 = in0 * 0.25f; y1 = in0 * 0.75f; }
            else if (mainInCh == 2 && mainOutCh == 1) { y0 = 0.4f * in0 + 0.6f * in1; }
            else                                       { y0 = in0 * 0.5f; y1 = in1 * 0.25f; }

            if (latencySamples > 0)
            {
                const float d0 = delayLine[0][(size_t) delayPos];
                delayLine[0][(size_t) delayPos] = y0;
                y0 = d0;
                if (mainOutCh >= 2)
                {
                    const float d1 = delayLine[1][(size_t) delayPos];
                    delayLine[1][(size_t) delayPos] = y1;
                    y1 = d1;
                }
                delayPos = (delayPos + 1) % latencySamples;
            }
            out[0][(size_t) i] = (injectNonFinite && i == 0) ? std::numeric_limits<float>::quiet_NaN() : y0;
            if (mainOutCh >= 2) out[1][(size_t) i] = y1;
        }

        for (int c = 0; c < mainOutCh; ++c)
            std::copy (out[(size_t) c].begin(), out[(size_t) c].end(), buf[(size_t) c].begin());
        // Write loud junk to aux outputs to prove extractor ignores auxiliary output buses.
        for (int c = mainOutCh; c < mainOutCh + auxOutCh; ++c)
            std::fill (buf[(size_t) c].begin(), buf[(size_t) c].begin() + n, 999.0f);
    }
};

// P05a: slot UID resolution, reentrancy insert/remove during rack callback, expired engine, superseded restore generation.
static void testP05aSlotUidReentrancyAndGenerations()
{
    struct FakeSlot
    {
        int uid = 0;
        bool bypassed = false;
        std::string state;
    };

    std::vector<FakeSlot> slots;
    int nextUid = 1;
    uint64_t restoreGen = 0;
    auto alive = std::make_shared<std::atomic<bool>> (true);

    auto addPluginSim = [&] (const std::function<void()>& onRackChanged,
                             const std::function<void (int uid, const std::string& err)>& done)
    {
        if (! alive->load (std::memory_order_acquire))
            return;
        const int createdUid = nextUid++;
        slots.push_back ({ createdUid, false, {} });
        if (onRackChanged) onRackChanged();
        if (done) done (createdUid, {});
    };

    // Case 1: Reentrant insertion inside onRackChanged must NOT hijack state/bypass via slots.back().
    uint64_t gen1 = ++restoreGen;
    addPluginSim (
        [&] { slots.push_back ({ nextUid++, false, "reentrant-slot" }); },
        [&] (int slotUid, const std::string& err)
        {
            if (! alive->load() || restoreGen != gen1) return;
            assert (err.empty());
            auto it = xen::findSlotByUid (slots, slotUid);
            assert (it != slots.end());
            it->bypassed = true;
            it->state = "restored-state-1";
        });
    assert (slots.size() == 2);
    assert (slots[0].uid == 1 && slots[0].bypassed && slots[0].state == "restored-state-1");
    assert (slots[1].uid == 2 && ! slots[1].bypassed && slots[1].state == "reentrant-slot");

    // Case 2: Reentrant removal of the newly added slot inside onRackChanged is skipped cleanly.
    addPluginSim (
        [&] { slots.pop_back(); },
        [&] (int slotUid, const std::string&)
        {
            auto it = xen::findSlotByUid (slots, slotUid);
            assert (it == slots.end()); // must NOT touch slot 2!
        });
    assert (slots.size() == 2);
    assert (slots[1].state == "reentrant-slot");

    // Case 3: Superseded restore generation must ignore stale completion callback.
    uint64_t staleGen = ++restoreGen;
    uint64_t newGen = ++restoreGen;
    (void) newGen;
    addPluginSim (nullptr, [&] (int slotUid, const std::string&)
    {
        if (! alive->load() || restoreGen != staleGen) return;
        auto it = xen::findSlotByUid (slots, slotUid);
        if (it != slots.end()) it->state = "SHOULD-NOT-APPLY";
    });
    assert (slots.back().state.empty());

    // Case 4: Expired engine aliveToken skips callback completely.
    alive->store (false, std::memory_order_release);
    bool ranAfterDestroy = false;
    addPluginSim (nullptr, [&] (int, const std::string&) { ranAfterDestroy = true; });
    assert (! ranAfterDestroy);
}

// P05b: cancellation before/during/after prepareToPlay, during render, rejected dispatch, and single MT release/destroy.
static void testP05bOwnershipAndCancellationMatrix()
{
    // Subcase 1: Normal render -> 1 create, 1 prepare, 1 release, 1 destroy, all on owner thread.
    {
        ThreadDispatcher mt;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        auto counters = std::make_shared<LifetimeCounters>();
        counters->expectedOwnerThread = mt.ownerThreadId;

        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [&] (std::unique_ptr<FakePlugin>& out, int& meta, std::string&, bool& prepared, const std::function<bool()>&)
            {
                auto p = std::make_unique<FakePlugin> (counters);
                p->prepareToPlay (48000.0, 256);
                prepared = true;
                meta = 7;
                out = std::move (p);
                return true;
            },
            [] (FakePlugin&, const int& meta, std::string&) { return meta == 7; },
            nullptr, err);
        assert (ok);
        assert (counters->created == 1 && counters->prepared == 1 && counters->released == 1 && counters->destroyed == 1);
        assert (counters->wrongThreadEvents == 0);
        mt.runSync ([&] { assert (owner.activeCountOnOwnerThread() == 0); });
    }

    // Subcase 2: Cancel BEFORE prepareToPlay -> created & destroyed on MT, prepare=0, release=0.
    {
        ThreadDispatcher mt;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        auto counters = std::make_shared<LifetimeCounters>();
        counters->expectedOwnerThread = mt.ownerThreadId;
        std::atomic<bool> cancelFlag { false };

        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [&] (std::unique_ptr<FakePlugin>& out, int&, std::string& e, bool& prepared, const std::function<bool()>&)
            {
                auto p = std::make_unique<FakePlugin> (counters);
                cancelFlag.store (true);
                if (cancelFlag.load()) { e = "cancelled"; return false; }
                p->prepareToPlay (48000.0, 256);
                prepared = true;
                out = std::move (p);
                return true;
            },
            [] (FakePlugin&, const int&, std::string&) { assert (false); return false; },
            [&] { return cancelFlag.load(); }, err);
        assert (! ok && err == "cancelled");
        assert (counters->created == 1 && counters->prepared == 0 && counters->released == 0 && counters->destroyed == 1);
        assert (counters->wrongThreadEvents == 0);
    }

    // Subcase 3: Cancel DURING/AFTER prepareToPlay -> release=1, destroy=1 on MT, render never runs.
    {
        ThreadDispatcher mt;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        auto counters = std::make_shared<LifetimeCounters>();
        counters->expectedOwnerThread = mt.ownerThreadId;
        std::atomic<bool> cancelFlag { false };

        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [&] (std::unique_ptr<FakePlugin>& out, int&, std::string& e, bool& prepared, const std::function<bool()>&)
            {
                auto p = std::make_unique<FakePlugin> (counters);
                p->prepareToPlay (48000.0, 256);
                prepared = true;
                cancelFlag.store (true);
                out = std::move (p);
                if (cancelFlag.load()) { e = "cancelled"; return false; }
                return true;
            },
            [] (FakePlugin&, const int&, std::string&) { assert (false); return false; },
            [&] { return cancelFlag.load(); }, err);
        assert (! ok && err == "cancelled");
        assert (counters->created == 1 && counters->prepared == 1 && counters->released == 1 && counters->destroyed == 1);
        assert (counters->wrongThreadEvents == 0);
    }

    // Subcase 4: Cancel DURING render -> worker aborts cleanly, single release & destroy on MT.
    {
        ThreadDispatcher mt;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        auto counters = std::make_shared<LifetimeCounters>();
        counters->expectedOwnerThread = mt.ownerThreadId;
        std::atomic<bool> cancelFlag { false };

        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [&] (std::unique_ptr<FakePlugin>& out, int&, std::string&, bool& prepared, const std::function<bool()>&)
            {
                auto p = std::make_unique<FakePlugin> (counters);
                p->prepareToPlay (48000.0, 256);
                prepared = true;
                out = std::move (p);
                return true;
            },
            [&] (FakePlugin&, const int&, std::string& e)
            {
                cancelFlag.store (true);
                if (cancelFlag.load()) { e = "cancelled"; return false; }
                return true;
            },
            [&] { return cancelFlag.load(); }, err);
        assert (! ok && err == "cancelled");
        assert (counters->created == 1 && counters->prepared == 1 && counters->released == 1 && counters->destroyed == 1);
        assert (counters->wrongThreadEvents == 0);
    }

    // Subcase 5: Rejected dispatch on Phase 1 -> immediate cancel, zero hang.
    {
        ThreadDispatcher mt;
        mt.reject = true;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [] (std::unique_ptr<FakePlugin>&, int&, std::string&, bool&, const std::function<bool()>&) { assert (false); return false; },
            [] (FakePlugin&, const int&, std::string&) { assert (false); return false; },
            nullptr, err);
        assert (! ok && err == "cancelled");
    }

    // Subcase 6: Rejected dispatch on Phase 3 (shutdown right as render ends) -> ~AudioEngine releaseAllOnOwnerThread cleans up ONCE on MT!
    {
        ThreadDispatcher mt;
        xen::ShutdownCoordinator coord;
        xen::OfflinePluginOwner<FakePlugin> owner (mt.ownerThreadId);
        auto counters = std::make_shared<LifetimeCounters>();
        counters->expectedOwnerThread = mt.ownerThreadId;

        std::string err;
        const bool ok = xen::runOfflinePluginLifecycle<FakePlugin, int> (
            coord, mt.make(), owner,
            [&] (std::unique_ptr<FakePlugin>& out, int&, std::string&, bool& prepared, const std::function<bool()>&)
            {
                auto p = std::make_unique<FakePlugin> (counters);
                p->prepareToPlay (48000.0, 256);
                prepared = true;
                out = std::move (p);
                return true;
            },
            [&] (FakePlugin&, const int&, std::string&)
            {
                // Simulate MessageManager rejecting Phase-3 cleanup dispatch during shutdown.
                {
                    std::lock_guard<std::mutex> lock (mt.mutex);
                    mt.reject = true;
                }
                return true;
            },
            nullptr, err);
        assert (ok);
        // Instance still safely owned by MT (not destroyed on worker thread!).
        assert (counters->destroyed == 0 && counters->wrongThreadEvents == 0);
        // ~AudioEngine() runs on MT after workers drain:
        mt.runSync ([&]
        {
            const size_t n = owner.releaseAllOnOwnerThread();
            assert (n == 1);
            assert (owner.releaseAllOnOwnerThread() == 0); // idempotent
        });
        assert (counters->released == 1 && counters->destroyed == 1 && counters->wrongThreadEvents == 0);
    }
}

// P05c: Bus layouts 1->1, 1->2, 2->1, 2->2, sidechain mute, unsupported layout, tail, latency, NaN sanitize, 64-bit checks.
static void testP05cBusLayoutsAndGeometry()
{
    auto runRender = [] (FakePlugin& proc, const std::vector<std::vector<float>>& inCh,
                         double sr, double reqTailSec) -> std::vector<std::vector<float>>
    {
        const auto plan = proc.makePlan();
        assert (plan.valid);
        proc.prepareToPlay (sr, 64);
        const auto geom = xen::computeOfflineRenderGeometry (
            inCh.size(), inCh[0].size(), sr, reqTailSec, proc.tailSec, proc.latencySamples);
        assert (geom.ok);

        std::vector<std::vector<float>> out ((size_t) geom.numCh, std::vector<float> ((size_t) geom.outLen, 0.0f));
        std::vector<std::vector<float>> block ((size_t) plan.totalBufCh, std::vector<float> (64, 0.0f));
        std::vector<float*> ptrs ((size_t) plan.totalBufCh);
        std::vector<const float*> cptrs ((size_t) plan.totalBufCh);
        for (int c = 0; c < plan.totalBufCh; ++c) { ptrs[(size_t) c] = block[(size_t) c].data(); cptrs[(size_t) c] = block[(size_t) c].data(); }

        for (int64_t pos = 0; pos < geom.totalRun; pos += 64)
        {
            const int n = (int) std::min<int64_t> (64, geom.totalRun - pos);
            xen::prepareOfflineBlockInput (ptrs.data(), plan.totalBufCh, n, plan, inCh, pos, geom.inLen);
            proc.processBlock (block, n);
            xen::extractOfflineBlockOutput (cptrs.data(), n, plan, out, pos, geom.latency, geom.outLen);
        }
        proc.releaseResources();
        return out;
    };

    auto makeCounters = [] { auto c = std::make_shared<LifetimeCounters>(); c->expectedOwnerThread = std::this_thread::get_id(); return c; };

    // 1->1 mono
    {
        FakePlugin p (makeCounters());
        p.mainInCh = 1; p.mainOutCh = 1;
        auto out = runRender (p, { std::vector<float> (128, 0.8f) }, 48000.0, 0.0);
        assert (out.size() == 1 && out[0].size() == 128);
        assert (std::abs (out[0][10] - 0.4f) < 1e-6f);
    }

    // 1->2 mono input into stereo plugin (downmixed back to mono 0.5*(0.25+0.75) = 0.5)
    {
        FakePlugin p (makeCounters());
        p.mainInCh = 1; p.mainOutCh = 2;
        auto out = runRender (p, { std::vector<float> (128, 1.0f) }, 48000.0, 0.0);
        assert (out.size() == 1);
        assert (std::abs (out[0][10] - 0.5f) < 1e-6f);
    }

    // 2->1 stereo input into mono-out plugin (mono-to-stereo copy on output: both L and R get 0.4*1 + 0.6*0.5 = 0.7)
    {
        FakePlugin p (makeCounters());
        p.mainInCh = 2; p.mainOutCh = 1;
        auto out = runRender (p, { std::vector<float> (128, 1.0f), std::vector<float> (128, 0.5f) }, 48000.0, 0.0);
        assert (out.size() == 2);
        assert (std::abs (out[0][10] - 0.7f) < 1e-6f);
        assert (std::abs (out[1][10] - 0.7f) < 1e-6f);
    }

    // 2->2 stereo with active sidechain (2 aux in) + 2 aux out + latency (37 samples) + tail (0.01s = 480 frames) + NaN sanitize
    {
        FakePlugin p (makeCounters());
        p.mainInCh = 2; p.mainOutCh = 2; p.auxInCh = 2; p.auxOutCh = 2;
        p.latencySamples = 37; p.tailSec = 0.01; p.injectNonFinite = true;
        std::vector<float> inL (200, 0.0f), inR (200, 0.0f);
        inL[50] = 1.0f; inR[50] = 0.8f;
        auto out = runRender (p, { inL, inR }, 48000.0, -1.0);
        assert (! p.sawNonZeroAuxInput);
        assert (out.size() == 2 && out[0].size() == 200 + 480);
        // Latency-compensated impulse lands at exact index 50 (not 50+37), aux output junk 999.0f ignored!
        assert (std::abs (out[0][50] - 0.5f) < 1e-6f);
        assert (std::abs (out[1][50] - 0.2f) < 1e-6f);
        assert (std::isfinite (out[0][0]));
    }

    // Unsupported layout (6->6) rejected cleanly
    {
        FakePlugin p (makeCounters());
        p.mainInCh = 6; p.mainOutCh = 6;
        assert (! p.makePlan().valid);
    }

    // 64-bit overflow and memory budget checks
    {
        auto overBudget = xen::computeOfflineRenderGeometry (2, 100000000, 48000.0, 0.0, 0.0, 0, 512ULL * 1024ULL * 1024ULL);
        assert (! overBudget.ok); // 2 * 100M * 4 = 800 MB > 512 MiB
        auto overInt = xen::computeOfflineRenderGeometry (1, (size_t) std::numeric_limits<int>::max(), 48000.0, 1.0, 0.0, 0, ~uint64_t (0));
        assert (! overInt.ok); // inLen + tailFrames > INT_MAX
    }
}

} // namespace

int main()
{
    testP05aSlotUidReentrancyAndGenerations();
    testP05bOwnershipAndCancellationMatrix();
    testP05cBusLayoutsAndGeometry();
    std::cout << "plugin_lifetime: all P05 tests passed\n";
    return 0;
}
