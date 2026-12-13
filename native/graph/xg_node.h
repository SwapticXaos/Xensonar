#pragma once
#include "xg_core.h"
#include <array>
#include <atomic>
#include <functional>
#include <memory>
#include <map>
#include <mutex>
#include <unordered_map>

namespace xg
{
class Context;
struct PeriodicWaveTables;

/* A property value sent from JS: number, string, bool, or a float array (curves, PeriodicWave coefficients). */
struct Value
{
    enum class Kind { Null, Number, String, Bool, Floats, Object } kind = Kind::Null;
    double num = 0;
    std::string str;
    std::vector<float> floats;
    std::shared_ptr<void> object;                              // prepared off the audio thread (convolver kernels)
    static Value number (double v) { Value x; x.kind = Kind::Number; x.num = v; return x; }
    static Value string (std::string s) { Value x; x.kind = Kind::String; x.str = std::move (s); return x; }
    static Value boolean (bool b) { Value x; x.kind = Kind::Bool; x.num = b ? 1 : 0; return x; }
    static Value array (std::vector<float> f) { Value x; x.kind = Kind::Floats; x.floats = std::move (f); return x; }
    bool truthy() const { return kind == Kind::String ? ! str.empty() : num != 0; }
};

/* Shared sample data of an AudioBuffer (planar). Immutable once published to the audio thread. */
struct BufferData
{
    double sampleRate = 48000;
    size_t length = 0;
    std::vector<std::vector<float>> channels;
};

class Node
{
public:
    Node (Context& ctx, int numInputs, int numOutputs);
    virtual ~Node() = default;

    int id = 0;
    std::string type;

    int channelCount = 2;
    CountMode countMode = CountMode::Max;
    Interp interpretation = Interp::Speakers;

    // graph
    struct OutNodeEdge  { Node* node; int count; };
    struct OutParamEdge { Node* node; Param* param; int count; };
    std::vector<std::vector<Connection>> inputs;               // per input: the outputs connected to it
    std::vector<Bus> inputBus;
    std::vector<Bus> outputs;
    std::vector<int> outputFanout;                             // number of connections (nodes + params) per output
    std::vector<OutNodeEdge> outNodes;                         // downstream node edges (O(out-degree) enable/disable/disconnect)
    std::vector<OutParamEdge> outParams;                       // downstream param edges (O(out-degree) disconnect/detach)
    std::map<std::string, Param*> params;

    const Bus& pullOutput (int index, uint64_t quantum);
    void renderOnce (uint64_t quantum);                        // Blink's ProcessIfNecessary
    virtual void process() = 0;                                // reads inputBus, writes outputs
    // `v` may be consumed (swapped): what is left in it is freed by the host off the audio thread
    virtual bool setProp (const std::string& name, Value& v);
    virtual void start (double, double, double, bool) {}       // when, offset, duration (hasDuration)
    virtual void stop (double) {}
    virtual double tailTime() const { return 0; }
    virtual double latencyTime() const { return 0; }
    virtual bool propagatesSilence() const;                    // Blink: inputs silent and tail played out
    virtual void processParamsOnly() {}                        // keeps automation and param inputs running while silent
    virtual void handleStoppable() {}                          // sources: finish at stop time even when not pulled
    virtual bool requiresTailProcessing() const { return false; }
    virtual bool isSource() const { return false; }
    virtual bool sourceFinished() const { return false; }      // a scheduled source that has played out
    virtual bool needsAutomaticPull() const { return false; }  // analysers, worklets: rendered even if unconnected

    // lifecycle: released by JS (garbage collected there); removed when it cannot sound any more
    bool released = false;
    int liveInputs() const;
    double lastNonSilentTime = 0;
    double liveShift = 0.0;                                    // lateness shift applied to a live note in liveShiftBatch
    uint64_t liveShiftBatch = 0;

    // Blink's enable/disable bookkeeping: a node whose inputs all went away (a finished source, a disconnect)
    // disables its outputs; inputs ignore disabled outputs (channel counts, summing, IsConnected()).
    int connectionRefCount = 0;
    bool disabled = false;
    size_t sourceIndex = ~(size_t) 0;                          // O(1) swap-and-pop index in Context::sources
    bool inputConnected (int i) const;                         // any enabled connection

protected:
    Context& ctx;
    Param& addParam (std::unique_ptr<Param> p);
    int computedInputChannels (int input) const;
    void pullInputs (uint64_t quantum);
    bool inputSilent (int i) const { return inputBus[(size_t) i].silent; }
    double sampleRate() const;
    size_t frame() const;                                      // first frame of the current quantum
    double currentTime() const;

    uint64_t renderedQuantum = ~0ull;                          // set before the inputs are pulled: a cycle gets the
                                                               // previous quantum's output, as in Blink
    std::vector<std::unique_ptr<Param>> ownedParams;
    friend class Context;
};

/* Events going back to JS. */
struct OutEvent
{
    enum class Kind { Ended, Message, Analyser, Pcm } kind;   // Pcm: interleaved stereo (stream destinations)
    int node = 0;
    std::string text;
    std::vector<float> data;
};

class ScriptHost;

class Context
{
public:
    explicit Context (double sampleRate, int destinationChannels = 2);
    ~Context();

    // AudioWorkletGlobalScope: made on first use (audio thread) by the factory the host set; destroyed after every node
    std::function<std::unique_ptr<ScriptHost> (Context&)> scriptFactory;
    std::unique_ptr<ScriptHost> scriptHost;
    ScriptHost* script();

    const double sampleRate;
    size_t frame = 0;                                          // first frame of the next quantum to render
    uint64_t quantum = 0;
    double currentTime() const { return (double) frame / sampleRate; }

    // graph edits (audio thread, between quanta)
    void addNode (std::unique_ptr<Node> n);                    // id must be set
    Node* node (int id) const;
    bool connect (int src, int output, int dst, int input);
    bool connectParam (int src, int output, int dst, const std::string& param);
    void disconnect (int src, int output, int dst, int input);           // -1 = all
    void disconnectParam (int src, int output, int dst, const std::string& param);
    void release (int id);
    void startedSource (Node* n);                              // NotifySourceNodeStartedProcessing
    void finishedSource (Node* n) { finishedSources.push_back (n); }
    template <typename F> void forEachNode (F&& f) { for (auto& [id, n] : nodes) f (*n); }
    // Swap displaced payloads back into the command for destruction by Engine::collect().
    void swapBuffer (int id, std::shared_ptr<const BufferData>& b) { buffers[id].swap (b); }
    std::shared_ptr<const BufferData> buffer (int id) const;
    void swapWave (int id, std::shared_ptr<const struct PeriodicWaveTables>& w) { waves[id].swap (w); }
    std::shared_ptr<const struct PeriodicWaveTables> wave (int id) const;

    // The shim assigns a common ID space to nodes, buffers and waves. Extracting the
    // map entry also defers freeing its storage. Sources keep their own shared references.
    struct ReleasedResource
    {
        std::unordered_map<int, std::shared_ptr<const BufferData>>::node_type buffer;
        std::unordered_map<int, std::shared_ptr<const struct PeriodicWaveTables>>::node_type wave;
    };
    void releaseResource (int id, ReleasedResource& removed)
    {
        removed.buffer = buffers.extract (id);
        removed.wave = waves.extract (id);
    }

    // 8-byte-aligned binary blobs staged off-thread (via /__xen_blob) and handed zero-copy to native C++ or JSC worklets.
    struct BlobStorage
    {
        std::unique_ptr<double[]> words;
        size_t size = 0;
        uint8_t* data() noexcept { return reinterpret_cast<uint8_t*> (words.get()); }
        const uint8_t* data() const noexcept { return reinterpret_cast<const uint8_t*> (words.get()); }
        static std::shared_ptr<BlobStorage> allocate (size_t bytes)
        {
            auto b = std::make_shared<BlobStorage>();
            b->size = bytes;
            if (bytes > 0) b->words = std::make_unique<double[]> ((bytes + sizeof (double) - 1) / sizeof (double));
            return b;
        }
    };
    struct RawBlob
    {
        std::shared_ptr<BlobStorage> storage;
        uint8_t* data() const noexcept { return storage ? storage->data() : nullptr; }
        size_t size() const noexcept { return storage ? storage->size : 0; }
    };
    static constexpr size_t kMaxAudioBlobs = 64;
    static constexpr size_t kPcmPoolSlots = 32;                // power of 2: fixed pre-allocated PCM chunks for StreamOutNode

    void addBlobAudioThread (int id, std::shared_ptr<BlobStorage> blob)
    {
        size_t freeIdx = kMaxAudioBlobs;
        size_t oldestIdx = 0;
        for (size_t i = 0; i < kMaxAudioBlobs; ++i)
        {
            if (audioBlobSlots[i].used)
            {
                if (audioBlobSlots[i].id == id)
                {
                    if (audioBlobSlots[i].blob.storage) retire (std::move (audioBlobSlots[i].blob.storage));
                    audioBlobSlots[i].blob.storage = std::move (blob);
                    return;
                }
                if (! audioBlobSlots[oldestIdx].used || audioBlobSlots[i].id < audioBlobSlots[oldestIdx].id)
                    oldestIdx = i;
            }
            else if (freeIdx == kMaxAudioBlobs)
            {
                freeIdx = i;
            }
        }
        if (freeIdx == kMaxAudioBlobs)
        {
            // Evict oldest orphan blob ID off the RT heap via retirement ring.
            if (audioBlobSlots[oldestIdx].blob.storage) retire (std::move (audioBlobSlots[oldestIdx].blob.storage));
            audioBlobSlots[oldestIdx].used = false;
            audioBlobSlots[oldestIdx].id = 0;
            if (audioBlobCount > 0) --audioBlobCount;
            ++blobEvictions;
            freeIdx = oldestIdx;
        }
        audioBlobSlots[freeIdx].id = id;
        audioBlobSlots[freeIdx].used = true;
        audioBlobSlots[freeIdx].blob = { std::move (blob) };
        ++audioBlobCount;
    }
    void addBlob (int id, std::shared_ptr<BlobStorage> blob)
    {
        std::lock_guard<std::mutex> l (blobMutex);
        blobs[id] = { std::move (blob) };
    }
    RawBlob takeBlob (int id)
    {
        for (size_t i = 0; i < kMaxAudioBlobs; ++i)
        {
            if (audioBlobSlots[i].used && audioBlobSlots[i].id == id)
            {
                RawBlob b = std::move (audioBlobSlots[i].blob);
                audioBlobSlots[i].used = false;
                audioBlobSlots[i].id = 0;
                if (audioBlobCount > 0) --audioBlobCount;
                return b;
            }
        }
        std::lock_guard<std::mutex> l (blobMutex);
        auto it = blobs.find (id);
        if (it == blobs.end()) return {};
        RawBlob b = std::move (it->second);
        blobs.erase (it);
        return b;
    }

    // Message-thread setup: pre-allocate fixed PCM chunk buffers for StreamOutNode so process() never allocates.
    void initPcmPool (size_t floatsPerChunk)
    {
        if (pcmPoolInitialized || floatsPerChunk == 0) return;
        pcmChunkFloats = floatsPerChunk;
        pcmFreeList.reserve (kPcmPoolSlots);
        for (size_t i = 0; i < kPcmPoolSlots - 1; ++i)
            pcmFreeList.emplace_back (floatsPerChunk, 0.0f);
        pcmPoolInitialized = true;
    }

    // Audio thread: lock-free acquire of a recycled PCM buffer (returns false on consumer backpressure).
    bool acquirePcmChunk (std::vector<float>& outBuf) noexcept
    {
        if (pcmFreeList.empty())
            drainReturnedPcmChunks();
        if (pcmFreeList.empty())
            return false;
        outBuf.swap (pcmFreeList.back());
        pcmFreeList.pop_back();
        return true;
    }

    // Audio thread: return an unsent/dropped PCM buffer directly to the audio-thread free list (zero free).
    void returnPcmChunkAudioThread (std::vector<float>&& buf) noexcept
    {
        if (buf.size() == pcmChunkFloats && pcmFreeList.size() < kPcmPoolSlots)
            pcmFreeList.push_back (std::move (buf));
    }

    // Message/consumer thread: lock-free SPSC return of a consumed PCM buffer back to the audio thread.
    void recyclePcmChunk (std::vector<float>&& buf) noexcept
    {
        if (! pcmPoolInitialized || buf.size() != pcmChunkFloats) return;
        const size_t h = pcmRetHead.load (std::memory_order_relaxed);
        const size_t next = (h + 1) & (kPcmPoolSlots - 1);
        if (next == pcmRetTail.load (std::memory_order_acquire))
            return; // ring full; caller drops vector on consumer thread
        pcmRetRing[h] = std::move (buf);
        pcmRetHead.store (next, std::memory_order_release);
    }

    void drainReturnedPcmChunks() noexcept
    {
        size_t t = pcmRetTail.load (std::memory_order_relaxed);
        const size_t h = pcmRetHead.load (std::memory_order_acquire);
        while (t != h && pcmFreeList.size() < kPcmPoolSlots)
        {
            pcmFreeList.push_back (std::move (pcmRetRing[t]));
            t = (t + 1) & (kPcmPoolSlots - 1);
        }
        pcmRetTail.store (t, std::memory_order_release);
    }

    // render one quantum into `out` (destination channels, kQuantum frames each)
    void render (float* const* out, int channels);

    std::vector<OutEvent> events;                              // drained by the host after each render
    std::vector<std::unique_ptr<Node>> garbage;                // removed nodes, freed by the host off the audio thread
    std::vector<std::shared_ptr<void>> retired;                // large buffers / finished native worklets freed off the audio thread
    void retire (std::shared_ptr<void> p) { if (p) retired.push_back (std::move (p)); }
    Node* destination = nullptr;
    std::function<void (const OutEvent&)> onEvent;             // optional: called instead of queueing
    std::shared_ptr<void> materialPhaseBank;                   // per-context LRU PCM bank for xen-material-phase-v1
    std::atomic<uint64_t> pcmDroppedChunks { 0 };
    uint64_t blobEvictions = 0;

    void emit (OutEvent e) { if (onEvent) onEvent (e); else events.push_back (std::move (e)); }

private:
    struct BlobSlot { int id = 0; bool used = false; RawBlob blob; };
    std::unordered_map<int, std::unique_ptr<Node>> nodes;
    std::unordered_map<int, std::shared_ptr<const BufferData>> buffers;
    std::unordered_map<int, std::shared_ptr<const struct PeriodicWaveTables>> waves;
    std::array<BlobSlot, kMaxAudioBlobs> audioBlobSlots {};    // fixed zero-alloc audio-thread blob table (P12.4)
    size_t audioBlobCount = 0;
    std::mutex blobMutex;
    std::unordered_map<int, RawBlob> blobs;
    bool pcmPoolInitialized = false;
    size_t pcmChunkFloats = 0;
    std::vector<std::vector<float>> pcmFreeList;
    std::array<std::vector<float>, kPcmPoolSlots> pcmRetRing;
    std::atomic<size_t> pcmRetHead { 0 }, pcmRetTail { 0 };
    std::vector<Node*> autoPull;
    std::vector<Node*> sources;
    std::vector<int> deadScratch;
    std::vector<int> releasedIds;                              // explicit released-node queue for bounded O(1) incremental GC
    size_t releaseCursor = 0;
    std::vector<Node*> finishedSources, tailNodes, work;
    void makeConnection (Node* n);
    void breakConnection (Node* n);
    static bool hasEnabledUpstream (const Node* n);
    void removeSource (Node* n);
    void disableOutputsIfNecessary (Node* n);
    void disableOutputs (Node* n);
    void enableOutputs (Node* n);
    void postRender();
    void collect();                                            // removes released nodes that can no longer sound (bounded per quantum)
    void detach (Node* n);
};

std::unique_ptr<Node> createNode (Context& ctx, const std::string& type, std::map<std::string, Value>& options);
}
