#ifdef NDEBUG
#undef NDEBUG // Keep test checks and their setup active in Release builds.
#endif
#include "../Source/LocalServer.h"
#include <atomic>
#include <cassert>
#include <chrono>
#include <condition_variable>
#include <deque>
#include <iostream>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace
{

struct ManualDispatcher
{
    std::mutex mutex;
    std::condition_variable cv;
    std::deque<std::function<void()>> queue;
    bool reject = false;
    bool paused = false;

    bool enqueue (std::function<void()> fn)
    {
        std::lock_guard<std::mutex> lock (mutex);
        if (reject)
            return false;
        queue.push_back (std::move (fn));
        cv.notify_all();
        return true;
    }

    xen::AsyncDispatcher make()
    {
        return [this] (std::function<void()> fn) { return enqueue (std::move (fn)); };
    }

    bool waitUntilQueued (size_t count, int timeoutMs = 2000)
    {
        std::unique_lock<std::mutex> lock (mutex);
        return cv.wait_for (lock, std::chrono::milliseconds (timeoutMs), [&] { return queue.size() >= count; });
    }

    size_t runAll()
    {
        size_t ran = 0;
        for (;;)
        {
            std::function<void()> fn;
            {
                std::lock_guard<std::mutex> lock (mutex);
                if (queue.empty())
                    break;
                fn = std::move (queue.front());
                queue.pop_front();
            }
            fn();
            ++ran;
        }
        return ran;
    }
};

struct SaveResult
{
    bool ok = false;
    bool cancelled = false;
    std::string name;
    std::string error;
};

struct MoveTrackedPayload
{
    std::vector<float> samples;
    std::shared_ptr<std::atomic<int>> copyCount;

    MoveTrackedPayload (size_t n, std::shared_ptr<std::atomic<int>> copies)
        : samples (n, 0.25f), copyCount (std::move (copies))
    {}
    MoveTrackedPayload (const MoveTrackedPayload& other)
        : samples (other.samples), copyCount (other.copyCount)
    {
        if (copyCount) copyCount->fetch_add (1, std::memory_order_relaxed);
    }
    MoveTrackedPayload (MoveTrackedPayload&&) noexcept = default;
    MoveTrackedPayload& operator= (MoveTrackedPayload&&) noexcept = default;
};

static void testPausedBeforeRun()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    std::atomic<int> uiExecutions { 0 };
    xen::RequestStatus workerStatus = xen::RequestStatus::pending;

    std::thread worker ([&]
    {
        auto req = std::make_shared<xen::RequestState<SaveResult>>();
        workerStatus = xen::dispatchAndWait (coord, disp.make(), req,
            [&] (const std::shared_ptr<xen::RequestState<SaveResult>>& state,
                 const xen::ShutdownCoordinator::LifetimeToken&)
            {
                uiExecutions.fetch_add (1);
                state->tryComplete ({ true, false, "out.wav", {} });
            });
    });

    assert (disp.waitUntilQueued (1));
    // Shutdown while UI task has not started yet: worker must exit immediately without UI running.
    coord.beginShutdown();
    worker.join();
    assert (workerStatus == xen::RequestStatus::cancelled);
    assert (coord.activeCount() == 0);

    // Late UI flush after shutdown must NOT execute user callback.
    assert (disp.runAll() == 1);
    assert (uiExecutions.load() == 0);
}

static void testPausedInDialog()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    std::function<void (bool, bool, std::string)> dialogCallback;
    std::mutex dialogMutex;
    std::condition_variable dialogCv;
    bool dialogOpened = false;
    xen::RequestStatus workerStatus = xen::RequestStatus::pending;
    std::atomic<bool> lateCompleteWon { false };

    std::thread worker ([&]
    {
        auto req = std::make_shared<xen::RequestState<SaveResult>>();
        workerStatus = xen::dispatchAndWait (coord, disp.make(), req,
            [&] (const std::shared_ptr<xen::RequestState<SaveResult>>& state,
                 const xen::ShutdownCoordinator::LifetimeToken& token)
            {
                {
                    std::lock_guard<std::mutex> lock (dialogMutex);
                    dialogCallback = [state, token, &lateCompleteWon] (bool ok, bool cancelled, std::string name)
                    {
                        if (! token->load (std::memory_order_acquire))
                        {
                            state->tryCancel();
                            return;
                        }
                        if (state->tryComplete ({ ok, cancelled, std::move (name), {} }))
                            lateCompleteWon.store (true);
                    };
                    dialogOpened = true;
                }
                dialogCv.notify_all();
            });
    });

    assert (disp.waitUntilQueued (1));
    assert (disp.runAll() == 1);
    {
        std::unique_lock<std::mutex> lock (dialogMutex);
        assert (dialogCv.wait_for (lock, std::chrono::seconds (2), [&] { return dialogOpened; }));
    }

    // Shutdown fires while native Save dialog is open: worker exits without waiting for dialog.
    coord.beginShutdown();
    worker.join();
    assert (workerStatus == xen::RequestStatus::cancelled);

    // Dialog later closes after shutdown: callback must be harmless and never win completion.
    dialogCallback (true, false, "late.wav");
    assert (! lateCompleteWon.load());
}

static void testPausedAfterWriteSingleWinner()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    std::shared_ptr<xen::RequestState<SaveResult>> sharedReq = std::make_shared<xen::RequestState<SaveResult>>();
    xen::RequestStatus workerStatus = xen::RequestStatus::pending;
    std::optional<SaveResult> taken;

    std::thread worker ([&]
    {
        workerStatus = xen::dispatchAndWait (coord, disp.make(), sharedReq,
            [] (const std::shared_ptr<xen::RequestState<SaveResult>>& state,
                const xen::ShutdownCoordinator::LifetimeToken&)
            {
                const bool firstWon = state->tryComplete ({ true, false, "saved.wav", {} });
                const bool secondWon = state->tryComplete ({ false, true, "duplicate.wav", "dup" });
                assert (firstWon);
                assert (! secondWon);
            });
        if (workerStatus == xen::RequestStatus::completed)
            taken = sharedReq->takeResult();
    });

    assert (disp.waitUntilQueued (1));
    assert (disp.runAll() == 1);
    worker.join();

    // Shutdown after completion must NOT overwrite already-completed state.
    coord.beginShutdown();
    assert (workerStatus == xen::RequestStatus::completed);
    assert (taken.has_value());
    assert (taken->ok && ! taken->cancelled && taken->name == "saved.wav");
    assert (! sharedReq->tryCancel());
}

static void testRejectedCallAsync()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    disp.reject = true;

    auto req = std::make_shared<xen::RequestState<bool>>();
    auto t0 = std::chrono::steady_clock::now();
    const auto status = xen::dispatchAndWait (coord, disp.make(), req,
        [] (const std::shared_ptr<xen::RequestState<bool>>& state,
            const xen::ShutdownCoordinator::LifetimeToken&)
        {
            state->tryComplete (true);
        });
    auto dtMs = std::chrono::duration_cast<std::chrono::milliseconds> (std::chrono::steady_clock::now() - t0).count();

    assert (status == xen::RequestStatus::cancelled);
    assert (dtMs < 200);
    assert (coord.activeCount() == 0);
}

static void testSessionSwitchAndZeroCopyUpload()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    std::string activeSession = "sess-1";
    auto copies = std::make_shared<std::atomic<int>> (0);

    auto runUpload = [&] (const std::string& session, MoveTrackedPayload&& payload, bool switchBeforeRun) -> bool
    {
        auto owned = std::make_shared<const MoveTrackedPayload> (std::move (payload));
        auto req = std::make_shared<xen::RequestState<bool>>();
        bool ok = false;
        std::thread worker ([&]
        {
            const auto st = xen::dispatchAndWait (coord, disp.make(), req,
                [&, session, owned] (const std::shared_ptr<xen::RequestState<bool>>& state,
                                     const xen::ShutdownCoordinator::LifetimeToken&)
                {
                    const bool match = (session == activeSession) && ! owned->samples.empty() && owned->samples[0] == 0.25f;
                    state->tryComplete (match);
                });
            ok = (st == xen::RequestStatus::completed) && req->takeResult().value_or (false);
        });
        assert (disp.waitUntilQueued (1));
        if (switchBeforeRun)
            activeSession = "sess-2";
        assert (disp.runAll() == 1);
        worker.join();
        return ok;
    };

    // Upload for sess-1 while session switches to sess-2 -> cleanly returns false (409), 0 payload copies.
    assert (! runUpload ("sess-1", MoveTrackedPayload (4096, copies), true));
    // Upload for sess-2 succeeds with 0 payload copies.
    assert (runUpload ("sess-2", MoveTrackedPayload (4096, copies), false));
    assert (copies->load() == 0);
}

static void testDoubleShutdown()
{
    xen::ShutdownCoordinator coord;
    ManualDispatcher disp;
    coord.beginShutdown();
    coord.beginShutdown(); // idempotent

    assert (coord.isShuttingDown());
    assert (! coord.lifetimeToken()->load (std::memory_order_acquire));

    auto req = std::make_shared<xen::RequestState<int>>();
    const auto status = xen::dispatchAndWait (coord, disp.make(), req,
        [] (const std::shared_ptr<xen::RequestState<int>>& state,
            const xen::ShutdownCoordinator::LifetimeToken&)
        {
            state->tryComplete (42);
        });
    assert (status == xen::RequestStatus::cancelled);
    assert (disp.runAll() == 0); // never even queued
}

static void test100DeterministicStartCancelCycles()
{
    for (int cycle = 0; cycle < 100; ++cycle)
    {
        xen::ShutdownCoordinator coord;
        ManualDispatcher disp;
        const int mode = cycle % 4; // 0: complete, 1: cancel before run, 2: reject, 3: race shutdown vs run
        if (mode == 2)
            disp.reject = true;

        std::atomic<int> uiCompleted { 0 };
        xen::RequestStatus workerStatus = xen::RequestStatus::pending;
        auto req = std::make_shared<xen::RequestState<int>>();

        std::thread worker ([&]
        {
            workerStatus = xen::dispatchAndWait (coord, disp.make(), req,
                [&, cycle] (const std::shared_ptr<xen::RequestState<int>>& state,
                            const xen::ShutdownCoordinator::LifetimeToken& token)
                {
                    if (! token->load (std::memory_order_acquire))
                        return;
                    if (state->tryComplete (cycle))
                        uiCompleted.fetch_add (1, std::memory_order_relaxed);
                });
        });

        if (mode == 0)
        {
            assert (disp.waitUntilQueued (1));
            disp.runAll();
            worker.join();
            assert (workerStatus == xen::RequestStatus::completed);
            assert (req->takeResult().value_or (-1) == cycle);
            assert (uiCompleted.load() == 1);
            coord.beginShutdown();
        }
        else if (mode == 1)
        {
            assert (disp.waitUntilQueued (1));
            coord.beginShutdown();
            worker.join();
            assert (workerStatus == xen::RequestStatus::cancelled);
            disp.runAll();
            assert (uiCompleted.load() == 0);
        }
        else if (mode == 2)
        {
            worker.join();
            assert (workerStatus == xen::RequestStatus::cancelled);
            assert (uiCompleted.load() == 0);
            coord.beginShutdown();
        }
        else
        {
            assert (disp.waitUntilQueued (1));
            std::thread flusher ([&] { disp.runAll(); });
            coord.beginShutdown();
            flusher.join();
            worker.join();
            // Single-winner invariant: either completed with exact value or cancelled.
            if (workerStatus == xen::RequestStatus::completed)
            {
                assert (req->takeResult().value_or (-1) == cycle);
                assert (uiCompleted.load() == 1);
            }
            else
            {
                assert (workerStatus == xen::RequestStatus::cancelled);
                assert (uiCompleted.load() == 0);
            }
        }
        assert (coord.activeCount() == 0);
    }
}

static void testServerRetriesUntilWorkerFinishes()
{
    juce::WaitableEvent handlerEntered, finishHandler;
    LocalServer server ([] (const juce::String&) -> std::optional<LocalServer::File> { return {}; });
    server.setPostHandler ([&] (LocalServer::PostRequest&&)
    {
        handlerEntered.signal();
        finishHandler.wait();
        return LocalServer::PostResponse { 200, "text/plain", "done" };
    });
    assert (server.start());

    juce::StreamingSocket client;
    assert (client.connect ("127.0.0.1", server.getPort(), 2000));
    const auto request = "POST /__xen_buffer HTTP/1.1\r\nContent-Length: 0\r\nX-Xen-Token: "
                         + server.getToken() + "\r\n\r\n";
    assert (client.write (request.toRawUTF8(), (int) request.getNumBytesAsUTF8()) == (int) request.getNumBytesAsUTF8());
    assert (handlerEntered.wait (2000));

    const bool drainedFirst = server.beginShutdown (2000, 0);
    const bool drainedSecond = server.beginShutdown (2000, 0);
    finishHandler.signal();
    assert (! drainedFirst && ! drainedSecond);
    assert (server.beginShutdown (2000, 2000));
    assert (server.beginShutdown (2000, 0));
}

static void testServerStopsSendingToSlowClient()
{
    // A real response larger than the socket can buffer, while the client
    // remains connected and leaves its receive buffer full.
    const std::string body (32 * 1024 * 1024, 'x');
    LocalServer server ([&] (const juce::String&) -> std::optional<LocalServer::File>
    {
        return LocalServer::File { body.data(), (int) body.size(), "application/octet-stream" };
    });
    assert (server.start());

    juce::StreamingSocket client;
    assert (client.connect ("127.0.0.1", server.getPort(), 2000));
    constexpr char request[] = "GET /index.html HTTP/1.1\r\n\r\n";
    assert (client.write (request, (int) sizeof (request) - 1) == (int) sizeof (request) - 1);
    assert (client.waitUntilReady (true, 2000) == 1);
    assert (server.beginShutdown (2000, 2000));
}

} // namespace

int main()
{
    testPausedBeforeRun();
    testPausedInDialog();
    testPausedAfterWriteSingleWinner();
    testRejectedCallAsync();
    testSessionSwitchAndZeroCopyUpload();
    testDoubleShutdown();
    test100DeterministicStartCancelCycles();
    testServerRetriesUntilWorkerFinishes();
    testServerStopsSendingToSlowClient();
    std::cout << "server_lifetime: all P04 tests passed\n";
    return 0;
}
