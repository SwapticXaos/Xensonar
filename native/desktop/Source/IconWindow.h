#pragma once
#include <JuceHeader.h>
#include "BinaryData.h"

/* A DocumentWindow that hands XenSonar's icon to the operating system's window (_NET_WM_ICON on Linux, the task bar
   icon on Windows): DocumentWindow::setIcon only paints JUCE's own title bar, so the icon goes to each new peer. */
struct IconWindow : juce::DocumentWindow
{
    using juce::DocumentWindow::DocumentWindow;

    static juce::Image icon() { return juce::ImageCache::getFromMemory (BinaryData::icon_png, BinaryData::icon_pngSize); }

    void parentHierarchyChanged() override
    {
        juce::DocumentWindow::parentHierarchyChanged();
        // 256 px is enough for docks on HiDPI screens and keeps _NET_WM_ICON small (each pixel is one CARDINAL)
        if (auto* peer = getPeer())
            peer->setIcon (icon().rescaled (256, 256, juce::Graphics::highResamplingQuality));
    }
};
