#include "NativeAudioHost.h"
#include "Log.h"
#include <chrono>
#include <cmath>
#ifdef XEN_RFL_TRACE
#include <sstream>
#include <fstream>
#include <iomanip>
#endif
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
   #ifdef XEN_RFL_TRACE
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty()
        && juce::SystemStats::getEnvironmentVariable ("XEN_RFL_TRACE_DIR", {}).isNotEmpty())
    {
        rflCallbacks.resize (262144);
        rflHostPcm.resize (2 * 4800000);
    }
   #endif
    for (auto& t : table) t.store (nullptr);
   #if XG_HAVE_JSC
    xg::warmUpJavaScriptCore();   // JavaScriptCore initialises on this (main) thread, not on the audio thread
   #endif
    startTimer (3);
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
        if (currentSession.isNotEmpty()) xenLog ("native engine: new page, closing " + juce::String ((int) owned.size()) + " contexts");
        closeAll();
        currentSession = session;
    }
    if (auto* old = find (session, cid)) remove (old);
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
   #ifdef XEN_RFL_TRACE
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty()
        && juce::SystemStats::getEnvironmentVariable ("XEN_RFL_TRACE_DIR", {}).isNotEmpty())
        c->engine.enableRflTrace();
   #endif
    if (hasWorklets())
        c->engine.context().script();   // create JSGlobalContext + evaluate prelude off the audio thread
    table[(size_t) slot].store (c.get());
    {
        std::lock_guard<std::mutex> l (ownedMutex);
        owned.push_back (std::move (c));
    }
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

bool NativeAudioHost::uploadRaw (const juce::String& session, int cid, int bufferId, double sampleRate, int length, int numChannels, const float* planarData, size_t totalFloats)
{
    auto* c = find (session, cid);
    if (c == nullptr || length < 0 || numChannels < 1 || numChannels > 32)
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
    c->engine.uploadBuffer (bufferId, std::move (data));
    return true;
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
    if (auto* c = find (session, cid)) remove (c);
}

void NativeAudioHost::closeAll()
{
    while (! owned.empty()) remove (owned.back().get());
}

void NativeAudioHost::remove (Context* c)
{
    // A reloaded page can reuse both context and node IDs before the next
    // low-priority flush. Never deliver an old ended/analyser event to it.
    for (int i = deferredLowPri.size(); i-- > 0;)
        if ((int) deferredLowPri[i]["ctx"] == c->cid)
            deferredLowPri.remove (i);
    for (auto& t : table)
        if (t.load() == c) t.store (nullptr);
    // the audio thread either saw the null above or is still inside the callback: wait until it left
    while (audioInside.load()) std::this_thread::yield();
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
}

void NativeAudioHost::prepareToPlay (double sampleRate, int block)
{
    deviceRate.store (sampleRate);
    scratch.setSize (2, juce::jmax (block, 1024), false, true, true);
}

void NativeAudioHost::renderInto (Context& c, juce::AudioBuffer<float>& out, int n)
{
    const double ratio = c.rate / deviceRate.load();
    float* tmp[2] = { scratch.getWritePointer (0), scratch.getWritePointer (1) };
    c.resampler.render (c.engine, ratio, tmp, n);
    // Transparent zero-latency burst & NaN guard: bit-for-bit untouched up to +3.5 dBFS (1.5),
    // scrubs non-finite samples and soft-limits runaway spikes below 2.0 so no burst hits speakers.
    juce::uint64 clamped = 0;
    for (int ch = 0; ch < 2; ++ch)
    {
        float* buf = tmp[ch];
        for (int i = 0; i < n; ++i)
        {
            const float v = buf[i];
            if (! std::isfinite (v))
            {
                buf[i] = 0.0f;
                ++clamped;
            }
            else if (v > 1.5f)
            {
                buf[i] = 1.5f + 0.5f * std::tanh ((v - 1.5f) * 2.0f);
                ++clamped;
            }
            else if (v < -1.5f)
            {
                buf[i] = -1.5f - 0.5f * std::tanh ((-v - 1.5f) * 2.0f);
                ++clamped;
            }
        }
    }
    if (clamped > 0)
        burstClamps.fetch_add (clamped, std::memory_order_relaxed);
    float p = c.peak.load (std::memory_order_relaxed);
    for (int ch = 0; ch < 2; ++ch) p = juce::jmax (p, juce::FloatVectorOperations::findMaximum (tmp[ch], n), -juce::FloatVectorOperations::findMinimum (tmp[ch], n));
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
    audioInside.store (true);
    const double cpuFrom = measureThreadCpu ? threadCpuMs() : -1.0;
    const double t0 = juce::Time::getMillisecondCounterHiRes();
    const auto busyFrom = std::chrono::steady_clock::now();
    const int total = buffer.getNumSamples();
    const auto deviceBefore = deviceSamples.fetch_add (total, std::memory_order_relaxed);
   #ifdef XEN_RFL_TRACE
    RflCallback trace { (uint64_t) deviceBefore, 0, 0, 0, total, 0, -1,
                        deviceRate.load (std::memory_order_relaxed), 0.0, t0, 0.0, -1.0 };
   #else
    (void) deviceBefore;
   #endif
    bool anyActive = false;
    for (auto& t : table)
    {
        Context* c = t.load();
        if (c == nullptr || ! c->running.load()) continue;
        anyActive = true;
       #ifdef XEN_RFL_TRACE
        if (! rflCallbacks.empty())
        {
            ++trace.active;
            trace.cid = c->cid;
            trace.contextRate = c->rate;
            trace.engineBefore = c->engine.framesRendered();
        }
       #endif
        c->stampFrames.store ((juce::uint64) c->engine.framesRendered(), std::memory_order_relaxed);
        c->stampWall.store (wallMs(), std::memory_order_relaxed);
        for (int done = 0; done < total;)
        {
            const int n = juce::jmin (total - done, scratch.getNumSamples());
            juce::AudioBuffer<float> part (buffer.getArrayOfWritePointers(), buffer.getNumChannels(), done, n);
            renderInto (*c, part, n);
            done += n;
        }
       #ifdef XEN_RFL_TRACE
        if (! rflCallbacks.empty()) trace.engineAfter = c->engine.framesRendered();
       #endif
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
               #ifdef XEN_RFL_TRACE
                trace.cpuMs = cpuMs;
               #endif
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
   #ifdef XEN_RFL_TRACE
    if (! rflCallbacks.empty() && total > 0)
    {
        const auto row = rflCallbackCount.load (std::memory_order_relaxed);
        const auto f = rflHostFrames.load (std::memory_order_relaxed);
        if (row < rflCallbacks.size() && f + (size_t) total <= rflHostPcm.size() / 2)
        {
            trace.pcmOffset = f;
            trace.elapsedMs = juce::Time::getMillisecondCounterHiRes() - t0;
            const auto* left = buffer.getNumChannels() > 0 ? buffer.getReadPointer (0) : nullptr;
            const auto* right = buffer.getNumChannels() > 1 ? buffer.getReadPointer (1) : left;
            for (int i = 0; i < total; ++i)
            {
                rflHostPcm[2 * (f + i)] = left ? left[i] : 0.0f;
                rflHostPcm[2 * (f + i) + 1] = right ? right[i] : 0.0f;
            }
            rflCallbacks[row] = trace;
            rflHostFrames.store (f + (size_t) total, std::memory_order_relaxed);
            rflCallbackCount.store (row + 1, std::memory_order_release);
        }
        else rflHostOverflow.fetch_add (1, std::memory_order_relaxed);
    }
   #endif
    audioInside.store (false);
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
            if (e.kind == xg::OutEvent::Kind::Analyser && e.data.empty()) continue;
            auto* o = new juce::DynamicObject();
            o->setProperty ("ctx", c->cid);
            o->setProperty ("node", e.node);
            bool urgent = false;
            switch (e.kind)
            {
                case xg::OutEvent::Kind::Ended: o->setProperty ("type", "ended"); break;
                case xg::OutEvent::Kind::Analyser:
                    o->setProperty ("type", "analyser");
                    o->setProperty ("data", floatsToBase64 (e.data));
                    // Replace any older queued analyser snapshot for the same (ctx, node)
                    for (int di = deferredLowPri.size(); di-- > 0;)
                    {
                        const auto& d = deferredLowPri[di];
                        if (d["type"].toString() == "analyser" && (int) d["ctx"] == c->cid && (int) d["node"] == e.node)
                            deferredLowPri.remove (di);
                    }
                    break;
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
        const bool clockDue = (frames != c->sentFrames && (c->sentClockAt <= 0 || nowMs - c->sentClockAt >= clockIntervalMs));
        const bool piggybackDue = (! urgentEvents.isEmpty() || (! deferredLowPri.isEmpty() && nowMs - lastLowPriFlushMs >= lowPriorityBatchMs))
                                  && frames != c->sentFrames && (nowMs - c->sentClockAt >= lowPriorityBatchMs);
        // Urgent worklet messages/PCM ship immediately on the 3 ms timer; Ended/Analyser coalesce at 12 ms
        // and standalone clock ticks pace at 32 ms (smoothed by the shim's PLL) to keep WebKitGTK's
        // evaluateJavascript IPC rate low so 60/120 Hz requestAnimationFrame playheads never stutter.
        if (stateChanged || clockDue || piggybackDue)
        {
            c->sentClockAt = nowMs;
            c->sentFrames = frames;
            c->sentRunning = running;
            const double audioMs = c->lastAudioTimeMs.load (std::memory_order_acquire);
            const double ageMs = (running && audioMs > 0.0 && nowMs >= audioMs) ? juce::jmin (25.0, nowMs - audioMs) : 0.0;
            const auto sf = c->stampFrames.load (std::memory_order_relaxed);
            const double sw = c->stampWall.load (std::memory_order_relaxed);
            const bool freshWall = running && sw > 0.0 && (wallMs() - sw) < 250.0;
            const float load = running ? rtLoad.load (std::memory_order_relaxed) : 0.0f;
            const float pressure = load > 0.55f ? juce::jlimit (0.0f, 1.0f, (load - 0.55f) / 0.37f) : 0.0f;
            auto* o = new juce::DynamicObject();
            o->setProperty ("ctx", c->cid);
            o->setProperty ("type", "clock");
            o->setProperty ("frames", (juce::int64) (freshWall ? sf : frames));
            if (freshWall) o->setProperty ("wall", sw);
            o->setProperty ("running", running);
            o->setProperty ("ageMs", ageMs);
            if (pressure > 0.0f) o->setProperty ("pressure", std::round (pressure * 1000.0f) / 1000.0f);
            else o->setProperty ("pressure", 0.0);
            urgentEvents.add (juce::var (o));
        }
    }
    const bool flushLowPri = ! deferredLowPri.isEmpty()
                             && (! urgentEvents.isEmpty() || lastLowPriFlushMs <= 0.0
                                 || (nowMs - lastLowPriFlushMs >= lowPriorityBatchMs)
                                 || deferredLowPri.size() >= 64);
    if (flushLowPri)
    {
        for (auto& ev : deferredLowPri) urgentEvents.add (ev);
        deferredLowPri.clearQuick();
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
}

#ifdef XEN_RFL_TRACE
bool NativeAudioHost::writeRflTraces (const juce::File& dir) const
{
    bool ok = dir.isDirectory();
    for (auto& c : owned)
    {
        std::ostringstream s;
        c->engine.writeRflTrace (s);
        ok = dir.getChildFile ("context-" + juce::String (c->cid) + ".csv").replaceWithText (juce::String (s.str())) && ok;
        auto stem = "context-" + juce::String (c->cid);
        std::ofstream pcm (dir.getChildFile (stem + ".f32").getFullPathName().toStdString(), std::ios::binary);
        std::ofstream meta (dir.getChildFile (stem + ".pcm.txt").getFullPathName().toStdString());
        c->engine.writeRflPcm (pcm, meta);
        ok = (bool) pcm && (bool) meta && ok;
    }
    const auto count = rflCallbackCount.load (std::memory_order_acquire);
    if (count)
    {
        const auto& last = rflCallbacks[count - 1];
        const auto frames = last.pcmOffset + (uint64_t) last.frames;
        std::ofstream pcm (dir.getChildFile ("host.f32").getFullPathName().toStdString(), std::ios::binary);
        pcm.write (reinterpret_cast<const char*> (rflHostPcm.data()), (std::streamsize) (frames * 2 * sizeof (float)));
        std::ofstream csv (dir.getChildFile ("host-callbacks.csv").getFullPathName().toStdString());
        csv << "# count=" << count << " overflow=" << rflHostOverflow.load (std::memory_order_relaxed)
            << " pcmFrames=" << frames << '\n';
        csv << "deviceFrame,engineBefore,engineAfter,pcmOffset,frames,active,cid,rate,contextRate,wallMs,elapsedMs,cpuMs\n" << std::setprecision (17);
        for (size_t i = 0; i < count; ++i)
        {
            const auto& r = rflCallbacks[i];
            csv << r.deviceFrame << ',' << r.engineBefore << ',' << r.engineAfter << ',' << r.pcmOffset
                << ',' << r.frames << ',' << r.active << ',' << r.cid << ',' << r.rate << ',' << r.contextRate
                << ',' << r.wallMs << ',' << r.elapsedMs << ',' << r.cpuMs << '\n';
        }
        ok = (bool) pcm && (bool) csv && ok;
    }
    return ok;
}
#endif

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
