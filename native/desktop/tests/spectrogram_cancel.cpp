// Cooperative server-side spectrogram job cancellation tests (P08c).
// Checks active cancel, early-cancel tombstones, session isolation, cancelSession, cancelAll,
// and real cooperative cancellation of xg::computeSpectrogramNative().
#include "../Source/SpectrogramJobRegistry.h"
#include "../../graph/xg_spectrogram.h"
#include <atomic>
#include <chrono>
#include <cstdio>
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

void testRegistryLifecycleAndIsolation()
{
    xen::SpectrogramJobRegistry reg;
    check (reg.activeCount() == 0, "initial activeCount is 0");

    // 1. Active cancel + session isolation
    {
        auto jA = reg.begin ("sessA", "spec-1");
        auto jB = reg.begin ("sessB", "spec-1");
        check (reg.activeCount() == 2, "two jobs active across two sessions");
        check (! jA.isCancelled() && ! jB.isCancelled(), "fresh jobs not cancelled");

        check (reg.cancel ("sessA", "spec-1"), "cancel matches active sessA job");
        check (jA.isCancelled(), "sessA job marked cancelled");
        check (! jB.isCancelled(), "sessB job with same ID unaffected");

        // Idempotent second cancel does not double-count
        const auto c1 = reg.cancelledCount();
        check (reg.cancel ("sessA", "spec-1"), "second cancel still returns true while active");
        check (reg.cancelledCount() == c1, "idempotent cancel does not double-count");
    }
    check (reg.activeCount() == 0, "activeCount drops to 0 when handles leave scope");

    // 2. Cancel arriving BEFORE begin() (race condition on fast pan)
    check (! reg.cancel ("sessA", "spec-early"), "early cancel returns false (not yet active)");
    {
        auto jEarly = reg.begin ("sessA", "spec-early");
        check (jEarly.isCancelled(), "job whose cancel arrived early begins already cancelled");
        check (reg.activeCount() == 0, "early-cancelled job does not occupy active slot");
    }

    // 3. Early-cancel tombstone ring stays bounded
    for (int i = 0; i < 120; ++i)
        reg.cancel ("sessBound", "early-" + std::to_string (i));
    {
        auto newest = reg.begin ("sessBound", "early-119");
        auto oldest = reg.begin ("sessBound", "early-0");
        check (newest.isCancelled(), "newest early-cancel tombstone preserved");
        check (! oldest.isCancelled(), "oldest early-cancel tombstone evicted cleanly");
    }

    // 4. cancelSession + cancelAll
    {
        auto s1 = reg.begin ("s1", "j1");
        auto s2 = reg.begin ("s1", "j2");
        auto s3 = reg.begin ("s2", "j3");
        check (reg.cancelSession ("s1") == 2, "cancelSession cancels both s1 jobs");
        check (s1.isCancelled() && s2.isCancelled(), "s1 jobs cancelled");
        check (! s3.isCancelled(), "s2 job still running");
        check (reg.cancelAll() == 1, "cancelAll cancels remaining s2 job");
        check (s3.isCancelled(), "s2 job cancelled by cancelAll");
        auto afterShutdown = reg.begin ("s3", "j4");
        check (afterShutdown.isCancelled(), "new job after cancelAll immediately cancelled");
    }
    check (reg.activeCount() == 0, "all handles released cleanly");
}

void testCooperativeNativeSpectrogramAbort()
{
    xen::SpectrogramJobRegistry reg;
    xg::SpectrogramRequest req;
    req.channels = 2;
    req.fftSize = 2048;
    req.sampleRate = 48000.0;
    req.pcmLen = 48000 * 4;
    req.start = 0;
    req.span = req.pcmLen;
    req.width = 4096;
    req.height = 512;
    req.laneH = 256;
    req.vlo = 0.0f;
    req.vhi = 1.0f;
    req.pcm.resize (2);
    req.pcm[0].assign ((size_t) req.pcmLen, 0.25f);
    req.pcm[1].assign ((size_t) req.pcmLen, -0.25f);

    // 1. Pre-cancelled job aborts before allocating levels
    reg.cancel ("sess", "job-pre");
    {
        auto job = reg.begin ("sess", "job-pre");
        auto tok = job.token;
        auto res = xg::computeSpectrogramNative (req, [tok] { return tok->load (std::memory_order_acquire); });
        check (res.cancelled && ! res.ok && res.levels.empty(), "pre-cancelled spectrogram exits immediately without output");
    }

    // 2. Mid-flight cooperative cancellation from another thread stops workers promptly
    std::atomic<bool> started { false };
    xg::SpectrogramResult midRes;
    std::thread worker ([&] {
        auto job = reg.begin ("sess", "job-mid");
        auto tok = job.token;
        started.store (true, std::memory_order_release);
        midRes = xg::computeSpectrogramNative (req, [tok] { return tok->load (std::memory_order_acquire); });
    });

    while (! started.load (std::memory_order_acquire))
        std::this_thread::yield();
    std::this_thread::sleep_for (std::chrono::milliseconds (2));
    reg.cancel ("sess", "job-mid");
    worker.join();
    check (midRes.cancelled && midRes.levels.empty(), "mid-flight spectrogram job cooperatively cancelled");
    check (reg.activeCount() == 0, "mid-flight job unregistered after cancel");

    // 3. Uncancelled job still succeeds cleanly
    xg::SpectrogramRequest small = req;
    small.width = 64;
    small.height = 64;
    small.laneH = 32;
    {
        auto job = reg.begin ("sess", "job-ok");
        auto tok = job.token;
        auto res = xg::computeSpectrogramNative (small, [tok] { return tok->load (std::memory_order_acquire); });
        check (res.ok && ! res.cancelled && res.levels.size() == 64u * 64u, "uncancelled spectrogram computes full grid");
    }
}
} // namespace

int main()
{
    testRegistryLifecycleAndIsolation();
    testCooperativeNativeSpectrogramAbort();
    if (failures > 0)
    {
        std::fprintf (stderr, "spectrogram_cancel: %d failure(s)\n", failures);
        return 1;
    }
    std::puts ("spectrogram_cancel: PASS");
    return 0;
}
