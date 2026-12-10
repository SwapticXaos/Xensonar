#pragma once
/* XenSonar native graph (NATIVE-GRAPH-01): a native implementation of the Web Audio rendering model.
   Algorithms follow Chromium's Blink implementation (third_party/blink/renderer/{modules/webaudio,platform/audio},
   BSD licence, see THIRD_PARTY_NOTICES.md) so that the native engine sounds like the browser.
   No JUCE dependency: the same sources build into the desktop app and into the offline renderer used by the A/B tests. */
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

namespace xg
{
constexpr int kQuantum = 128;
constexpr int kMaxChannels = 32;

/* One block of audio: up to kMaxChannels channels of kQuantum frames. The storage is fixed, `channels` is the
   number in use. `silent` is a hint (all zeros), as Chromium's AudioBus::IsSilent. */
struct Bus
{
    static constexpr int kDefaultCapChannels = 2;
    int channels = 1;
    int capChannels = kDefaultCapChannels;
    bool silent = true;
    std::vector<float> data;                                   // starts at stereo (1 KB), grows up to kMaxChannels

    Bus() : data ((size_t) kDefaultCapChannels * kQuantum, 0.0f) {}
    float* ch (int c)             { return data.data() + (size_t) c * kQuantum; }
    const float* ch (int c) const { return data.data() + (size_t) c * kQuantum; }
    void zero()                   { std::fill (data.begin(), data.begin() + (size_t) channels * kQuantum, 0.0f); silent = true; }
    void setChannels (int n)
    {
        channels = std::clamp (n, 1, kMaxChannels);
        if (channels > capChannels)
        {
            capChannels = channels;
            data.resize ((size_t) capChannels * kQuantum, 0.0f);
        }
    }
    void copyFrom (const Bus& src, bool speakers);             // mixes when channel counts differ
    void sumFrom (const Bus& src, bool speakers);
};

enum class CountMode { Max, ClampedMax, Explicit };
enum class Interp { Speakers, Discrete };

/* ---------------- AudioParam timeline (port of Blink's AudioParamHandler) ---------------- */

struct ParamEvent
{
    enum class Type { SetValue, LinearRamp, ExponentialRamp, SetTarget, SetValueCurve, SetValueCurveEnd, CancelValues };
    Type type = Type::SetValue;
    float value = 0;
    double time = 0;
    float initialValue = 0;
    double callTime = 0;
    double timeConstant = 0;
    double duration = 0;
    std::vector<float> curve;
    double curvePointsPerSecond = 0;
    float curveEndValue = 0;
    std::unique_ptr<ParamEvent> saved;
    bool hasDefaultCancelledValue = false;
    bool isNew = true;                                         // Blink's new_events_ set

    std::unique_ptr<ParamEvent> clone() const;
};

class Node;
struct Connection { Node* node; int output; };

class Param
{
public:
    Param (std::string name, float defaultValue, float minValue, float maxValue, bool audioRate, bool rateFixed = false)
        : name (std::move (name)), defaultValue (defaultValue), minValue (minValue), maxValue (maxValue),
          intrinsic (defaultValue), audioRate (audioRate), rateFixed (rateFixed)
    {
        events.reserve (32);
        freeEvents.reserve (16);
    }

    const std::string name;
    const float defaultValue, minValue, maxValue;

    // commands (audio thread, between quanta); `now` = context time at the start of the next quantum
    void setValue (float v)                     { intrinsic = std::clamp (v, minValue, maxValue); }
    void setValueAtTime (float v, double t, double now);
    void linearRampToValueAtTime (float v, double t, float initial, double callTime, double now);
    void exponentialRampToValueAtTime (float v, double t, float initial, double callTime, double now);
    void setTargetAtTime (float target, double t, double timeConstant, double now);
    void setValueCurveAtTime (std::vector<float> curve, double t, double duration, double now);
    void cancelScheduledValues (double t, double now);
    void cancelAndHoldAtTime (double t, double now);
    void setAutomationRate (bool aRate)         { if (! rateFixed) audioRate = aRate; }

    bool isAudioRate() const                    { return audioRate; }
    float value() const                         { return intrinsic; }

    // rendering: values for the quantum starting at `frame` (sample accurate when a-rate), inputs summed in
    // `count` values are written (kQuantum when sampleAccurate; k-rate fills `count` copies of the one value)
    void compute (float* out, size_t count, size_t frame, double sampleRate, bool sampleAccurate, uint64_t quantumIndex);
    bool hasSampleAccurateValues (size_t frame, double sampleRate) const;
    // k-rate value for the quantum (convenience)
    float finalValue (size_t frame, double sampleRate, uint64_t q) { float v; compute (&v, 1, frame, sampleRate, false, q); return v; }
    // Blink's CalculateSampleAccurateValues: sample accurate when a-rate, the k-rate value repeated otherwise
    void sampleAccurateValues (float* out, size_t frame, double sampleRate, uint64_t q) { compute (out, kQuantum, frame, sampleRate, audioRate, q); }

    std::vector<Connection> inputs;                            // node outputs connected to this param

private:
    std::unique_ptr<ParamEvent> acquireEvent (ParamEvent::Type type, float value, double time);
    void recycleEvent (std::unique_ptr<ParamEvent> e);
    bool insertEvent (std::unique_ptr<ParamEvent> e, size_t currentFrame, double sampleRate);
    bool isEventCurrent (const ParamEvent* e, const ParamEvent* next, size_t currentFrame, double sampleRate) const;
    void removeOldEvents (size_t count);
    void removeCancelledEvents (size_t first);
    void clampNewEventsToCurrentTime (double currentTime);
    bool handleAllEventsInThePast (double currentTime, double sampleRate, float& defaultValue, float* values, size_t n);
    float valuesForFrameRange (size_t startFrame, size_t endFrame, float defaultValue, float* values, size_t n,
                               double sampleRate, double controlRate);
    void valuesForFrameRangeImpl (size_t startFrame, size_t endFrame, float defaultValue, float* values, size_t n,
                                  double sampleRate, double controlRate);

    std::vector<std::unique_ptr<ParamEvent>> events;
    std::vector<std::unique_ptr<ParamEvent>> freeEvents;       // recycled ParamEvents (zero steady-state audio-thread alloc/free)
    float intrinsic;
    bool audioRate, rateFixed;
    size_t currentFrame = 0;                                   // frame of the quantum being rendered (for inserts)
    double sampleRateForInsert = 48000.0;
    std::array<float, kQuantum> scratch {};
};

double discreteTimeConstant (double timeConstant, double sampleRate);
}
