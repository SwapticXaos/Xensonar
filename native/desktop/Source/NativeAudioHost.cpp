#include "NativeAudioHost.h"
#include "Log.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#if JUCE_LINUX
 #include <time.h>
#endif

namespace
{
    double threadCpuMs() noexcept
    {
       #if JUCE_LINUX
        struct timespec time {};
        if (clock_gettime (CLOCK_THREAD_CPUTIME_ID, &time) == 0)
            return static_cast<double> (time.tv_sec) * 1000.0 + static_cast<double> (time.tv_nsec) * 1.0e-6;
       #endif
        return -1.0;
    }

    void updateMaximum (std::atomic<double>& maximum, double value) noexcept
    {
        auto prev = maximum.load (std::memory_order_relaxed);
        while (value > prev && ! maximum.compare_exchange_weak (prev, value, std::memory_order_relaxed)) {}
    }
}

NativeAudioHost::NativeAudioHost()
    : AudioProcessor (BusesProperties().withOutput ("Out", juce::AudioChannelSet::stereo(), true)),
      measureThreadCpu (
       #if JUCE_LINUX
        juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_MEASURE_THREAD_CPU", {}) == "1"
       #else
        false
       #endif
      ),
      eventTelemetry (
        juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_MEASURE_EVENT_BYTES", {}) == "1"
        || juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_MEASURE_THREAD_CPU", {}) == "1"
        || juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty()
      )
{
    for (auto& t : table) t.store (nullptr);
   #if XG_HAVE_JSC
    xg::warmUpJavaScriptCore();   // JavaScriptCore initialises on this (main) thread, not on the audio thread
   #endif
}

NativeAudioHost::~NativeAudioHost()
{
    stopTimer();
    closeAll();
}

NativeAudioHost::Context* NativeAudioHost::find (const juce::String& session, int cid)
{
    for (auto& c : owned)
        if (c->cid == cid && c->session == session) return c.get();
    return nullptr;
}

juce::var NativeAudioHost::open (const juce::String& session, int cid, double sampleRate)
{
    if (session != currentSession)
    {
        if (currentSession.isNotEmpty())
        {
            xenLog ("native engine: new page, retiring " + juce::String ((int) owned.size()) + " contexts");
            closeSession (currentSession);
        }
        currentSession = session;
    }
    if (auto* old = find (session, cid)) remove (old, false);
    const double rate = sampleRate >= 3000.0 && sampleRate <= 768000.0 ? sampleRate : deviceRate.load();
    auto* o = new juce::DynamicObject();
    o->setProperty ("sampleRate", rate);
    o->setProperty ("baseLatency", 128.0 / rate);
    int slot = -1;
    for (int i = 0; i < maxContexts; ++i) if (table[(size_t) i].load() == nullptr) { slot = i; break; }
    if (slot < 0)
    {
        o->setProperty ("error", "too many audio contexts");
        return juce::var (o);
    }
    auto c = std::make_unique<Context> (rate);
    c->session = session;
    c->cid = cid;
    if (hasWorklets())
        c->engine.context().script();   // create JSGlobalContext + evaluate prelude off the audio thread
    table[(size_t) slot].store (c.get());
    {
        std::lock_guard<std::mutex> l (ownedMutex);
        owned.push_back (std::move (c));
    }
    if (! isTimerRunning())
        startTimer (3);
    xenLog ("native engine: context " + juce::String (cid) + " opened at " + juce::String (rate) + " Hz");
    return juce::var (o);
}

void NativeAudioHost::post (const juce::String& session, int cid, const juce::String& json)
{
    if (auto* c = find (session, cid))
    {
        std::string error;
        if (! c->engine.post (json.toStdString(), &error) || ! error.empty())
            xenLog ("native engine: context " + juce::String (cid) + ": " + juce::String (error));
    }
}

void NativeAudioHost::upload (const juce::String& session, int cid, int bufferId, double sampleRate, int length, const juce::Array<juce::var>& chans)
{
    auto* c = find (session, cid);
    if (c == nullptr || length < 0) return;
    auto data = std::make_shared<xg::BufferData>();
    data->sampleRate = sampleRate;
    data->length = (size_t) length;
    for (auto& ch : chans)
    {
        juce::MemoryOutputStream bytes;
        std::vector<float> f ((size_t) length, 0.0f);
        if (juce::Base64::convertFromBase64 (bytes, ch.toString()))
            std::memcpy (f.data(), bytes.getData(), juce::jmin (bytes.getDataSize(), f.size() * sizeof (float)));
        data->channels.push_back (std::move (f));
    }
    if (data->channels.empty()) data->channels.assign (1, std::vector<float> ((size_t) length, 0.0f));
    c->engine.uploadBuffer (bufferId, std::move (data));
}

bool NativeAudioHost::uploadPrepared (const juce::String& session, int cid, int bufferId, std::shared_ptr<xg::BufferData> data)
{
    auto* c = find (session, cid);
    if (c == nullptr || data == nullptr || data->channels.empty())
        return false;
    c->engine.uploadBuffer (bufferId, std::move (data));
    return true;
}

bool NativeAudioHost::uploadRaw (const juce::String& session, int cid, int bufferId, double sampleRate, int length, int numChannels, const float* planarData, size_t totalFloats)
{
    if (length < 0 || numChannels < 1 || numChannels > 32)
        return false;
    if (find (session, cid) == nullptr)
        return false;
    auto data = std::make_shared<xg::BufferData>();
    data->sampleRate = sampleRate;
    data->length = (size_t) length;
    data->channels.reserve ((size_t) numChannels);
    const size_t stride = (size_t) length;
    for (int ch = 0; ch < numChannels; ++ch)
    {
        std::vector<float> f (stride, 0.0f);
        const size_t offset = (size_t) ch * stride;
        if (planarData != nullptr && offset < totalFloats && stride > 0)
        {
            const size_t avail = juce::jmin (stride, totalFloats - offset);
            std::memcpy (f.data(), planarData + offset, avail * sizeof (float));
        }
        data->channels.push_back (std::move (f));
    }
    return uploadPrepared (session, cid, bufferId, std::move (data));
}

bool NativeAudioHost::uploadBlob (const juce::String& session, int cid, int blobId, const void* data, size_t size)
{
    if (blobId <= 0) return false;
    std::lock_guard<std::mutex> l (ownedMutex);
    auto* c = find (session, cid);
    if (c == nullptr) return false;
    c->engine.uploadBlob (blobId, data, size);
    return true;
}

void NativeAudioHost::setRunning (const juce::String& session, int cid, bool r)
{
    if (auto* c = find (session, cid))
    {
        if (c->running.exchange (r) != r)
        {
            c->stampWall.store (0.0, std::memory_order_relaxed);
            c->lastAudioTimeMs.store (0.0, std::memory_order_release);
        }
    }
}

void NativeAudioHost::close (const juce::String& session, int cid)
{
    if (auto* c = find (session, cid)) remove (c, false);
    if (owned.empty()) rtLoad.store (0.0f, std::memory_order_relaxed);
}

void NativeAudioHost::closeSession (const juce::String& session)
{
    if (session.isEmpty()) return;
    for (int i = deferredLowPri.size(); i-- > 0;)
        if (deferredLowPri[i]["s"].toString() == session)
            deferredLowPri.remove (i);
    pendingAnalysers.erase (std::remove_if (pendingAnalysers.begin(), pendingAnalysers.end(),
        [&] (const PendingAnalyser& pa) { return pa.session == session; }), pendingAnalysers.end());
    std::vector<Context*> victims;
    for (auto& c : owned)
        if (c->session == session) victims.push_back (c.get());
    for (auto* v : victims) remove (v, false);
    if (owned.empty())
        rtLoad.store (0.0f, std::memory_order_relaxed);
}

void NativeAudioHost::closeAll()
{
    while (! owned.empty()) remove (owned.back().get(), true);
    reapRetiringContexts (true);
    deferredLowPri.clearQuick();
    pendingAnalysers.clear();
    rtLoad.store (0.0f, std::memory_order_relaxed);
}

void NativeAudioHost::remove (Context* c, bool syncWait)
{
    // A reloaded page can reuse both context and node IDs before the next
    // low-priority flush. Never deliver an old ended/analyser event to it.
    for (int i = deferredLowPri.size(); i-- > 0;)
        if ((int) deferredLowPri[i]["ctx"] == c->cid && deferredLowPri[i]["s"].toString() == c->session)
            deferredLowPri.remove (i);
    pendingAnalysers.erase (std::remove_if (pendingAnalysers.begin(), pendingAnalysers.end(),
        [&] (const PendingAnalyser& pa) { return pa.cid == c->cid && pa.session == c->session; }), pendingAnalysers.end());
    for (auto& t : table)
        if (t.load (std::memory_order_relaxed) == c) t.store (nullptr, std::memory_order_seq_cst);
    std::unique_ptr<Context> victim;
    {
        std::lock_guard<std::mutex> l (ownedMutex);
        for (auto it = owned.begin(); it != owned.end(); ++it)
        {
            if (it->get() == c)
            {
                victim = std::move (*it);
                owned.erase (it);
                break;
            }
        }
    }
    if (victim == nullptr)
        return;
    // FLUID-08: Signal background convolver workers to exit early before ~Engine() runs.
    victim->engine.beginAsyncShutdown();
    if (syncWait)
    {
        // Shutdown path only (~NativeAudioHost / closeAll): deterministic synchronous wait.
        while (audioInside.load (std::memory_order_seq_cst)) std::this_thread::yield();
        victim.reset();
        return;
    }
    // Live path (room switch / close / closeSession): zero message-thread spin-wait and zero
    // synchronous teardown. Snapshot the seq_cst callbackEpoch after clearing table[slot]; once
    // the epoch is even or has advanced past snap, the audio thread can never reference victim.
    const juce::uint64 snap = callbackEpoch.load (std::memory_order_seq_cst);
    retiringContexts.push_back ({ std::move (victim), snap });
    retiredContextsCount.fetch_add (1, std::memory_order_relaxed);
}

void NativeAudioHost::reapRetiringContexts (bool waitAll)
{
    if (retiringContexts.empty())
        return;
    if (waitAll)
    {
        for (auto& entry : retiringContexts)
        {
            if ((entry.snapshotEpoch & 1u) != 0)
                while (callbackEpoch.load (std::memory_order_seq_cst) == entry.snapshotEpoch)
                    std::this_thread::yield();
            entry.ctx.reset();
        }
        retiringContexts.clear();
        return;
    }
    // Reap at most one retired context per 3 ms timer tick so multi-context teardown
    // (e.g. closeSession) never stalls an interactive UI frame. Also defer reaping while
    // a background convolver FFT worker is still exiting so ~Engine() never blocks on join().
    const juce::uint64 cur = callbackEpoch.load (std::memory_order_acquire);
    for (auto it = retiringContexts.begin(); it != retiringContexts.end(); ++it)
    {
        const bool safe = ((it->snapshotEpoch & 1u) == 0) || (cur != it->snapshotEpoch);
        if (safe && ! it->ctx->engine.isAsyncWorkerBusy())
        {
            auto victim = std::move (it->ctx);
            retiringContexts.erase (it);
            victim.reset();
            break;
        }
    }
}

void NativeAudioHost::prepareToPlay (double sampleRate, int block)
{
    deviceRate.store (sampleRate);
    scratch.setSize (2, juce::jmax (block, 1024), false, true, true);
    // Clear any pre-reopen wall timestamp so the first post-reopen clock tick anchors cleanly
    // to the newly opened audio device instead of extrapolating across the device-switch gap.
    for (auto& t : table)
    {
        if (auto* c = t.load())
        {
            c->stampWall.store (0.0, std::memory_order_relaxed);
            c->lastAudioTimeMs.store (0.0, std::memory_order_release);
        }
    }
}

void NativeAudioHost::renderInto (Context& c, juce::AudioBuffer<float>& out, int n)
{
    const double ratio = c.rate / deviceRate.load();
    float* tmp[2] = { scratch.getWritePointer (0), scratch.getWritePointer (1) };
    c.resampler.render (c.engine, ratio, tmp, n);
    // Transparent zero-latency burst & NaN guard: bit-for-bit untouched up to +3.5 dBFS (1.5),
    // scrubs non-finite samples and soft-limits runaway spikes below 2.0 so no burst hits speakers.
    // Fuses peak tracking into the same pass to avoid 4 extra full-buffer scans per block.
    juce::uint64 clamped = 0;
    float p = c.peak.load (std::memory_order_relaxed);
    for (int ch = 0; ch < 2; ++ch)
    {
        float* buf = tmp[ch];
        for (int i = 0; i < n; ++i)
        {
            float v = buf[i];
            if (! std::isfinite (v))
            {
                v = 0.0f;
                buf[i] = 0.0f;
                ++clamped;
            }
            else if (v > 1.5f)
            {
                v = 1.5f + 0.5f * std::tanh ((v - 1.5f) * 2.0f);
                buf[i] = v;
                ++clamped;
            }
            else if (v < -1.5f)
            {
                v = -1.5f - 0.5f * std::tanh ((-v - 1.5f) * 2.0f);
                buf[i] = v;
                ++clamped;
            }
            const float av = std::abs (v);
            if (av > p) p = av;
        }
    }
    if (clamped > 0)
        burstClamps.fetch_add (clamped, std::memory_order_relaxed);
    c.peak.store (p, std::memory_order_relaxed);
    for (int ch = 0; ch < out.getNumChannels(); ++ch) out.addFrom (ch, 0, tmp[juce::jmin (ch, 1)], n);
}

static double wallMs()
{
    return (double) std::chrono::duration_cast<std::chrono::microseconds> (
        std::chrono::system_clock::now().time_since_epoch()).count() / 1000.0;
}

void NativeAudioHost::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer&)
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    // FLUID-08: Odd epoch marks audio thread inside processBlock; seq_cst pairs with table[slot] = nullptr.
    callbackEpoch.fetch_add (1, std::memory_order_seq_cst);
    audioInside.store (true, std::memory_order_seq_cst);
    const double cpuFrom = measureThreadCpu ? threadCpuMs() : -1.0;
    const double t0 = juce::Time::getMillisecondCounterHiRes();
    const auto busyFrom = std::chrono::steady_clock::now();
    const int total = buffer.getNumSamples();
    deviceSamples.fetch_add (total, std::memory_order_relaxed);
    bool anyActive = false;
    for (auto& t : table)
    {
        Context* c = t.load();
        if (c == nullptr || ! c->running.load()) continue;
        anyActive = true;
        for (int done = 0; done < total;)
        {
            const int n = juce::jmin (total - done, scratch.getNumSamples());
            juce::AudioBuffer<float> part (buffer.getArrayOfWritePointers(), buffer.getNumChannels(), done, n);
            renderInto (*c, part, n);
            done += n;
        }
        const double nowWall = wallMs();
        const juce::uint64 postFrames = (juce::uint64) c->engine.framesRendered();
        const uint32_t seq = c->stampSeq.load (std::memory_order_relaxed);
        c->stampSeq.store (seq + 1u, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        c->stampFrames.store (postFrames, std::memory_order_relaxed);
        c->stampWall.store (nowWall, std::memory_order_relaxed);
        c->stampSeq.store (seq + 2u, std::memory_order_release);
        c->lastAudioTimeMs.store (juce::Time::getMillisecondCounterHiRes(), std::memory_order_release);
    }
    // Only drain suspended contexts (e.g. module compilation / cold room boot) when no live context is rendering
    // in this callback, so background/preview contexts can never cause an XRun on an actively playing room.
    if (! anyActive)
    {
        for (auto& t : table)
        {
            Context* c = t.load();
            if (c != nullptr && ! c->running.load())
                c->engine.applyPending();
        }
    }
    if (anyActive && total > 0)
    {
        const double elapsedMs = juce::Time::getMillisecondCounterHiRes() - t0;
        updateMaximum (maxBlockMs, elapsedMs);
        const double budgetMs = 1000.0 * (double) total / juce::jmax (1.0, deviceRate.load (std::memory_order_relaxed));
        if (cpuFrom >= 0.0)
        {
            const double cpuEnd = threadCpuMs();
            if (cpuEnd >= cpuFrom)
            {
                const double cpuMs = cpuEnd - cpuFrom;
                measuredBlocks.fetch_add (1, std::memory_order_relaxed);
                updateMaximum (maxThreadCpuMs, cpuMs);
                updateMaximum (maxBlockOffCpuMs, juce::jmax (0.0, elapsedMs - cpuMs));
                if (cpuMs > budgetMs * 1.05)
                    cpuOverruns.fetch_add (1, std::memory_order_relaxed);
                else if (elapsedMs > budgetMs * 1.05)
                    wallOnlyOverruns.fetch_add (1, std::memory_order_relaxed);
            }
        }
        const float ratio = (float) juce::jlimit (0.0, 2.0, elapsedMs / juce::jmax (0.5, budgetMs));
        float cur = rtLoad.load (std::memory_order_relaxed);
        if (elapsedMs > budgetMs * 1.05)
        {
            overruns.fetch_add (1, std::memory_order_relaxed);
            cur = juce::jmax (cur, 0.96f);
        }
        else if (ratio > cur)
            cur = cur * 0.65f + ratio * 0.35f;
        else
            cur = cur * 0.985f + ratio * 0.015f;
        rtLoad.store (cur, std::memory_order_relaxed);
    }
    else
    {
        const float cur = rtLoad.load (std::memory_order_relaxed);
        if (cur > 0.001f) rtLoad.store (cur * 0.92f, std::memory_order_relaxed);
        else if (cur != 0.0f) rtLoad.store (0.0f, std::memory_order_relaxed);
    }
    audioInside.store (false, std::memory_order_seq_cst);
    callbackEpoch.fetch_add (1, std::memory_order_seq_cst);
    busyMicros.fetch_add (std::chrono::duration_cast<std::chrono::microseconds> (std::chrono::steady_clock::now() - busyFrom).count(),
                          std::memory_order_relaxed);
}

juce::var NativeAudioHost::getTimingStats() const
{
    if (! measureThreadCpu)
        return {};
    auto* out = new juce::DynamicObject();
    out->setProperty ("measuredBlocks", (juce::int64) measuredBlocks.load (std::memory_order_relaxed));
    out->setProperty ("cpuOverruns", (juce::int64) cpuOverruns.load (std::memory_order_relaxed));
    out->setProperty ("wallOnlyOverruns", (juce::int64) wallOnlyOverruns.load (std::memory_order_relaxed));
    out->setProperty ("maxThreadCpuMs", maxThreadCpuMs.load (std::memory_order_relaxed));
    out->setProperty ("maxBlockOffCpuMs", maxBlockOffCpuMs.load (std::memory_order_relaxed));
    return juce::var (out);
}

static juce::String floatsToBase64 (const std::vector<float>& f)
{
    return juce::Base64::toBase64 (f.data(), f.size() * sizeof (float));
}

void NativeAudioHost::timerCallback()
{
    juce::Array<juce::var> urgentEvents;
    const double nowMs = juce::Time::getMillisecondCounterHiRes();
    for (auto& c : owned)
    {
        c->engine.collect();
        auto rawEvents = c->engine.takeEvents();
        // Bouncer on return IPC: keep only the latest Analyser snapshot per node in each tick.
        for (size_t i = rawEvents.size(); i-- > 0;)
        {
            if (rawEvents[i].kind != xg::OutEvent::Kind::Analyser) continue;
            for (size_t j = 0; j < i; ++j)
                if (rawEvents[j].kind == xg::OutEvent::Kind::Analyser && rawEvents[j].node == rawEvents[i].node)
                    rawEvents[j].data.clear();
        }
        for (auto& e : rawEvents)
        {
            if (e.kind == xg::OutEvent::Kind::Analyser)
            {
                if (e.data.empty()) continue;
                // FLUID-07: Keep only raw floats per (session, ctx, node) until lowPriorityBatchMs flush
                // so superseded 3 ms timer ticks never waste CPU Base64-encoding discarded snapshots.
                bool replaced = false;
                for (auto& pa : pendingAnalysers)
                {
                    if (pa.node == e.node && pa.cid == c->cid && pa.session == c->session)
                    {
                        pa.data.swap (e.data);
                        replaced = true;
                        break;
                    }
                }
                if (! replaced)
                    pendingAnalysers.push_back ({ c->session, c->cid, e.node, std::move (e.data) });
                continue;
            }
            auto* o = new juce::DynamicObject();
            o->setProperty ("s", c->session);
            o->setProperty ("ctx", c->cid);
            o->setProperty ("node", e.node);
            bool urgent = false;
            switch (e.kind)
            {
                case xg::OutEvent::Kind::Ended: o->setProperty ("type", "ended"); break;
                case xg::OutEvent::Kind::Analyser: break;
                case xg::OutEvent::Kind::Pcm:
                    o->setProperty ("type", "pcm");
                    o->setProperty ("data", floatsToBase64 (e.data));
                    c->engine.recyclePcm (std::move (e.data));
                    urgent = true;
                    break;
                case xg::OutEvent::Kind::Message: o->setProperty ("type", "message"); o->setProperty ("text", juce::String (e.text)); urgent = true; break;
            }
            if (urgent) urgentEvents.add (juce::var (o));
            else deferredLowPri.add (juce::var (o));
        }
        const auto frames = (juce::uint64) c->engine.framesRendered();
        const bool running = c->running.load();
        const bool stateChanged = (running != c->sentRunning);
        const bool framesAdvanced = (frames != c->sentFrames);
        const double audioMs = c->lastAudioTimeMs.load (std::memory_order_acquire);
        const double engineQuietMs = (running && audioMs > 0.0 && nowMs >= audioMs) ? (nowMs - audioMs) : 0.0;
        // FLUID-01: Explicitly report an audio-callback stall (e.g. device reopen / ALSA pause) so JS
        // can separate a true engine pause from a delayed WebView IPC channel.
        const bool engineStalled = running && ! framesAdvanced && c->sentClockAt > 0.0
                                   && (nowMs - c->sentClockAt >= 120.0)
                                   && (audioMs <= 0.0 || engineQuietMs >= 100.0);
        const bool stallChanged = (engineStalled != c->sentStalled) && ! framesAdvanced;
        const bool stallRecovered = c->sentStalled && framesAdvanced;
        const bool clockDue = (framesAdvanced && (c->sentClockAt <= 0 || nowMs - c->sentClockAt >= clockIntervalMs));
        const bool stallHeartbeatDue = engineStalled && (stallChanged || nowMs - c->sentClockAt >= 120.0);
        const bool hasLowPri = ! deferredLowPri.isEmpty() || ! pendingAnalysers.empty();
        const bool piggybackDue = (! urgentEvents.isEmpty() || (hasLowPri && nowMs - lastLowPriFlushMs >= lowPriorityBatchMs))
                                  && framesAdvanced && (nowMs - c->sentClockAt >= lowPriorityBatchMs);
        // Urgent worklet messages/PCM ship immediately on the 3 ms timer; Ended/Analyser coalesce at 12 ms
        // and standalone clock ticks pace at 32 ms (smoothed by the shim's PLL) to keep WebKitGTK's
        // evaluateJavascript IPC rate low so 60/120 Hz requestAnimationFrame playheads never stutter.
        if (stateChanged || clockDue || piggybackDue || stallHeartbeatDue || stallRecovered)
        {
            const bool isStalled = running && ! framesAdvanced && engineStalled;
            c->sentClockAt = nowMs;
            c->sentFrames = frames;
            c->sentRunning = running;
            c->sentStalled = isStalled;
            const double ageMs = (running && ! isStalled && audioMs > 0.0 && nowMs >= audioMs) ? juce::jmin (25.0, nowMs - audioMs) : 0.0;
            double sw = 0.0;
            juce::uint64 sf = 0;
            for (int attempt = 0; attempt < 3; ++attempt)
            {
                const uint32_t s1 = c->stampSeq.load (std::memory_order_acquire);
                if ((s1 & 1u) != 0) continue;
                const juce::uint64 fTmp = c->stampFrames.load (std::memory_order_relaxed);
                const double wTmp = c->stampWall.load (std::memory_order_relaxed);
                std::atomic_thread_fence (std::memory_order_acquire);
                const uint32_t s2 = c->stampSeq.load (std::memory_order_relaxed);
                if (s1 == s2)
                {
                    sf = fTmp;
                    sw = (fTmp > 0 || frames == 0) ? wTmp : 0.0;
                    break;
                }
            }
            const double wallAgeMs = sw > 0.0 ? (wallMs() - sw) : -1.0;
            // Keep wall anchor valid across transient UI/message-thread delays (<1000ms) so JS
            // never collapses its extrapolation cap down to 20ms during a brief WebKitGTK hitch.
            const bool freshWall = running && ! isStalled && sw > 0.0 && wallAgeMs >= -25.0 && wallAgeMs < 1000.0;
            const float load = (running && ! isStalled) ? rtLoad.load (std::memory_order_relaxed) : 0.0f;
            const float pressure = load > 0.55f ? juce::jlimit (0.0f, 1.0f, (load - 0.55f) / 0.37f) : 0.0f;
            auto* o = new juce::DynamicObject();
            o->setProperty ("s", c->session);
            o->setProperty ("ctx", c->cid);
            o->setProperty ("type", "clock");
            o->setProperty ("seq", (juce::int64) (++c->clockSeq));
            o->setProperty ("frames", (juce::int64) (freshWall ? sf : frames));
            if (freshWall) o->setProperty ("wall", sw);
            o->setProperty ("running", running);
            if (isStalled) o->setProperty ("stalled", true);
            o->setProperty ("ageMs", ageMs);
            if (pressure > 0.0f) o->setProperty ("pressure", std::round (pressure * 1000.0f) / 1000.0f);
            else o->setProperty ("pressure", 0.0);
            urgentEvents.add (juce::var (o));
        }
    }
    const int lowPriCount = deferredLowPri.size() + (int) pendingAnalysers.size();
    const bool flushLowPri = lowPriCount > 0
                             && (! urgentEvents.isEmpty() || lastLowPriFlushMs <= 0.0
                                 || (nowMs - lastLowPriFlushMs >= lowPriorityBatchMs)
                                 || lowPriCount >= 64);
    if (flushLowPri)
    {
        for (auto& ev : deferredLowPri) urgentEvents.add (ev);
        deferredLowPri.clearQuick();
        for (auto& pa : pendingAnalysers)
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("s", pa.session);
            o->setProperty ("ctx", pa.cid);
            o->setProperty ("node", pa.node);
            o->setProperty ("type", "analyser");
            o->setProperty ("data", floatsToBase64 (pa.data));
            urgentEvents.add (juce::var (o));
        }
        pendingAnalysers.clear();
        lastLowPriFlushMs = nowMs;
    }
    if (! urgentEvents.isEmpty() && sendEvents)
    {
        const juce::var v (urgentEvents);
        // P07: Measure payload JSON UTF-8 bytes before WebView wrapping once per sent batch in diagnostics mode only.
        const size_t payloadUtf8Bytes = eventTelemetry.isBytesMeasured()
            ? juce::JSON::toString (v, true).getNumBytesAsUTF8()
            : 0;
        eventTelemetry.recordBatch ((size_t) urgentEvents.size(), payloadUtf8Bytes);
        sendEvents (v);
    }
    eventTelemetry.rolloverIfDue (nowMs);
    // FLUID-08: Reap at most one retired context after urgent clock/MIDI/worklet events have shipped.
    reapRetiringContexts (false);
    // Stop the 3 ms timer when completely idle so Electron --engine-only and WebView mode
    // incur zero idle MessageManager wakeups.
    if (owned.empty() && retiringContexts.empty() && deferredLowPri.isEmpty() && pendingAnalysers.empty())
        stopTimer();
}

juce::var NativeAudioHost::getStats (bool consumePeaks) const
{
    juce::Array<juce::var> list;
    for (auto& c : owned)
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("ctx", c->cid);
        o->setProperty ("sampleRate", c->rate);
        o->setProperty ("running", c->running.load());
        o->setProperty ("seconds", (double) c->engine.framesRendered() / c->rate);
        o->setProperty ("peak", consumePeaks ? c->peak.exchange (0.0f) : c->peak.load (std::memory_order_relaxed));
        o->setProperty ("lateMs", consumePeaks ? c->engine.takeMaxLateMs() : c->engine.peekMaxLateMs());
        o->setProperty ("shiftMs", c->engine.timeShiftMs());
        o->setProperty ("bridgeMs", consumePeaks ? c->engine.takeMaxBridgeMs() : c->engine.peekMaxBridgeMs());
        o->setProperty ("droppedControlBatches", (juce::int64) c->engine.droppedControlBatches());
        list.add (juce::var (o));
    }
    return list;
}

juce::var NativeAudioHost::getEventStats() const
{
    auto* t = new juce::DynamicObject();
    t->setProperty ("eventsPerSec", eventTelemetry.getEventsPerSec());
    t->setProperty ("eventBytesMeasured", eventTelemetry.isBytesMeasured());
    if (const auto bytesPerSec = eventTelemetry.getEventBytesPerSec(); bytesPerSec.has_value())
        t->setProperty ("eventBytesPerSec", *bytesPerSec);
    else
        t->setProperty ("eventBytesPerSec", juce::var());
    return juce::var (t);
}
