#pragma once
/* Cooperative session-bound cancellation registry for native spectrogram jobs (P08c).
   Header-only and JUCE-free so both Main.cpp and standalone C++20/ASan/TSan tests share the exact code. */
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <deque>
#include <memory>
#include <mutex>
#include <string>
#include <unordered_map>
#include <unordered_set>

namespace xen
{
class SpectrogramJobRegistry
{
public:
    static constexpr size_t kMaxEarlyCancelsPerSession = 64;

    struct JobHandle
    {
        SpectrogramJobRegistry* registry = nullptr;
        std::string session;
        std::string jobId;
        std::shared_ptr<std::atomic<bool>> token;

        JobHandle() = default;
        JobHandle (SpectrogramJobRegistry* r, std::string s, std::string id, std::shared_ptr<std::atomic<bool>> tok)
            : registry (r), session (std::move (s)), jobId (std::move (id)), token (std::move (tok)) {}
        JobHandle (const JobHandle&) = delete;
        JobHandle& operator= (const JobHandle&) = delete;
        JobHandle (JobHandle&& o) noexcept
            : registry (o.registry), session (std::move (o.session)), jobId (std::move (o.jobId)), token (std::move (o.token))
        {
            o.registry = nullptr;
        }
        JobHandle& operator= (JobHandle&& o) noexcept
        {
            if (this != &o)
            {
                release();
                registry = o.registry;
                session = std::move (o.session);
                jobId = std::move (o.jobId);
                token = std::move (o.token);
                o.registry = nullptr;
            }
            return *this;
        }
        ~JobHandle() { release(); }

        bool isCancelled() const noexcept
        {
            return token && token->load (std::memory_order_acquire);
        }

        void release()
        {
            if (registry != nullptr)
            {
                registry->finish (session, jobId, token);
                registry = nullptr;
            }
        }
    };

    JobHandle begin (const std::string& session, const std::string& jobId)
    {
        auto tok = std::make_shared<std::atomic<bool>> (false);
        std::lock_guard<std::mutex> g (mu);
        if (allCancelled)
        {
            tok->store (true, std::memory_order_release);
            return JobHandle (nullptr, session, jobId, std::move (tok));
        }
        if (jobId.empty())
            return JobHandle (nullptr, session, jobId, std::move (tok));

        auto& st = sessions[session];
        if (auto it = st.earlyCancelSet.find (jobId); it != st.earlyCancelSet.end())
        {
            st.earlyCancelSet.erase (it);
            tok->store (true, std::memory_order_release);
            ++totalCancelled;
            return JobHandle (nullptr, session, jobId, std::move (tok));
        }
        // If an identical jobId was somehow still active in the same session, cancel the older one first.
        if (auto prev = st.active.find (jobId); prev != st.active.end())
        {
            prev->second->store (true, std::memory_order_release);
            ++totalCancelled;
        }
        st.active[jobId] = tok;
        ++activeJobs;
        return JobHandle (this, session, jobId, std::move (tok));
    }

    // Returns true if an active job was cancelled immediately; otherwise stores a bounded early-cancel tombstone.
    bool cancel (const std::string& session, const std::string& jobId)
    {
        if (jobId.empty()) return false;
        std::lock_guard<std::mutex> g (mu);
        auto& st = sessions[session];
        if (auto it = st.active.find (jobId); it != st.active.end())
        {
            const bool already = it->second->exchange (true, std::memory_order_acq_rel);
            if (! already) ++totalCancelled;
            return true;
        }
        if (st.earlyCancelSet.insert (jobId).second)
        {
            st.earlyCancelOrder.push_back (jobId);
            while (st.earlyCancelOrder.size() > kMaxEarlyCancelsPerSession)
            {
                const auto oldest = st.earlyCancelOrder.front();
                st.earlyCancelOrder.pop_front();
                st.earlyCancelSet.erase (oldest);
            }
        }
        return false;
    }

    size_t cancelSession (const std::string& session)
    {
        std::lock_guard<std::mutex> g (mu);
        auto sit = sessions.find (session);
        if (sit == sessions.end()) return 0;
        size_t n = 0;
        for (auto& [id, tok] : sit->second.active)
        {
            if (! tok->exchange (true, std::memory_order_acq_rel))
            {
                ++totalCancelled;
                ++n;
            }
        }
        return n;
    }

    size_t cancelAll()
    {
        std::lock_guard<std::mutex> g (mu);
        allCancelled = true;
        size_t n = 0;
        for (auto& [sname, st] : sessions)
        {
            for (auto& [id, tok] : st.active)
            {
                if (! tok->exchange (true, std::memory_order_acq_rel))
                {
                    ++totalCancelled;
                    ++n;
                }
            }
        }
        return n;
    }

    size_t activeCount() const
    {
        std::lock_guard<std::mutex> g (mu);
        return activeJobs;
    }

    uint64_t cancelledCount() const
    {
        std::lock_guard<std::mutex> g (mu);
        return totalCancelled;
    }

private:
    struct SessionState
    {
        std::unordered_map<std::string, std::shared_ptr<std::atomic<bool>>> active;
        std::unordered_set<std::string> earlyCancelSet;
        std::deque<std::string> earlyCancelOrder;
    };

    void finish (const std::string& session, const std::string& jobId, const std::shared_ptr<std::atomic<bool>>& tok)
    {
        std::lock_guard<std::mutex> g (mu);
        auto sit = sessions.find (session);
        if (sit == sessions.end()) return;
        auto it = sit->second.active.find (jobId);
        if (it != sit->second.active.end() && it->second == tok)
        {
            sit->second.active.erase (it);
            if (activeJobs > 0) --activeJobs;
        }
        if (sit->second.active.empty() && sit->second.earlyCancelSet.empty())
            sessions.erase (sit);
    }

    mutable std::mutex mu;
    std::unordered_map<std::string, SessionState> sessions;
    size_t activeJobs = 0;
    uint64_t totalCancelled = 0;
    bool allCancelled = false;
};
} // namespace xen
