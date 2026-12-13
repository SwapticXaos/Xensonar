#pragma once

#include "ServerRequestState.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <functional>
#include <limits>
#include <map>
#include <memory>
#include <string>
#include <thread>
#include <utility>
#include <vector>

namespace xen
{

/* P05a: Stable slot lookup by UID (never relies on slots.back()). */
template <typename SlotContainer>
inline auto findSlotByUid (SlotContainer& slots, int uid) -> decltype (slots.begin())
{
    return std::find_if (slots.begin(), slots.end(), [uid] (const auto& s) { return s.uid == uid; });
}

/* P05b: Message-Thread-only owning registry for offline plug-in instances.
   A plug-in instance is created on the owner (Message) thread, adopted here,
   borrowed exclusively by one DSP worker during processBlock, and always has
   releaseResources() + destructor executed exactly once on the owner thread. */
template <typename TPlugin>
class OfflinePluginOwner
{
public:
    explicit OfflinePluginOwner (std::thread::id ownerId = std::this_thread::get_id())
        : ownerThreadId (ownerId)
    {}

    uint64_t adoptOnOwnerThread (std::unique_ptr<TPlugin> instance)
    {
        if (! instance)
            return 0;
        const uint64_t id = ++nextId;
        instances.emplace (id, std::move (instance));
        return id;
    }

    bool releaseAndDestroyOnOwnerThread (uint64_t id)
    {
        if (id == 0)
            return false;
        auto it = instances.find (id);
        if (it == instances.end())
            return false;
        auto owned = std::move (it->second);
        instances.erase (it);
        if (owned)
        {
            owned->releaseResources();
            owned.reset();
        }
        return true;
    }

    size_t releaseAllOnOwnerThread()
    {
        size_t released = 0;
        auto local = std::move (instances);
        instances.clear();
        for (auto& kv : local)
        {
            if (kv.second)
            {
                kv.second->releaseResources();
                kv.second.reset();
                ++released;
            }
        }
        return released;
    }

    size_t activeCountOnOwnerThread() const noexcept { return instances.size(); }
    std::thread::id getOwnerThreadId() const noexcept { return ownerThreadId; }

private:
    std::thread::id ownerThreadId;
    uint64_t nextId = 0;
    std::map<uint64_t, std::unique_ptr<TPlugin>> instances;
};

/* P05b: Generic prepared offline handle passed from Message Thread to DSP worker.
   `instance` is a non-owning exclusive borrow while `renderId` lives in OfflinePluginOwner. */
template <typename TPlugin, typename TMeta>
struct PreparedOfflinePlugin
{
    uint64_t renderId = 0;
    TPlugin* instance = nullptr;
    TMeta meta {};
    std::string error;
};

/* P05b: Runs Prepare (owner thread) -> Borrowed Render (worker thread) -> Single Release (owner thread).
   Guarantees:
   - Plug-in instance never leaves the owner thread's ownership.
   - Late cancellation, rejected dispatch, or mid-render abort never leaks or destroys on worker thread.
   - releaseResources() and destructor execute at most once per created instance, always on owner thread. */
template <typename TPlugin, typename TMeta, typename PrepareFn, typename RenderFn>
bool runOfflinePluginLifecycle (ShutdownCoordinator& coordinator,
                                const AsyncDispatcher& dispatcher,
                                OfflinePluginOwner<TPlugin>& owner,
                                PrepareFn&& prepareOnOwnerThread,
                                RenderFn&& renderOnWorkerThread,
                                const std::function<bool()>& shouldCancel,
                                std::string& errorOut)
{
    using Handle = PreparedOfflinePlugin<TPlugin, TMeta>;
    auto prepState = std::make_shared<RequestState<Handle>>();
    auto prepareFn = std::make_shared<std::decay_t<PrepareFn>> (std::forward<PrepareFn> (prepareOnOwnerThread));

    const auto prepStatus = dispatchAndWait (
        coordinator, dispatcher, prepState,
        [&owner, prepareFn] (const std::shared_ptr<RequestState<Handle>>& state,
                             const ShutdownCoordinator::LifetimeToken& token)
        {
            if (! token->load (std::memory_order_acquire) || ! state->isPending())
                return;

            std::unique_ptr<TPlugin> created;
            TMeta meta {};
            std::string err;
            bool prepared = false;
            const bool ok = (*prepareFn) (created, meta, err, prepared,
                                          [&state, &token]
                                          {
                                              return ! token->load (std::memory_order_acquire) || ! state->isPending();
                                          });

            if (! ok || ! created)
            {
                if (created)
                {
                    if (prepared)
                        created->releaseResources();
                    created.reset();
                }
                Handle fail;
                fail.error = err.empty() ? std::string ("Plug-in preparation failed.") : std::move (err);
                state->tryComplete (std::move (fail));
                return;
            }

            if (! token->load (std::memory_order_acquire) || ! state->isPending())
            {
                if (prepared)
                    created->releaseResources();
                created.reset();
                state->tryCancel();
                return;
            }

            TPlugin* rawPtr = created.get();
            const uint64_t renderId = owner.adoptOnOwnerThread (std::move (created));
            Handle ready;
            ready.renderId = renderId;
            ready.instance = rawPtr;
            ready.meta = std::move (meta);
            if (! state->tryComplete (std::move (ready)))
            {
                // Worker cancelled concurrently before tryComplete won: clean up immediately on owner thread.
                owner.releaseAndDestroyOnOwnerThread (renderId);
            }
        },
        shouldCancel);

    auto releaseOnOwner = [&coordinator, &dispatcher, &owner] (uint64_t renderId)
    {
        if (renderId == 0)
            return;
        auto token = coordinator.lifetimeToken();
        auto cleanupState = std::make_shared<RequestState<bool>>();
        const bool queued = dispatcher ([&owner, renderId, token, cleanupState]
        {
            if (token->load (std::memory_order_acquire))
                owner.releaseAndDestroyOnOwnerThread (renderId);
            cleanupState->tryComplete (true);
        });
        if (! queued)
        {
            // Message thread already stopping; ~AudioEngine() calls owner.releaseAllOnOwnerThread()
            // on the Message Thread after Phase-1 server shutdown has drained all workers.
            cleanupState->tryCancel();
            return;
        }
        // Wait for cleanup unless shutdown is in progress (in which case ~AudioEngine cleans up on MT).
        cleanupState->wait ([&coordinator] { return coordinator.isShuttingDown(); }, 25);
    };

    if (prepStatus != RequestStatus::completed)
    {
        errorOut = "cancelled";
        return false;
    }

    auto taken = prepState->takeResult();
    if (! taken.has_value())
    {
        errorOut = "cancelled";
        return false;
    }

    Handle handle = std::move (*taken);
    if (handle.renderId == 0 || handle.instance == nullptr)
    {
        errorOut = handle.error.empty() ? std::string ("Plug-in preparation failed.") : handle.error;
        return false;
    }

    struct ReleaseGuard
    {
        decltype (releaseOnOwner)& fn;
        uint64_t id;
        ~ReleaseGuard() { fn (id); }
    } guard { releaseOnOwner, handle.renderId };

    if (coordinator.isShuttingDown() || (shouldCancel && shouldCancel()))
    {
        errorOut = "cancelled";
        return false;
    }

    return renderOnWorkerThread (*handle.instance, handle.meta, errorOut);
}

/* P05c: Negotiated main bus layout (1->1, 1->2, 2->1, 2->2) and explicit channel mapping. */
struct BusLayoutPlan
{
    bool valid = false;
    int mainInCh = 0;
    int mainOutCh = 0;
    int totalBufCh = 0;
    std::array<int, 2> mainInOffset { -1, -1 };
    std::array<int, 2> mainOutOffset { -1, -1 };
    std::string error;
};

inline std::array<std::pair<int, int>, 4> preferredMainBusLayouts (int inputCh) noexcept
{
    if (inputCh <= 1)
        return { std::pair<int, int> { 1, 1 }, { 1, 2 }, { 2, 2 }, { 2, 1 } };
    return { std::pair<int, int> { 2, 2 }, { 2, 1 }, { 1, 2 }, { 1, 1 } };
}

/* P05c: Documented mono/stereo mapping into the negotiated main input bus.
   Every channel of the block buffer (including all auxiliary/sidechain buses) is zero-cleared first.
   - 1->1: copy mono into mainIn[0]
   - 1->2: mono-to-stereo dual-mono copy into mainIn[0] and mainIn[1]
   - 2->1: equal-average mono downmix 0.5*(L+R) into mainIn[0]
   - 2->2: stereo direct copy into mainIn[0] and mainIn[1] */
inline void prepareOfflineBlockInput (float* const* blockChannels,
                                      int totalBufCh,
                                      int blockSamples,
                                      const BusLayoutPlan& plan,
                                      const std::vector<std::vector<float>>& inputChannels,
                                      int64_t pos,
                                      int64_t inLen)
{
    for (int ch = 0; ch < totalBufCh; ++ch)
        std::memset (blockChannels[ch], 0, (size_t) blockSamples * sizeof (float));

    if (pos >= inLen || ! plan.valid)
        return;

    const int copyN = (int) std::min<int64_t> (blockSamples, inLen - pos);
    if (copyN <= 0)
        return;

    const int numIn = (int) std::min<size_t> (2, inputChannels.size());
    const float* src0 = inputChannels[0].data() + pos;
    const float* src1 = (numIn >= 2) ? (inputChannels[1].data() + pos) : src0;

    if (plan.mainInCh == 1)
    {
        float* dst0 = blockChannels[plan.mainInOffset[0]];
        if (numIn == 1)
        {
            std::memcpy (dst0, src0, (size_t) copyN * sizeof (float));
        }
        else
        {
            for (int i = 0; i < copyN; ++i)
                dst0[i] = 0.5f * (src0[i] + src1[i]);
        }
    }
    else if (plan.mainInCh == 2)
    {
        float* dst0 = blockChannels[plan.mainInOffset[0]];
        float* dst1 = blockChannels[plan.mainInOffset[1]];
        std::memcpy (dst0, src0, (size_t) copyN * sizeof (float));
        std::memcpy (dst1, src1, (size_t) copyN * sizeof (float));
    }
}

/* P05c: Documented extraction from the negotiated main output bus only (auxiliary outputs ignored).
   - output 1ch, mainOut 1ch: mainOut[0] -> out[0]
   - output 1ch, mainOut 2ch: equal-average mono downmix 0.5*(mainOut[0] + mainOut[1]) -> out[0]
   - output 2ch, mainOut 1ch: mono-to-stereo copy mainOut[0] -> out[0] & out[1]
   - output 2ch, mainOut 2ch: stereo direct mainOut[0] -> out[0], mainOut[1] -> out[1] */
inline void extractOfflineBlockOutput (const float* const* blockChannels,
                                       int blockSamples,
                                       const BusLayoutPlan& plan,
                                       std::vector<std::vector<float>>& outputChannels,
                                       int64_t pos,
                                       int64_t latency,
                                       int64_t outLen)
{
    if (! plan.valid || outputChannels.empty())
        return;

    const int outCh = (int) outputChannels.size();
    const float* out0 = blockChannels[plan.mainOutOffset[0]];
    const float* out1 = (plan.mainOutCh >= 2) ? blockChannels[plan.mainOutOffset[1]] : out0;

    for (int i = 0; i < blockSamples; ++i)
    {
        const int64_t outIdx = pos + (int64_t) i - latency;
        if (outIdx < 0 || outIdx >= outLen)
            continue;
        if (outCh == 1)
        {
            const float v = (plan.mainOutCh >= 2) ? (0.5f * (out0[i] + out1[i])) : out0[i];
            outputChannels[0][(size_t) outIdx] = std::isfinite (v) ? v : 0.0f;
        }
        else
        {
            const float l = out0[i];
            const float r = out1[i];
            outputChannels[0][(size_t) outIdx] = std::isfinite (l) ? l : 0.0f;
            outputChannels[1][(size_t) outIdx] = std::isfinite (r) ? r : 0.0f;
        }
    }
}

/* P05c: Checked 64-bit frame/latency/tail/byte-budget calculation before any allocation or int cast. */
struct OfflineRenderGeometry
{
    bool ok = false;
    std::string error;
    int numCh = 0;
    int64_t inLen = 0;
    int64_t tailFrames = 0;
    int64_t latency = 0;
    int64_t outLen = 0;
    int64_t totalRun = 0;
    uint64_t outBytes = 0;
};

inline OfflineRenderGeometry computeOfflineRenderGeometry (size_t numChannels,
                                                           size_t inputFrames,
                                                           double sampleRate,
                                                           double requestedTailSec,
                                                           double pluginTailSec,
                                                           int64_t pluginLatencySamples,
                                                           uint64_t maxBudgetBytes = 512ULL * 1024ULL * 1024ULL)
{
    OfflineRenderGeometry g;
    if (numChannels < 1 || numChannels > 2 || inputFrames == 0
        || ! std::isfinite (sampleRate) || sampleRate < 8000.0 || sampleRate > 384000.0)
    {
        g.error = "Invalid input audio for offline plug-in render.";
        return g;
    }

    if (inputFrames > (size_t) std::numeric_limits<int>::max())
    {
        g.error = "Offline plug-in render input length exceeds 32-bit frame limit.";
        return g;
    }

    double tailSec = 0.0;
    if (std::isfinite (requestedTailSec) && requestedTailSec > 0.0)
        tailSec = std::min (60.0, requestedTailSec);
    else if (requestedTailSec < 0.0)
    {
        if (std::isfinite (pluginTailSec) && pluginTailSec > 0.0)
            tailSec = std::min (30.0, pluginTailSec);
        else if (std::isinf (pluginTailSec))
            tailSec = 4.0;
    }

    const int64_t inLen64 = (int64_t) inputFrames;
    const int64_t tailFrames64 = (int64_t) std::ceil (tailSec * sampleRate);
    const int64_t maxLatency64 = (int64_t) std::llround (sampleRate * 4.0);
    const int64_t latency64 = std::min<int64_t> (std::max<int64_t> (0, pluginLatencySamples), maxLatency64);

    constexpr int64_t kMaxInt = std::numeric_limits<int>::max();
    if (tailFrames64 < 0 || inLen64 > kMaxInt - tailFrames64)
    {
        g.error = "Offline plug-in render output length overflow.";
        return g;
    }
    const int64_t outLen64 = inLen64 + tailFrames64;
    if (latency64 < 0 || outLen64 > kMaxInt - latency64)
    {
        g.error = "Offline plug-in render total frame count overflow.";
        return g;
    }
    const int64_t totalRun64 = outLen64 + latency64;

    const uint64_t bytesPerFrame = (uint64_t) numChannels * sizeof (float);
    if ((uint64_t) outLen64 > maxBudgetBytes / bytesPerFrame)
    {
        g.error = "Offline plug-in render output exceeds memory budget.";
        return g;
    }

    g.ok = true;
    g.numCh = (int) numChannels;
    g.inLen = inLen64;
    g.tailFrames = tailFrames64;
    g.latency = latency64;
    g.outLen = outLen64;
    g.totalRun = totalRun64;
    g.outBytes = (uint64_t) outLen64 * bytesPerFrame;
    return g;
}

} // namespace xen
