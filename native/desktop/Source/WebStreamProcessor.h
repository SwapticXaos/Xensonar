#pragma once
#include <JuceHeader.h>

/* The web instrument's audio, arriving from the WebView (one stream per AudioContext), as a graph source.
   The WebView keeps its own audio clock; each stream is resampled to the device rate with a slowly steered ratio that
   holds its FIFO at the target fill (drift and jitter of the bridge are absorbed there, never by clicks or gaps). */
class WebStreamProcessor : public juce::AudioProcessor
{
public:
    static constexpr int maxStreams = 8;

    WebStreamProcessor();

    /* message thread: PCM from the bridge, interleaved stereo float32. Returns false when the stream table is full. */
    bool push (const juce::String& streamId, double sampleRate, const float* interleaved, int frames);
    void setTargetLatencyMs (double ms)            { targetMs.store (juce::jlimit (10.0, 500.0, ms)); }
    double getTargetLatencyMs() const              { return targetMs.load(); }
    juce::var getStats() const;                    // per stream: fill, underruns, rate

    // AudioProcessor
    const juce::String getName() const override    { return "XenSonar (web instrument)"; }
    void prepareToPlay (double sampleRate, int maximumExpectedSamplesPerBlock) override;
    void releaseResources() override {}
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    double getTailLengthSeconds() const override   { return 0; }
    bool acceptsMidi() const override              { return false; }
    bool producesMidi() const override             { return false; }
    juce::AudioProcessorEditor* createEditor() override { return nullptr; }
    bool hasEditor() const override                { return false; }
    int getNumPrograms() override                  { return 1; }
    int getCurrentProgram() override               { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}

private:
    struct Stream
    {
        static constexpr int capacity = 1 << 17;          // ~2.7 s at 48 kHz
        juce::String id;                                  // written before `active` is published
        std::atomic<bool> active { false };
        // Claim only while reading or recycling a slot, never while pushing normal PCM.
        std::atomic_flag readingOrRecycling = ATOMIC_FLAG_INIT;
        bool resetReader = true;
        std::atomic<double> sourceRate { 48000.0 };
        juce::AbstractFifo fifo { capacity };
        juce::AudioBuffer<float> ring { 2, capacity };
        juce::LagrangeInterpolator interp[2];
        double drift = 1.0, previousRatio = 1.0;
        bool primed = false;
        int fadeIn = 0;                                   // samples of fade-in left after (re)priming: no click
        // adaptive cushion (audio thread only): +5 ms per underrun, back towards the set minimum after 10 s without one
        double extraMs = 0.0, quietSeconds = 0.0;
        std::atomic<double> effectiveMs { 0.0 };
        // arrival gaps (message thread): the longest gap between two pushes, held 10 s, then 1 ms less per second.
        // The page delivers in bursts (gaps of 40-90 ms seen on Linux); the cushion covers the gap from the start
        // instead of learning it from audible underruns.
        double lastPushHiRes = 0.0, gapPeak = 0.0, gapPeakAt = 0.0;
        std::atomic<double> gapPeakMs { 0.0 };
        std::atomic<int> underruns { 0 }, overruns { 0 };
        std::atomic<juce::int64> lastPushMs { 0 };
        // XEN_DESKTOP_LATENCY_PROBE: wall-clock times of the first loud block after silence, arriving / leaving
        juce::int64 pushQuietSince = 0, outQuietSince = 0;
        std::atomic<juce::int64> outOnsetMs { 0 };
    };

    Stream* streamFor (const juce::String& id);
    void render (Stream&, juce::AudioBuffer<float>& out, int numSamples);

    mutable std::mutex idMutex;                              // guards Stream::id between HTTP push and message-thread getStats
    std::array<Stream, maxStreams> streams;
    juce::AudioBuffer<float> scratch;
    double deviceRate = 48000.0;
    std::atomic<double> targetMs { 30.0 };
    const bool probe = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LATENCY_PROBE", {}).isNotEmpty();
};
