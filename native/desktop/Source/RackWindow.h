#pragma once
#include <JuceHeader.h>
#include "IconWindow.h"
#include "AudioEngine.h"

/* Native rack: audio device, plug-in scan, instrument slots and the master insert chain, plus the plug-ins' own editor
   windows. Opened from the web UI ("NATIVE" button) or the app menu. */
class RackWindow : public IconWindow
{
public:
    explicit RackWindow (AudioEngine&);
    void closeButtonPressed() override { setVisible (false); }
    void visibilityChanged() override;

    void showAudioSettings();
    void showPluginScanner();
    void openEditor (int uid);
    void closeEditorsOfMissingSlots();
    void openWaveEditor (const juce::String& stageKey);
    void closeWaveEditor (const juce::String& stageKey);

private:
    class Content;
    AudioEngine& engine;
    std::map<int, std::unique_ptr<juce::DocumentWindow>> editors;
    std::map<juce::String, std::unique_ptr<juce::DocumentWindow>> waveEditors;
    std::unique_ptr<juce::DocumentWindow> scannerWindow;
};
