#pragma once
#include <JuceHeader.h>
#include <map>
#include <mutex>
#include "WebStreamProcessor.h"
#include "NativeAudioHost.h"
#include "PluginLifecycleHelpers.h"
#include "SlotMidiQueue.h"

/* Native audio of the desktop shell.
   Graph:  [web instrument streams] ─┐
           [instrument slots] ◄─MIDI ─┼─► insert 1 ► insert 2 ► … ► device output
   MIDI into the instrument slots comes from every enabled hardware MIDI input and from the web UI (bridge).
   Rack, device setup and the plug-in list persist in the user's app-data folder. */
/* Pass-through at the end of the chain: output peak for the UI and the smoke test. */
class MeterProcessor : public juce::AudioProcessor
{
public:
    MeterProcessor() : AudioProcessor (BusesProperties().withInput ("In", juce::AudioChannelSet::stereo(), true)
                                                         .withOutput ("Out", juce::AudioChannelSet::stereo(), true)) {}
    std::atomic<float> peak { 0.0f };
    float peekPeak() const                                 { return peak.load (std::memory_order_relaxed); }
    float takePeak()                                       { return peak.exchange (0.0f); }
    const juce::String getName() const override            { return "Meter"; }
    void prepareToPlay (double, int) override {}
    void releaseResources() override {}
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer&) override
    {
        float p = 0.0f;
        for (int ch = 0; ch < b.getNumChannels(); ++ch) p = juce::jmax (p, b.getMagnitude (ch, 0, b.getNumSamples()));
        float old = peak.load();
        while (p > old && ! peak.compare_exchange_weak (old, p)) {}
    }
    double getTailLengthSeconds() const override           { return 0; }
    bool acceptsMidi() const override                      { return false; }
    bool producesMidi() const override                     { return false; }
    juce::AudioProcessorEditor* createEditor() override    { return nullptr; }
    bool hasEditor() const override                        { return false; }
    int getNumPrograms() override                          { return 1; }
    int getCurrentProgram() override                       { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override       { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}
};

/* Optional pass-through for external hardware / JACK stereo audio input into the native VST3 / LV2 / AU insert chain.
   Off by default (DESKTOP-MIC-01); when enabled, routes live audio inputs directly through master inserts. */
class InputMonitorProcessor : public juce::AudioProcessor
{
public:
    InputMonitorProcessor() : AudioProcessor (BusesProperties().withInput ("In", juce::AudioChannelSet::stereo(), true)
                                                               .withOutput ("Out", juce::AudioChannelSet::stereo(), true)) {}
    std::atomic<bool> enabled { false };
    std::atomic<float> gain { 1.0f };
    const juce::String getName() const override            { return "External Input"; }
    void prepareToPlay (double, int) override {}
    void releaseResources() override {}
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer&) override
    {
        juce::ScopedNoDenormals noDenormals;
        if (! enabled.load (std::memory_order_relaxed))
        {
            b.clear();
            return;
        }
        const float g = gain.load (std::memory_order_relaxed);
        if (std::abs (g - 1.0f) > 1e-4f)
            b.applyGain (g);
    }
    double getTailLengthSeconds() const override           { return 0; }
    bool acceptsMidi() const override                      { return false; }
    bool producesMidi() const override                     { return false; }
    juce::AudioProcessorEditor* createEditor() override    { return nullptr; }
    bool hasEditor() const override                        { return false; }
    int getNumPrograms() override                          { return 1; }
    int getCurrentProgram() override                       { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override       { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}
};

/* Per-slot MIDI pass-through + lock-free injector (MOD-SYNTH-01 / MPE-01).
   Passes hardware MIDI from midiInNode through while allowing independent MPE / MIDI dispatch
   to each VST3 / LV2 / AU instrument slot by slot UID. */
class SlotMidiInjector : public juce::AudioProcessor
{
public:
    SlotMidiInjector() : AudioProcessor (BusesProperties())
    {
        injected.ensureSize (4096);
    }
    const juce::String getName() const override            { return "Slot MIDI"; }
    void prepareToPlay (double sampleRate, int samplesPerBlock) override
    {
        currentBlockSize = juce::jmax (1, samplesPerBlock);
        injected.ensureSize (4096);
        injected.clear();
        queue->reset (sampleRate > 0.0 ? sampleRate : 48000.0);
    }
    void releaseResources() override
    {
        injected.clear();
        queue->reset (48000.0);
    }
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer& midi) override
    {
        const int n = b.getNumSamples() > 0 ? b.getNumSamples() : currentBlockSize;
        injected.clear();
        const double nowSec = juce::Time::getMillisecondCounterHiRes() * 0.001;
        const size_t drained = queue->drain (n, nowSec, [this] (const xen::SlotMidiQueue::Event& ev, int offset) {
            injected.addEvent (ev.bytes, (int) ev.size, offset);
        });
        if (drained > 0)
            midi.addEvents (injected, 0, n, 0);
    }
    void enqueue (const juce::MidiMessage& m)
    {
        const double stamp = juce::Time::getMillisecondCounterHiRes() * 0.001;
        queue->push (m.getRawData(), (size_t) m.getRawDataSize(), stamp);
    }
    std::shared_ptr<xen::SlotMidiQueue> getQueue() const noexcept { return queue; }
    uint64_t droppedMessages() const noexcept { return queue->droppedCount(); }
    double lastStampSec() const { return queue->lastStamp(); }
    double getTailLengthSeconds() const override           { return 0; }
    bool acceptsMidi() const override                      { return true; }
    bool producesMidi() const override                     { return true; }
    juce::AudioProcessorEditor* createEditor() override    { return nullptr; }
    bool hasEditor() const override                        { return false; }
    int getNumPrograms() override                          { return 1; }
    int getCurrentProgram() override                       { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override       { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}

private:
    std::shared_ptr<xen::SlotMidiQueue> queue { std::make_shared<xen::SlotMidiQueue>() };
    juce::MidiBuffer injected;
    int currentBlockSize = 512;
};

class AudioEngine : private juce::ChangeListener
{
public:
    enum class SlotKind { instrument, insert };

    struct Slot
    {
        int uid = 0;
        SlotKind kind = SlotKind::insert;
        juce::AudioProcessorGraph::NodeID node;
        juce::AudioProcessorGraph::NodeID midiInjectorNode;
        SlotMidiInjector* midiInjector = nullptr;
        std::shared_ptr<xen::SlotMidiQueue> midiQueue;
        juce::PluginDescription description;
        bool bypassed = false;
    };

    explicit AudioEngine (bool deferAudioDeviceInit = false);
    ~AudioEngine() override;

    bool ensureAudioDeviceOpen();
    bool isAudioDeviceStandby() const noexcept              { return ! audioDeviceOpened.load (std::memory_order_acquire); }
    bool tryClaimDeferredAudioOpen() noexcept               { return isAudioDeviceStandby() && ! audioDeviceOpenQueued.exchange (true, std::memory_order_acq_rel); }

    juce::AudioDeviceManager& getDeviceManager()            { return deviceManager; }
    juce::AudioPluginFormatManager& getFormatManager()      { return formatManager; }
    juce::KnownPluginList& getKnownPlugins()                { return knownPlugins; }
    WebStreamProcessor& getWebStreams()                     { return *webStreams; }
    NativeAudioHost& getNativeAudio()                       { return *nativeAudio; }
    juce::File getDeadMansPedalFile() const                 { return dataDir.getChildFile ("plugin-scan-in-progress.txt"); }
    const std::vector<Slot>& getSlots() const               { return slots; }

    void addPlugin (SlotKind, const juce::PluginDescription&, std::function<void (juce::String error)> done = {});
    void removeSlot (int uid);
    void moveSlot (int uid, int delta);
    void setBypassed (int uid, bool);
    juce::AudioProcessor* getProcessor (int uid);

    /* MIDI from the web UI: type noteOn / noteOff / pitchBend (value −8192…8191) / cc / allNotesOff, channel 1…16 */
    void sendMidi (const juce::String& type, int channel, int a, int b);
    void sendRawMidi (const juce::MidiMessage& m)  { player.getMidiMessageCollector().addMessageToQueue (juce::MidiMessage (m).withTimeStamp (juce::Time::getMillisecondCounterHiRes() * 0.001)); }
    /* Per-slot MIDI & Polyphonic Microtonal MPE (channels 2..16 with exact 14-bit pitch-bend per voice) */
    bool hasInstrumentSlot (int slotUid) const;
    void sendMidiToSlot (int slotUid, const juce::MidiMessage& m);
    void mpeSetBendRange (int slotUid, int semitones);
    void mpeNoteOn (int slotUid, const juce::String& voiceKey, double freqHz, float velocity, int bendRangeSemitones = 48);
    void mpeNoteBend (int slotUid, const juce::String& voiceKey, double freqHz);
    void mpeNoteTimbre (int slotUid, const juce::String& voiceKey, float timbre01);
    void mpeNotePressure (int slotUid, const juce::String& voiceKey, float pressure01);
    void mpeExpression (int slotUid, float expr01);
    void mpeNoteOff (int slotUid, const juce::String& voiceKey);
    void mpeAllNotesOff (int slotUid = 0);
    juce::PropertiesFile& getSettings()                     { return *settings; }

    juce::var describe (bool consumePeaks = true) const;     // devices, rack and stream state for the web UI
    juce::var describeBackends();                            // available native audio backends (JACK, ALSA, WASAPI, CoreAudio)
    juce::var setAudioBackend (const juce::String& typeName);// switch native audio driver live (e.g. ALSA <-> JACK)
    juce::var setInputMonitor (bool enable);                 // route external / JACK stereo input through the native rack
    bool isInputMonitorEnabled() const                       { return inputMonitorEnabled; }
    juce::var setNativeBufferSize (int frames);              // switch hardware audio buffer live (0 = query)
    double getOutputLatencySeconds() const;
    std::function<void()> onRackChanged;                     // message thread

    void saveState();

    /* Scan the default folders of one format (VST3 / AudioUnit / LV2) without a window, a few files per message-loop
       tick. A plug-in that crashes the scan is skipped next time (dead man's pedal). */
    void scanFormat (const juce::String& formatName, std::function<void (int found)> done);
    bool isScanning() const                                  { return scanner != nullptr; }
    juce::var describePlugins() const;                       // the known plug-ins (id = createIdentifierString)
    void addPluginById (SlotKind, const juce::String& id, std::function<void (juce::String error)> done);

    /* Wave Editor offline VST3 / LV2 / AU plugin sessions (native editor GUI + non-realtime offline render). */
    struct WavePluginRenderResult
    {
        bool ok = false;
        juce::String error;
        juce::String pluginName;
        int outFrames = 0;
        int latencySamples = 0;
        int tailFrames = 0;
        std::vector<std::vector<float>> channels;
    };

    juce::var openWavePluginSession (const juce::String& stageKey, const juce::String& pluginId, const juce::String& stateB64);
    bool hasWavePluginSession (const juce::String& stageKey, const juce::String& pluginId) const;
    juce::var getWavePluginSessionState (const juce::String& stageKey);
    void closeWavePluginSession (const juce::String& stageKey);
    juce::AudioProcessor* getWavePluginProcessor (const juce::String& stageKey);
    juce::String getWavePluginTitle (const juce::String& stageKey) const;
    void notifyWavePluginWindowClosed (const juce::String& stageKey);
    WavePluginRenderResult renderWavePluginOffline (const juce::String& pluginId,
                                                    const juce::String& stageKey,
                                                    const juce::String& stateB64,
                                                    const std::vector<std::vector<float>>& inputChannels,
                                                    double sampleRate,
                                                    double requestedTailSec,
                                                    std::function<bool()> shouldCancel);
    std::function<void (const juce::var&)> onWavePluginChanged;   // message thread

private:
    void addPluginInternal (SlotKind, const juce::PluginDescription&, std::function<void (int slotUid, juce::String error)> done);
    void openAudioDeviceNow();
    void changeListenerCallback (juce::ChangeBroadcaster*) override;
    void rebuildConnections();
    void silenceInputMonitor();
    void restoreState();

    std::atomic<bool> audioDeviceOpened { false };
    std::atomic<bool> audioDeviceOpenQueued { false };
    bool deferAudioDevice = false;

    juce::File dataDir;
    std::unique_ptr<juce::PropertiesFile> settings;
    juce::AudioDeviceManager deviceManager;
    juce::AudioPluginFormatManager formatManager;
    juce::KnownPluginList knownPlugins;
    juce::AudioProcessorGraph graph;
    juce::AudioProcessorPlayer player;
    juce::AudioProcessorGraph::NodeID webNode, nativeNode, audioInNode, inputMonitorNode, midiInNode, audioOutNode, meterNode;
    MeterProcessor* meter = nullptr;
    InputMonitorProcessor* inputMonitor = nullptr;
    WebStreamProcessor* webStreams = nullptr;
    NativeAudioHost* nativeAudio = nullptr;
    bool inputMonitorEnabled = false;
    std::vector<Slot> slots;
    int nextUid = 1;
    bool restoring = false;
    struct ScanJob;
    std::unique_ptr<ScanJob> scanner;
    struct DeviceWatch;
    std::unique_ptr<DeviceWatch> deviceWatch;
    struct MpeVoice
    {
        int channel = 2;
        int midiNote = 60;
        int bendRange = 48;
        uint64_t seq = 0;
    };
    struct MpeSlotState
    {
        int bendRange = 48;
        bool zoneConfigured = false;
        int nextChannelCursor = 0;
        uint64_t nextSeq = 1;
        std::map<juce::String, MpeVoice> voices;
    };
    void sendMpeZoneConfigLocked (int slotUid, MpeSlotState& st);

    struct WavePluginSession;
    std::map<juce::String, std::unique_ptr<WavePluginSession>> wavePluginSessions;
    std::shared_ptr<std::atomic<bool>> aliveToken { std::make_shared<std::atomic<bool>> (true) };
    uint64_t restoreGeneration = 0;
    xen::ShutdownCoordinator offlineShutdownCoordinator;
    xen::OfflinePluginOwner<juce::AudioPluginInstance> offlinePluginOwner;
    std::mutex mpeMutex;
    // Guards slot registry reads/mutations across HTTP worker thread (MIDI/MPE fast-path)
    // and message thread (rack add/remove/move). Never acquired on the realtime audio thread.
    // Lock order when nested: mpeMutex -> slotRegistryMutex.
    mutable std::mutex slotRegistryMutex;
    std::map<int, MpeSlotState> mpeSlots;
    int bufferRaisedFrom = 0;                                // the buffer the watch found too small (0: none)
    int lastKnownBufferSize = 0;                             // tracks device buffer size to detect explicit user edits
    bool deviceWatchUpdating = false;                        // true while DeviceWatch applies a session-only buffer raise
    bool internalDeviceSetupUpdating = false;                // true during internal backend/input-monitor setup changes
    double deviceSpeed = 1.0;                                // device callbacks / real time, last window
};
