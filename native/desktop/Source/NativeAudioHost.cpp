#include "NativeAudioHost.h"
#include "Log.h"
#include <chrono>

NativeAudioHost::NativeAudioHost()
    : AudioProcessor (BusesProperties().withOutput ("Out", juce::AudioChannelSet::stereo(), true))
{
    for (auto& t : table) t.store (nullptr);
   #if XG_HAVE_JSC
    xg::warmUpJavaScriptCore();   // JavaScriptCore initialises on this (main) thread, not on the audio thread
   #endif
    startTimer (10);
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
    table[(size_t) slot].store (c.get());
    owned.push_back (std::move (c));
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

void NativeAudioHost::setRunning (const juce::String& session, int cid, bool r)
{
    if (auto* c = find (session, cid)) c->running.store (r);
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
    for (auto& t : table)
        if (t.load() == c) t.store (nullptr);
    // the audio thread either saw the null above or is still inside the callback: wait until it left
    while (audioInside.load()) std::this_thread::yield();
    owned.erase (std::remove_if (owned.begin(), owned.end(), [c] (auto& p) { return p.get() == c; }), owned.end());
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
    if (std::abs (ratio - 1.0) < 1e-9)
    {
        c.engine.render (tmp, 2, n);
    }
    else
    {
        // engine frames needed for n device frames, plus the interpolator's look-ahead margin
        const int need = (int) std::ceil (n * ratio) + 4;
        while (c.inCount < need && c.inCount + xg::kQuantum <= Context::inCapacity)
        {
            float* dst[2] = { c.in[0] + c.inCount, c.in[1] + c.inCount };
            c.engine.renderQuantum (dst, 2);
            c.inCount += xg::kQuantum;
        }
        int used = 0;
        for (int ch = 0; ch < 2; ++ch) used = c.interp[ch].process (ratio, c.in[ch], tmp[ch], n);
        used = juce::jlimit (0, c.inCount, used);
        c.inCount -= used;
        for (int ch = 0; ch < 2; ++ch) std::memmove (c.in[ch], c.in[ch] + used, sizeof (float) * (size_t) c.inCount);
    }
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
    buffer.clear();
    audioInside.store (true);
    const int total = buffer.getNumSamples();
    deviceSamples.fetch_add (total, std::memory_order_relaxed);
    const auto busyFrom = std::chrono::steady_clock::now();
    for (auto& t : table)
    {
        Context* c = t.load();
        if (c == nullptr) continue;
        if (! c->running.load()) { c->engine.applyPending(); continue; }   // suspended: time stands, commands apply
        c->stampFrames.store ((juce::uint64) c->engine.framesRendered(), std::memory_order_relaxed);
        c->stampWall.store (wallMs(), std::memory_order_relaxed);
        for (int done = 0; done < total;)
        {
            const int n = juce::jmin (total - done, scratch.getNumSamples());
            juce::AudioBuffer<float> part (buffer.getArrayOfWritePointers(), buffer.getNumChannels(), done, n);
            renderInto (*c, part, n);
            done += n;
        }
    }
    audioInside.store (false);
    busyMicros.fetch_add (std::chrono::duration_cast<std::chrono::microseconds> (std::chrono::steady_clock::now() - busyFrom).count(),
                          std::memory_order_relaxed);
}

static juce::String floatsToBase64 (const std::vector<float>& f)
{
    return juce::Base64::toBase64 (f.data(), f.size() * sizeof (float));
}

void NativeAudioHost::timerCallback()
{
    juce::Array<juce::var> events;
    for (auto& c : owned)
    {
        c->engine.collect();
        for (auto& e : c->engine.takeEvents())
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("ctx", c->cid);
            o->setProperty ("node", e.node);
            switch (e.kind)
            {
                case xg::OutEvent::Kind::Ended: o->setProperty ("type", "ended"); break;
                case xg::OutEvent::Kind::Analyser: o->setProperty ("type", "analyser"); o->setProperty ("data", floatsToBase64 (e.data)); break;
                case xg::OutEvent::Kind::Pcm: o->setProperty ("type", "pcm"); o->setProperty ("data", floatsToBase64 (e.data)); break;
                case xg::OutEvent::Kind::Message: o->setProperty ("type", "message"); o->setProperty ("text", juce::String (e.text)); break;
            }
            events.add (juce::var (o));
        }
        const auto frames = (juce::uint64) c->engine.framesRendered();
        const bool running = c->running.load();
        // the page extrapolates from the wall-clock stamp, so the clock only needs a fresh stamp a few times a
        // second (each event is a script call into the web view, and ~100 a second cost the page frame rate)
        const double nowMs = juce::Time::getMillisecondCounterHiRes();
        if (running != c->sentRunning || (frames != c->sentFrames && nowMs - c->sentClockAt >= clockIntervalMs))
        {
            c->sentClockAt = nowMs;
            c->sentFrames = frames;
            c->sentRunning = running;
            auto* o = new juce::DynamicObject();
            o->setProperty ("ctx", c->cid);
            o->setProperty ("type", "clock");
            o->setProperty ("frames", (juce::int64) c->stampFrames.load (std::memory_order_relaxed));
            if (const double w = c->stampWall.load (std::memory_order_relaxed); w > 0) o->setProperty ("wall", w); // 0: no callback yet
            o->setProperty ("running", running);
            events.add (juce::var (o));
        }
    }
    if (! events.isEmpty() && sendEvents)
    {
        const juce::var v (events);
        eventCount += events.size();
        eventBytes += (double) juce::JSON::toString (v, true).length();
        sendEvents (v);
    }
    const double now = juce::Time::getMillisecondCounterHiRes();
    if (now - eventWindowStart >= 1000.0)
    {
        const double secs = eventWindowStart > 0 ? (now - eventWindowStart) / 1000.0 : 1.0;
        eventBytesPerSec = eventBytes / secs; eventsPerSec = eventCount / secs;
        eventBytes = eventCount = 0; eventWindowStart = now;
    }
}

juce::var NativeAudioHost::getStats() const
{
    juce::Array<juce::var> list;
    for (auto& c : owned)
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("ctx", c->cid);
        o->setProperty ("sampleRate", c->rate);
        o->setProperty ("running", c->running.load());
        o->setProperty ("seconds", (double) c->engine.framesRendered() / c->rate);
        o->setProperty ("peak", c->peak.exchange (0.0f));
        o->setProperty ("lateMs", c->engine.takeMaxLateMs());     // worst batch lateness since the last call
        o->setProperty ("shiftMs", c->engine.timeShiftMs());      // compensation now applied to page times
        o->setProperty ("bridgeMs", c->engine.takeMaxBridgeMs()); // page -> engine post(), worst since last call
        list.add (juce::var (o));
    }
    return list;
}

juce::var NativeAudioHost::getEventStats() const
{
    auto* t = new juce::DynamicObject();
    t->setProperty ("eventsPerSec", eventsPerSec);
    t->setProperty ("eventBytesPerSec", eventBytesPerSec);
    return juce::var (t);
}
