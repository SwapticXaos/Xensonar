// AudioParam timeline: a port of Blink's AudioParamHandler (audio_param_handler.cc). The x86 SIMD paths of Blink are
// reproduced with scalar float arithmetic in the same operation order, so that values match Chromium on x86-64.
#include "xg_core.h"
#include "xg_node.h"

namespace xg
{
namespace
{
constexpr float kTimeConstantsToConverge = 10.0f;
constexpr float kSetTargetThreshold = 4.539992976248485e-05f;

bool hasSetTargetConverged (float value, float target, double currentTime, double startTime, double timeConstant)
{
    if (currentTime > startTime + kTimeConstantsToConverge * timeConstant) return true;
    if (target == 0 && std::fabs (value) < kSetTargetThreshold) return true;
    if (target != 0 && std::fabs (target - value) < kSetTargetThreshold * std::fabs (value)) return true;
    return false;
}

float linearRampAtTime (double t, float v1, double t1, float v2, double t2)
{
    if (t >= t2) return v2;
    if (t <= t1) return v1;
    return (float) (v1 + (v2 - v1) * (t - t1) / (t2 - t1));
}

float exponentialRampAtTime (double t, float v1, double t1, float v2, double t2)
{
    if (t >= t2) return v2;
    if (t <= t1 || v1 == 0.0f || v2 == 0.0f || std::signbit (v1) != std::signbit (v2)) return v1;
    return (float) (v1 * std::pow (v2 / v1, (t - t1) / (t2 - t1)));
}

float valueCurveAtTime (double t, double t1, double duration, const std::vector<float>& curve)
{
    if (t <= t1 || duration <= 0) return curve.front();
    const double maxIndex = (double) curve.size() - 1;
    const double idx = maxIndex * ((t - t1) / duration);
    if (idx >= maxIndex) return curve.back();
    const size_t k = (size_t) idx;
    return (float) std::lerp ((double) curve[k], (double) curve[k + 1], idx - (double) k);
}

size_t effectiveInsertFrame (size_t currentFrame, double now, double sampleRate)
{
    if (sampleRate > 0.0 && now > 0.0 && std::isfinite (now))
        return std::max (currentFrame, (size_t) std::llround (now * sampleRate));
    return currentFrame;
}
}

double discreteTimeConstant (double timeConstant, double sampleRate) { return 1 - std::exp (-1 / (sampleRate * timeConstant)); }

std::unique_ptr<ParamEvent> ParamEvent::clone() const
{
    auto e = std::make_unique<ParamEvent>();
    e->type = type; e->value = value; e->time = time; e->initialValue = initialValue; e->callTime = callTime;
    e->timeConstant = timeConstant; e->duration = duration; e->curve = curve; e->curvePointsPerSecond = curvePointsPerSecond;
    e->curveEndValue = curveEndValue; e->hasDefaultCancelledValue = hasDefaultCancelledValue;
    return e;
}

std::unique_ptr<ParamEvent> Param::acquireEvent (ParamEvent::Type type, float value, double time)
{
    std::unique_ptr<ParamEvent> e;
    if (! freeEvents.empty())
    {
        e = std::move (freeEvents.back());
        freeEvents.pop_back();
        e->initialValue = 0;
        e->callTime = 0;
        e->timeConstant = 0;
        e->duration = 0;
        e->curve.clear();
        e->curvePointsPerSecond = 0;
        e->curveEndValue = 0;
        e->saved.reset();
        e->hasDefaultCancelledValue = false;
        e->isNew = true;
    }
    else
    {
        e = std::make_unique<ParamEvent>();
    }
    e->type = type;
    e->value = value;
    e->time = time;
    return e;
}

void Param::recycleEvent (std::unique_ptr<ParamEvent> e)
{
    if (! e) return;
    if (e->saved) recycleEvent (std::move (e->saved));
    if (freeEvents.size() < 16 && e->curve.capacity() == 0)
        freeEvents.push_back (std::move (e));
}

// ---------------------------------------------------------------- inserting events

void Param::setValueAtTime (float v, double t, double now)
{
    if (! (t >= 0)) return;
    insertEvent (acquireEvent (ParamEvent::Type::SetValue, v, std::max (t, now)),
                 effectiveInsertFrame (currentFrame, now, sampleRateForInsert), sampleRateForInsert);
}

void Param::linearRampToValueAtTime (float v, double t, float initial, double callTime, double now)
{
    if (! (t >= 0)) return;
    auto e = acquireEvent (ParamEvent::Type::LinearRamp, v, std::max (t, now));
    e->initialValue = initial; e->callTime = callTime;
    insertEvent (std::move (e), effectiveInsertFrame (currentFrame, now, sampleRateForInsert), sampleRateForInsert);
}

void Param::exponentialRampToValueAtTime (float v, double t, float initial, double callTime, double now)
{
    if (! (t >= 0) || v == 0) return;                          // Blink throws for 0 (and denormals)
    auto e = acquireEvent (ParamEvent::Type::ExponentialRamp, v, std::max (t, now));
    e->initialValue = initial; e->callTime = callTime;
    insertEvent (std::move (e), effectiveInsertFrame (currentFrame, now, sampleRateForInsert), sampleRateForInsert);
}

void Param::setTargetAtTime (float target, double t, double timeConstant, double now)
{
    if (! (t >= 0) || ! (timeConstant >= 0)) return;
    t = std::max (t, now);
    // Exact same-timestamp SetTarget immediately supersedes the trailing SetTarget with zero intervening frames.
    if (timeConstant > 0.0 && ! events.empty()
        && events.back()->type == ParamEvent::Type::SetTarget && events.back()->time == t)
    {
        events.back()->value = target;
        events.back()->timeConstant = timeConstant;
        events.back()->isNew = true;
        return;
    }
    const size_t frame = effectiveInsertFrame (currentFrame, now, sampleRateForInsert);
    if (timeConstant == 0)
        insertEvent (acquireEvent (ParamEvent::Type::SetValue, target, t), frame, sampleRateForInsert);
    else
    {
        auto e = acquireEvent (ParamEvent::Type::SetTarget, target, t);
        e->timeConstant = timeConstant;
        insertEvent (std::move (e), frame, sampleRateForInsert);
    }
}

void Param::setValueCurveAtTime (std::vector<float> curve, double t, double duration, double now)
{
    if (! (t >= 0) || ! (duration > 0) || curve.size() < 2) return;
    t = std::max (t, now);
    const size_t frame = effectiveInsertFrame (currentFrame, now, sampleRateForInsert);
    auto e = acquireEvent (ParamEvent::Type::SetValueCurve, 0, t);
    e->duration = duration;
    e->curvePointsPerSecond = (double) (curve.size() - 1) / duration;
    e->curveEndValue = curve.back();
    const float endValue = curve.back();
    e->curve = std::move (curve);
    if (! insertEvent (std::move (e), frame, sampleRateForInsert)) return;
    insertEvent (acquireEvent (ParamEvent::Type::SetValueCurveEnd, endValue, t + duration), frame, sampleRateForInsert);
}

bool Param::insertEvent (std::unique_ptr<ParamEvent> event, size_t frame, double sampleRate)
{
    const double insertTime = event->time;
    if (! events.empty())
    {
        size_t skipped = 0;
        for (size_t i = 0; i < events.size(); ++i)
        {
            const ParamEvent* next = i + 1 < events.size() ? events[i + 1].get() : nullptr;
            if (isEventCurrent (events[i].get(), next, frame, sampleRate)) break;
            ++skipped;
        }
        if (skipped > 0) removeOldEvents (skipped);
    }
    if (events.empty() && (event->type == ParamEvent::Type::LinearRamp || event->type == ParamEvent::Type::ExponentialRamp))
        events.insert (events.begin(), acquireEvent (ParamEvent::Type::SetValue, event->initialValue, (double) frame / sampleRate));
    if (events.empty())
    {
        events.push_back (std::move (event));
        return true;
    }
    size_t idx = events.size();
    size_t ub = idx - 1;
    if (events.back()->time > insertTime)
    {
        auto it = std::upper_bound (events.begin(), events.end(), insertTime,
                                    [] (double v, const std::unique_ptr<ParamEvent>& e) { return v < e->time; });
        idx = (size_t) std::distance (events.begin(), it);
        ub = idx;
    }
    using T = ParamEvent::Type;
    auto overlapScan = [&] (auto&& test) -> bool
    {
        for (int i = (int) std::min (ub, events.size() - 1); i >= 0; --i)
        {
            const T tt = events[(size_t) i]->type;
            if (tt == T::SetValueCurveEnd || tt == T::CancelValues) continue;
            if (test (*events[(size_t) i])) return false;
            if (events[(size_t) i]->time < insertTime) break;
        }
        return true;
    };
    if (event->type == T::SetValueCurve)
    {
        const double endTime = event->time + event->duration;
        if (! overlapScan ([&] (const ParamEvent& e)
            {
                if (e.type == T::SetValueCurve)
                    return event->time < e.time + e.duration && e.time < endTime;
                return e.time > event->time && e.time < endTime;
            })) { recycleEvent (std::move (event)); return false; }
    }
    else if (event->type != T::SetValueCurveEnd && event->type != T::CancelValues)
    {
        if (! overlapScan ([&] (const ParamEvent& e)
            { return e.type == T::SetValueCurve && event->time >= e.time && event->time < e.time + e.duration; }))
            { recycleEvent (std::move (event)); return false; }
    }
    events.insert (events.begin() + (std::ptrdiff_t) idx, std::move (event));
    return true;
}

void Param::cancelScheduledValues (double t, double now)
{
    if (! (t >= 0)) return;
    t = std::max (t, now);
    for (size_t i = 0; i < events.size(); ++i)
    {
        const double s = events[i]->time;
        if (s >= t || (events[i]->type == ParamEvent::Type::SetValueCurve && s <= t && s + events[i]->duration > t))
        {
            removeCancelledEvents (i);
            break;
        }
    }
}

void Param::cancelAndHoldAtTime (double t, double now)
{
    if (! (t >= 0)) return;
    using T = ParamEvent::Type;
    t = std::max (t, now);
    size_t i = 0;
    for (; i < events.size(); ++i)
        if (events[i]->time > t) break;
    size_t cancelledIndex = i;
    if (i > 0 && (events[i - 1]->type == T::SetTarget || events[i - 1]->type == T::SetValueCurve))
        cancelledIndex = i - 1;
    else if (i >= events.size())
        return;

    ParamEvent* cancelled = events[cancelledIndex].get();
    const T type = cancelled->type;
    std::unique_ptr<ParamEvent> newEvent, newSetValue;
    switch (type)
    {
        case T::LinearRamp:
        case T::ExponentialRamp:
        case T::CancelValues:
        {
            ParamEvent* source = type == T::CancelValues ? cancelled->saved.get() : cancelled;
            if (source)
            {
                const bool resolved = type == T::CancelValues && cancelled->hasDefaultCancelledValue;
                auto saved = source->clone();
                saved->value = resolved ? cancelled->value : source->value;
                saved->time = resolved ? cancelled->time : source->time;
                saved->hasDefaultCancelledValue = false;
                saved->saved.reset();
                newEvent = acquireEvent (T::CancelValues, 0, t);
                newEvent->saved = std::move (saved);
            }
            break;
        }
        case T::SetTarget:
            if (cancelled->time < t)
            {
                ++cancelledIndex;
                newEvent = acquireEvent (T::CancelValues, 0, t);
            }
            break;
        case T::SetValueCurve:
            if (cancelled->time < t)
            {
                if (t > cancelled->time + cancelled->duration)
                    ++cancelledIndex;
                else
                {
                    const double newDuration = t - cancelled->time;
                    const float endValue = valueCurveAtTime (t, cancelled->time, cancelled->duration, cancelled->curve);
                    newEvent = cancelled->clone();
                    newEvent->duration = newDuration;
                    newEvent->curveEndValue = endValue;
                    newSetValue = acquireEvent (T::SetValue, endValue, cancelled->time + newDuration);
                }
            }
            break;
        case T::SetValue:
        case T::SetValueCurveEnd:
            break;
    }
    if (cancelledIndex < events.size()) removeCancelledEvents (cancelledIndex);
    if (newEvent)
    {
        insertEvent (std::move (newEvent), currentFrame, sampleRateForInsert);
        if (newSetValue) insertEvent (std::move (newSetValue), currentFrame, sampleRateForInsert);
    }
}

void Param::removeCancelledEvents (size_t first)
{
    for (size_t i = first; i < events.size(); ++i)
        recycleEvent (std::move (events[i]));
    events.erase (events.begin() + (std::ptrdiff_t) first, events.end());
}

void Param::removeOldEvents (size_t count)
{
    const size_t n = events.size();
    if (n > 1)
    {
        const size_t k = std::min (count, n - 1);
        for (size_t i = 0; i < k; ++i)
            recycleEvent (std::move (events[i]));
        events.erase (events.begin(), events.begin() + (std::ptrdiff_t) k);
    }
}

// ---------------------------------------------------------------- rendering

bool Param::isEventCurrent (const ParamEvent* e, const ParamEvent* next, size_t frame, double sr) const
{
    if (! next) return true;
    if (next->time * sr >= (double) frame) return true;
    const double ef = e->time * sr;
    return (e->type == ParamEvent::Type::SetValue || e->type == ParamEvent::Type::SetValueCurveEnd)
        && ef <= (double) frame && (double) frame < ef + 1;
}

void Param::clampNewEventsToCurrentTime (double currentTime)
{
    bool clamped = false;
    for (auto& e : events)
    {
        if (! e->isNew) continue;
        e->isNew = false;
        if (e->type == ParamEvent::Type::SetValueCurve || e->type == ParamEvent::Type::SetValueCurveEnd) continue;
        if (e->time < currentTime) { e->time = currentTime; clamped = true; }
    }
    if (clamped)
        std::stable_sort (events.begin(), events.end(), [] (const auto& a, const auto& b) { return a->time < b->time; });
}

bool Param::handleAllEventsInThePast (double currentTime, double sr, float& defaultValue, float* values, size_t n)
{
    const ParamEvent* last = events.back().get();
    if (last->time + 1.5 * kQuantum / sr < currentTime)
    {
        if (last->type == ParamEvent::Type::SetTarget)
        {
            if (hasSetTargetConverged (defaultValue, last->value, currentTime, last->time, last->timeConstant))
                defaultValue = last->value;
            else
                return false;
        }
        std::fill (values, values + n, defaultValue);
        removeOldEvents (events.size());
        return true;
    }
    return false;
}

float Param::valuesForFrameRange (size_t startFrame, size_t endFrame, float defaultValue, float* values, size_t n,
                                  double sr, double controlRate)
{
    valuesForFrameRangeImpl (startFrame, endFrame, defaultValue, values, n, sr, controlRate);
    const float fallback = std::isnan (defaultValue) ? this->defaultValue : defaultValue;
    for (size_t i = 0; i < n; ++i)
        values[i] = std::clamp (std::isnan (values[i]) ? fallback : values[i], minValue, maxValue);
    return values[n - 1];
}

void Param::valuesForFrameRangeImpl (size_t startFrame, size_t endFrame, float defaultValue, float* values, size_t n,
                                     double sr, double controlRate)
{
    using T = ParamEvent::Type;
    if (events.empty() || ((double) endFrame / sr <= events[0]->time))
    {
        std::fill (values, values + n, defaultValue);
        return;
    }
    clampNewEventsToCurrentTime ((double) startFrame / sr);
    if (handleAllEventsInThePast ((double) startFrame / sr, sr, defaultValue, values, n)) return;

    size_t currentFrame = startFrame, writeIndex = 0;
    {   // HandleFirstEvent
        const double firstTime = events[0]->time;
        if (firstTime > (double) startFrame / sr)
        {
            size_t fillToEnd = endFrame;
            const double firstFrame = std::ceil (firstTime * sr);
            if ((double) endFrame > firstFrame) fillToEnd = (size_t) firstFrame;
            size_t fillTo = std::min (fillToEnd - startFrame, n);
            std::fill (values + writeIndex, values + fillTo, defaultValue);
            writeIndex = fillTo;
            currentFrame += fillTo;
        }
    }

    float value = defaultValue;
    size_t skipped = 0;
    const size_t numberOfEvents = events.size();
    for (size_t i = 0; i < numberOfEvents && writeIndex < n; ++i)
    {
        ParamEvent* event = events[i].get();
        ParamEvent* next = i + 1 < numberOfEvents ? events[i + 1].get() : nullptr;
        if (! isEventCurrent (event, next, currentFrame, sr)) { ++skipped; continue; }

        // ProcessSetTargetFollowedByRamp
        if (event->type == T::SetTarget && next && (next->type == T::LinearRamp || next->type == T::ExponentialRamp))
        {
            const double startTime = std::clamp ((double) currentFrame / sr, event->time, next->time);
            if (std::fabs (2 * sr * event->time - 2 * (double) currentFrame + 1) <= 1)
            {
                if (const double elapsed = startTime - event->time; elapsed > 0.0)
                    value = (float) (event->value + ((double) value - event->value) * std::exp (-elapsed / event->timeConstant));
            }
            else
            {
                const double dtc = discreteTimeConstant (event->timeConstant, controlRate);
                value += (float) ((event->value - value) * dtc);
            }
            auto replacement = acquireEvent (T::SetValue, value, startTime);
            replacement->isNew = false;
            recycleEvent (std::move (events[i]));
            events[i] = std::move (replacement);
            event = events[i].get();
        }

        const float value1 = event->value;
        const double time1 = event->time;
        // HandleCancelValues
        float value2 = next ? next->value : value1;
        double time2 = next ? next->time : (double) endFrame / sr + 1;
        int nextType = next ? (int) next->type : -1;
        if (next && next->type == T::CancelValues && next->saved)
        {
            switch (event->type)
            {
                case T::CancelValues: case T::LinearRamp: case T::ExponentialRamp: case T::SetValueCurveEnd: case T::SetValue:
                {
                    const ParamEvent* saved = next->saved.get();
                    time2 = next->time;
                    nextType = (int) saved->type;
                    if (next->hasDefaultCancelledValue)
                        value2 = next->value;
                    else
                    {
                        if (saved->type == T::LinearRamp)
                            value2 = linearRampAtTime (next->time, value1, time1, saved->value, saved->time);
                        else if (saved->type == T::ExponentialRamp)
                            value2 = exponentialRampAtTime (next->time, value1, time1, saved->value, saved->time);
                        next->value = value2;
                        next->hasDefaultCancelledValue = true;
                    }
                    break;
                }
                default: break;
            }
        }

        const size_t fillToEnd = (double) endFrame > time2 * sr ? (size_t) std::ceil (time2 * sr) : endFrame;
        const size_t fillTo = std::min (fillToEnd - startFrame, n);

        if (nextType == (int) T::LinearRamp)
        {   // ProcessLinearRamp (x86 path of Blink)
            const double deltaTime = time2 - time1;
            const float k = deltaTime <= (double) std::numeric_limits<float>::min() ? 0.0f : (float) (1 / deltaTime);
            const float valueDelta = value2 - value1;
            if (fillTo > writeIndex)
            {
                const double sampleTime = std::clamp ((double) currentFrame / sr, time1, time2);
                const float invSr = (float) (1 / sr), base = (float) (sampleTime - time1), kd = k * valueDelta;
                float v[4];
                for (int j = 0; j < 4; ++j) v[j] = ((invSr * (float) j) + base) * kd + value1;
                const float inc = (float) (4 / sr * k * valueDelta);
                const size_t trunc = writeIndex + ((fillTo - writeIndex) / 4) * 4;
                currentFrame += trunc - writeIndex;
                for (; writeIndex < trunc; writeIndex += 4)
                    for (int j = 0; j < 4; ++j) { values[writeIndex + (size_t) j] = v[j]; v[j] += inc; }
            }
            if (writeIndex >= 1) value = values[writeIndex - 1];
            for (; writeIndex < fillTo; ++writeIndex)
            {
                const double sampleTime = std::clamp ((double) currentFrame / sr, time1, time2);
                const float x = (float) ((sampleTime - time1) * k);
                value = value1 + x * valueDelta;
                ++currentFrame;
                values[writeIndex] = value;
            }
        }
        else if (nextType == (int) T::ExponentialRamp)
        {   // ProcessExponentialRamp
            if (value1 * value2 <= 0 || time1 >= time2)
            {
                value = value1;
                std::fill (values + writeIndex, values + fillTo, value);
                currentFrame += fillTo - writeIndex;
                writeIndex = fillTo;
            }
            else
            {
                const double deltaTime = time2 - time1;
                const double numFrames = deltaTime * sr;
                const double multiplier = std::pow (value2 / value1, 1.0 / numFrames);
                const double sampleTime = std::clamp ((double) currentFrame / sr, time1, time2);
                value = (float) (value1 * std::pow (value2 / (double) value1, (sampleTime - time1) / deltaTime));
                double acc = value;
                for (; writeIndex < fillTo; ++writeIndex)
                {
                    value = (float) acc;
                    acc *= multiplier;
                    ++currentFrame;
                    values[writeIndex] = value;
                }
                if ((double) currentFrame > time2 * sr - 0.5) value = value2;
            }
        }
        else
        {
            switch (event->type)
            {
                case T::SetValue: case T::SetValueCurveEnd: case T::LinearRamp: case T::ExponentialRamp:
                    currentFrame = fillToEnd;
                    value = event->value;
                    std::fill (values + writeIndex, values + fillTo, value);
                    writeIndex = fillTo;
                    break;
                case T::CancelValues:
                {
                    if (event->hasDefaultCancelledValue)
                        value = event->value;
                    else
                    {
                        const double cancelFrame = time1 * sr;
                        if (i >= 1 && cancelFrame <= (double) currentFrame && (double) currentFrame < cancelFrame + 1)
                        {
                            const ParamEvent& last = *events[i - 1];
                            if (last.type == T::SetTarget)
                                value += (float) ((last.value - value) * discreteTimeConstant (last.timeConstant, controlRate));
                        }
                    }
                    std::fill (values + writeIndex, values + fillTo, value);
                    writeIndex = fillTo;
                    currentFrame = fillToEnd;
                    break;
                }
                case T::SetTarget:
                {   // ProcessSetTarget (x86 path of Blink)
                    const float target = value1;
                    const double tc = event->timeConstant;
                    const double dtc = discreteTimeConstant (tc, controlRate);
                    const double rampStartFrame = time1 * sr;
                    if (rampStartFrame <= (double) currentFrame && (double) currentFrame < rampStartFrame + 1)
                    {
                        if (const double elapsed = (double) currentFrame / sr - time1; elapsed > 0.0)
                            value = (float) (target + ((double) value - target) * std::exp (-elapsed / tc));
                    }
                    else
                        value += (float) ((target - value) * dtc);

                    if (hasSetTargetConverged (value, target, (double) currentFrame / sr, time1, tc))
                    {
                        currentFrame += fillTo - writeIndex;
                        std::fill (values + writeIndex, values + fillTo, target);
                        writeIndex = fillTo;
                    }
                    else
                    {
                        if (fillTo > writeIndex)
                        {
                            const float c0 = (float) dtc;
                            const float c1 = c0 * (2 - c0);
                            const float c2 = c0 * ((c0 - 3) * c0 + 3);
                            const float c3 = c0 * (c0 * ((4 - c0) * c0 - 6) + 4);
                            const size_t trunc = writeIndex + ((fillTo - writeIndex) / 4) * 4;
                            for (; writeIndex < trunc; writeIndex += 4)
                            {
                                const float delta = target - value;
                                values[writeIndex] = value + delta * 0.0f;
                                values[writeIndex + 1] = value + delta * c0;
                                values[writeIndex + 2] = value + delta * c1;
                                values[writeIndex + 3] = value + delta * c2;
                                value += delta * c3;
                            }
                        }
                        double acc = value;
                        for (; writeIndex < fillTo; ++writeIndex)
                        {
                            values[writeIndex] = (float) acc;
                            acc += (target - acc) * dtc;
                        }
                        if (writeIndex >= 1) value = values[writeIndex - 1];
                        currentFrame = fillToEnd;
                    }
                    break;
                }
                case T::SetValueCurve:
                {   // ProcessSetValueCurve (x86 path of Blink)
                    const std::vector<float>& curve = event->curve;
                    const float curveEnd = event->curveEndValue;
                    const double duration = event->duration;
                    double ppf = event->curvePointsPerSecond / sr;
                    size_t fillToEndC = fillToEnd;
                    size_t fillToC = fillTo;
                    if (curve.empty() || duration <= 0 || sr <= 0)
                    {
                        currentFrame = fillToEnd;
                        std::fill (values + writeIndex, values + fillTo, value);
                        writeIndex = fillTo;
                        break;
                    }
                    const size_t nextEventFillTo = fillTo;
                    {
                        const double curveEndFrame = std::ceil (sr * (time1 + duration));
                        fillToEndC = (double) endFrame > curveEndFrame ? (size_t) curveEndFrame : endFrame;
                    }
                    fillToC = fillToEndC < startFrame ? 0 : fillToEndC - startFrame;
                    fillToC = std::min ({ fillToC, n, nextEventFillTo });
                    const double maxIndex = (double) curve.size() - 1;
                    double cvi = 0;
                    if (time1 < (double) currentFrame / sr)
                    {
                        const double frameOffset = (double) currentFrame - time1 * sr;
                        if (frameOffset > 0) cvi = std::min (ppf * frameOffset, maxIndex);
                    }
                    ppf = std::min (ppf, maxIndex);
                    value = curveEnd;
                    size_t k = 0;
                    if (fillToC > writeIndex)
                    {
                        const float vcvi = (float) cvi, vppf = (float) ppf, nm1 = (float) (curve.size() - 1);
                        float vk[4] = { 0, 1, 2, 3 };
                        const size_t steps = ((fillToC - writeIndex) / 4) * 4;
                        const size_t trunc = writeIndex + steps;
                        for (; writeIndex < trunc; writeIndex += 4)
                            for (int j = 0; j < 4; ++j)
                            {
                                const float cur = vcvi + vk[j] * vppf;
                                vk[j] += 4.0f;
                                const int i0 = (int) std::min (cur, nm1);
                                const int i1 = (int) std::min (cur + 1.0f, nm1);
                                const float c0 = curve[(size_t) i0], c1 = curve[(size_t) i1];
                                const float delta = std::min (cur - (float) i0, 1.0f);
                                values[writeIndex + (size_t) j] = c0 + (c1 - c0) * delta;
                            }
                        k = steps;
                    }
                    if (writeIndex >= 1) value = values[writeIndex - 1];
                    for (; writeIndex < fillToC; ++writeIndex)
                    {
                        const double cur = cvi + (double) k * ppf;
                        size_t i0 = cur < (double) curve.size() ? (size_t) cur : curve.size() - 1;
                        const size_t i1 = std::min (i0 + 1, curve.size() - 1);
                        const float c0 = curve[i0], c1 = curve[i1];
                        const double delta = std::min (cur - (double) i0, 1.0);
                        ++k;
                        value = (float) (c0 + (c1 - c0) * delta);
                        values[writeIndex] = value;
                    }
                    if (writeIndex < nextEventFillTo)
                    {
                        value = curveEnd;
                        std::fill (values + writeIndex, values + nextEventFillTo, value);
                        writeIndex = nextEventFillTo;
                    }
                    currentFrame = startFrame + nextEventFillTo;
                    break;
                }
            }
        }
    }
    if (skipped > 0) removeOldEvents (skipped);
    std::fill (values + writeIndex, values + n, value);
}

bool Param::hasSampleAccurateValues (size_t frame, double sr) const
{
    if (! inputs.empty()) return true;
    if (events.empty()) return false;
    using T = ParamEvent::Type;
    if (events[0]->time > (double) (frame + kQuantum) / sr)
        switch (events[0]->type)
        {
            case T::SetTarget: case T::SetValue: case T::SetValueCurve: return false;
            default: break;
        }
    if (events.size() >= 2) return true;
    switch (events[0]->type)
    {
        case T::SetTarget: return events[0]->time <= (double) (frame + kQuantum) / sr;
        case T::SetValue: case T::LinearRamp: case T::ExponentialRamp: case T::CancelValues: case T::SetValueCurveEnd:
            return ! (events[0]->time < (double) frame / sr);
        case T::SetValueCurve:
        {
            const double now = (double) frame / sr;
            return events[0]->time <= now && now < events[0]->time + events[0]->duration;
        }
    }
    return true;
}

void Param::compute (float* values, size_t count, size_t frame, double sr, bool sampleAccurate, uint64_t q)
{
    static thread_local Bus scratchBus;
    currentFrame = frame;
    sampleRateForInsert = sr;
    const size_t n = sampleAccurate ? (size_t) kQuantum : 1;
    if (sampleAccurate)
    {
        const float last = valuesForFrameRange (frame, frame + kQuantum, intrinsic, values, kQuantum, sr, sr);
        intrinsic = std::clamp (std::isnan (last) ? defaultValue : last, minValue, maxValue);
    }
    else
    {
        float v = intrinsic;
        if (! events.empty() && (double) frame / sr >= events[0]->time)
        {
            float tmp = 0;
            v = valuesForFrameRange (frame, frame + 1, v, &tmp, 1, sr, sr / kQuantum);
        }
        v = std::clamp (std::isnan (v) ? defaultValue : v, minValue, maxValue);
        values[0] = v;
        intrinsic = v;
    }
    if (! inputs.empty())
    {
        for (auto& c : inputs)
        {
            const Bus& b = c.node->pullOutput (c.output, q);
            if (b.silent) continue;
            // mixed down to mono with speaker rules, then summed (unity gain)
            if (b.channels == 1)
                for (size_t i = 0; i < n; ++i) values[i] += b.ch (0)[i];
            else
            {
                scratchBus.setChannels (1);
                scratchBus.zero();
                scratchBus.sumFrom (b, true);
                for (size_t i = 0; i < n; ++i) values[i] += scratchBus.ch (0)[i];
            }
        }
        for (size_t i = 0; i < n; ++i)
            values[i] = std::clamp (std::isnan (values[i]) ? defaultValue : values[i], minValue, maxValue);
    }
    if (! sampleAccurate)
        std::fill (values + 1, values + count, values[0]);
}
}
