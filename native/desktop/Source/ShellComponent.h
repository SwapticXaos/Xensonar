#pragma once
#include <JuceHeader.h>
#include "AudioEngine.h"
#include "RackWindow.h"

/* The web instrument in a WebView, plus the bridge to the native side (see Resources/desktop_bridge.js). */
class ShellComponent : public juce::Component, private juce::MidiInputCallback, private juce::Timer
{
public:
    struct WindowHost
    {
        std::function<void (bool)> setFullscreen;
        std::function<bool()> isFullscreen;
        std::function<juce::Rectangle<int>()> getWindowBounds;
        std::function<bool()> isActive;
    };

    ShellComponent (AudioEngine&, RackWindow&, const juce::String& url, const juce::String& serverToken, WindowHost host);
    ~ShellComponent() override;
    void paint (juce::Graphics&) override;
    void resized() override;
    void notifyWindowState();
    void setOnBootSettled (std::function<void()> cb);

    using SaveCallback = std::function<void (bool ok, bool cancelled, const juce::String& savedName, const juce::String& error)>;
    void saveUploadedFile (const juce::File& tempFile, const juce::String& suggestedName, bool selftestMode, SaveCallback done);

private:
    void timerCallback() override;
    void onPageProbe (const juce::StringArray& tokens, const juce::String& raw);
    void fireBootSettled();
    juce::String makeSelfTestScript() const;
    void applyBrowserBoundsNow();
    void handleIncomingMidiMessage (juce::MidiInput*, const juce::MidiMessage&) override;
    juce::WebBrowserComponent::Options makeOptions();
    juce::var buildWindowState() const;
    juce::var midiPorts() const;
    void midiSend (const juce::String& id, const juce::Array<juce::var>& bytes);

    struct ResizePacer : juce::Timer
    {
        explicit ResizePacer (ShellComponent& o) : owner (o) {}
        void timerCallback() override
        {
            stopTimer();
            owner.applyBrowserBoundsNow();
        }
        ShellComponent& owner;
    };

    AudioEngine& engine;
    RackWindow& rack;
    juce::String serverToken;
    WindowHost windowHost;
    std::map<juce::String, std::unique_ptr<juce::MidiOutput>> outputs;
    std::map<const juce::MidiInput*, juce::String> inputIds;
    std::unique_ptr<juce::WebBrowserComponent> browser;
    struct PendingSave
    {
        std::shared_ptr<juce::FileChooser> chooser;
        SaveCallback cancel;
    };
    std::vector<std::shared_ptr<PendingSave>> activeSaves;
    juce::String pageUrl;
    std::function<void()> onBootSettled;
    bool selfTest = false, ready = false, reloadedForBridge = false, bootSettled = false, probeInFlight = false;
    juce::uint32 readyAtMs = 0;
    juce::uint32 lastLogged = 0;
    juce::uint32 probeStartedMs = 0;
    juce::uint32 lastBrowserResizeMs = 0;
    juce::String lastSelfTestStage { "-" };
    juce::String lastLoggedStage;
    struct SelfTestHeartbeat;
    std::unique_ptr<SelfTestHeartbeat> selfTestHeartbeat;
    ResizePacer resizePacer { *this };
    juce::Point<int> dragOrigin;   // window position when the page started a header drag
};
