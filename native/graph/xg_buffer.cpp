// AudioBufferSourceNode: port of Blink's AudioBufferSourceHandler (scheduling, grains, loops, fast and
// interpolated paths, HandleStoppableSourceNode).
#include "xg_nodes.h"
#include <limits>

namespace xg
{
namespace
{
constexpr double kMaxRate = 1024.0;

double timeToFloatingSampleFrame (double time, double sr)
{
    const double frame = time * sr, rf = std::round (frame);
    const double tol = std::max (rf, 1.0) * (10.0 * std::numeric_limits<double>::epsilon());
    return std::fabs (frame - rf) <= tol ? rf : frame;
}

size_t timeToSampleFrameNearest (double time, double sr)
{
    double f = std::round (time * sr * 1024.0) / 1024.0;
    f = std::round (f);
    return f >= 1.8e19 ? (size_t) -1 : (size_t) f;
}

inline double bufferDuration (const BufferData& b) { return (double) b.length / b.sampleRate; }
}

AudioBufferSourceNode::AudioBufferSourceNode (Context& c) : ScheduledSource (c, 0, 1)
{
    type = "buffersource";
    playbackRate = &addParam (std::make_unique<Param> ("playbackRate", 1.0f, -3.4028235e38f, 3.4028235e38f, false, true));
    detune = &addParam (std::make_unique<Param> ("detune", 0.0f, -3.4028235e38f, 3.4028235e38f, false, true));
}

bool AudioBufferSourceNode::setProp (const std::string& name, Value& v)
{
    if (name == "buffer")
    {
        auto b = v.kind == Value::Kind::Null ? nullptr : ctx.buffer ((int) v.num);
        buffer = b;
        if (buffer)
        {
            outputs[0].setChannels ((int) buffer->channels.size());
            if (isGrain) clampGrainParameters();
        }
        updateEffectiveLoopPoints();
        virtualReadIndex = 0;
        bufferPlayedFrames = 0;
        return true;
    }
    if (name == "loop") { loop = v.truthy(); if (loop) didSetLooping = true; updateEffectiveLoopPoints(); return true; }
    if (name == "loopStart") { loopStart = v.num; updateEffectiveLoopPoints(); return true; }
    if (name == "loopEnd") { loopEnd = v.num; updateEffectiveLoopPoints(); return true; }
    return Node::setProp (name, v);
}

void AudioBufferSourceNode::start (double when, double offset, double duration, bool hasDur)
{
    if (state != State::Unscheduled || ! (when >= 0)) return;
    if (std::isnan (offset))                                   // start(when): no grain
    {
        startTime = std::max (when, currentTime());
        state = State::Scheduled;
        ctx.startedSource (this);
        return;
    }
    if (offset < 0 || (hasDur && duration < 0)) return;
    hasDuration = hasDur;
    isGrain = true;
    grainOffset = offset;
    grainDuration = hasDur ? duration : (buffer ? bufferDuration (*buffer) : 0);
    startTime = std::max (when, currentTime());
    if (buffer) clampGrainParameters();
    state = State::Scheduled;
    ctx.startedSource (this);
}

void AudioBufferSourceNode::clampGrainParameters()
{
    const double dur = bufferDuration (*buffer);
    grainOffset = std::clamp (grainOffset, 0.0, dur);
    grainDuration = ! hasDuration ? std::numeric_limits<double>::infinity()
                                  : std::clamp (grainDuration, 0.0, std::numeric_limits<double>::infinity());
    if (playbackRate->value() == 1.0f && detune->value() == 0.0f)
        virtualReadIndex = (double) timeToSampleFrameNearest (grainOffset, buffer->sampleRate);
    else
        virtualReadIndex = grainOffset * buffer->sampleRate;
}

void AudioBufferSourceNode::updateEffectiveLoopPoints()
{
    if (! buffer) { virtualLoopStart = virtualLoopEnd = 0; return; }
    const double dur = bufferDuration (*buffer), sr = buffer->sampleRate, len = (double) buffer->length;
    virtualLoopStart = 0;
    virtualLoopEnd = len;
    if (! loop) return;
    const double s = std::clamp (loopStart, 0.0, dur);
    const double e = loopEnd == 0.0 ? dur : std::clamp (loopEnd, 0.0, dur);
    if (s < e)
    {
        if (s > 0.0) virtualLoopStart = timeToFloatingSampleFrame (s, sr);
        if (e < dur) virtualLoopEnd = timeToFloatingSampleFrame (e, sr);
    }
    if (virtualLoopStart >= virtualLoopEnd) { virtualLoopStart = 0; virtualLoopEnd = len; }
}

double AudioBufferSourceNode::computePlaybackRate()
{
    const double srf = buffer ? buffer->sampleRate / sampleRate() : 1.0;
    double rate = srf * (double) playbackRate->finalValue (frame(), sampleRate(), ctx.quantum);
    rate *= std::pow (2.0, (double) detune->finalValue (frame(), sampleRate(), ctx.quantum) / 1200);
    rate = std::clamp (rate, -kMaxRate, kMaxRate);
    if (rate < minPlaybackRate) minPlaybackRate = rate;
    return rate;
}

void AudioBufferSourceNode::handleStoppable()
{
    if (endTime >= 0 && currentTime() >= endTime) { finish(); return; }
    const bool finite = ! didSetLooping || hasDuration;
    if (finite && buffer && (state == State::Playing || state == State::Scheduled) && minPlaybackRate > 0)
    {
        const double sourceDuration = hasDuration ? grainDuration : bufferDuration (*buffer);
        double stopTime = startTime + sourceDuration / minPlaybackRate;
        stopTime += std::max (256.0, 2.0 * kQuantum) / sampleRate();
        if (currentTime() > stopTime) finish();
    }
}

void AudioBufferSourceNode::renderSilenceAndFinish (Bus& bus, size_t index, size_t frames)
{
    if (frames > 0)
        for (int c = 0; c < bus.channels; ++c) std::fill (bus.ch (c) + index, bus.ch (c) + index + frames, 0.0f);
    finish();
}

void AudioBufferSourceNode::process()
{
    Bus& out = outputs[0];
    if (! buffer)
    {
        out.zero();
        if (state != State::Unscheduled) finish();
        return;
    }
    out.setChannels ((int) buffer->channels.size());
    const Info info = updateSchedulingInfo (out);
    if (! info.frames) { out.zero(); return; }
    if (! renderFromBuffer (out, (unsigned) info.offset, (uint32_t) info.frames, info.startFrameOffset)) { out.zero(); return; }
    out.silent = false;
}

bool AudioBufferSourceNode::renderFromBuffer (Bus& bus, unsigned destOffset, uint32_t numberOfFrames, double startTimeOffset)
{
    const int nch = bus.channels;
    if (destOffset)
        for (int c = 0; c < nch; ++c) std::fill (bus.ch (c), bus.ch (c) + destOffset, 0.0f);
    unsigned writeIndex = destOffset;
    const uint32_t bufferLength = (uint32_t) buffer->length;
    const double vStart = virtualLoopStart, vEnd = virtualLoopEnd, vDelta = vEnd - vStart;
    const double rate = computePlaybackRate();
    if (std::fabs (rate) > vDelta) return false;
    double vri = virtualReadIndex;
    size_t framesToProcess = numberOfFrames;
    if (rate >= 0)
    {
        if (loop && vri >= vEnd)
        {
            vri = std::min (vStart, (double) (bufferLength - 1));
            virtualReadIndex = vri;
        }
        if (startTimeOffset < 0 && rate != 0)
        {
            const double skipped = std::fabs (startTimeOffset * rate);
            vri += skipped;
            bufferPlayedFrames += skipped;
        }
    }
    else
    {
        if (loop && vri < vStart) { vri = vStart; virtualReadIndex = vri; }
        if (startTimeOffset < 0)
        {
            const double skipped = std::fabs (startTimeOffset * rate);
            vri -= skipped;
            bufferPlayedFrames += skipped;
        }
        while (framesToProcess > 0 && vri >= bufferLength)
        {
            for (int c = 0; c < nch; ++c) bus.ch (c)[writeIndex] = 0.0f;
            ++writeIndex;
            vri += rate;
            framesToProcess--;
        }
    }
    bool stopping = false;
    if (hasDuration)
    {
        const double maxSourceFrames = grainDuration * buffer->sampleRate;
        const double left = maxSourceFrames - bufferPlayedFrames;
        if (left <= 0.0) { framesToProcess = 0; stopping = true; }
        else if (rate != 0.0)
        {
            const double until = std::ceil (left / std::fabs (rate));
            if (until < (double) framesToProcess) { framesToProcess = (size_t) until; stopping = true; }
        }
    }
    if (! loop && ((rate >= 0 && vri >= bufferLength) || (rate < 0 && vri < 0)))
    {
        vri = std::clamp (vri, 0.0, (double) bufferLength);
        framesToProcess = 0;
        stopping = true;
    }
    else if (loop && vri < 0.0)
    {
        if (vDelta > 0.0)
        {
            const double underflow = vStart - vri;
            vri = vEnd - std::fmod (underflow, vDelta);
            if (vri >= vEnd || vri < 0.0) vri = std::clamp (vStart, 0.0, (double) bufferLength);
        }
        else
        {
            vri = std::clamp (vStart, 0.0, (double) bufferLength);
        }
    }

    if (rate == 1 && vri == std::floor (vri) && vDelta == std::floor (vDelta) && vEnd == std::floor (vEnd))
    {
        // ProcessFastPath
        unsigned readIndex = (unsigned) vri;
        const unsigned deltaFrames = (unsigned) vDelta, endFrame = (unsigned) vEnd;
        while (framesToProcess > 0)
        {
            const size_t toEnd = readIndex < endFrame ? endFrame - readIndex : 0;
            const size_t now = std::min (toEnd, framesToProcess);
            for (int c = 0; c < nch; ++c)
            {
                const auto& src = buffer->channels[(size_t) c];
                float* d = bus.ch (c) + writeIndex;
                if (! src.empty()) std::copy_n (src.data() + readIndex, now, d);
                else std::fill (d, d + now, 0.0f);
            }
            writeIndex += (unsigned) now;
            readIndex += (unsigned) now;
            framesToProcess -= now;
            double tmp = readIndex;
            if (deltaFrames <= 0) { finish(); break; }
            if (tmp >= endFrame)
            {
                if (! loop)
                {
                    renderSilenceAndFinish (bus, writeIndex, framesToProcess);
                    readIndex = std::min (readIndex, bufferLength);
                    break;
                }
                const double overflow = tmp - endFrame;
                tmp = endFrame - deltaFrames + std::fmod (overflow, (double) deltaFrames);
            }
            readIndex = (unsigned) tmp;
        }
        vri = readIndex;
    }
    else if (framesToProcess > 0)
    {
        // ProcessInterpolatedPath
        for (size_t i = 0; i < framesToProcess; ++i)
        {
            const size_t remaining = framesToProcess - i - 1;
            const unsigned readIndex = (unsigned) vri;
            const double f = vri - readIndex;
            unsigned readIndex2 = readIndex + 1;
            if (loop && readIndex < vEnd && readIndex2 >= vEnd)
            {
                double wrapped;
                if (vDelta >= 1.0) wrapped = vri + 1.0 - vDelta;
                else if (vDelta > 0) wrapped = vStart + std::fmod (vri + 1.0 - vStart, vDelta);
                else wrapped = vStart;
                readIndex2 = wrapped >= 0 ? (unsigned) wrapped : 0;
            }
            else if (readIndex2 >= bufferLength)
                readIndex2 = readIndex;
            for (int c = 0; c < nch; ++c)
            {
                const auto& src = buffer->channels[(size_t) c];
                float* d = bus.ch (c);
                if (! src.empty())
                {
                    const size_t maxIndex = src.size() - 1;
                    const size_t i1 = std::min<size_t> (readIndex, maxIndex), i2 = std::min<size_t> (readIndex2, maxIndex);
                    double sample;
                    if (i1 == i2 && i1 >= 1)
                    {
                        const double s1 = src[i1 - 1], s2 = src[i1];
                        sample = s2 + (s2 - s1) * f;
                    }
                    else
                    {
                        const double s1 = src[i1], s2 = src[i2];
                        sample = (1.0 - f) * s1 + f * s2;
                    }
                    d[writeIndex] = (float) std::clamp (sample, (double) -std::numeric_limits<float>::max(), (double) std::numeric_limits<float>::max());
                }
                else d[writeIndex] = 0;
            }
            ++writeIndex;
            vri += rate;
            if (vDelta <= 0) { finish(); break; }
            if (rate >= 0 && vri >= vEnd)
            {
                if (! loop)
                {
                    renderSilenceAndFinish (bus, writeIndex, remaining);
                    vri = std::min (vri, (double) bufferLength);
                    break;
                }
                const double overflow = vri - vEnd;
                vri = vEnd - vDelta + std::fmod (overflow, vDelta);
            }
            else if (rate < 0 && vri < vStart)
            {
                if (! loop)
                {
                    renderSilenceAndFinish (bus, writeIndex, remaining);
                    vri = std::max (0.0, vri);
                    break;
                }
                const double overflow = vStart - vri;
                vri = vStart + vDelta - std::fmod (overflow, vDelta);
            }
        }
    }
    if (rate != 0) bufferPlayedFrames += (double) (writeIndex - destOffset) * std::fabs (rate);
    if (stopping)
    {
        const size_t total = destOffset + numberOfFrames;
        renderSilenceAndFinish (bus, writeIndex, writeIndex < total ? total - writeIndex : 0);
    }
    virtualReadIndex = vri;
    return true;
}
}
