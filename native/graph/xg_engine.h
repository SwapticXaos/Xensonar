#pragma once
/* The command layer between the JS AudioContext shim and the graph.

   Message thread: post() parses a JSON batch of commands, builds everything that allocates (nodes, PeriodicWave
   tables, convolver kernels, buffer copies) and queues the batch. Audio thread: render() applies the queued
   batches between quanta and renders. Spent batches and removed nodes travel back and are freed by collect()
   on the message thread, so the audio thread never frees memory it did not allocate.

   Protocol (each command a JSON array, a batch an array of commands):
     ["create", id, type, {options}]           ["release", id]  (node, buffer or wave)
     ["connect", src, dst, out, in]            ["connectParam", src, dst, "param", out]
     ["disconnect", src, dst|-1, out|-1, in|-1]   ["disconnectParam", src, dst, "param", out|-1]
     ["param", node, "name", method, ...args]  methods: set v | setValueAtTime v t | linearRamp v t initial callTime |
                                               expRamp v t initial callTime | setTarget v t tc [scheduled] | setValueCurve [..] t d |
                                               cancel t | cancelAndHold t | rate "a-rate"|"k-rate"
     ["prop", node, "name", value]             ["start", node, when, offset|null, duration|null]   ["stop", node, when]
     ["wave", id, [real], [imag], disableNormalization]
     ["buffer", id, sampleRate, length, [[ch0], [ch1], ...]]   (or data via uploadBuffer)
     ["analyse", node]                         ["close"]
     ["module", "code"]                        evaluated in the context's AudioWorkletGlobalScope (xg_script.h)
     ["stamp", frame, wallMs]                  first in a live batch: the frame the page saw as currentTime when it sent
                                               the batch, and its wall clock (ms). The batch arrives later than that
                                               (the bridge); its times are moved by the lateness (see timeShift), so a
                                               note keeps its shape instead of starting after its own end.
     ["port", node, "json"]                    a message to a worklet processor's port
     ["pcm", node, "base64"]                   interleaved stereo float32 for a "streamin" node (MediaStreamSource)
     create type "worklet": options {"spec": "<JSON text>"}, see WorkletNode in xg_script.h               */
#include "xg_nodes.h"
#include <atomic>
#include <condition_variable>
#include <deque>
#include <mutex>
#include <thread>
#include <unordered_set>

namespace xg
{
struct Command;

class Engine
{
public:
    Engine (double sampleRate, int channels);
    ~Engine();

    // message thread
    bool post (const std::string& json, std::string* error = nullptr);
    void uploadBuffer (int id, std::shared_ptr<BufferData> data);   // binary upload path (no JSON)
    void uploadBlob (int id, const void* data, size_t size);        // binary blob sideband for worklet messages (thread-safe)
    void collect();                                            // frees spent commands, removed nodes, and dispatches ready async kernels
    std::vector<OutEvent> takeEvents();
    void recyclePcm (std::vector<float>&& buf) noexcept { ctx.recyclePcmChunk (std::move (buf)); }

    // Live-engine options (message thread, opt-in so offline tests keep deterministic sync behavior)
    void setLiveMode (bool enabled) { liveMode.store (enabled, std::memory_order_relaxed); }
    void setAsyncConvolverPrepare (bool enabled) { asyncConvolverPrepare = enabled; }
    // FLUID-08: Signal any background worker threads to exit early before ~Engine() runs, without blocking.
    void beginAsyncShutdown();
    bool isAsyncShutdownRequested() const { return asyncShutdownRequested.load (std::memory_order_acquire); }

    // audio thread: any block size
    void render (float* const* out, int channels, int frames);
    void renderQuantum (float* const* out, int channels);      // exactly kQuantum frames
    void applyPending();                                       // a suspended context: take commands, render nothing

    double sampleRate() const { return ctx.sampleRate; }
    uint64_t framesRendered() const { return rendered.load (std::memory_order_acquire); }
    Context& context() { return ctx; }                         // offline use only

    // bridge timing (live use): lateness of stamped batches when applied, the shift applied to their times, and the
    // wall-clock delay from the page to post(). Max since the last read (exchange), shift as it is now.
    double peekMaxLateMs() const { return maxLateMs.load (std::memory_order_relaxed); }
    double takeMaxLateMs() { return maxLateMs.exchange (0.0); }
    double timeShiftMs() const { return timeShift.load (std::memory_order_relaxed) * 1000.0; }
    double peekMaxBridgeMs() const { return maxBridgeMs; }
    double takeMaxBridgeMs() { const double v = maxBridgeMs; maxBridgeMs = 0; return v; }
    uint64_t droppedControlBatches() const { return droppedDroppable.load (std::memory_order_relaxed); }
    uint64_t droppedPcmChunks() const { return ctx.pcmDroppedChunks.load (std::memory_order_relaxed); }
    uint64_t bypassedBacklogBatches() const { return bypassedBacklogCount.load (std::memory_order_relaxed); }
    uint64_t quantumDeferredBatches() const { return quantumDeferredCount.load (std::memory_order_relaxed); }
    uint64_t asyncConvolverJobs() const { return asyncConvolverJobsCount.load (std::memory_order_relaxed); }
    uint64_t asyncConvolverCancelled() const { return asyncConvolverCancelledCount.load (std::memory_order_relaxed); }
    uint64_t prebuiltNativeWorklets() const { return prebuiltNativeWorkletsCount.load (std::memory_order_relaxed); }
    bool isAsyncWorkerBusy() const noexcept { return convolverActive.load (std::memory_order_acquire); }

private:
    void apply (Command& c);
    void applyPendingImpl (bool budgeted);
    struct Batch;
    void enqueue (Batch* b, bool fromBacklog = false);         // message thread: to the ring, or bouncer-drop/backlog when full
    void recordBacklogBatch (const Batch* b);
    bool canBypassBacklog (const Batch* b) const;
    void scheduleConvolverPrepare (int nodeId, std::shared_ptr<const BufferData> buffer, bool normalize);
    void cancelConvolverNode (int nodeId);
    void drainReadyConvolvers();
    void convolverWorkerLoop();

    std::vector<Batch*> backlog;                               // message thread, flushed by collect()
    std::unordered_set<int> backlogTouchedIds;                 // IDs touched by pending backlog batches for causal bypass checks
    bool backlogBarrier = false;                               // true if a Module or Close waits in backlog
    Context ctx;
    const int channels;

    // message-thread state
    std::map<int, std::string> types;                          // node id -> type (for props that need preparing)
    std::map<int, bool> convolverNormalize;
    std::map<int, std::shared_ptr<BufferData>> buffers;
    std::unordered_map<int, bool> nativeWorklets;              // node id -> true if backed by NativeWorkletProcessor
    std::unordered_map<int, size_t> analyserFftSize;           // node id -> fftSize for off-audio-thread snapshot reserve
    bool asyncConvolverPrepare = false;
    std::unordered_map<int, uint64_t> convolverGen;

    // FLUID-05: Off-message-thread convolver kernel preparation worker (started lazily on first large live IR)
    static constexpr size_t kAsyncConvolverMinFrames = 2048;
    struct ConvolverJob { int nodeId = -1; uint64_t gen = 0; std::shared_ptr<const BufferData> buffer; bool normalize = true; };
    struct ConvolverResult { int nodeId = -1; uint64_t gen = 0; std::shared_ptr<void> prepared; };
    std::mutex convolverMutex;
    std::condition_variable convolverCv;
    std::deque<ConvolverJob> convolverJobs;
    std::unordered_map<int, uint64_t> convolverLatestGen;
    std::vector<ConvolverResult> convolverReady;
    bool convolverStop = false;
    std::atomic<bool> asyncShutdownRequested { false };
    std::atomic<bool> convolverActive { false };
    std::thread convolverThread;

    // HTTP -> message-thread blob staging so the audio thread never locks blobMutex during live playback
    struct StagedBlob { int id = 0; std::shared_ptr<Context::BlobStorage> blob; };
    std::mutex stagedBlobMutex;
    std::vector<StagedBlob> stagedBlobs;
    static constexpr size_t kMaxRecentStagedBlobs = 64;
    std::deque<StagedBlob> recentStagedBlobs; // message-thread-only retention for curve blobs racing earlier posts

    // SPSC rings of batch pointers: to the audio thread and back
    static constexpr size_t kRing = 2048;
    static constexpr size_t kLiveHeadroom = 64;                // ring slots reserved for urgent causal-bypass live batches
    static constexpr size_t kLiveDroppableHighWater = 12;      // bouncer ceiling for continuous-control stamped batches
    static constexpr size_t kLiveQuantumCmdBudget = 256;       // soft per-quantum command budget for structural bursts in live mode
    static constexpr size_t kLiveQuantumHardCap = 1024;        // hard per-quantum safety ceiling in live mode
    Batch* toAudio[kRing] {};
    Batch* fromAudio[kRing] {};
    std::atomic<size_t> toHead { 0 }, toTail { 0 }, backHead { 0 }, backTail { 0 };

    Node* dead[4096] {};                                       // removed nodes, deleted in collect()
    std::atomic<size_t> deadHead { 0 }, deadTail { 0 };
    std::shared_ptr<void> retiredRing[4096];                   // retired large buffers / finished native worklets, freed in collect()
    std::atomic<size_t> retiredHead { 0 }, retiredTail { 0 };

    std::mutex eventLock;                                      // taken briefly by both threads (try-lock on audio)
    std::vector<OutEvent> pendingEvents;

    // partial quantum
    float rest[kMaxChannels][kQuantum] {};
    int restPos = kQuantum;
    std::atomic<uint64_t> rendered { 0 };
    std::atomic<bool> liveMode { false };
    // audio thread: lateness compensation for immediate/live commands only (future-scheduled musical events are
    // never shifted). Relaxes promptly after a hiccup so live keyboard notes never stay artificially delayed.
    static constexpr double kShiftRelax = 0.25, kShiftMax = 0.15;
    std::atomic<double> timeShift { 0.0 };
    double lastStampTime = 0.0;
    double batchStampTime = -1.0;
    bool currentBatchDroppable = false;
    bool currentBatchRaisesShift = false;
    uint64_t batchSeq = 0;
    std::atomic<double> maxLateMs { 0.0 };
    std::atomic<uint64_t> droppedDroppable { 0 };
    std::atomic<uint64_t> bypassedBacklogCount { 0 };
    std::atomic<uint64_t> quantumDeferredCount { 0 };
    std::atomic<uint64_t> asyncConvolverJobsCount { 0 };
    std::atomic<uint64_t> asyncConvolverCancelledCount { 0 };
    std::atomic<uint64_t> prebuiltNativeWorkletsCount { 0 };
    double maxBridgeMs = 0.0;                                  // message thread
};
}
