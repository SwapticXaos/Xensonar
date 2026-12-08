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

    void showAudioSettings();
    void showPluginScanner();
    void openEditor (int uid);
    void closeEditorsOfMissingSlots();

private:
    class Content;
    AudioEngine& engine;
    std::map<int, std::unique_ptr<juce::DocumentWindow>> editors;
    std::unique_ptr<juce::DocumentWindow> scannerWindow;
};
