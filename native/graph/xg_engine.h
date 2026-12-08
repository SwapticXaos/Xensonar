#pragma once
/* The command layer between the JS AudioContext shim and the graph.

   Message thread: post() parses a JSON batch of commands, builds everything that allocates (nodes, PeriodicWave
   tables, convolver kernels, buffer copies) and queues the batch. Audio thread: render() applies the queued
   batches between quanta and renders. Spent batches and removed nodes travel back and are freed by collect()
   on the message thread, so the audio thread never frees memory it did not allocate.

   Protocol (each command a JSON array, a batch an array of commands):
     ["create", id, type, {options}]           ["release", id]
     ["connect", src, dst, out, in]            ["connectParam", src, dst, "param", out]
     ["disconnect", src, dst|-1, out|-1, in|-1]   ["disconnectParam", src, dst, "param", out|-1]
     ["param", node, "name", method, ...args]  methods: set v | setValueAtTime v t | linearRamp v t initial callTime |
                                               expRamp v t initial callTime | setTarget v t tc | setValueCurve [..] t d |
                                               cancel t | cancelAndHold t | rate "a-rate"|"k-rate"
     ["prop", node, "name", value]             ["start", node, when, offset|null, duration|null]   ["stop", node, when]
     ["wave", id, [real], [imag], disableNormalization]
     ["buffer", id, sampleRate, length, [[ch0], [ch1], ...]]   (or data via uploadBuffer)
     ["analyse", node]                         ["close"]
     ["module", "code"]                        evaluated in the context's AudioWorkletGlobalScope (xg_script.h)
     ["port", node, "json"]                    a message to a worklet processor's port
     ["pcm", node, "base64"]                   interleaved stereo float32 for a "streamin" node (MediaStreamSource)
     create type "worklet": options {"spec": "<JSON text>"}, see WorkletNode in xg_script.h               */
#include "xg_nodes.h"
#include <atomic>
#include <mutex>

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
    void collect();                                            // frees spent commands and removed nodes
    std::vector<OutEvent> takeEvents();

    // audio thread: any block size
    void render (float* const* out, int channels, int frames);
    void renderQuantum (float* const* out, int channels);      // exactly kQuantum frames
    void applyPending();                                       // a suspended context: take commands, render nothing

    double sampleRate() const { return ctx.sampleRate; }
    uint64_t framesRendered() const { return rendered.load (std::memory_order_acquire); }
    Context& context() { return ctx; }                         // offline use only

private:
    void apply (Command& c);
    struct Batch;
    void enqueue (Batch* b);                                   // message thread: to the ring, or the backlog when full
    std::vector<Batch*> backlog;                               // message thread, flushed by collect()
    Context ctx;
    const int channels;

    // message-thread state
    std::map<int, std::string> types;                          // node id -> type (for props that need preparing)
    std::map<int, bool> convolverNormalize;
    std::map<int, std::shared_ptr<BufferData>> buffers;

    // SPSC rings of batch pointers: to the audio thread and back
    static constexpr size_t kRing = 1024;
    Batch* toAudio[kRing] {};
    Batch* fromAudio[kRing] {};
    std::atomic<size_t> toHead { 0 }, toTail { 0 }, backHead { 0 }, backTail { 0 };

    Node* dead[4096] {};                                       // removed nodes, deleted in collect()
    std::atomic<size_t> deadHead { 0 }, deadTail { 0 };

    std::mutex eventLock;                                      // taken briefly by both threads (try-lock on audio)
    std::vector<OutEvent> pendingEvents;

    // partial quantum
    float rest[kMaxChannels][kQuantum] {};
    int restPos = kQuantum;
    std::atomic<uint64_t> rendered { 0 };
};
}
