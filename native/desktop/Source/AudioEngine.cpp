#include "AudioEngine.h"
#include "Log.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <set>

using Graph = juce::AudioProcessorGraph;

/* Some device / driver combinations accept a small buffer and then do not keep up with it: ALSA through the PulseAudio
   plug-in at 128/256 frames can run at 1-2 % of real time, so the page's sound comes late or not at all. The watch
   compares the samples the device asked for with the wall clock; when it runs below 85 % for 3 s while the engine's own
   rendering is quick (so the device, not the work, is slow), the buffer goes up to the next size the device offers
   (at least 1.4x) and is saved, as if chosen in Audio settings. */
struct AudioEngine::DeviceWatch : juce::Timer
{
    explicit DeviceWatch (AudioEngine& e) : engine (e)
    {
        settleUntil = juce::Time::getMillisecondCounterHiRes() + 8000;
        startTimer (500);
    }
    void timerCallback() override
    {
        auto* d = engine.deviceManager.getCurrentAudioDevice();
        const juce::int64 samples = engine.nativeAudio->getDeviceSamples(), busy = engine.nativeAudio->getBusyMicros();
        const uint64_t overruns = engine.nativeAudio->getOverruns();
        const double now = juce::Time::getMillisecondCounterHiRes();
        if (d == nullptr || ! d->isPlaying() || lastMs <= 0 || now - lastMs > 2000 || settleUntil > now)
        {
            lastMs = now; lastSamples = samples; lastBusy = busy; lastOverruns = overruns; slow = 0; overrunTicks = 0;
            return;
        }
        const double expected = (now - lastMs) / 1000.0 * d->getCurrentSampleRate();
        const double speed = expected > 0 ? (double) (samples - lastSamples) / expected : 1.0;
        const double busyShare = (double) (busy - lastBusy) / 1000.0 / juce::jmax (1.0, now - lastMs);
        const uint64_t overrunDelta = overruns >= lastOverruns ? overruns - lastOverruns : 0;
        engine.deviceSpeed = speed;
        lastMs = now; lastSamples = samples; lastBusy = busy; lastOverruns = overruns;
        slow = speed < 0.85 && busyShare < 0.25 && ! engine.nativeAudio->isInCallback() ? slow + 1 : 0;
        const int current = d->getCurrentBufferSizeSamples();
        overrunTicks = (overrunDelta >= 2 && current < 512) ? overrunTicks + 1 : 0;
        const bool raiseForOverruns = overrunTicks >= 3 || (overrunDelta >= 6 && overrunTicks >= 2);
        if (slow < 6 && ! raiseForOverruns) return;
        slow = 0;
        overrunTicks = 0;
        int next = 0;
        for (int b : d->getAvailableBufferSizes())
            if (b >= current * 1.4 && (next == 0 || b < next)) next = b;
        if (next == 0 || next > 4096) { xenLog ("audio device runs at " + juce::String (speed, 2) + "x real time; no larger buffer to try"); settleUntil = now + 10000; return; }
        auto setup = engine.deviceManager.getAudioDeviceSetup();
        setup.bufferSize = next;
        juce::String err;
        {
            juce::ScopedValueSetter<bool> watchGuard (engine.deviceWatchUpdating, true);
            err = engine.deviceManager.setAudioDeviceSetup (setup, true);
        }
        if (raiseForOverruns)
            xenLog ("audio callback overruns (" + juce::String ((juce::int64) overrunDelta) + "/500ms) with " + juce::String (current)
                    + " frames: buffer raised to " + juce::String (next) + " (session-only)" + (err.isNotEmpty() ? " error " + err : juce::String()));
        else
            xenLog ("audio device runs at " + juce::String (speed, 2) + "x real time with " + juce::String (current)
                    + " frames: buffer raised to " + juce::String (next) + " (session-only)" + (err.isNotEmpty() ? " error " + err : juce::String()));
        if (err.isEmpty())
        {
            if (engine.bufferRaisedFrom == 0) engine.bufferRaisedFrom = current;
            engine.lastKnownBufferSize = next;
            if (engine.settings != nullptr)
            {
                engine.settings->setValue ("bufferAutoRaisedFrom", engine.bufferRaisedFrom);
                engine.settings->setValue ("bufferAutoRaisedTo", next);
                engine.settings->saveIfNeeded();
            }
        }
        settleUntil = now + 5000;
    }
    AudioEngine& engine;
    double lastMs = 0, settleUntil = 0;
    juce::int64 lastSamples = 0, lastBusy = 0;
    uint64_t lastOverruns = 0;
    int slow = 0, overrunTicks = 0;
};

AudioEngine::AudioEngine (bool deferAudioDeviceInit)
    : deferAudioDevice (deferAudioDeviceInit)
{
    dataDir = juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar");
    dataDir.createDirectory();
    juce::PropertiesFile::Options po;
    po.applicationName = "settings";
    po.filenameSuffix = ".xml";
    po.folderName = "XenSonar";
    po.storageFormat = juce::PropertiesFile::storeAsXML;
    settings = std::make_unique<juce::PropertiesFile> (dataDir.getChildFile ("settings.xml"), po);

    juce::addDefaultFormatsToManager (formatManager);

    if (auto xml = juce::parseXML (dataDir.getChildFile ("plugins.xml")))
        knownPlugins.recreateFromXml (*xml);
    knownPlugins.addChangeListener (this);

    auto web = std::make_unique<WebStreamProcessor>();
    webStreams = web.get();
    webNode = graph.addNode (std::move (web))->nodeID;
    auto native = std::make_unique<NativeAudioHost>();
    nativeAudio = native.get();
    nativeNode = graph.addNode (std::move (native))->nodeID;
    audioInNode = graph.addNode (std::make_unique<Graph::AudioGraphIOProcessor> (Graph::AudioGraphIOProcessor::audioInputNode))->nodeID;
    auto inMon = std::make_unique<InputMonitorProcessor>();
    inputMonitor = inMon.get();
    inputMonitorNode = graph.addNode (std::move (inMon))->nodeID;
    midiInNode = graph.addNode (std::make_unique<Graph::AudioGraphIOProcessor> (Graph::AudioGraphIOProcessor::midiInputNode))->nodeID;
    auto m = std::make_unique<MeterProcessor>();
    meter = m.get();
    meterNode = graph.addNode (std::move (m))->nodeID;
    audioOutNode = graph.addNode (std::make_unique<Graph::AudioGraphIOProcessor> (Graph::AudioGraphIOProcessor::audioOutputNode))->nodeID;

    player.setProcessor (&graph);
    for (auto& input : juce::MidiInput::getAvailableDevices())
    {
        deviceManager.setMidiInputDeviceEnabled (input.identifier, true);
        deviceManager.addMidiInputDeviceCallback (input.identifier, &player);
    }

    if (! deferAudioDevice)
        openAudioDeviceNow();
    else
        xenLog ("audio device: standby (Direct Chromium Web Audio mode — zero ALSA contention)");

    rebuildConnections();
    restoreState();
}

bool AudioEngine::ensureAudioDeviceOpen()
{
    if (audioDeviceOpened.load (std::memory_order_acquire))
        return true;
    openAudioDeviceNow();
    return audioDeviceOpened.load (std::memory_order_acquire);
}

void AudioEngine::openAudioDeviceNow()
{
    if (audioDeviceOpened.load (std::memory_order_acquire))
        return;

    // Device: restore the user's choice, else the system default output. No input is opened by default: nothing in the
    // rack reads one (recording in the page uses the web view's own microphone access, only when asked), and an open
    // input made the desktop show its microphone indicator the whole time (DESKTOP-MIC-01). Inputs chosen explicitly in
    // Audio settings are kept; the inputs 0.1.0-0.1.2 opened by default are dropped once.
    auto deviceXml = juce::parseXML (dataDir.getChildFile ("audio-device.xml"));
    if (deviceXml != nullptr && ! settings->getBoolValue ("inputsMigratedV2", false))
    {
        deviceXml->removeAttribute ("audioInputDeviceName");
        deviceXml->removeAttribute ("audioDeviceInChans");
        deviceXml->writeTo (dataDir.getChildFile ("audio-device.xml"));
    }
    settings->setValue ("inputsMigratedV2", true);
    // initialise() asks for 2 inputs as before: with 0, JUCE's ALSA path picked no output device ("no channels");
    // the input is closed right after unless the user chose one
    const auto initError = deviceManager.initialise (2, 2, deviceXml.get(), true);
    xenLog ("audio device: " + (initError.isNotEmpty() ? "error " + initError
                                : deviceManager.getCurrentAudioDevice() != nullptr ? deviceManager.getCurrentAudioDevice()->getName() : juce::String ("none")));
    if (deviceManager.getCurrentAudioDevice() == nullptr)
    {
        // Leave audioDeviceOpened = false so later ensureAudioDeviceOpen() calls can retry
        // after a transient ALSA contention or device hot-plug.
        audioDeviceOpenQueued.store (false, std::memory_order_release);
        return;
    }
    if (deviceXml == nullptr || ! deviceXml->hasAttribute ("audioInputDeviceName"))
    {
        auto setup = deviceManager.getAudioDeviceSetup();
        if (setup.inputChannels.countNumberOfSetBits() > 0 || setup.inputDeviceName.isNotEmpty() || setup.useDefaultInputChannels)
        {
            setup.inputDeviceName = {};
            setup.inputChannels.clear();
            setup.useDefaultInputChannels = false;
            const auto e = deviceManager.setAudioDeviceSetup (setup, true);
            xenLog ("audio device without input: " + (e.isNotEmpty() ? "error " + e : juce::String ("ok")));
        }
    }
    // NATIVE-GRAPH-01: choose a low-latency default buffer with real-time headroom for resident JSC AudioWorklets
    // (256 frames = 5.33 ms at 48 kHz on Linux for ALSA/PipeWire stability; 128 frames = 2.67 ms on macOS/Windows).
    // Any explicit choice in Audio settings or the Native buffer selector sets bufferUserChosen and is always kept.
   #if JUCE_LINUX
    constexpr int kPreferredBuffer = 256;
    const bool migrateLegacyBuffer = (deviceXml == nullptr) || ! settings->getBoolValue ("bufferMigratedV1", false);
    const bool migrateLinuxHeadroom = ! settings->getBoolValue ("bufferMigratedLinux256", false)
                                      && ! settings->getBoolValue ("bufferUserChosen", false);
   #else
    constexpr int kPreferredBuffer = 128;
    const bool migrateLegacyBuffer = (deviceXml == nullptr) || ! settings->getBoolValue ("bufferMigratedV1", false);
    const bool migrateLinuxHeadroom = false;
   #endif
    const bool userChoseBuffer = settings->getBoolValue ("bufferUserChosen", false);
    const bool hadRecordedAutoRaise = settings->getIntValue ("bufferAutoRaisedFrom", 0) > 0;
    const bool healAutoRaisedBuffer = ! userChoseBuffer
                                      && (hadRecordedAutoRaise || ! settings->getBoolValue ("bufferAutoRaiseFixV1", false));
    if (migrateLegacyBuffer || migrateLinuxHeadroom || healAutoRaisedBuffer)
    {
        if (auto* d = deviceManager.getCurrentAudioDevice(); d != nullptr)
        {
            const int cur = d->getCurrentBufferSizeSamples();
            const bool shouldChange = ((migrateLegacyBuffer || healAutoRaisedBuffer) && cur > kPreferredBuffer)
                                      || (migrateLinuxHeadroom && cur < kPreferredBuffer);
            if (shouldChange)
            {
                auto setup = deviceManager.getAudioDeviceSetup();
                const auto sizes = d->getAvailableBufferSizes();
                int best = cur;
                for (int b : sizes)
                    if (b >= kPreferredBuffer && (best < kPreferredBuffer || b < best)) best = b;
                if (best != setup.bufferSize && best >= kPreferredBuffer)
                {
                    setup.bufferSize = best;
                    const auto e = deviceManager.setAudioDeviceSetup (setup, true);
                    xenLog ("audio device buffer " + juce::String (best)
                            + (healAutoRaisedBuffer && ! migrateLegacyBuffer ? " (restored from auto-raise)" : "")
                            + (e.isNotEmpty() ? " error " + e : juce::String()));
                    if (e.isEmpty())
                        if (auto xml = deviceManager.createStateXml())
                            xml->writeTo (dataDir.getChildFile ("audio-device.xml"));
                }
            }
        }
        settings->setValue ("bufferMigratedV1", true);
       #if JUCE_LINUX
        settings->setValue ("bufferMigratedLinux256", true);
       #endif
        settings->setValue ("bufferAutoRaiseFixV1", true);
        if (hadRecordedAutoRaise)
        {
            settings->removeValue ("bufferAutoRaisedFrom");
            settings->removeValue ("bufferAutoRaisedTo");
        }
        settings->saveIfNeeded();
    }
    if (auto* d = deviceManager.getCurrentAudioDevice(); d != nullptr)
        lastKnownBufferSize = d->getCurrentBufferSizeSamples();
    deviceManager.addChangeListener (this);
    deviceWatch = std::make_unique<DeviceWatch> (*this);
    deviceManager.addAudioCallback (&player);
    audioDeviceOpened.store (true, std::memory_order_release);
    audioDeviceOpenQueued.store (false, std::memory_order_release);
    // Now that AudioProcessorPlayer::audioDeviceAboutToStart() has configured graph I/O channels,
    // rebuild graph connections so meterNode -> audioOutNode is actually linked (fixes silent rack on deferred init).
    rebuildConnections();
    if (onRackChanged) onRackChanged();
}

AudioEngine::~AudioEngine()
{
    aliveToken->store (false, std::memory_order_release);
    ++restoreGeneration;
    offlineShutdownCoordinator.beginShutdown();
    offlinePluginOwner.releaseAllOnOwnerThread();
    deviceWatch = nullptr;
    scanner = nullptr;
    onWavePluginChanged = nullptr;
    wavePluginSessions.clear();
    saveState();
    knownPlugins.removeChangeListener (this);
    deviceManager.removeChangeListener (this);
    for (auto& input : juce::MidiInput::getAvailableDevices())
        deviceManager.removeMidiInputDeviceCallback (input.identifier, &player);
    deviceManager.removeAudioCallback (&player);
    player.setProcessor (nullptr);
    graph.clear();
}

void AudioEngine::changeListenerCallback (juce::ChangeBroadcaster* source)
{
    if (source == &knownPlugins)
    {
        if (auto xml = knownPlugins.createXml())
            xml->writeTo (dataDir.getChildFile ("plugins.xml"));
        if (onRackChanged) onRackChanged();
    }
    else if (source == &deviceManager)
    {
        auto* d = deviceManager.getCurrentAudioDevice();
        const int curBuf = d != nullptr ? d->getCurrentBufferSizeSamples() : lastKnownBufferSize;
        if (deviceWatchUpdating)
        {
            // FLUID-01: DeviceWatch raises are session-only fallbacks; never overwrite audio-device.xml
            // so a transient CPU spike cannot permanently lock the user into high latency across restarts.
            lastKnownBufferSize = curBuf;
            if (onRackChanged) onRackChanged();
            return;
        }
        if (auto xml = deviceManager.createStateXml())
            xml->writeTo (dataDir.getChildFile ("audio-device.xml"));
        settings->setValue ("bufferMigratedV1", true);
        if (! internalDeviceSetupUpdating && curBuf > 0 && lastKnownBufferSize > 0 && curBuf != lastKnownBufferSize)
        {
            bufferRaisedFrom = 0;
            settings->setValue ("bufferUserChosen", true);
            settings->removeValue ("bufferAutoRaisedFrom");
            settings->removeValue ("bufferAutoRaisedTo");
            settings->saveIfNeeded();
        }
        lastKnownBufferSize = curBuf;
        if (onRackChanged) onRackChanged();
    }
}

void AudioEngine::addPlugin (SlotKind kind, const juce::PluginDescription& desc, std::function<void (juce::String)> done)
{
    addPluginInternal (kind, desc, [done = std::move (done)] (int, juce::String error)
    {
        if (done) done (std::move (error));
    });
}

void AudioEngine::addPluginInternal (SlotKind kind, const juce::PluginDescription& desc, std::function<void (int, juce::String)> done)
{
    ensureAudioDeviceOpen();
    auto* device = deviceManager.getCurrentAudioDevice();
    const double rate = device != nullptr ? device->getCurrentSampleRate() : 48000.0;
    const int block = device != nullptr ? device->getCurrentBufferSizeSamples() : 512;
    auto alive = aliveToken;

    formatManager.createPluginInstanceAsync (desc, rate, block,
        [this, alive, kind, desc, done = std::move (done), rate, block] (std::unique_ptr<juce::AudioPluginInstance> instance, const juce::String& error)
        {
            if (! alive->load (std::memory_order_acquire))
                return;
            if (instance == nullptr)
            {
                if (done) done (0, error.isNotEmpty() ? error : juce::String ("Plug-in could not be loaded."));
                return;
            }
            // Stereo where the plug-in allows it; the graph adapts to whatever layout remains.
            instance->enableAllBuses();
            auto node = graph.addNode (std::move (instance));
            Slot slot;
            const int createdUid = nextUid++;
            slot.uid = createdUid;
            slot.kind = kind;
            slot.node = node->nodeID;
            if (kind == SlotKind::instrument)
            {
                auto inj = std::make_unique<SlotMidiInjector>();
                inj->prepareToPlay (rate > 0.0 ? rate : 48000.0, block > 0 ? block : 512);
                slot.midiInjector = inj.get();
                slot.midiQueue = inj->getQueue();
                slot.midiInjectorNode = graph.addNode (std::move (inj))->nodeID;
            }
            slot.description = desc;
            {
                std::lock_guard<std::mutex> lock (slotRegistryMutex);
                slots.push_back (slot);
            }
            rebuildConnections();
            if (! restoring) saveState();
            if (onRackChanged) onRackChanged();
            // P05a: pass stable createdUid because onRackChanged() may reentrantly insert or remove slots.
            if (done) done (createdUid, {});
        });
}

void AudioEngine::removeSlot (int uid)
{
    auto it = std::find_if (slots.begin(), slots.end(), [uid] (const Slot& s) { return s.uid == uid; });
    if (it == slots.end()) return;
    const auto kind = it->kind;
    const auto nodeId = it->node;
    const auto midiNodeId = it->midiInjectorNode;
    const bool hasMidiInjector = (it->midiInjector != nullptr);
    if (kind == SlotKind::instrument)
    {
        mpeAllNotesOff (uid);
        {
            std::lock_guard<std::mutex> lock (mpeMutex);
            mpeSlots.erase (uid);
        }
    }
    {
        std::lock_guard<std::mutex> lock (slotRegistryMutex);
        auto lockedIt = std::find_if (slots.begin(), slots.end(), [uid] (const Slot& s) { return s.uid == uid; });
        if (lockedIt != slots.end())
            slots.erase (lockedIt);
    }
    if (kind == SlotKind::instrument && hasMidiInjector)
        graph.removeNode (midiNodeId);
    graph.removeNode (nodeId);
    rebuildConnections();
    saveState();
    if (onRackChanged) onRackChanged();
}

void AudioEngine::moveSlot (int uid, int delta)
{
    auto it = std::find_if (slots.begin(), slots.end(), [uid] (const Slot& s) { return s.uid == uid; });
    if (it == slots.end()) return;
    const auto kind = it->kind;
    auto index = (int) std::distance (slots.begin(), it);
    int target = index;
    // move among slots of the same kind only
    for (int step = 0, i = index; step < std::abs (delta);)
    {
        i += delta > 0 ? 1 : -1;
        if (i < 0 || i >= (int) slots.size()) break;
        if (slots[(size_t) i].kind == kind) { target = i; ++step; }
    }
    if (target == index) return;
    {
        std::lock_guard<std::mutex> lock (slotRegistryMutex);
        if (index >= 0 && target >= 0 && (size_t) index < slots.size() && (size_t) target < slots.size())
            std::swap (slots[(size_t) index], slots[(size_t) target]);
    }
    rebuildConnections();
    saveState();
    if (onRackChanged) onRackChanged();
}

void AudioEngine::setBypassed (int uid, bool b)
{
    for (auto& s : slots)
        if (s.uid == uid)
        {
            s.bypassed = b;
            if (auto* n = graph.getNodeForId (s.node)) n->setBypassed (b);
        }
    saveState();
    if (onRackChanged) onRackChanged();
}

juce::AudioProcessor* AudioEngine::getProcessor (int uid)
{
    for (auto& s : slots)
        if (s.uid == uid)
            if (auto* n = graph.getNodeForId (s.node))
                return n->getProcessor();
    return nullptr;
}

void AudioEngine::rebuildConnections()
{
    for (auto& c : graph.getConnections())
        graph.removeConnection (c);

    auto outs = [this] (Graph::NodeID id) { auto* n = graph.getNodeForId (id); return n ? n->getProcessor()->getTotalNumOutputChannels() : 0; };
    auto ins  = [this] (Graph::NodeID id) { auto* n = graph.getNodeForId (id); return n ? n->getProcessor()->getTotalNumInputChannels() : 0; };
    auto link = [&] (Graph::NodeID from, Graph::NodeID to)
    {
        const int a = outs (from), b = ins (to);
        if (a == 0 || b == 0) return;
        // Connect only the stereo main bus (channels 0..1); never fan out Master Right
        // into external sidechain/aux input buses (channels 2+) of insert plugins.
        const int mainCh = juce::jmin (2, b);
        for (int ch = 0; ch < mainCh; ++ch)
            graph.addConnection ({ { from, juce::jmin (ch, a - 1) }, { to, ch } });   // mono sources feed both sides
    };

    // sources: the web instrument, native engine, optional external/JACK input monitor, and every instrument slot
    std::vector<Graph::NodeID> sources { webNode, nativeNode };
    if (inputMonitorEnabled && inputMonitor != nullptr)
    {
        link (audioInNode, inputMonitorNode);
        sources.push_back (inputMonitorNode);
    }
    std::vector<Graph::NodeID> inserts;
    for (auto& s : slots)
    {
        if (s.kind == SlotKind::instrument)
        {
            sources.push_back (s.node);
            if (s.midiInjector != nullptr)
            {
                graph.addConnection ({ { midiInNode, Graph::midiChannelIndex }, { s.midiInjectorNode, Graph::midiChannelIndex } });
                graph.addConnection ({ { s.midiInjectorNode, Graph::midiChannelIndex }, { s.node, Graph::midiChannelIndex } });
            }
            else
            {
                graph.addConnection ({ { midiInNode, Graph::midiChannelIndex }, { s.node, Graph::midiChannelIndex } });
            }
        }
        else
            inserts.push_back (s.node);
    }
    // chain: sources ► insert 1 ► … ► output (the graph sums several connections into one input)
    std::vector<Graph::NodeID> stage = sources;
    for (auto& ins_ : inserts)
    {
        for (auto& src : stage) link (src, ins_);
        stage = { ins_ };
    }
    for (auto& src : stage) link (src, meterNode);
    link (meterNode, audioOutNode);

    for (auto& s : slots)
        if (auto* n = graph.getNodeForId (s.node)) n->setBypassed (s.bypassed);
}

void AudioEngine::sendMidi (const juce::String& type, int channel, int a, int b)
{
    channel = juce::jlimit (1, 16, channel);
    juce::MidiMessage m;
    if (type == "noteOn")          m = juce::MidiMessage::noteOn (channel, juce::jlimit (0, 127, a), (juce::uint8) juce::jlimit (1, 127, b));
    else if (type == "noteOff")    m = juce::MidiMessage::noteOff (channel, juce::jlimit (0, 127, a), (juce::uint8) juce::jlimit (0, 127, b));
    else if (type == "pitchBend")  m = juce::MidiMessage::pitchWheel (channel, juce::jlimit (0, 16383, a + 8192));
    else if (type == "cc")         m = juce::MidiMessage::controllerEvent (channel, juce::jlimit (0, 127, a), juce::jlimit (0, 127, b));
    else if (type == "allNotesOff") { for (int c = 1; c <= 16; ++c) player.getMidiMessageCollector().addMessageToQueue (juce::MidiMessage::allNotesOff (c).withTimeStamp (juce::Time::getMillisecondCounterHiRes() * 0.001)); return; }
    else return;
    player.getMidiMessageCollector().addMessageToQueue (m.withTimeStamp (juce::Time::getMillisecondCounterHiRes() * 0.001));
}

bool AudioEngine::hasInstrumentSlot (int slotUid) const
{
    if (slotUid <= 0) return false;
    std::lock_guard<std::mutex> lock (slotRegistryMutex);
    for (const auto& s : slots)
        if (s.uid == slotUid && s.kind == SlotKind::instrument && s.midiQueue != nullptr)
            return true;
    return false;
}

void AudioEngine::sendMidiToSlot (int slotUid, const juce::MidiMessage& m)
{
    if (slotUid <= 0)
    {
        sendRawMidi (m);
        return;
    }
    std::shared_ptr<xen::SlotMidiQueue> q;
    {
        std::lock_guard<std::mutex> lock (slotRegistryMutex);
        for (const auto& s : slots)
        {
            if (s.uid == slotUid && s.kind == SlotKind::instrument && s.midiQueue != nullptr)
            {
                q = s.midiQueue;
                break;
            }
        }
    }
    if (q != nullptr)
    {
        const double stamp = juce::Time::getMillisecondCounterHiRes() * 0.001;
        q->push (m.getRawData(), (size_t) m.getRawDataSize(), stamp);
    }
}

namespace
{
void xenFreqToMpe (double freqHz, int bendRangeSemitones, int& outNote, int& outBend14)
{
    const double safeHz = (std::isfinite (freqHz) && freqHz > 0.0) ? freqHz : 440.0;
    const int range = juce::jlimit (1, 96, bendRangeSemitones);
    const double midiFloat = 69.0 + 12.0 * std::log2 (safeHz / 440.0);
    outNote = juce::jlimit (0, 127, (int) std::llround (midiFloat));
    const double semiOffset = midiFloat - (double) outNote;
    const double norm = juce::jlimit (-1.0, 1.0, semiOffset / (double) range);
    outBend14 = juce::jlimit (0, 16383, (int) std::llround (8192.0 + norm * 8191.0));
}
}

void AudioEngine::sendMpeZoneConfigLocked (int slotUid, MpeSlotState& st)
{
    auto sendRpnNull = [this, slotUid] (int ch)
    {
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 101, 127));
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 100, 127));
    };

    // Lower Zone MCM on Master Channel 1: RPN (0, 6) = 15 member channels (channels 2..16), terminated with RPN Null
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 101, 0));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 100, 6));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 6, 15));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 38, 0));
    sendRpnNull (1);

    // Master Channel 1 pitch-bend sensitivity RPN (0, 0) = 2 semitones (MPE 1.0 default) + RPN Null
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 101, 0));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 100, 0));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 6, 2));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 38, 0));
    sendRpnNull (1);

    // Pitch-bend sensitivity RPN (0, 0) = st.bendRange semitones on every member channel (2..16) + RPN Null
    const int range = juce::jlimit (1, 96, st.bendRange);
    for (int ch = 2; ch <= 16; ++ch)
    {
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 101, 0));
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 100, 0));
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 6, range));
        sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (ch, 38, 0));
        sendRpnNull (ch);
    }
    st.zoneConfigured = true;
}

void AudioEngine::mpeSetBendRange (int slotUid, int semitones)
{
    if (! hasInstrumentSlot (slotUid)) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto& st = mpeSlots[slotUid];
    st.bendRange = juce::jlimit (1, 96, semitones);
    sendMpeZoneConfigLocked (slotUid, st);
}

void AudioEngine::mpeNoteOn (int slotUid, const juce::String& voiceKey, double freqHz, float velocity, int bendRangeSemitones)
{
    if (! std::isfinite (freqHz) || freqHz <= 0.0 || voiceKey.isEmpty() || ! hasInstrumentSlot (slotUid)) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto& st = mpeSlots[slotUid];
    const int reqRange = juce::jlimit (1, 96, bendRangeSemitones > 0 ? bendRangeSemitones : st.bendRange);
    if (! st.zoneConfigured || st.bendRange != reqRange)
    {
        st.bendRange = reqRange;
        sendMpeZoneConfigLocked (slotUid, st);
    }

    // Retrigger same voiceKey cleanly
    if (auto prev = st.voices.find (voiceKey); prev != st.voices.end())
    {
        sendMidiToSlot (slotUid, juce::MidiMessage::noteOff (prev->second.channel, prev->second.midiNote, (juce::uint8) 0));
        st.voices.erase (prev);
    }

    // Allocate a free MPE member channel (2..16) round-robin, or steal the oldest voice if all 15 are occupied
    bool used[17] {};
    for (const auto& kv : st.voices)
        if (kv.second.channel >= 2 && kv.second.channel <= 16) used[kv.second.channel] = true;

    int chosenChannel = 0;
    for (int i = 0; i < 15; ++i)
    {
        const int cand = 2 + ((st.nextChannelCursor + i) % 15);
        if (! used[cand])
        {
            chosenChannel = cand;
            st.nextChannelCursor = (cand - 2 + 1) % 15;
            break;
        }
    }
    if (chosenChannel == 0)
    {
        auto oldest = st.voices.end();
        for (auto it = st.voices.begin(); it != st.voices.end(); ++it)
            if (oldest == st.voices.end() || it->second.seq < oldest->second.seq)
                oldest = it;
        if (oldest != st.voices.end())
        {
            chosenChannel = oldest->second.channel;
            sendMidiToSlot (slotUid, juce::MidiMessage::noteOff (oldest->second.channel, oldest->second.midiNote, (juce::uint8) 0));
            st.voices.erase (oldest);
        }
        else
        {
            chosenChannel = 2;
        }
    }

    int midiNote = 60, bend14 = 8192;
    xenFreqToMpe (freqHz, st.bendRange, midiNote, bend14);
    const auto velByte = (juce::uint8) juce::jlimit (1, 127, (int) std::llround (juce::jlimit (0.0f, 1.0f, velocity) * 127.0f));

    // Reset per-channel MPE modulation (CC74 neutral center + zero pressure) and set Pitch Bend
    // BEFORE noteOn so reused channels never bleed stale timbre/pressure and fast-attack synths start dead-on pitch.
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (chosenChannel, 74, 64));
    sendMidiToSlot (slotUid, juce::MidiMessage::channelPressureChange (chosenChannel, 0));
    sendMidiToSlot (slotUid, juce::MidiMessage::pitchWheel (chosenChannel, bend14));
    sendMidiToSlot (slotUid, juce::MidiMessage::noteOn (chosenChannel, midiNote, velByte));

    MpeVoice v;
    v.channel = chosenChannel;
    v.midiNote = midiNote;
    v.bendRange = st.bendRange;
    v.seq = st.nextSeq++;
    st.voices[voiceKey] = v;
}

void AudioEngine::mpeNoteBend (int slotUid, const juce::String& voiceKey, double freqHz)
{
    if (! std::isfinite (freqHz) || freqHz <= 0.0 || voiceKey.isEmpty() || ! hasInstrumentSlot (slotUid)) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto sit = mpeSlots.find (slotUid);
    if (sit == mpeSlots.end()) return;
    auto vit = sit->second.voices.find (voiceKey);
    if (vit == sit->second.voices.end()) return;

    const double midiFloat = 69.0 + 12.0 * std::log2 (freqHz / 440.0);
    const double semiOffset = midiFloat - (double) vit->second.midiNote;
    const double norm = juce::jlimit (-1.0, 1.0, semiOffset / (double) juce::jmax (1, vit->second.bendRange));
    const int bend14 = juce::jlimit (0, 16383, (int) std::llround (8192.0 + norm * 8191.0));
    sendMidiToSlot (slotUid, juce::MidiMessage::pitchWheel (vit->second.channel, bend14));
}

void AudioEngine::mpeNoteTimbre (int slotUid, const juce::String& voiceKey, float timbre01)
{
    if (! std::isfinite (timbre01) || voiceKey.isEmpty() || ! hasInstrumentSlot (slotUid)) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto sit = mpeSlots.find (slotUid);
    if (sit == mpeSlots.end()) return;
    auto vit = sit->second.voices.find (voiceKey);
    if (vit == sit->second.voices.end()) return;

    const int ccVal = juce::jlimit (0, 127, (int) std::llround (juce::jlimit (0.0f, 1.0f, timbre01) * 127.0f));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (vit->second.channel, 74, ccVal));
}

void AudioEngine::mpeNotePressure (int slotUid, const juce::String& voiceKey, float pressure01)
{
    if (! std::isfinite (pressure01) || voiceKey.isEmpty() || ! hasInstrumentSlot (slotUid)) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto sit = mpeSlots.find (slotUid);
    if (sit == mpeSlots.end()) return;
    auto vit = sit->second.voices.find (voiceKey);
    if (vit == sit->second.voices.end()) return;

    const int pVal = juce::jlimit (0, 127, (int) std::llround (juce::jlimit (0.0f, 1.0f, pressure01) * 127.0f));
    sendMidiToSlot (slotUid, juce::MidiMessage::channelPressureChange (vit->second.channel, pVal));
}

void AudioEngine::mpeExpression (int slotUid, float expr01)
{
    if (! std::isfinite (expr01) || ! hasInstrumentSlot (slotUid)) return;
    const int ccVal = juce::jlimit (0, 127, (int) std::llround (juce::jlimit (0.0f, 1.0f, expr01) * 127.0f));
    sendMidiToSlot (slotUid, juce::MidiMessage::controllerEvent (1, 11, ccVal));
}

void AudioEngine::mpeNoteOff (int slotUid, const juce::String& voiceKey)
{
    if (voiceKey.isEmpty()) return;
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto sit = mpeSlots.find (slotUid);
    if (sit == mpeSlots.end()) return;
    auto vit = sit->second.voices.find (voiceKey);
    if (vit == sit->second.voices.end()) return;

    sendMidiToSlot (slotUid, juce::MidiMessage::noteOff (vit->second.channel, vit->second.midiNote, (juce::uint8) 0));
    sit->second.voices.erase (vit);
}

void AudioEngine::mpeAllNotesOff (int slotUid)
{
    std::lock_guard<std::mutex> lock (mpeMutex);
    auto silenceSlot = [this] (int uid, MpeSlotState& st)
    {
        for (const auto& kv : st.voices)
            sendMidiToSlot (uid, juce::MidiMessage::noteOff (kv.second.channel, kv.second.midiNote, (juce::uint8) 0));
        st.voices.clear();
        for (int ch = 1; ch <= 16; ++ch)
            sendMidiToSlot (uid, juce::MidiMessage::allNotesOff (ch));
    };
    if (slotUid > 0)
    {
        if (auto it = mpeSlots.find (slotUid); it != mpeSlots.end())
            silenceSlot (slotUid, it->second);
        else
            for (int ch = 1; ch <= 16; ++ch) sendMidiToSlot (slotUid, juce::MidiMessage::allNotesOff (ch));
        return;
    }
    for (auto& kv : mpeSlots)
        silenceSlot (kv.first, kv.second);
    for (int ch = 1; ch <= 16; ++ch)
        sendRawMidi (juce::MidiMessage::allNotesOff (ch));
}

juce::var AudioEngine::describe (bool consumePeaks) const
{
    auto* o = new juce::DynamicObject();
    if (auto* d = deviceManager.getCurrentAudioDevice())
    {
        o->setProperty ("deviceType", d->getTypeName());
        o->setProperty ("device", d->getName());
        o->setProperty ("sampleRate", d->getCurrentSampleRate());
        o->setProperty ("bufferSize", d->getCurrentBufferSizeSamples());
        o->setProperty ("outputLatencyMs", 1000.0 * (d->getOutputLatencyInSamples() + d->getCurrentBufferSizeSamples()) / juce::jmax (1.0, d->getCurrentSampleRate()));
    }
    juce::Array<juce::var> list;
    for (auto& s : slots)
    {
        auto* e = new juce::DynamicObject();
        e->setProperty ("uid", s.uid);
        e->setProperty ("kind", s.kind == SlotKind::instrument ? "instrument" : "insert");
        e->setProperty ("pluginId", s.description.createIdentifierString());
        e->setProperty ("name", s.description.name);
        e->setProperty ("format", s.description.pluginFormatName);
        e->setProperty ("bypassed", s.bypassed);
        list.add (juce::var (e));
    }
    o->setProperty ("rack", list);
    o->setProperty ("knownPlugins", knownPlugins.getNumTypes());
    o->setProperty ("streams", webStreams->getStats());
    o->setProperty ("webLatencyMs", webStreams->getTargetLatencyMs());
    o->setProperty ("nativeContexts", nativeAudio->getStats (consumePeaks));
    o->setProperty ("nativeEvents", nativeAudio->getEventStats());
    if (const auto timing = nativeAudio->getTimingStats(); timing.isObject())
        o->setProperty ("nativeTiming", timing);
    o->setProperty ("deviceSpeed", deviceSpeed);
    if (bufferRaisedFrom > 0) o->setProperty ("bufferRaisedFrom", bufferRaisedFrom);
    o->setProperty ("bufferAutoRaised", bufferRaisedFrom > 0);
    o->setProperty ("bufferUserChosen", settings != nullptr && settings->getBoolValue ("bufferUserChosen", false));
    o->setProperty ("nativeOverruns", (juce::int64) nativeAudio->getOverruns());
    o->setProperty ("nativeBurstClamps", (juce::int64) nativeAudio->getBurstClamps());
    o->setProperty ("rtLoadPct", std::round (nativeAudio->getRtLoad() * 1000.0) / 10.0);
    o->setProperty ("inputMonitor", inputMonitorEnabled);
    o->setProperty ("standby", isAudioDeviceStandby());
    o->setProperty ("outputPeak", meter != nullptr ? (consumePeaks ? meter->takePeak() : meter->peekPeak()) : 0.0f);
    o->setProperty ("scanning", scanner != nullptr);
    return juce::var (o);
}

juce::var AudioEngine::describeBackends()
{
    auto* o = new juce::DynamicObject();
    const bool standby = isAudioDeviceStandby();
    const auto activeType = standby ? juce::String() : deviceManager.getCurrentAudioDeviceType();
    o->setProperty ("activeType", activeType);
    o->setProperty ("standby", standby);
    o->setProperty ("inputMonitor", inputMonitorEnabled);
    o->setProperty ("rtLoadPct", std::round (nativeAudio->getRtLoad() * 1000.0) / 10.0);
    if (! standby)
    {
        if (auto* d = deviceManager.getCurrentAudioDevice())
        {
            o->setProperty ("deviceType", d->getTypeName());
            o->setProperty ("device", d->getName());
            o->setProperty ("sampleRate", d->getCurrentSampleRate());
            o->setProperty ("bufferSize", d->getCurrentBufferSizeSamples());
            o->setProperty ("outputLatencyMs", 1000.0 * (d->getOutputLatencyInSamples() + d->getCurrentBufferSizeSamples()) / juce::jmax (1.0, d->getCurrentSampleRate()));
            o->setProperty ("activeInputs", d->getActiveInputChannels().countNumberOfSetBits());
            o->setProperty ("activeOutputs", d->getActiveOutputChannels().countNumberOfSetBits());
        }
    }
    juce::Array<juce::var> list;
    const bool inStandby = isAudioDeviceStandby();
    for (auto* t : deviceManager.getAvailableDeviceTypes())
    {
        if (t == nullptr) continue;
        auto* e = new juce::DynamicObject();
        e->setProperty ("name", t->getTypeName());
        if (inStandby)
        {
            // Never probe ALSA/JACK handles while Chromium WebAudio is playing in standby mode.
            e->setProperty ("available", true);
            e->setProperty ("active", false);
            e->setProperty ("standby", true);
            e->setProperty ("outputs", 0);
            e->setProperty ("inputs", 0);
        }
        else
        {
            t->scanForDevices();
            const auto outs = t->getDeviceNames (false);
            const auto ins  = t->getDeviceNames (true);
            e->setProperty ("available", ! outs.isEmpty());
            e->setProperty ("active", t->getTypeName().equalsIgnoreCase (activeType));
            e->setProperty ("outputs", outs.size());
            e->setProperty ("inputs", ins.size());
        }
        list.add (juce::var (e));
    }
    o->setProperty ("backends", list);
    return juce::var (o);
}

juce::var AudioEngine::setAudioBackend (const juce::String& typeName)
{
    juce::String error;
    bool monitorDisabledForSwitch = false;
    if (typeName.isNotEmpty())
    {
        ensureAudioDeviceOpen();
        juce::AudioIODeviceType* target = nullptr;
        for (auto* t : deviceManager.getAvailableDeviceTypes())
        {
            if (t != nullptr && t->getTypeName().equalsIgnoreCase (typeName))
            {
                target = t;
                break;
            }
        }
        if (target == nullptr)
        {
            error = "Audio backend not available on this system: " + typeName;
        }
        else
        {
            target->scanForDevices();
            if (target->getDeviceNames (false).isEmpty())
            {
                error = target->getTypeName().equalsIgnoreCase ("JACK")
                    ? "JACK server is not running (start JACK or PipeWire-JACK first)."
                    : ("No output devices found for " + target->getTypeName() + ".");
            }
            else if (! deviceManager.getCurrentAudioDeviceType().equalsIgnoreCase (target->getTypeName()))
            {
                // Do not carry live monitoring onto a different device, which may be a microphone.
                monitorDisabledForSwitch = inputMonitorEnabled;
                silenceInputMonitor();
                deviceManager.setCurrentAudioDeviceType (target->getTypeName(), true);
                auto setup = deviceManager.getAudioDeviceSetup();
                setup.inputDeviceName = {};
                setup.inputChannels.clear();
                setup.useDefaultInputChannels = false;
                juce::String e;
                {
                    juce::ScopedValueSetter<bool> internalGuard (internalDeviceSetupUpdating, true);
                    e = deviceManager.setAudioDeviceSetup (setup, true);
                }
                xenLog ("audio backend -> " + target->getTypeName() + (e.isNotEmpty() ? " error: " + e : juce::String (" ok")));
                if (e.isNotEmpty())
                    error = e;
                else
                {
                    bufferRaisedFrom = 0;
                    settings->removeValue ("bufferAutoRaisedFrom");
                    settings->removeValue ("bufferAutoRaisedTo");
                    settings->saveIfNeeded();
                    if (auto xml = deviceManager.createStateXml())
                        xml->writeTo (dataDir.getChildFile ("audio-device.xml"));
                }
            }
        }
    }
    auto res = describeBackends();
    if (auto* obj = res.getDynamicObject())
    {
        if (error.isNotEmpty()) obj->setProperty ("error", error);
        if (monitorDisabledForSwitch) obj->setProperty ("inputMonitorDisabledOnSwitch", true);
    }
    return res;
}

void AudioEngine::silenceInputMonitor()
{
    const bool wasEnabled = inputMonitorEnabled;
    // Gate the audio thread first, even if closing or reconfiguring the device later fails.
    if (inputMonitor != nullptr)
        inputMonitor->enabled.store (false, std::memory_order_relaxed);
    inputMonitorEnabled = false;
    if (wasEnabled)
    {
        rebuildConnections();
        if (onRackChanged) onRackChanged();
    }
}

juce::var AudioEngine::setInputMonitor (bool enable)
{
    if (enable)
        ensureAudioDeviceOpen();
    else
    {
        silenceInputMonitor();
        if (isAudioDeviceStandby()) return describeBackends();
    }
    juce::String error;
    auto setup = deviceManager.getAudioDeviceSetup();
    if (enable)
    {
        if (auto* curType = deviceManager.getCurrentDeviceTypeObject())
        {
            curType->scanForDevices();
            const auto ins = curType->getDeviceNames (true);
            if (ins.isEmpty())
                error = "No audio input device available on " + curType->getTypeName() + ".";
            else
            {
                if (setup.inputDeviceName.isEmpty())
                {
                    const int defIdx = curType->getDefaultDeviceIndex (true);
                    setup.inputDeviceName = (defIdx >= 0 && defIdx < ins.size()) ? ins[defIdx] : ins[0];
                }
                setup.useDefaultInputChannels = false;
                setup.inputChannels.clear();
                setup.inputChannels.setRange (0, 2, true);
                {
                    juce::ScopedValueSetter<bool> internalGuard (internalDeviceSetupUpdating, true);
                    error = deviceManager.setAudioDeviceSetup (setup, true);
                }
            }
        }
        else
            error = "No active audio device available for input monitoring.";
    }
    else
    {
        setup.inputDeviceName = {};
        setup.inputChannels.clear();
        setup.useDefaultInputChannels = false;
        {
            juce::ScopedValueSetter<bool> internalGuard (internalDeviceSetupUpdating, true);
            error = deviceManager.setAudioDeviceSetup (setup, true);
        }
    }

    if (error.isEmpty())
    {
        inputMonitorEnabled = enable;
        if (inputMonitor != nullptr)
            inputMonitor->enabled.store (enable, std::memory_order_relaxed);
        rebuildConnections();
        xenLog ("external / JACK rack input monitor -> " + juce::String (enable ? "ON" : "OFF"));
        if (onRackChanged) onRackChanged();
    }
    auto res = describeBackends();
    if (error.isNotEmpty())
        if (auto* obj = res.getDynamicObject())
            obj->setProperty ("error", error);
    return res;
}

double AudioEngine::getOutputLatencySeconds() const
{
    if (auto* d = deviceManager.getCurrentAudioDevice())
        return (double) (d->getOutputLatencyInSamples() + d->getCurrentBufferSizeSamples()) / juce::jmax (1.0, d->getCurrentSampleRate());
    return 0.0;
}

juce::var AudioEngine::setNativeBufferSize (int requestedFrames)
{
    if (requestedFrames > 0)
        ensureAudioDeviceOpen();
    juce::String error;
    if (auto* d = deviceManager.getCurrentAudioDevice(); d != nullptr && requestedFrames > 0)
    {
        const auto sizes = d->getAvailableBufferSizes();
        int chosen = requestedFrames;
        if (! sizes.isEmpty() && ! sizes.contains (requestedFrames))
        {
            chosen = sizes[0];
            int bestDist = std::abs (chosen - requestedFrames);
            for (int s : sizes)
            {
                const int dist = std::abs (s - requestedFrames);
                if (dist < bestDist) { bestDist = dist; chosen = s; }
            }
        }
        auto setup = deviceManager.getAudioDeviceSetup();
        if (setup.bufferSize != chosen)
        {
            setup.bufferSize = chosen;
            error = deviceManager.setAudioDeviceSetup (setup, true);
            xenLog ("native audio buffer -> " + juce::String (chosen) + (error.isNotEmpty() ? " error: " + error : juce::String (" ok")));
            if (error.isEmpty())
            {
                bufferRaisedFrom = 0;
                settings->removeValue ("bufferAutoRaisedFrom");
                settings->removeValue ("bufferAutoRaisedTo");
            }
            settings->setValue ("bufferMigratedV1", true);
            settings->setValue ("bufferMigratedLinux256", true);
            settings->setValue ("bufferUserChosen", true);
            settings->saveIfNeeded();
        }
    }
    auto* o = new juce::DynamicObject();
    if (auto* d = deviceManager.getCurrentAudioDevice())
    {
        o->setProperty ("deviceType", d->getTypeName());
        o->setProperty ("device", d->getName());
        o->setProperty ("sampleRate", d->getCurrentSampleRate());
        o->setProperty ("bufferSize", d->getCurrentBufferSizeSamples());
        o->setProperty ("outputLatencyMs", 1000.0 * (d->getOutputLatencyInSamples() + d->getCurrentBufferSizeSamples()) / juce::jmax (1.0, d->getCurrentSampleRate()));
        juce::Array<juce::var> avail;
        for (int s : d->getAvailableBufferSizes()) avail.add (s);
        o->setProperty ("availableSizes", avail);
    }
    o->setProperty ("bufferAutoRaised", bufferRaisedFrom > 0);
    o->setProperty ("bufferUserChosen", settings != nullptr && settings->getBoolValue ("bufferUserChosen", false));
    if (bufferRaisedFrom > 0) o->setProperty ("bufferRaisedFrom", bufferRaisedFrom);
    o->setProperty ("xruns", (juce::int64) nativeAudio->getOverruns());
    o->setProperty ("burstClamps", (juce::int64) nativeAudio->getBurstClamps());
    o->setProperty ("maxBlockMs", nativeAudio->takeMaxBlockMs());
    o->setProperty ("rtLoadPct", std::round (nativeAudio->getRtLoad() * 1000.0) / 10.0);
    if (error.isNotEmpty()) o->setProperty ("error", error);
    return juce::var (o);
}

void AudioEngine::saveState()
{
    if (restoring) return;
    juce::XmlElement root ("XENSONAR_RACK");
    root.setAttribute ("webLatencyMs", webStreams->getTargetLatencyMs());
    for (auto& s : slots)
    {
        auto* e = root.createNewChildElement ("SLOT");
        e->setAttribute ("kind", s.kind == SlotKind::instrument ? "instrument" : "insert");
        e->setAttribute ("bypassed", s.bypassed);
        if (auto d = s.description.createXml()) e->addChildElement (d.release());
        if (auto* n = graph.getNodeForId (s.node))
        {
            juce::MemoryBlock state;
            n->getProcessor()->getStateInformation (state);
            e->setAttribute ("state", state.toBase64Encoding());
        }
    }
    root.writeTo (dataDir.getChildFile ("rack.xml"));
}

void AudioEngine::restoreState()
{
    auto root = juce::parseXML (dataDir.getChildFile ("rack.xml"));
    if (root == nullptr) return;
    webStreams->setTargetLatencyMs (root->getDoubleAttribute ("webLatencyMs", 30.0));
    // Load one after the other so the order of the rack is kept.
    struct Pending { SlotKind kind; juce::PluginDescription desc; bool bypassed; juce::String state; };
    auto queue = std::make_shared<std::vector<Pending>>();
    for (auto* e : root->getChildWithTagNameIterator ("SLOT"))
    {
        juce::PluginDescription d;
        if (auto* x = e->getChildByName ("PLUGIN"); x != nullptr && d.loadFromXml (*x))
            queue->push_back ({ e->getStringAttribute ("kind") == "instrument" ? SlotKind::instrument : SlotKind::insert, d,
                                e->getBoolAttribute ("bypassed"), e->getStringAttribute ("state") });
    }
    if (queue->empty())
        return;
    ensureAudioDeviceOpen();
    restoring = true;
    const uint64_t gen = ++restoreGeneration;
    auto alive = aliveToken;
    auto step = std::make_shared<std::function<void (size_t)>>();
    // Only the pending plug-in callback owns the next step. A strong
    // self-capture would retain all encoded presets after the last callback.
    *step = [this, alive, gen, queue, weakStep = std::weak_ptr (step)] (size_t i)
    {
        if (! alive->load (std::memory_order_acquire) || restoreGeneration != gen)
            return;
        if (i >= queue->size()) { restoring = false; if (onRackChanged) onRackChanged(); return; }
        auto p = (*queue)[i];
        addPluginInternal (p.kind, p.desc, [this, alive, gen, p, i, next = weakStep.lock()] (int slotUid, juce::String error)
        {
            if (! alive->load (std::memory_order_acquire) || restoreGeneration != gen)
                return;
            if (error.isEmpty() && slotUid > 0)
            {
                auto it = xen::findSlotByUid (slots, slotUid);
                if (it != slots.end())
                {
                    juce::MemoryBlock state;
                    if (p.state.isNotEmpty() && state.fromBase64Encoding (p.state))
                        if (auto* proc = getProcessor (it->uid))
                            proc->setStateInformation (state.getData(), (int) state.getSize());
                    it->bypassed = p.bypassed;
                    if (auto* n = graph.getNodeForId (it->node))
                        n->setBypassed (p.bypassed);
                }
            }
            if (next) (*next) (i + 1);
        });
    };
    (*step) (0);
}

struct AudioEngine::ScanJob : juce::Timer
{
    ScanJob (AudioEngine& e, juce::AudioPluginFormat& f, std::function<void (int)> d)
        : engine (e), formatName (f.getName()), scanBundles (f.getName().equalsIgnoreCase ("LV2")), done (std::move (d)),
          before (e.knownPlugins.getNumTypes()),
          scan (e.knownPlugins, f, f.getDefaultLocationsToSearch(), true, e.getDeadMansPedalFile(), false)
    {
        xenLog ("plugin scan start: " + formatName);
        // Give GTK/WebKitGTK and UI timers 15 ms breathing room between plugin bundle loads.
        startTimer (15);
    }
    void timerCallback() override
    {
        juce::String name;
        int skippedThisTick = 0;
        for (;;)
        {
            // LV2 discovers a bundle path for each plug-in, but scanning that path loads the whole bundle.
            const auto bundle = scanBundles ? scan.getNextPluginFileThatWillBeScanned() : juce::String();
            const bool duplicate = bundle.isNotEmpty() && ! scannedBundles.insert (bundle).second;
            const bool more = duplicate ? scan.skipNextFile() : scan.scanNextFile (true, name);
            if (duplicate)
            {
                ++skippedCount;
                ++skippedThisTick;
            }
            else
            {
                ++scannedCount;
            }
            if (! more)
            {
                stopTimer();
                const int found = engine.knownPlugins.getNumTypes() - before;
                xenLog ("plugin scan done: " + formatName + " found=" + juce::String (found)
                        + " scanned=" + juce::String (scannedCount) + " skipped=" + juce::String (skippedCount));
                auto d = done;
                auto& e = engine;
                auto alive = engine.aliveToken;
                juce::MessageManager::callAsync ([&e, alive, d, found]
                {
                    if (! alive->load (std::memory_order_acquire))
                        return;
                    e.scanner = nullptr;
                    if (d) d (found);
                });
                return;
            }
            // Yield back to the message loop after 1 actual bundle load (or 64 fast duplicate skips).
            if (! duplicate || skippedThisTick >= 64)
                return;
        }
    }
    AudioEngine& engine;
    const juce::String formatName;
    const bool scanBundles;
    int scannedCount = 0;
    int skippedCount = 0;
    std::set<juce::String> scannedBundles;
    std::function<void (int)> done;
    int before;
    juce::PluginDirectoryScanner scan;
};

void AudioEngine::scanFormat (const juce::String& formatName, std::function<void (int)> done)
{
    if (scanner != nullptr) { if (done) done (-1); return; }
    for (auto* f : formatManager.getFormats())
        if (f->getName().equalsIgnoreCase (formatName))
        {
            scanner = std::make_unique<ScanJob> (*this, *f, std::move (done));
            return;
        }
    if (done) done (-2);
}

juce::var AudioEngine::describePlugins() const
{
    juce::Array<juce::var> list;
    for (auto& t : knownPlugins.getTypes())
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("id", t.createIdentifierString());
        o->setProperty ("name", t.name);
        o->setProperty ("vendor", t.manufacturerName);
        o->setProperty ("format", t.pluginFormatName);
        o->setProperty ("category", t.category);
        o->setProperty ("instrument", t.isInstrument);
        list.add (juce::var (o));
    }
    return list;
}

void AudioEngine::addPluginById (SlotKind kind, const juce::String& id, std::function<void (juce::String)> done)
{
    if (auto d = knownPlugins.getTypeForIdentifierString (id))
        addPlugin (kind, *d, std::move (done));
    else if (done)
        done ("Unknown plug-in: " + id);
}

/* ---------- Wave Editor offline VST3 / LV2 / AU plugin sessions & offline rendering ---------- */
struct AudioEngine::WavePluginSession : juce::AudioProcessorListener, juce::AsyncUpdater, juce::Timer
{
    WavePluginSession (AudioEngine& e, const juce::String& key, const juce::PluginDescription& desc,
                       std::unique_ptr<juce::AudioPluginInstance> inst)
        : engine (e), stageKey (key), description (desc), instance (std::move (inst))
    {
        if (instance != nullptr)
            instance->addListener (this);
    }

    ~WavePluginSession() override
    {
        cancelPendingUpdate();
        stopTimer();
        if (instance != nullptr)
        {
            instance->removeListener (this);
            instance->releaseResources();
        }
    }

    juce::String captureStateBase64()
    {
        if (instance == nullptr) return {};
        juce::MemoryBlock mb;
        instance->getStateInformation (mb);
        return mb.getSize() > 0 ? mb.toBase64Encoding() : juce::String();
    }

    void audioProcessorParameterChanged (juce::AudioProcessor*, int, float) override
    {
        if (! suppressNotifications)
            triggerAsyncUpdate();
    }

    void audioProcessorChanged (juce::AudioProcessor*, const ChangeDetails&) override
    {
        if (! suppressNotifications)
            triggerAsyncUpdate();
    }

    void handleAsyncUpdate() override
    {
        startTimer (140);
    }

    void timerCallback() override
    {
        stopTimer();
        emitChanged (false);
    }

    void emitChanged (bool windowClosed)
    {
        ++stateVersion;
        if (! engine.onWavePluginChanged) return;
        auto* o = new juce::DynamicObject();
        o->setProperty ("stageKey", stageKey);
        o->setProperty ("pluginId", description.createIdentifierString());
        o->setProperty ("name", description.name);
        o->setProperty ("format", description.pluginFormatName);
        o->setProperty ("stateVersion", stateVersion);
        o->setProperty ("stateB64", captureStateBase64());
        if (windowClosed) o->setProperty ("closed", true);
        engine.onWavePluginChanged (juce::var (o));
    }

    AudioEngine& engine;
    juce::String stageKey;
    juce::PluginDescription description;
    std::unique_ptr<juce::AudioPluginInstance> instance;
    int stateVersion = 1;
    bool suppressNotifications = false;
};

juce::var AudioEngine::openWavePluginSession (const juce::String& stageKey, const juce::String& pluginId, const juce::String& stateB64)
{
    auto* o = new juce::DynamicObject();
    o->setProperty ("stageKey", stageKey);
    if (stageKey.isEmpty() || pluginId.isEmpty())
    {
        o->setProperty ("ok", false);
        o->setProperty ("error", "Missing stage key or plug-in ID.");
        return juce::var (o);
    }

    auto descOpt = knownPlugins.getTypeForIdentifierString (pluginId);
    if (! descOpt)
    {
        o->setProperty ("ok", false);
        o->setProperty ("error", "Plug-in not found in scanned list. Run Plug-in Scan first.");
        return juce::var (o);
    }
    const auto desc = *descOpt;

    auto it = wavePluginSessions.find (stageKey);
    const bool reuse = (it != wavePluginSessions.end()
                        && it->second != nullptr
                        && it->second->instance != nullptr
                        && it->second->description.createIdentifierString() == pluginId);
    if (! reuse)
    {
        wavePluginSessions.erase (stageKey);
        auto* dev = deviceManager.getCurrentAudioDevice();
        const double sr = (dev != nullptr && dev->getCurrentSampleRate() > 0.0) ? dev->getCurrentSampleRate() : 48000.0;
        const int block = 512;
        juce::String err;
        auto inst = formatManager.createPluginInstance (desc, sr, block, err);
        if (inst == nullptr)
        {
            o->setProperty ("ok", false);
            o->setProperty ("error", err.isNotEmpty() ? err : juce::String ("Could not instantiate plug-in."));
            return juce::var (o);
        }
        inst->enableAllBuses();
        inst->prepareToPlay (sr, block);
        auto session = std::make_unique<WavePluginSession> (*this, stageKey, desc, std::move (inst));
        if (stateB64.isNotEmpty())
        {
            juce::MemoryBlock mb;
            if (mb.fromBase64Encoding (stateB64) && mb.getSize() > 0)
            {
                session->suppressNotifications = true;
                session->instance->setStateInformation (mb.getData(), (int) mb.getSize());
                session->suppressNotifications = false;
            }
        }
        wavePluginSessions[stageKey] = std::move (session);
        it = wavePluginSessions.find (stageKey);
    }

    auto& sess = *it->second;
    o->setProperty ("ok", true);
    o->setProperty ("pluginId", desc.createIdentifierString());
    o->setProperty ("name", desc.name);
    o->setProperty ("vendor", desc.manufacturerName);
    o->setProperty ("format", desc.pluginFormatName);
    o->setProperty ("stateVersion", sess.stateVersion);
    o->setProperty ("stateB64", sess.captureStateBase64());
    return juce::var (o);
}

bool AudioEngine::hasWavePluginSession (const juce::String& stageKey, const juce::String& pluginId) const
{
    auto it = wavePluginSessions.find (stageKey);
    return it != wavePluginSessions.end()
        && it->second != nullptr
        && it->second->instance != nullptr
        && it->second->description.createIdentifierString() == pluginId;
}

juce::var AudioEngine::getWavePluginSessionState (const juce::String& stageKey)
{
    auto* o = new juce::DynamicObject();
    o->setProperty ("stageKey", stageKey);
    auto it = wavePluginSessions.find (stageKey);
    if (it == wavePluginSessions.end() || it->second == nullptr || it->second->instance == nullptr)
    {
        o->setProperty ("ok", true);
        o->setProperty ("open", false);
        return juce::var (o);
    }
    o->setProperty ("ok", true);
    o->setProperty ("open", true);
    o->setProperty ("stateVersion", it->second->stateVersion);
    o->setProperty ("stateB64", it->second->captureStateBase64());
    return juce::var (o);
}

void AudioEngine::closeWavePluginSession (const juce::String& stageKey)
{
    if (stageKey.isEmpty() || stageKey == "*")
    {
        wavePluginSessions.clear();
        return;
    }
    wavePluginSessions.erase (stageKey);
}

juce::AudioProcessor* AudioEngine::getWavePluginProcessor (const juce::String& stageKey)
{
    auto it = wavePluginSessions.find (stageKey);
    if (it != wavePluginSessions.end() && it->second != nullptr)
        return it->second->instance.get();
    return nullptr;
}

juce::String AudioEngine::getWavePluginTitle (const juce::String& stageKey) const
{
    auto it = wavePluginSessions.find (stageKey);
    if (it != wavePluginSessions.end() && it->second != nullptr)
        return it->second->description.name + juce::String (juce::CharPointer_UTF8 (" · ")) + it->second->description.pluginFormatName + " (Wave Editor)";
    return "Wave Editor Plug-in";
}

void AudioEngine::notifyWavePluginWindowClosed (const juce::String& stageKey)
{
    auto it = wavePluginSessions.find (stageKey);
    if (it != wavePluginSessions.end() && it->second != nullptr)
        it->second->emitChanged (true);
}

static xen::BusLayoutPlan negotiateJuceOfflineBusLayout (juce::AudioPluginInstance& inst, int inputCh)
{
    xen::BusLayoutPlan plan;
    const auto baseLayout = inst.getBusesLayout();
    const bool hasMainIn = ! baseLayout.inputBuses.isEmpty();
    const bool hasMainOut = ! baseLayout.outputBuses.isEmpty();

    if (! hasMainIn || ! hasMainOut)
    {
        plan.error = "Unsupported plug-in bus layout: missing main input or output bus.";
        return plan;
    }

    auto makeSet = [] (int ch)
    {
        return ch == 1 ? juce::AudioChannelSet::mono() : juce::AudioChannelSet::stereo();
    };

    bool applied = false;
    for (const bool disableAux : { true, false })
    {
        for (const auto& [candIn, candOut] : xen::preferredMainBusLayouts (inputCh))
        {
            auto layout = baseLayout;
            layout.inputBuses.getReference (0) = makeSet (candIn);
            layout.outputBuses.getReference (0) = makeSet (candOut);
            if (disableAux)
            {
                for (int b = 1; b < layout.inputBuses.size(); ++b)
                    layout.inputBuses.getReference (b) = juce::AudioChannelSet::disabled();
                for (int b = 1; b < layout.outputBuses.size(); ++b)
                    layout.outputBuses.getReference (b) = juce::AudioChannelSet::disabled();
            }
            if (inst.checkBusesLayoutSupported (layout) && inst.setBusesLayout (layout))
            {
                applied = true;
                break;
            }
        }
        if (applied)
            break;
    }

    const auto* mainInBus = inst.getBus (true, 0);
    const auto* mainOutBus = inst.getBus (false, 0);
    const int mainInCh = (mainInBus != nullptr && mainInBus->isEnabled()) ? mainInBus->getNumberOfChannels() : 0;
    const int mainOutCh = (mainOutBus != nullptr && mainOutBus->isEnabled()) ? mainOutBus->getNumberOfChannels() : 0;

    if (mainInCh < 1 || mainInCh > 2 || mainOutCh < 1 || mainOutCh > 2)
    {
        plan.error = "Unsupported plug-in bus layout (" + std::to_string (mainInCh) + "->" + std::to_string (mainOutCh) + ").";
        return plan;
    }

    const int totalIn = inst.getTotalNumInputChannels();
    const int totalOut = inst.getTotalNumOutputChannels();
    const int totalBufCh = std::max (totalIn, totalOut);
    if (totalBufCh < std::max (mainInCh, mainOutCh))
    {
        plan.error = "Invalid plug-in channel mapping for negotiated main bus.";
        return plan;
    }

    for (int c = 0; c < mainInCh; ++c)
    {
        const int idx = inst.getChannelIndexInProcessBlockBuffer (true, 0, c);
        if (idx < 0 || idx >= totalBufCh)
        {
            plan.error = "Main input channel index out of range.";
            return plan;
        }
        plan.mainInOffset[(size_t) c] = idx;
    }
    for (int c = 0; c < mainOutCh; ++c)
    {
        const int idx = inst.getChannelIndexInProcessBlockBuffer (false, 0, c);
        if (idx < 0 || idx >= totalBufCh)
        {
            plan.error = "Main output channel index out of range.";
            return plan;
        }
        plan.mainOutOffset[(size_t) c] = idx;
    }

    plan.valid = true;
    plan.mainInCh = mainInCh;
    plan.mainOutCh = mainOutCh;
    plan.totalBufCh = totalBufCh;
    return plan;
}

AudioEngine::WavePluginRenderResult AudioEngine::renderWavePluginOffline (
    const juce::String& pluginId,
    const juce::String& stageKey,
    const juce::String& stateB64,
    const std::vector<std::vector<float>>& inputChannels,
    double sampleRate,
    double requestedTailSec,
    std::function<bool()> shouldCancel)
{
    WavePluginRenderResult res;
    if (inputChannels.empty() || inputChannels.size() > 2 || inputChannels[0].empty()
        || ! std::isfinite (sampleRate) || sampleRate < 8000.0 || sampleRate > 384000.0)
    {
        res.error = "Invalid input audio for offline plug-in render.";
        return res;
    }
    if (inputChannels.size() == 2 && inputChannels[1].size() != inputChannels[0].size())
    {
        res.error = "Mismatched channel lengths for offline plug-in render.";
        return res;
    }

    constexpr int kBlock = 1024;
    const int numCh = (int) inputChannels.size();

    struct PrepMeta
    {
        juce::String pluginName;
        int latencySamples = 0;
        double pluginTailSec = 0.0;
        xen::BusLayoutPlan busPlan;
    };

    auto dispatchToMessageThread = [] (std::function<void()> fn) -> bool
    {
        if (auto* mm = juce::MessageManager::getInstanceWithoutCreating(); mm == nullptr || mm->hasStopMessageBeenSent())
            return false;
        return juce::MessageManager::callAsync (std::move (fn));
    };

    auto alive = aliveToken;
    std::string lifecycleError;
    const bool ok = xen::runOfflinePluginLifecycle<juce::AudioPluginInstance, PrepMeta> (
        offlineShutdownCoordinator,
        dispatchToMessageThread,
        offlinePluginOwner,
        // Phase 1 (Message Thread): create, negotiate main bus layout, load state, prepareToPlay.
        [this, alive, pluginId, stageKey, stateB64, sampleRate, numCh] (
            std::unique_ptr<juce::AudioPluginInstance>& outInstance,
            PrepMeta& meta,
            std::string& errOut,
            bool& preparedOut,
            const std::function<bool()>& isCancelled) -> bool
        {
            if (! alive->load (std::memory_order_acquire) || isCancelled())
            {
                errOut = "cancelled";
                return false;
            }

            juce::PluginDescription desc;
            bool found = false;
            juce::MemoryBlock stateBlock;

            if (stageKey.isNotEmpty())
            {
                auto it = wavePluginSessions.find (stageKey);
                if (it != wavePluginSessions.end() && it->second != nullptr && it->second->instance != nullptr)
                {
                    const auto sessId = it->second->description.createIdentifierString();
                    if (pluginId.isEmpty() || pluginId == sessId)
                    {
                        desc = it->second->description;
                        found = true;
                        it->second->instance->getStateInformation (stateBlock);
                    }
                }
            }
            if (! found && pluginId.isNotEmpty())
            {
                if (auto d = knownPlugins.getTypeForIdentifierString (pluginId))
                {
                    desc = *d;
                    found = true;
                }
            }
            if (! found)
            {
                errOut = "Plug-in not found. Please scan VST3 / LV2 / AU plug-ins first.";
                return false;
            }
            if (stateBlock.getSize() == 0 && stateB64.isNotEmpty())
                stateBlock.fromBase64Encoding (stateB64);

            juce::String err;
            auto inst = formatManager.createPluginInstance (desc, sampleRate, kBlock, err);
            if (inst == nullptr)
            {
                errOut = err.isNotEmpty() ? err.toStdString() : std::string ("Failed to create offline plug-in instance.");
                return false;
            }

            if (isCancelled())
            {
                inst.reset();
                errOut = "cancelled";
                return false;
            }

            inst->setNonRealtime (true);
            auto busPlan = negotiateJuceOfflineBusLayout (*inst, numCh);
            if (! busPlan.valid)
            {
                inst.reset();
                errOut = busPlan.error;
                return false;
            }

            if (stateBlock.getSize() > 0)
                inst->setStateInformation (stateBlock.getData(), (int) stateBlock.getSize());

            inst->prepareToPlay (sampleRate, kBlock);
            inst->reset();
            preparedOut = true;

            if (isCancelled())
            {
                inst->releaseResources();
                inst.reset();
                preparedOut = false;
                errOut = "cancelled";
                return false;
            }

            meta.pluginName = desc.name;
            meta.latencySamples = std::max (0, inst->getLatencySamples());
            meta.pluginTailSec = inst->getTailLengthSeconds();
            meta.busPlan = std::move (busPlan);
            outInstance = std::move (inst);
            return true;
        },
        // Phase 2 (DSP worker thread): exclusively borrow prepared instance for offline block render.
        [&res, &inputChannels, sampleRate, requestedTailSec, &shouldCancel] (
            juce::AudioPluginInstance& inst,
            const PrepMeta& meta,
            std::string& errOut) -> bool
        {
            const auto geom = xen::computeOfflineRenderGeometry (
                inputChannels.size(), inputChannels[0].size(), sampleRate,
                requestedTailSec, meta.pluginTailSec, (int64_t) meta.latencySamples);
            if (! geom.ok)
            {
                errOut = geom.error;
                return false;
            }

            res.channels.assign ((size_t) geom.numCh, std::vector<float> ((size_t) geom.outLen, 0.0f));
            juce::AudioBuffer<float> blockBuf (meta.busPlan.totalBufCh, kBlock);
            juce::MidiBuffer midi;

            for (int64_t pos = 0; pos < geom.totalRun; pos += kBlock)
            {
                if (shouldCancel && shouldCancel())
                {
                    res.channels.clear();
                    errOut = "cancelled";
                    return false;
                }
                const int n = (int) std::min<int64_t> ((int64_t) kBlock, geom.totalRun - pos);
                xen::prepareOfflineBlockInput (
                    blockBuf.getArrayOfWritePointers(), meta.busPlan.totalBufCh, n,
                    meta.busPlan, inputChannels, pos, geom.inLen);

                {
                    juce::ScopedNoDenormals noDenormals;
                    midi.clear();
                    juce::AudioBuffer<float> sub (blockBuf.getArrayOfWritePointers(), meta.busPlan.totalBufCh, n);
                    inst.processBlock (sub, midi);
                }

                xen::extractOfflineBlockOutput (
                    blockBuf.getArrayOfReadPointers(), n,
                    meta.busPlan, res.channels, pos, geom.latency, geom.outLen);
            }

            res.ok = true;
            res.pluginName = meta.pluginName;
            res.outFrames = (int) geom.outLen;
            res.latencySamples = (int) geom.latency;
            res.tailFrames = (int) geom.tailFrames;
            return true;
        },
        shouldCancel,
        lifecycleError);

    if (! ok)
    {
        res.ok = false;
        res.channels.clear();
        res.error = lifecycleError.empty() ? juce::String ("Plug-in offline render failed.") : juce::String (lifecycleError);
    }
    return res;
}
