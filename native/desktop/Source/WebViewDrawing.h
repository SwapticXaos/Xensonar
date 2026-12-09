#pragma once
#include <JuceHeader.h>

/* DESKTOP-GFX-01: GPU vs CPU drawing for the embedded web view on Linux.

   JUCE hardcodes WEBKIT_HARDWARE_ACCELERATION_POLICY_NEVER (2) on Linux; cmake/patch_juce_webview.cmake patches JUCE
   to choose ON_DEMAND (0) when XEN_WEBVIEW_GPU=1 is in the environment, and NEVER (2) otherwise.

   The user chooses "auto" (default), "gpu", or "cpu" in the Native menu (~/.config/XenSonar/webview-drawing.txt);
   apply() resolves that once before any web view exists and exports XEN_WEBVIEW_GPU for the WebKit child process.
   In "auto" mode, GPU drawing is enabled only when a Linux DRM render node (/dev/dri/renderD*) is present, so
   headless CI / Xvfb / GPU-less VMs automatically stay on CPU drawing. On Windows and macOS this is a no-op
   (isAvailable() is false). */
namespace WebViewDrawing
{
    void apply();                         // call once before any web view exists
    bool isAvailable();                   // Linux only
    juce::String saved();                 // "auto" | "gpu" | "cpu"
    juce::String save (const juce::String& mode);
    bool inUse();                         // true if GPU drawing is active in this run
    bool hasRenderNode();                 // true if /dev/dri/renderD* exists
}
