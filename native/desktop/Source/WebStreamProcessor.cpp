#include "WebStreamProcessor.h"
#include "Log.h"

WebStreamProcessor::WebStreamProcessor()
    : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)) {}

WebStreamProcessor::Stream* WebStreamProcessor::streamFor (const juce::String& id)
{
    {
        const std::lock_guard<std::mutex> lock (idMutex);
        for (auto& s : streams)
            if (s.active.load() && s.id == id)
                return &s;
    }
    // A stream that has been silent for 10 s gives its slot to a new one (a closed preview context).
    const auto now = juce::Time::currentTimeMillis();
    for (auto& s : streams)
        if (! s.active.load() || now - s.lastPushMs.load() > 10000)
        {
            // The audio thread may already have seen active. Never reset a FIFO
            // under its reader. Skip a busy slot rather than waiting on audio.
            if (s.readingOrRecycling.test_and_set (std::memory_order_acquire)) continue;
            {
                const std::lock_guard<std::mutex> lock (idMutex);
                s.id = id;
            }
            s.fifo.reset();
            s.resetReader = true;
            s.pushQuietSince = 0;
            s.outOnsetMs.store (0);
            s.lastPushHiRes = s.gapPeak = s.gapPeakAt = 0.0;
            s.gapPeakMs.store (0.0);
            s.underruns = 0;
            s.overruns = 0;
            s.lastPushMs = now;
            s.active.store (true);
            s.readingOrRecycling.clear (std::memory_order_release);
            return &s;
        }
    return nullptr;
}

bool WebStreamProcessor::push (const juce::String& id, double sampleRate, const float* x, int frames)
{
    if (! (sampleRate >= 3000.0 && sampleRate <= 768000.0) || frames <= 0 || x == nullptr)
        return false;
    auto* s = streamFor (id);
    if (s == nullptr)
        return false;
    s->sourceRate.store (sampleRate);
    {
        const double t = juce::Time::getMillisecondCounterHiRes();
        const double gap = s->lastPushHiRes > 0.0 ? t - s->lastPushHiRes : 0.0;
        s->lastPushHiRes = t;
        if (gap < 300.0)                                   // longer: a pause of the page, not jitter
        {
            if (gap >= s->gapPeak) { s->gapPeak = gap; s->gapPeakAt = t; }
            else if (t - s->gapPeakAt > 10000.0) s->gapPeak = juce::jmax (gap, s->gapPeak - 0.001 * gap);
            s->gapPeakMs.store (s->gapPeak);
        }
    }
    s->lastPushMs.store (juce::Time::currentTimeMillis());
    if (s->fifo.getFreeSpace() < frames)
    {
        s->overruns++;
        return true;                                       // the reader drops back to target; this block is lost
    }
    if (probe)
    {
        float peak = 0; for (int i = 0; i < 2 * frames; ++i) peak = juce::jmax (peak, std::abs (x[i]));
        const auto now = juce::Time::currentTimeMillis();
        if (peak < 0.01f) { if (s->pushQuietSince == 0) s->pushQuietSince = now; }
        else { if (s->pushQuietSince != 0 && now - s->pushQuietSince > 200) xenLog ("probe in " + juce::String (now) + " fill " + juce::String (1000.0 * s->fifo.getNumReady() / sampleRate, 1)); s->pushQuietSince = 0; }
        if (auto o = s->outOnsetMs.exchange (0)) xenLog ("probe out " + juce::String (o));
    }
    const auto w = s->fifo.write (frames);
    auto copy = [&] (int start, int size, int offset)
    {
        auto* l = s->ring.getWritePointer (0, start);
        auto* r = s->ring.getWritePointer (1, start);
        for (int i = 0; i < size; ++i) { l[i] = x[2 * (offset + i)]; r[i] = x[2 * (offset + i) + 1]; }
    };
    copy (w.startIndex1, w.blockSize1, 0);
    copy (w.startIndex2, w.blockSize2, w.blockSize1);
    return true;
}

void WebStreamProcessor::prepareToPlay (double sampleRate, int maxBlock)
{
    deviceRate = sampleRate;
    scratch.setSize (2, maxBlock * 8 + 64, false, false, true);
    for (auto& s : streams)
    {
        s.primed = false;
        s.previousRatio = 1.0;
        for (auto& channel : s.interp) channel.reset();
    }
}

void WebStreamProcessor::render (Stream& s, juce::AudioBuffer<float>& out, int n)
{
    if (s.resetReader)
    {
        s.resetReader = false;
        s.primed = false;
        s.drift = s.previousRatio = 1.0;
        s.extraMs = s.quietSeconds = 0.0;
        s.outQuietSince = 0;
        for (auto& channel : s.interp) channel.reset();
    }
    const double src = s.sourceRate.load();
    if (n <= 0 || ! std::isfinite (src) || src <= 0.0 || ! std::isfinite (deviceRate) || deviceRate <= 0.0) return;
    s.quietSeconds += n / deviceRate;
    if (s.quietSeconds > 10.0 && s.extraMs > 0.0)
        s.extraMs = juce::jmax (0.0, s.extraMs - 1.0 * n / deviceRate);     // 1 ms less per second of clean playback
    const double cushionMs = juce::jmin (250.0, juce::jmax (targetMs.load() + s.extraMs,
                                                            s.gapPeakMs.load() + 1000.0 * n / deviceRate + 5.0));
    s.effectiveMs.store (cushionMs);
    const int target = juce::jlimit (128, Stream::capacity / 4, (int) (cushionMs * 0.001 * src));
    int fill = s.fifo.getNumReady();

    if (! s.primed)
    {
        if (fill < target) return;                          // wait for the cushion, stay silent
        s.primed = true;
        s.fadeIn = (int) (deviceRate * 0.01);               // 10 ms
    }
    if (fill > target * 3)                                  // far behind (a long main-thread stall): jump back to target
    {
        s.fifo.read (fill - target);
        fill = target;
        s.fadeIn = (int) (deviceRate * 0.01);               // 10 ms click-free re-entry after skip
        s.overruns++;
    }
    // steer the ratio: ±0.5 % at most, proportional to the fill error
    const double err = (double) (fill - target) / (double) target;
    s.drift += (juce::jlimit (0.995, 1.005, 1.0 + 0.01 * err) - s.drift) * 0.05;
    const double ratio = src / deviceRate * s.drift;

    const double required = std::ceil (n * ratio + std::max (0.0, s.previousRatio - ratio)) + 4;
    if (! std::isfinite (required) || required > scratch.getNumSamples() || required > fill)
    {
        s.primed = false;                                   // underrun: refill the cushion, and make it a bit larger
        s.underruns++;
        s.extraMs = juce::jmin (150.0, s.extraMs + 5.0);
        s.quietSeconds = 0.0;
        return;
    }
    const int need = static_cast<int> (required);
    int start1 = 0, size1 = 0, start2 = 0, size2 = 0;
    s.fifo.prepareToRead (need, start1, size1, start2, size2);   // peek: nothing is consumed yet
    for (int ch = 0; ch < 2; ++ch)
    {
        auto* dst = scratch.getWritePointer (ch);
        std::memcpy (dst, s.ring.getReadPointer (ch, start1), sizeof (float) * (size_t) size1);
        if (size2 > 0)
            std::memcpy (dst + size1, s.ring.getReadPointer (ch, start2), sizeof (float) * (size_t) size2);
    }
    int used = 0;
    const int available = size1 + size2;
    const int fadeTotal = juce::jmax (1, (int) (deviceRate * 0.01)), fadeStart = s.fadeIn;
    const int outCh = out.getNumChannels();
    for (int done = 0; done < n;)
    {
        const int chunk = juce::jmin (2048, n - done);
        const int remaining = available - used;
        if (remaining <= 0)
        {
            s.resetReader = true;
            s.underruns++;
            break;
        }
        float tmp[2][2048];
        const int left = s.interp[0].process (ratio, scratch.getReadPointer (0) + used, tmp[0], chunk, remaining, 0);
        const int right = s.interp[1].process (ratio, scratch.getReadPointer (1) + used, tmp[1], chunk, remaining, 0);
        if (left != right || left < 0 || left > remaining)
        {
            s.resetReader = true;
            s.underruns++;
            break;
        }
        if (outCh >= 2)
        {
            for (int ch = 0; ch < 2; ++ch)
            {
                for (int i = 0; i < chunk && fadeStart - (done + i) > 0; ++i)
                    tmp[ch][i] *= 1.0f - (float) (fadeStart - (done + i)) / (float) fadeTotal;
                out.addFrom (ch, done, tmp[ch], chunk);
            }
        }
        else if (outCh == 1)
        {
            for (int i = 0; i < chunk; ++i)
            {
                float mono = 0.5f * (tmp[0][i] + tmp[1][i]);
                if (fadeStart - (done + i) > 0)
                    mono *= 1.0f - (float) (fadeStart - (done + i)) / (float) fadeTotal;
                tmp[0][i] = mono;
            }
            out.addFrom (0, done, tmp[0], chunk);
        }
        used += left;
        done += chunk;
    }
    s.fifo.finishedRead (used);
    s.previousRatio = ratio;
    s.fadeIn = juce::jmax (0, s.fadeIn - n);
    if (probe && outCh > 0)
    {
        const auto now = juce::Time::currentTimeMillis();
        if (out.getMagnitude (0, n) < 0.01f) { if (s.outQuietSince == 0) s.outQuietSince = now; }
        else { if (s.outQuietSince != 0 && now - s.outQuietSince > 200) s.outOnsetMs.store (now); s.outQuietSince = 0; }
    }
}

void WebStreamProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer&)
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    for (auto& s : streams)
        if (s.active.load() && ! s.readingOrRecycling.test_and_set (std::memory_order_acquire))
        {
            render (s, buffer, buffer.getNumSamples());
            s.readingOrRecycling.clear (std::memory_order_release);
        }
}

juce::var WebStreamProcessor::getStats() const
{
    juce::Array<juce::var> list;
    const std::lock_guard<std::mutex> lock (idMutex);
    for (auto& s : streams)
        if (s.active.load())
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("id", s.id);
            o->setProperty ("sampleRate", s.sourceRate.load());
            o->setProperty ("fillMs", 1000.0 * s.fifo.getNumReady() / s.sourceRate.load());
            o->setProperty ("underruns", s.underruns.load());
            o->setProperty ("cushionMs", s.effectiveMs.load());
            o->setProperty ("overruns", s.overruns.load());
            o->setProperty ("gapPeakMs", s.gapPeakMs.load());
            list.add (juce::var (o));
        }
    return list;
}
