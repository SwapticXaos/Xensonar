#pragma once
#include <JuceHeader.h>
#include "xg_engine.h"
#include "NativeResampler.h"
#include "EventTelemetry.h"
#if XG_HAVE_JSC
 #include "xg_jsc.h"
#endif

/* NATIVE-GRAPH-01: the page's AudioContexts rendered natively (native/graph), as one source in the shell's graph.

   The page's shim (Resources/native_audio_shim.js) turns every AudioContext call into JSON command batches; the
   transport (Resources/native_audio_transport.js) sends them here. One xg::Engine per page context, created at the
   rate the page asked for (or the device rate) and resampled to the device when the two differ.
   Back to the page, every ~10 ms: the clock of each context, `ended` events and analyser snapshots.

   Threads: open / post / upload / close and the timer run on the message thread; processBlock on the audio thread.
   The audio thread sees the contexts through a fixed table of atomic pointers; on live close/room-switch a context is
   retired non-blockingly using a seq_cst `callbackEpoch` handshake and destroyed asynchronously on subsequent timer
   ticks once the audio thread has provably left that epoch (only shutdown waits synchronously). */
class NativeAudioHost : public juce::AudioProcessor, private juce::Timer
{
public:
    static constexpr int maxContexts = 32;
    static constexpr double clockIntervalMs = 32.0;
    static constexpr double lowPriorityBatchMs = 12.0;

    NativeAudioHost();
    ~NativeAudioHost() override;

    // message thread. `session` identifies one page load: a new one closes the contexts of the previous page.
    juce::var open (const juce::String& session, int cid, double sampleRate);
    void post (const juce::String& session, int cid, const juce::String& json);
    void upload (const juce::String& session, int cid, int bufferId, double sampleRate, int length, const juce::Array<juce::var>& channelsBase64);
    bool uploadPrepared (const juce::String& session, int cid, int bufferId, std::shared_ptr<xg::BufferData> data);
    bool uploadRaw (const juce::String& session, int cid, int bufferId, double sampleRate, int length, int numChannels, const float* planarData, size_t totalFloats);
    bool uploadBlob (const juce::String& session, int cid, int blobId, const void* data, size_t size);
    void setRunning (const juce::String& session, int cid, bool running);
    void close (const juce::String& session, int cid);
    void closeSession (const juce::String& session);
    void closeAll();

    double getDeviceRate() const                  { return deviceRate.load(); }
    juce::int64 getDeviceSamples() const          { return deviceSamples.load (std::memory_order_relaxed); }
    juce::int64 getBusyMicros() const             { return busyMicros.load (std::memory_order_relaxed); }
    bool isInCallback() const                     { return audioInside.load(); }
    // CORE-ABI-01: 13 core XenSonar AudioWorklets run natively in C++20 on all OSes (incl. Windows without JSC).
    static bool hasWorklets()                     { return true; }
    static bool hasJscWorklets()                  { return XG_HAVE_JSC != 0; }
    static uint32_t nativeWorkletCount()          { return 13u; }
    juce::uint64 getBurstClamps() const           { return burstClamps.load (std::memory_order_relaxed); }
    juce::uint64 getOverruns() const              { return overruns.load (std::memory_order_relaxed); }
    double takeMaxBlockMs()                       { return maxBlockMs.exchange (0.0, std::memory_order_relaxed); }
    float getRtLoad() const                       { return rtLoad.load (std::memory_order_relaxed); }
    juce::var getStats (bool consumePeaks = true) const;
    juce::var getEventStats() const;
    juce::var getTimingStats() const;
    std::function<void (const juce::var& events)> sendEvents;   // message thread: deliver to the page

    // AudioProcessor
    const juce::String getName() const override   { return "XenSonar (native engine)"; }
    void prepareToPlay (double sampleRate, int maximumExpectedSamplesPerBlock) override;
    void releaseResources() override {}
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    double getTailLengthSeconds() const override  { return 0; }
    bool acceptsMidi() const override             { return false; }
    bool producesMidi() const override            { return false; }
    juce::AudioProcessorEditor* createEditor() override { return nullptr; }
    bool hasEditor() const override               { return false; }
    int getNumPrograms() override                 { return 1; }
    int getCurrentProgram() override              { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}

private:
    struct Context
    {
        explicit Context (double r) : engine (r, 2), rate (r)
        {
            engine.setLiveMode (true);
            engine.setAsyncConvolverPrepare (true);
           #if XG_HAVE_JSC
            engine.context().scriptFactory = xg::makeJavaScriptCoreHost;   // AudioWorklets (made on first use)
           #endif
        }
        xg::Engine engine;
        const double rate;
        juce::String session;
        int cid = 0;
        std::atomic<bool> running { false };
        // audio thread: resampling to the device rate
        NativeResampler resampler;
        // message thread: what the page was told last
        juce::uint64 sentFrames = ~(juce::uint64) 0;
        bool sentRunning = false;
        bool sentStalled = false;
        juce::uint64 clockSeq = 0;
        double sentClockAt = 0;
        std::atomic<double> lastAudioTimeMs { 0.0 };
        std::atomic<float> peak { 0.0f };                    // since the last getStats()
        // audio thread: seqlock-protected (stampFrames, stampWall) snapshot (odd = write in progress)
        std::atomic<uint32_t> stampSeq { 0 };
        std::atomic<juce::uint64> stampFrames { 0 };
        std::atomic<double> stampWall { 0.0 };
    };

    Context* find (const juce::String& session, int cid);
    void remove (Context*, bool syncWait = false);
    void reapRetiringContexts (bool waitAll = false);
    void timerCallback() override;
    void renderInto (Context&, juce::AudioBuffer<float>& out, int numSamples);

    struct RetiringContext
    {
        std::unique_ptr<Context> ctx;
        juce::uint64 snapshotEpoch = 0;
    };

    std::array<std::atomic<Context*>, maxContexts> table {};   // audio thread reads
    mutable std::mutex ownedMutex;                             // guards owned vector against /__xen_blob HTTP thread
    std::vector<std::unique_ptr<Context>> owned;               // message thread
    std::vector<RetiringContext> retiringContexts;             // message thread: deferred teardown after audio epoch advances
    juce::String currentSession;
    std::atomic<bool> audioInside { false };
    std::atomic<juce::uint64> callbackEpoch { 0 };             // odd inside processBlock, even outside (seq_cst handshake)
    std::atomic<juce::uint64> retiredContextsCount { 0 };
    std::atomic<double> deviceRate { 48000.0 };
    std::atomic<juce::int64> deviceSamples { 0 }, busyMicros { 0 };
    std::atomic<juce::uint64> burstClamps { 0 };
    std::atomic<juce::uint64> overruns { 0 };
    std::atomic<double> maxBlockMs { 0.0 };
    const bool measureThreadCpu;
    std::atomic<juce::uint64> measuredBlocks { 0 }, cpuOverruns { 0 }, wallOnlyOverruns { 0 };
    std::atomic<double> maxThreadCpuMs { 0.0 }, maxBlockOffCpuMs { 0.0 };
    std::atomic<float> rtLoad { 0.0f };                        // smoothed processBlock elapsed/budget ratio for beat-protection governor
    juce::AudioBuffer<float> scratch;
    struct PendingAnalyser { juce::String session; int cid = 0; int node = 0; std::vector<float> data; };
    std::vector<PendingAnalyser> pendingAnalysers;               // coalesced raw analyser floats, Base64-encoded once at flush
    juce::Array<juce::var> deferredLowPri;                     // coalesced Ended events flushed at lowPriorityBatchMs
    double lastLowPriFlushMs = 0.0;
    xen::EventThroughputTracker eventTelemetry;
};
