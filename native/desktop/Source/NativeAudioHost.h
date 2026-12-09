#pragma once
#include <JuceHeader.h>
#include "xg_engine.h"
#if XG_HAVE_JSC
 #include "xg_jsc.h"
#endif

/* NATIVE-GRAPH-01: the page's AudioContexts rendered natively (native/graph), as one source in the shell's graph.

   The page's shim (Resources/native_audio_shim.js) turns every AudioContext call into JSON command batches; the
   transport (Resources/native_audio_transport.js) sends them here. One xg::Engine per page context, created at the
   rate the page asked for (or the device rate) and resampled to the device when the two differ.
   Back to the page, every ~10 ms when there is something: `ended` events, analyser snapshots, port messages; the clock
   of each context (engine frame + wall-clock time of that frame) every 250 ms.

   Threads: open / post / upload / close and the timer run on the message thread; processBlock on the audio thread.
   The audio thread sees the contexts through a fixed table of atomic pointers; a context is deleted only after the
   audio thread is known to be out of it (Dekker handshake on `audioInside`). */
class NativeAudioHost : public juce::AudioProcessor, private juce::Timer
{
public:
    static constexpr int maxContexts = 32;
    static constexpr double clockIntervalMs = 250;

    NativeAudioHost();
    ~NativeAudioHost() override;

    // message thread. `session` identifies one page load: a new one closes the contexts of the previous page.
    juce::var open (const juce::String& session, int cid, double sampleRate);
    void post (const juce::String& session, int cid, const juce::String& json);
    void upload (const juce::String& session, int cid, int bufferId, double sampleRate, int length, const juce::Array<juce::var>& channelsBase64);
    void setRunning (const juce::String& session, int cid, bool running);
    void close (const juce::String& session, int cid);
    void closeAll();

    double getDeviceRate() const                  { return deviceRate.load(); }
    juce::int64 getDeviceSamples() const          { return deviceSamples.load (std::memory_order_relaxed); } // every callback, contexts or not
    juce::int64 getBusyMicros() const             { return busyMicros.load (std::memory_order_relaxed); }    // time spent rendering
    bool isInCallback() const                     { return audioInside.load(); }                             // one long callback counts as busy
    static bool hasWorklets()                     { return XG_HAVE_JSC != 0; }
    juce::var getStats() const;
    juce::var getEventStats() const;              // what the timer sends to the page (per second)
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
        static constexpr int inCapacity = 8192;
        float in[2][inCapacity] {};
        int inCount = 0;
        juce::WindowedSincInterpolator interp[2];
        // message thread: what the page was told last
        juce::uint64 sentFrames = ~(juce::uint64) 0;
        bool sentRunning = false;
        double sentClockAt = 0;
        std::atomic<float> peak { 0.0f };                    // since the last getStats()
        // audio thread, at the start of each callback: the engine's frame and the wall clock (ms) at that moment.
        // The page extrapolates its currentTime from this pair, independent of how long the clock event travels.
        std::atomic<juce::uint64> stampFrames { 0 };
        std::atomic<double> stampWall { 0.0 };
    };

    Context* find (const juce::String& session, int cid);
    void remove (Context*);
    void timerCallback() override;
    void renderInto (Context&, juce::AudioBuffer<float>& out, int numSamples);

    std::array<std::atomic<Context*>, maxContexts> table {};   // audio thread reads
    std::vector<std::unique_ptr<Context>> owned;               // message thread
    juce::String currentSession;
    std::atomic<bool> audioInside { false };
    std::atomic<double> deviceRate { 48000.0 };
    std::atomic<juce::int64> deviceSamples { 0 }, busyMicros { 0 };
    juce::AudioBuffer<float> scratch;
    // message thread: what the timer sent to the page, for getEventStats()
    double eventBytes = 0, eventCount = 0, eventWindowStart = 0;
    double eventBytesPerSec = 0, eventsPerSec = 0;
};
