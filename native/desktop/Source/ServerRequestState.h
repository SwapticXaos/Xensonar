#pragma once

#include <atomic>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#include <utility>
#include <vector>

namespace xen
{

enum class RequestStatus
{
    pending,
    completed,
    cancelled
};

class CancelableRequest
{
public:
    virtual ~CancelableRequest() = default;
    virtual bool tryCancel() = 0;
};

/* Thread-safe one-shot request state (pending -> completed | cancelled).
   Guarantees synchronized publication of T, single-winner completion/cancellation,
   and immediate wake-up on shutdown without ever waiting on a UI callback. */
template <typename T>
class RequestState final : public CancelableRequest
{
public:
    bool tryComplete (T value)
    {
        {
            std::lock_guard<std::mutex> lock (mutex);
            if (state != RequestStatus::pending)
                return false;
            payload.emplace (std::move (value));
            state = RequestStatus::completed;
        }
        cv.notify_all();
        return true;
    }

    bool tryCancel() override
    {
        {
            std::lock_guard<std::mutex> lock (mutex);
            if (state != RequestStatus::pending)
                return false;
            state = RequestStatus::cancelled;
        }
        cv.notify_all();
        return true;
    }

    bool isPending() const
    {
        std::lock_guard<std::mutex> lock (mutex);
        return state == RequestStatus::pending;
    }

    RequestStatus status() const
    {
        std::lock_guard<std::mutex> lock (mutex);
        return state;
    }

    RequestStatus wait (const std::function<bool()>& shouldCancel = {}, int pollMs = 50)
    {
        std::unique_lock<std::mutex> lock (mutex);
        const auto step = std::chrono::milliseconds (pollMs > 0 ? pollMs : 50);
        while (state == RequestStatus::pending)
        {
            if (shouldCancel && shouldCancel())
            {
                state = RequestStatus::cancelled;
                lock.unlock();
                cv.notify_all();
                return RequestStatus::cancelled;
            }
            cv.wait_for (lock, step, [this] { return state != RequestStatus::pending; });
        }
        return state;
    }

    std::optional<T> takeResult()
    {
        std::lock_guard<std::mutex> lock (mutex);
        if (state != RequestStatus::completed || ! payload.has_value())
            return std::nullopt;
        auto out = std::move (payload);
        payload.reset();
        return out;
    }

private:
    mutable std::mutex mutex;
    std::condition_variable cv;
    RequestStatus state = RequestStatus::pending;
    std::optional<T> payload;
};

/* Independent lifetime & shutdown coordinator (P04).
   - Owns an independent alive token safe for late async callbacks to inspect.
   - Tracks active waitable requests so beginShutdown() immediately cancels and wakes
     every waiting worker without requiring any message-thread callback to run. */
class ShutdownCoordinator
{
public:
    using LifetimeToken = std::shared_ptr<const std::atomic<bool>>;

    ShutdownCoordinator()
        : aliveFlag (std::make_shared<std::atomic<bool>> (true))
    {}

    bool isShuttingDown() const noexcept
    {
        return shuttingDown.load (std::memory_order_acquire);
    }

    LifetimeToken lifetimeToken() const noexcept
    {
        return aliveFlag;
    }

    bool registerRequest (const std::shared_ptr<CancelableRequest>& req)
    {
        if (! req)
            return false;
        std::lock_guard<std::mutex> lock (mutex);
        if (shuttingDown.load (std::memory_order_acquire))
        {
            req->tryCancel();
            return false;
        }
        pruneLocked();
        active.push_back (req);
        return true;
    }

    void unregisterRequest (const CancelableRequest* req)
    {
        if (req == nullptr)
            return;
        std::lock_guard<std::mutex> lock (mutex);
        for (size_t i = 0; i < active.size();)
        {
            auto sp = active[i].lock();
            if (! sp || sp.get() == req)
            {
                active[i] = std::move (active.back());
                active.pop_back();
            }
            else
            {
                ++i;
            }
        }
    }

    /* Idempotent: marks shutdown, invalidates lifetime token, and cancels/wakes all registered requests. */
    void beginShutdown()
    {
        std::vector<std::shared_ptr<CancelableRequest>> toCancel;
        {
            std::lock_guard<std::mutex> lock (mutex);
            shuttingDown.store (true, std::memory_order_release);
            aliveFlag->store (false, std::memory_order_release);
            toCancel.reserve (active.size());
            for (auto& weak : active)
                if (auto sp = weak.lock())
                    toCancel.push_back (std::move (sp));
            active.clear();
        }
        for (auto& req : toCancel)
            req->tryCancel();
    }

    size_t activeCount() const
    {
        std::lock_guard<std::mutex> lock (mutex);
        size_t n = 0;
        for (const auto& weak : active)
            if (! weak.expired())
                ++n;
        return n;
    }

private:
    void pruneLocked()
    {
        for (size_t i = 0; i < active.size();)
        {
            if (active[i].expired())
            {
                active[i] = std::move (active.back());
                active.pop_back();
            }
            else
            {
                ++i;
            }
        }
    }

    std::atomic<bool> shuttingDown { false };
    std::shared_ptr<std::atomic<bool>> aliveFlag;
    mutable std::mutex mutex;
    std::vector<std::weak_ptr<CancelableRequest>> active;
};

using AsyncDispatcher = std::function<bool (std::function<void()>)>;

/* Dispatches an async task to the message/UI thread and waits on a RequestState<T>
   coupled to ShutdownCoordinator.
   - Rejects immediately if coordinator is already shutting down.
   - Cancels immediately if dispatcher returns false (rejected callAsync).
   - Guards late callbacks with lifetimeToken + req->isPending().
   - Always unregisters req on exit. */
template <typename T, typename Fn>
RequestStatus dispatchAndWait (ShutdownCoordinator& coordinator,
                               const AsyncDispatcher& dispatcher,
                               const std::shared_ptr<RequestState<T>>& req,
                               Fn&& uiTask,
                               const std::function<bool()>& extraCancel = {},
                               int pollMs = 50)
{
    if (! req || ! dispatcher)
        return RequestStatus::cancelled;

    if (! coordinator.registerRequest (req))
        return RequestStatus::cancelled;

    struct UnregisterGuard
    {
        ShutdownCoordinator& coord;
        const CancelableRequest* ptr;
        ~UnregisterGuard() { coord.unregisterRequest (ptr); }
    } guard { coordinator, req.get() };

    auto token = coordinator.lifetimeToken();
    auto taskHolder = std::make_shared<std::decay_t<Fn>> (std::forward<Fn> (uiTask));

    const bool queued = dispatcher ([token, req, taskHolder]
    {
        if (! token->load (std::memory_order_acquire) || ! req->isPending())
            return;
        (*taskHolder) (req, token);
    });

    if (! queued)
    {
        req->tryCancel();
        return RequestStatus::cancelled;
    }

    return req->wait ([&coordinator, &extraCancel]
    {
        return coordinator.isShuttingDown() || (extraCancel && extraCancel());
    }, pollMs);
}

} // namespace xen
