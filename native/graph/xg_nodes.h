#pragma once
// The node types of the native graph. Each follows its Blink handler (see the .cpp files for the sources).
#include "xg_node.h"
#include <map>

namespace xg
{
size_t timeToSampleFrameUp (double time, double sampleRate);

// ------------------------------------------------------------------ scheduled sources

class ScheduledSource : public Node
{
public:
    using Node::Node;
    enum class State { Unscheduled, Scheduled, Playing, Finished };
    void start (double when, double offset, double duration, bool hasDuration) override;
    void stop (double when) override;
    bool isSource() const override { return true; }
    bool sourceFinished() const override { return state == State::Finished; }
    bool propagatesSilence() const override { return ! (state == State::Playing || state == State::Scheduled); }
    void handleStoppable() override;

protected:
    struct Info { size_t offset = 0; size_t frames = 0; double startFrameOffset = 0; };
    Info updateSchedulingInfo (Bus& out);
    void finish();
    State state = State::Unscheduled;
    double startTime = 0, endTime = -1;                        // -1: no stop() yet
};

// ------------------------------------------------------------------ gain, constant

class GainNode : public Node
{
public:
    explicit GainNode (Context& c);
    void process() override;
    void processParamsOnly() override;
    Param* gain;
};

class ConstantSourceNode : public ScheduledSource
{
public:
    explicit ConstantSourceNode (Context& c);
    void process() override;
    Param* offset;
};

// ------------------------------------------------------------------ oscillator

struct PeriodicWaveTables
{
    unsigned size = 4096, ranges = 36;
    float lowestFundamental = 0, rateScale = 0;
    std::vector<std::vector<float>> tables;
    static std::shared_ptr<PeriodicWaveTables> create (float sampleRate, const std::vector<float>& real,
                                                       const std::vector<float>& imag, bool disableNormalization);
    static std::shared_ptr<const PeriodicWaveTables> basic (float sampleRate, int shape);
    static void prewarm (float sampleRate);
    void waveData (float fundamental, const float*& lower, const float*& higher, float& factor) const;
    void waveData4 (const float* fundamental, const float** lower, const float** higher, float* factor) const;
};

class OscillatorNode : public ScheduledSource
{
public:
    explicit OscillatorNode (Context& c);
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    Param* frequency;
    Param* detune;

private:
    bool phaseIncrements();
    std::shared_ptr<const PeriodicWaveTables> wave;
    double virtualReadIndex = 0;
    float kFrequency = 0, kDetune = 0;                         // k-rate values of this quantum
    float incs[kQuantum] {}, detunes[kQuantum] {};
};

// ------------------------------------------------------------------ buffer source

class AudioBufferSourceNode : public ScheduledSource
{
public:
    explicit AudioBufferSourceNode (Context& c);
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    void start (double when, double offset, double duration, bool hasDuration) override;
    bool propagatesSilence() const override { return ! (state == State::Playing || state == State::Scheduled); }
    void handleStoppable() override;
    Param* playbackRate;
    Param* detune;

private:
    bool renderFromBuffer (Bus& bus, unsigned destinationOffset, uint32_t frames, double startTimeOffset);
    void renderSilenceAndFinish (Bus& bus, size_t index, size_t frames);
    double computePlaybackRate();
    void clampGrainParameters();
    void updateEffectiveLoopPoints();
    std::shared_ptr<const BufferData> buffer;
    bool loop = false, isGrain = false, hasDuration = false, didSetLooping = false;
    double loopStart = 0, loopEnd = 0, grainOffset = 0, grainDuration = 0.020;
    double virtualReadIndex = 0, virtualLoopStart = 0, virtualLoopEnd = 0, bufferPlayedFrames = 0;
    double minPlaybackRate = 1.0;
};

// ------------------------------------------------------------------ filters and effects

class BiquadFilterNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    explicit BiquadFilterNode (Context& c);
    void process() override;
    void processParamsOnly() override;
    bool setProp (const std::string& name, Value& v) override;
    double tailTime() const override { return tail; }
    Param* frequency;
    Param* Q;
    Param* gain;
    Param* detune;

    struct Coefs { double b0[kQuantum], b1[kQuantum], b2[kQuantum], a1[kQuantum], a2[kQuantum]; };
    enum class Type { Lowpass, Highpass, Bandpass, Lowshelf, Highshelf, Peaking, Notch, Allpass };

private:
    void setParams (int index, double f, double q, double g);
    double tailFrame (int index, double maxFrame) const;
    Type filterType = Type::Lowpass;
    Coefs cf {};
    bool sampleAccurate = false;
    struct State { double x1 = 0, x2 = 0, y1 = 0, y2 = 0; };
    std::vector<State> state;
    bool justReset = true;
    float prevF = 0, prevQ = 0, prevG = 0, prevD = 0;
    double tail = 0;
    float fv[kQuantum], qv[kQuantum], gv[kQuantum], dv[kQuantum];
};

class DelayNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    DelayNode (Context& c, double maxDelay);
    void process() override;
    void processParamsOnly() override;
    double tailTime() const override { return maxDelay; }
    Param* delayTime;

private:
    double maxDelay;
    size_t length;
    int activeChannels = 1;
    std::vector<std::vector<float>> buffers;                   // pre-allocated stereo pool, grows if >2 channels
    size_t writeIndex = 0;
    size_t silentFrames = 0;
    float times[kQuantum];
};

class StereoPannerNode : public Node
{
public:
    explicit StereoPannerNode (Context& c);
    void process() override;
    void processParamsOnly() override;
    Param* pan;
};

// Blink's UpSampler / DownSampler (half-band, 2×), used by the WaveShaper's oversampling
class UpSampler
{
public:
    explicit UpSampler (unsigned blockSize);
    void process (const float* src, float* dst, size_t frames);
    void reset();
    size_t latencyFrames() const { return kernelLen / 2; }

private:
    const float* kernelRev = nullptr;
    size_t kernelLen = 0;
    std::vector<float> history, input, odd;
};

class DownSampler
{
public:
    explicit DownSampler (unsigned blockSize);
    void process (const float* src, float* dst, size_t srcFrames);
    void reset();
    size_t latencyFrames() const { return kernelLen / 2; }

private:
    const float* kernelRev = nullptr;
    size_t kernelLen = 0;
    std::vector<float> history, input, odd;
};

class WaveShaperNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    explicit WaveShaperNode (Context& c);
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    double tailTime() const override { return tail; }
    double latencyTime() const override { return latency; }

    struct Kernel
    {
        std::unique_ptr<UpSampler> up, up2;
        std::unique_ptr<DownSampler> down, down2;
        std::vector<float> t1, t2;
        void init();
        void reset();
        bool ready() const { return (bool) up; }
    };
    struct PreparedKernels { std::vector<Kernel> kernels; };
    static std::shared_ptr<PreparedKernels> prepareOversample (int channels = 2);
    static void prewarmKernels();

private:
    void curveValues (float* dst, const float* src, size_t n);
    void updateLatency();
    std::vector<Kernel> kernels;
    int activeChannels = 1;
    std::vector<float> curve;
    int oversample = 1;                                        // 1, 2, 4
    int silentQuanta = 8;
    double tail = 0, latency = 0;
    float vi[512], idx[512], v1[512], v2[512], fr[512];
};

class DynamicsCompressorNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    explicit DynamicsCompressorNode (Context& c);
    void process() override;
    void processParamsOnly() override;
    double tailTime() const override { return 5 * 0.325; }
    double latencyTime() const override { return lastPreDelayFrames / sampleRate(); }
    Param* threshold;
    Param* knee;
    Param* ratio;
    Param* attack;
    Param* release;
    float reduction = 0;

private:
    float kneeCurve (float x, float k) const;
    float saturate (float x, float k) const;
    float kAtSlope (float desiredSlope) const;
    float updateStaticCurve (float dbThreshold, float dbKnee, float ratio);
    void setPreDelayTime (float t);
    static constexpr int kMaxPreDelay = 1024, kPreDelayMask = 1023, kDefaultPreDelay = 256;
    float meteringReleaseK;
    float ratio_ = -1, slope = -1, linearThreshold = -1, dbThreshold = -1, dbKnee = -1, kneeThreshold = -1,
          dbKneeThreshold = -1, dbYKneeThreshold = -1, knee_ = -1;
    float detectorAverage = 0, compressorGain = 1, meteringGain = 1, dbMaxAttackCompressionDiff = -1;
    unsigned lastPreDelayFrames = kDefaultPreDelay;
    int preDelayRead = 0, preDelayWrite = kDefaultPreDelay;
    size_t silentFrames = 0;
    float preDelay[2][kMaxPreDelay] {};
};

// ------------------------------------------------------------------ routing, analysis

class ChannelSplitterNode : public Node
{
public:
    ChannelSplitterNode (Context& c, int outputs);
    void process() override;
};

class ChannelMergerNode : public Node
{
public:
    ChannelMergerNode (Context& c, int inputs);
    void process() override;
};

/* The analyser keeps the last 32768 samples (down-mixed to mono). JS asks for snapshots; the FFT, smoothing and
   dB conversion happen in the shim (synchronous getFloatFrequencyData). */
class AnalyserNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    explicit AnalyserNode (Context& c);
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    bool needsAutomaticPull() const override { return true; }
    bool propagatesSilence() const override { return false; }
    void snapshot (std::vector<float>& out, size_t n) const;   // the last n samples
    bool snapshotRequested = false;
    std::vector<float> pendingSnapshotBuf;                     // pre-allocated on message thread by Op::Analyse
    static constexpr size_t kInputSize = 32768 * 2;

private:
    std::vector<float> ring;
    Bus mono;
    size_t writeIndex = 0;
    size_t fftSize = 2048;
};

class ConvolverNode : public Node
{
public:
    bool requiresTailProcessing() const override { return true; }
    explicit ConvolverNode (Context& c);
    ~ConvolverNode() override;
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    double tailTime() const override;

    struct Kernel;
    struct Engine;
    // built on the message thread from "buffer" (and "normalize"), handed over as the "kernel" property
    struct Prepared { std::shared_ptr<const Kernel> kernel; std::unique_ptr<Engine> engine; ~Prepared(); };
    static std::shared_ptr<Prepared> prepare (const BufferData* ir, bool normalize);

private:
    std::shared_ptr<const Kernel> kernel;
    std::unique_ptr<Engine> engine;
    size_t silentFrames = 1ull << 30;
};
}
