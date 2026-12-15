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
#include <mutex>
#ifdef XEN_RFL_TRACE
#include <iosfwd>
#endif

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
    void collect();                                            // frees spent commands and removed nodes
    std::vector<OutEvent> takeEvents();
    void recyclePcm (std::vector<float>&& buf) noexcept { ctx.recyclePcmChunk (std::move (buf)); }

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
#ifdef XEN_RFL_TRACE
    // Diagnostic build only. One audio writer, immutable published prefix.
    void enableRflTrace();
    void writeRflTrace (std::ostream& out) const;
    void writeRflPcm (std::ostream& out, std::ostream& metadata) const;
#endif
    uint64_t droppedPcmChunks() const { return ctx.pcmDroppedChunks.load (std::memory_order_relaxed); }

private:
    void apply (Command& c);
    struct Batch;
    void enqueue (Batch* b);                                   // message thread: to the ring, or bouncer-drop/backlog when full
    std::vector<Batch*> backlog;                               // message thread, flushed by collect()
    Context ctx;
    const int channels;

    // message-thread state
    std::map<int, std::string> types;                          // node id -> type (for props that need preparing)
    std::map<int, bool> convolverNormalize;
    std::map<int, std::shared_ptr<BufferData>> buffers;
    std::unordered_map<int, bool> nativeWorklets;              // node id -> true if backed by NativeWorkletProcessor
    std::unordered_map<int, size_t> analyserFftSize;           // node id -> fftSize for off-audio-thread snapshot reserve

    // HTTP -> message-thread blob staging so the audio thread never locks blobMutex during live playback
    struct StagedBlob { int id = 0; std::shared_ptr<Context::BlobStorage> blob; };
    std::mutex stagedBlobMutex;
    std::vector<StagedBlob> stagedBlobs;

    // SPSC rings of batch pointers: to the audio thread and back
    static constexpr size_t kRing = 1024;
    static constexpr size_t kLiveDroppableHighWater = 12;      // bouncer ceiling for continuous-control stamped batches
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
    // audio thread: lateness compensation for immediate/live commands only (future-scheduled musical events are
    // never shifted). Relaxes promptly after a hiccup so live keyboard notes never stay artificially delayed.
    static constexpr double kShiftRelax = 0.25, kShiftMax = 0.15;
    std::atomic<double> timeShift { 0.0 };
    double lastStampTime = 0.0;
    double batchStampTime = -1.0;
    bool currentBatchDroppable = false;
    uint64_t batchSeq = 0;
    std::atomic<double> maxLateMs { 0.0 };
    std::atomic<uint64_t> droppedDroppable { 0 };
#ifdef XEN_RFL_TRACE
    struct RflTraceRow { uint64_t batch; int node, op; double now, stamp, shift, requested, applied; };
    std::vector<RflTraceRow> rflTrace;
    std::atomic<size_t> rflTraceCount { 0 };
    std::atomic<uint64_t> rflTraceOverflow { 0 };
    std::vector<float> rflPcm; // diagnostic interleaved stereo, immutable published prefix
    std::atomic<size_t> rflPcmFrames { 0 };
    std::atomic<uint64_t> rflPcmOverflow { 0 };
#endif
    double maxBridgeMs = 0.0;                                  // message thread
};
}
