#pragma once
#include <JuceHeader.h>
#include "WebStreamProcessor.h"
#include "NativeAudioHost.h"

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

class AudioEngine : private juce::ChangeListener
{
public:
    enum class SlotKind { instrument, insert };

    struct Slot
    {
        int uid = 0;
        SlotKind kind = SlotKind::insert;
        juce::AudioProcessorGraph::NodeID node;
        juce::PluginDescription description;
        bool bypassed = false;
    };

    AudioEngine();
    ~AudioEngine() override;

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
    juce::PropertiesFile& getSettings()                     { return *settings; }

    juce::var describe() const;                              // devices, rack and stream state for the web UI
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

private:
    void changeListenerCallback (juce::ChangeBroadcaster*) override;
    void rebuildConnections();
    void restoreState();

    juce::File dataDir;
    std::unique_ptr<juce::PropertiesFile> settings;
    juce::AudioDeviceManager deviceManager;
    juce::AudioPluginFormatManager formatManager;
    juce::KnownPluginList knownPlugins;
    juce::AudioProcessorGraph graph;
    juce::AudioProcessorPlayer player;
    juce::AudioProcessorGraph::NodeID webNode, nativeNode, midiInNode, audioOutNode, meterNode;
    MeterProcessor* meter = nullptr;
    WebStreamProcessor* webStreams = nullptr;
    NativeAudioHost* nativeAudio = nullptr;
    std::vector<Slot> slots;
    int nextUid = 1;
    bool restoring = false;
    struct ScanJob;
    std::unique_ptr<ScanJob> scanner;
    struct DeviceWatch;
    std::unique_ptr<DeviceWatch> deviceWatch;
    int bufferRaisedFrom = 0;                                // the buffer the watch found too small (0: none)
    double deviceSpeed = 1.0;                                // device callbacks / real time, last window
};
