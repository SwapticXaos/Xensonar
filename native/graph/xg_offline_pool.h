#pragma once
// P14a: Process-wide bounded concurrency budget & deadlock-free work-helping scheduler for native offline DSP.
//
// Guarantees:
//  1. Shared process-wide concurrency limit (default clamp(hw, 1..8), runtime-configurable for 1/2/8 CPU testing).
//     peakConcurrent NEVER exceeds concurrencyLimit, even with simultaneous Preview + Export callers.
//  2. Zero-deadlock nested execution: threads already holding a budget slot (tSlotDepth > 0) NEVER block
//     waiting for another slot; when all worker slots are occupied (or limit == 1), subtasks and chunks run inline.
//  3. Interactive Preview priority over background Export, with anti-starvation aging (kPreviewBurstCap = 4)
//     so running exports never starve under continuous preview pan/zoom traffic.
//  4. Early generation cancellation: queued chunks/subtasks check shouldCancel before running DSP work.

#include <algorithm>
#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <exception>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#include <thread>
#include <vector>

namespace xg
{
enum class OfflinePriority : uint8_t
{
    Export  = 0,
    Preview = 1,
};

struct OfflinePoolStats
{
    size_t concurrencyLimit = 1;
    size_t peakConcurrent = 0;
    uint64_t completedTasks = 0;
    uint64_t inlineFallbacks = 0;
    uint64_t cancelledEarly = 0;
    uint64_t previewDispatches = 0;
    uint64_t exportDispatches = 0;
};

class OfflinePool
{
public:
    static constexpr size_t kMaxWorkers = 8;
    static constexpr uint32_t kPreviewBurstCap = 4;

    static OfflinePool& global()
    {
        static OfflinePool instance;
        return instance;
    }

    explicit OfflinePool (size_t initialLimit = 0)
    {
        const unsigned hw = std::thread::hardware_concurrency();
        const size_t def = std::clamp<size_t> (hw ? static_cast<size_t> (hw) : 4u, 1u, kMaxWorkers);
        limit.store (initialLimit > 0 ? std::clamp<size_t> (initialLimit, 1u, kMaxWorkers) : def,
                     std::memory_order_relaxed);
    }

    ~OfflinePool()
    {
        {
            std::lock_guard<std::mutex> lock (mu);
            stopping = true;
        }
        cv.notify_all();
        for (auto& t : workers)
            if (t.joinable()) t.join();
    }

    OfflinePool (const OfflinePool&) = delete;
    OfflinePool& operator= (const OfflinePool&) = delete;

    void setConcurrencyLimit (size_t n)
    {
        const size_t clamped = std::clamp<size_t> (n, 1u, kMaxWorkers);
        {
            std::lock_guard<std::mutex> lock (mu);
            limit.store (clamped, std::memory_order_release);
        }
        cv.notify_all();
    }

    size_t concurrencyLimit() const noexcept
    {
        return limit.load (std::memory_order_acquire);
    }

    void resetStats() noexcept
    {
        peakConcurrent.store (0, std::memory_order_relaxed);
        completedTasks.store (0, std::memory_order_relaxed);
        inlineFallbacks.store (0, std::memory_order_relaxed);
        cancelledEarly.store (0, std::memory_order_relaxed);
        previewDispatches.store (0, std::memory_order_relaxed);
        exportDispatches.store (0, std::memory_order_relaxed);
    }

    OfflinePoolStats stats() const noexcept
    {
        OfflinePoolStats s;
        s.concurrencyLimit  = limit.load (std::memory_order_acquire);
        s.peakConcurrent    = peakConcurrent.load (std::memory_order_relaxed);
        s.completedTasks    = completedTasks.load (std::memory_order_relaxed);
        s.inlineFallbacks   = inlineFallbacks.load (std::memory_order_relaxed);
        s.cancelledEarly    = cancelledEarly.load (std::memory_order_relaxed);
        s.previewDispatches = previewDispatches.load (std::memory_order_relaxed);
        s.exportDispatches  = exportDispatches.load (std::memory_order_relaxed);
        return s;
    }

    struct ScopedConcurrencyLimit
    {
        OfflinePool& pool;
        size_t previous;
        ScopedConcurrencyLimit (OfflinePool& p, size_t n) : pool (p), previous (p.concurrencyLimit())
        {
            pool.setConcurrencyLimit (n);
        }
        ~ScopedConcurrencyLimit() { pool.setConcurrencyLimit (previous); }
    };

    template <typename R>
    class Subtask
    {
    public:
        struct State
        {
            std::function<R()> fn;
            std::function<bool()> shouldCancel;
            OfflinePriority prio = OfflinePriority::Export;
            std::atomic<int> phase { 0 }; // 0 = queued, 1 = running, 2 = done
            std::optional<R> value;
            std::exception_ptr error;
            std::mutex doneMu;
            std::condition_variable doneCv;
            OfflinePool* pool = nullptr;

            void run (bool isInline)
            {
                if (isInline && pool)
                    pool->inlineFallbacks.fetch_add (1, std::memory_order_relaxed);
                try
                {
                    if (shouldCancel && shouldCancel())
                    {
                        if (pool) pool->cancelledEarly.fetch_add (1, std::memory_order_relaxed);
                    }
                    value.emplace (fn());
                }
                catch (...)
                {
                    error = std::current_exception();
                }
                if (pool) pool->completedTasks.fetch_add (1, std::memory_order_relaxed);
                {
                    std::lock_guard<std::mutex> lk (doneMu);
                    phase.store (2, std::memory_order_release);
                }
                doneCv.notify_all();
            }
        };

        Subtask() = default;
        explicit Subtask (std::shared_ptr<State> s) : state (std::move (s)) {}
        Subtask (const Subtask&) = delete;
        Subtask& operator= (const Subtask&) = delete;
        Subtask (Subtask&&) noexcept = default;
        Subtask& operator= (Subtask&& other) noexcept
        {
            if (this != &other)
            {
                waitAndDiscard();
                state = std::move (other.state);
            }
            return *this;
        }
        ~Subtask()
        {
            // Exception-safe RAII join: if an exception unwinds before get() is called,
            // cancel unstarted work or wait for an already-running worker so stack-captured
            // references in the task lambda are never destroyed while the worker runs.
            waitAndDiscard();
        }
        bool valid() const noexcept { return state != nullptr; }

        R get()
        {
            if (! state) return R {};
            auto st = std::move (state);
            int expected = 0;
            if (st->phase.compare_exchange_strong (expected, 1, std::memory_order_acq_rel))
            {
                // Pool had no spare worker yet: execute inline under a budget slot (re-entrant if nested).
                SlotGuard g (*st->pool, st->prio);
                st->run (true);
            }
            else
            {
                std::unique_lock<std::mutex> lk (st->doneMu);
                st->doneCv.wait (lk, [&] { return st->phase.load (std::memory_order_acquire) == 2; });
            }
            if (st->error) std::rethrow_exception (st->error);
            return std::move (*st->value);
        }

    private:
        void waitAndDiscard() noexcept
        {
            if (! state) return;
            auto st = std::move (state);
            int expected = 0;
            if (st->phase.compare_exchange_strong (expected, 2, std::memory_order_acq_rel))
                return; // claimed before any worker started it
            std::unique_lock<std::mutex> lk (st->doneMu);
            st->doneCv.wait (lk, [&] { return st->phase.load (std::memory_order_acquire) == 2; });
        }

        std::shared_ptr<State> state;
    };

    template <typename R, typename Fn>
    Subtask<R> submitSubtask (OfflinePriority prio, Fn&& fn, std::function<bool()> shouldCancel = {})
    {
        auto st = std::make_shared<typename Subtask<R>::State>();
        st->fn = std::forward<Fn> (fn);
        st->shouldCancel = std::move (shouldCancel);
        st->prio = prio;
        st->pool = this;

        const size_t cap = limit.load (std::memory_order_acquire);
        if (cap <= 1)
            return Subtask<R> (std::move (st)); // caller executes inline on get()

        // Never invoke caller's shouldCancel after phase != 0 (avoids dangling refs after get() returns).
        auto runner = [st] ()
        {
            int expected = 0;
            if (st->phase.compare_exchange_strong (expected, 1, std::memory_order_acq_rel))
                st->run (false);
        };
        auto isStale = [st] () -> bool
        {
            return st->phase.load (std::memory_order_acquire) != 0;
        };
        enqueueTask (prio, std::move (runner), std::move (isStale));
        return Subtask<R> (std::move (st));
    }

    // Executes fn(i) for i in [0, count) within the process-wide concurrency budget.
    // Caller always participates in work-helping so nested parallelFor calls can never deadlock.
    void parallelFor (int count, OfflinePriority prio,
                      const std::function<void (int)>& fn,
                      const std::function<bool()>& shouldCancel = {})
    {
        if (count <= 0) return;
        const size_t cap = limit.load (std::memory_order_acquire);
        if (count == 1 || cap <= 1)
        {
            for (int i = 0; i < count; ++i)
            {
                if (shouldCancel && shouldCancel())
                {
                    cancelledEarly.fetch_add (1, std::memory_order_relaxed);
                    break;
                }
                SlotGuard g (*this, prio);
                fn (i);
                completedTasks.fetch_add (1, std::memory_order_relaxed);
                if (count > 1)
                    inlineFallbacks.fetch_add (1, std::memory_order_relaxed);
            }
            return;
        }

        struct Group
        {
            int total = 0;
            const std::function<void (int)>* fnPtr = nullptr;
            const std::function<bool()>* cancelPtr = nullptr;
            std::atomic<int> nextIdx { 0 };
            std::atomic<int> remaining { 0 };
            std::atomic<bool> failed { false };
            std::mutex errMu;
            std::exception_ptr err;
            std::mutex doneMu;
            std::condition_variable doneCv;
        };

        auto grp = std::make_shared<Group>();
        grp->total = count;
        grp->fnPtr = &fn;
        grp->cancelPtr = &shouldCancel;
        grp->remaining.store (count, std::memory_order_relaxed);

        auto runOne = [this, grp] (bool isCaller) -> bool
        {
            const int idx = grp->nextIdx.fetch_add (1, std::memory_order_acq_rel);
            if (idx >= grp->total) return false;
            try
            {
                const auto& cancelFn = *grp->cancelPtr;
                if (grp->failed.load (std::memory_order_acquire) || (cancelFn && cancelFn()))
                {
                    cancelledEarly.fetch_add (1, std::memory_order_relaxed);
                }
                else
                {
                    if (isCaller && idx > 0)
                        inlineFallbacks.fetch_add (1, std::memory_order_relaxed);
                    (*grp->fnPtr) (idx);
                    completedTasks.fetch_add (1, std::memory_order_relaxed);
                }
            }
            catch (...)
            {
                std::lock_guard<std::mutex> lk (grp->errMu);
                if (! grp->err) grp->err = std::current_exception();
                grp->failed.store (true, std::memory_order_release);
            }
            if (grp->remaining.fetch_sub (1, std::memory_order_acq_rel) == 1)
            {
                std::lock_guard<std::mutex> lk (grp->doneMu);
                grp->doneCv.notify_all();
            }
            return true;
        };

        // Enqueue helper notifications (at most min(count - 1, cap - 1) workers needed).
        // Stale check only touches grp (shared_ptr) so queued lambdas never dereference fn/shouldCancel after return.
        const size_t helpers = std::min<size_t> (static_cast<size_t> (count - 1), cap - 1);
        for (size_t h = 0; h < helpers; ++h)
        {
            auto isStale = [grp] () -> bool
            {
                return grp->nextIdx.load (std::memory_order_acquire) >= grp->total;
            };
            enqueueTask (prio, [this, grp, runOne, prio] ()
            {
                while (runOne (false))
                {
                    // Let waiting Preview work preempt background Export between chunks.
                    if (prio == OfflinePriority::Export
                        && waitingPreviewCount.load (std::memory_order_acquire) > 0
                        && grp->nextIdx.load (std::memory_order_acquire) < grp->total)
                    {
                        auto stale = [grp] () -> bool
                        {
                            return grp->nextIdx.load (std::memory_order_acquire) >= grp->total;
                        };
                        enqueueTask (prio, [runOne] ()
                        {
                            while (runOne (false)) {}
                        }, std::move (stale));
                        break;
                    }
                }
            }, std::move (isStale));
        }

        // Calling thread executes chunks inline under the global concurrency budget.
        // If already nested (tSlotDepth > 0), SlotGuard is a no-op so nested calls never block.
        for (;;)
        {
            if (grp->nextIdx.load (std::memory_order_acquire) >= grp->total) break;
            SlotGuard g (*this, prio);
            if (! runOne (true)) break;
        }

        // Wait for any already-running helper worker to finish its in-flight chunk.
        if (grp->remaining.load (std::memory_order_acquire) > 0)
        {
            std::unique_lock<std::mutex> lk (grp->doneMu);
            grp->doneCv.wait (lk, [&] { return grp->remaining.load (std::memory_order_acquire) == 0; });
        }

        if (grp->err) std::rethrow_exception (grp->err);
    }

private:
    struct QueuedTask
    {
        std::function<void()> fn;
        std::function<bool()> isStale;
        OfflinePriority prio = OfflinePriority::Export;
    };

    static int& threadSlotDepth (const OfflinePool* pool)
    {
        struct SlotState
        {
            const OfflinePool* owner = nullptr;
            int depth = 0;
        };
        // Fast single-slot cache handles the common global() pool plus isolated unit-test pools cleanly.
        thread_local std::vector<SlotState> states;
        for (auto& s : states)
            if (s.owner == pool) return s.depth;
        states.push_back (SlotState { pool, 0 });
        return states.back().depth;
    }

    void recordPeakLocked (size_t cur) noexcept
    {
        size_t prev = peakConcurrent.load (std::memory_order_relaxed);
        while (cur > prev && ! peakConcurrent.compare_exchange_weak (prev, cur, std::memory_order_relaxed)) {}
    }

    struct SlotGuard
    {
        OfflinePool& pool;
        bool acquired = false;

        SlotGuard (OfflinePool& p, OfflinePriority prio) : pool (p)
        {
            int& depth = threadSlotDepth (&pool);
            if (depth == 0)
            {
                pool.acquireExternalSlot (prio);
                acquired = true;
            }
            ++depth;
        }

        ~SlotGuard()
        {
            int& depth = threadSlotDepth (&pool);
            --depth;
            if (acquired)
                pool.releaseSlot();
        }
    };

    bool shouldGrantPreviewLocked (bool hasPreview, bool hasExport) noexcept
    {
        if (hasPreview && hasExport)
        {
            if (consecutivePreviewPicks >= kPreviewBurstCap)
            {
                consecutivePreviewPicks = 0;
                return false;
            }
            ++consecutivePreviewPicks;
            return true;
        }
        if (hasPreview)
        {
            ++consecutivePreviewPicks;
            return true;
        }
        consecutivePreviewPicks = 0;
        return false;
    }

    void pruneStalePreviewLocked()
    {
        while (! previewQueue.empty() && previewQueue.front().isStale && previewQueue.front().isStale())
        {
            previewQueue.pop_front();
            waitingPreviewCount.fetch_sub (1, std::memory_order_release);
        }
    }

    void acquireExternalSlot (OfflinePriority prio)
    {
        std::unique_lock<std::mutex> lock (mu);
        if (prio == OfflinePriority::Preview)
        {
            ++waitingPreviewExternal;
            waitingPreviewCount.fetch_add (1, std::memory_order_release);
        }
        else
        {
            ++waitingExportExternal;
        }

        cv.wait (lock, [&]
        {
            const size_t cap = limit.load (std::memory_order_acquire);
            if (activeSlots >= cap) return false;
            if (prio == OfflinePriority::Export)
            {
                pruneStalePreviewLocked();
                // Only yield to queued preview tasks if workers exist to drain them
                // (avoids deadlock if setConcurrencyLimit(1) raced with submitSubtask).
                const bool queuedPreviewCanRun = ! previewQueue.empty() && ! workers.empty();
                const bool previewWaiting = (waitingPreviewExternal > 0 || queuedPreviewCanRun);
                if (previewWaiting && consecutivePreviewPicks < kPreviewBurstCap)
                    return false;
            }
            return true;
        });

        if (prio == OfflinePriority::Preview)
        {
            --waitingPreviewExternal;
            waitingPreviewCount.fetch_sub (1, std::memory_order_release);
            ++consecutivePreviewPicks;
            previewDispatches.fetch_add (1, std::memory_order_relaxed);
        }
        else
        {
            --waitingExportExternal;
            consecutivePreviewPicks = 0;
            exportDispatches.fetch_add (1, std::memory_order_relaxed);
        }
        ++activeSlots;
        recordPeakLocked (activeSlots);
    }

    void releaseSlot()
    {
        {
            std::lock_guard<std::mutex> lock (mu);
            if (activeSlots > 0) --activeSlots;
        }
        cv.notify_all();
    }

    void ensureWorkersLocked (size_t targetWorkers)
    {
        while (workers.size() < targetWorkers)
        {
            workers.emplace_back ([this] { workerLoop(); });
        }
    }

    void enqueueTask (OfflinePriority prio, std::function<void()> fn, std::function<bool()> isStale)
    {
        std::lock_guard<std::mutex> lock (mu);
        if (stopping) return;
        const size_t cap = limit.load (std::memory_order_acquire);
        if (cap <= 1) return; // caller will claim & run inline on get()
        ensureWorkersLocked (cap);
        QueuedTask qt { std::move (fn), std::move (isStale), prio };
        if (prio == OfflinePriority::Preview)
        {
            previewQueue.push_back (std::move (qt));
            waitingPreviewCount.fetch_add (1, std::memory_order_release);
        }
        else
        {
            exportQueue.push_back (std::move (qt));
        }
        cv.notify_all();
    }

    void workerLoop()
    {
        for (;;)
        {
            QueuedTask task;
            {
                std::unique_lock<std::mutex> lock (mu);
                cv.wait (lock, [&]
                {
                    if (stopping) return true;
                    const size_t cap = limit.load (std::memory_order_acquire);
                    if (activeSlots >= cap) return false;
                    pruneStalePreviewLocked();
                    if (previewQueue.empty() && exportQueue.empty()) return false;
                    // If only exportQueue has work, yield to any waiting external Preview caller
                    // unless anti-starvation cap has been reached.
                    if (previewQueue.empty() && waitingPreviewExternal > 0
                        && consecutivePreviewPicks < kPreviewBurstCap)
                        return false;
                    return true;
                });
                if (stopping) return;

                // Prune stale entries at queue heads before updating burst counters or dispatch metrics.
                pruneStalePreviewLocked();
                while (! exportQueue.empty() && exportQueue.front().isStale && exportQueue.front().isStale())
                    exportQueue.pop_front();
                if (previewQueue.empty() && exportQueue.empty())
                {
                    cv.notify_all();
                    continue;
                }

                const bool hasPreview = ! previewQueue.empty();
                const bool hasExport  = ! exportQueue.empty();
                const bool pickPreview = shouldGrantPreviewLocked (hasPreview, hasExport);

                if (pickPreview)
                {
                    task = std::move (previewQueue.front());
                    previewQueue.pop_front();
                    waitingPreviewCount.fetch_sub (1, std::memory_order_release);
                    previewDispatches.fetch_add (1, std::memory_order_relaxed);
                }
                else
                {
                    task = std::move (exportQueue.front());
                    exportQueue.pop_front();
                    exportDispatches.fetch_add (1, std::memory_order_relaxed);
                }

                ++activeSlots;
                recordPeakLocked (activeSlots);
            }

            int& depth = threadSlotDepth (this);
            ++depth;
            try
            {
                task.fn();
            }
            catch (...) {}
            --depth;
            releaseSlot();
        }
    }

    std::atomic<size_t> limit { 4 };
    std::atomic<size_t> peakConcurrent { 0 };
    std::atomic<uint64_t> completedTasks { 0 };
    std::atomic<uint64_t> inlineFallbacks { 0 };
    std::atomic<uint64_t> cancelledEarly { 0 };
    std::atomic<uint64_t> previewDispatches { 0 };
    std::atomic<uint64_t> exportDispatches { 0 };
    std::atomic<size_t> waitingPreviewCount { 0 };

    std::mutex mu;
    std::condition_variable cv;
    bool stopping = false;
    size_t activeSlots = 0;
    size_t waitingPreviewExternal = 0;
    size_t waitingExportExternal = 0;
    uint32_t consecutivePreviewPicks = 0;
    std::deque<QueuedTask> previewQueue;
    std::deque<QueuedTask> exportQueue;
    std::vector<std::thread> workers;
};
} // namespace xg
