#pragma once
#include <JuceHeader.h>
#include "AudioEngine.h"
#include "RackWindow.h"

/* The web instrument in a WebView, plus the bridge to the native side (see Resources/desktop_bridge.js). */
class ShellComponent : public juce::Component, private juce::MidiInputCallback, private juce::Timer
{
public:
    ShellComponent (AudioEngine&, RackWindow&, const juce::String& url);
    ~ShellComponent() override;
    void resized() override;

private:
    void timerCallback() override;
    void onPageProbe (const juce::StringArray& tokens, const juce::String& raw);
    void runSelfTest();
    void handleIncomingMidiMessage (juce::MidiInput*, const juce::MidiMessage&) override;
    juce::WebBrowserComponent::Options makeOptions();
    juce::var midiPorts() const;
    void midiSend (const juce::String& id, const juce::Array<juce::var>& bytes);

    AudioEngine& engine;
    RackWindow& rack;
    std::map<juce::String, std::unique_ptr<juce::MidiOutput>> outputs;
    std::map<const juce::MidiInput*, juce::String> inputIds;
    std::unique_ptr<juce::WebBrowserComponent> browser;
    juce::String pageUrl;
    bool selfTest = false, selfTestStarted = false, ready = false, reloadedForBridge = false;
    juce::uint32 readyAt = 0, lastLogged = 0;
    juce::Point<int> dragOrigin;   // window position when the page started a header drag
};
