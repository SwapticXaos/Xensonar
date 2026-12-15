#include "WebViewDrawing.h"
#include "Log.h"

#if JUCE_LINUX
 #include <dirent.h>
 #include <cstring>
 #include <cstdlib>
#endif

namespace
{
    bool gpuInUse = false;
    bool renderNodeFound = false;

    juce::File settingFile()
    {
        return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar/webview-drawing.txt");
    }

    juce::String normalizeMode (const juce::String& raw)
    {
        const auto t = raw.trim().toLowerCase();
        if (t == "gpu" || t == "cpu" || t == "auto") return t;
        return "auto";
    }

    bool detectRenderNode()
    {
       #if JUCE_LINUX
        if (DIR* d = opendir ("/dev/dri"))
        {
            bool found = false;
            while (const dirent* e = readdir (d))
            {
                if (std::strncmp (e->d_name, "renderD", 7) == 0)
                {
                    found = true;
                    break;
                }
            }
            closedir (d);
            return found;
        }
       #endif
        return false;
    }
}

bool WebViewDrawing::isAvailable()
{
   #if JUCE_LINUX
    return true;
   #else
    return false;
   #endif
}

juce::String WebViewDrawing::saved()
{
    return normalizeMode (settingFile().loadFileAsString());
}

juce::String WebViewDrawing::save (const juce::String& mode)
{
    const auto v = normalizeMode (mode);
    settingFile().getParentDirectory().createDirectory();
    settingFile().replaceWithText (v);
    return v;
}

bool WebViewDrawing::inUse()         { return gpuInUse; }
bool WebViewDrawing::hasRenderNode() { return renderNodeFound; }

void WebViewDrawing::apply()
{
   #if JUCE_LINUX
    // DESKTOP-SCROLL-01: Force GTK / WebKitGTK non-overlay scrollbars (overwrite=1 so desktop sessions that export
    // GTK_OVERLAY_SCROLLING=1 cannot hide scrollbars while scrolling).
    setenv ("GTK_OVERLAY_SCROLLING", "0", 1);
    renderNodeFound = detectRenderNode();
    const auto env = juce::SystemStats::getEnvironmentVariable ("XEN_WEBVIEW_GPU", {}).trim();
    const auto mode = saved();
    if (env == "1" || env == "0")
    {
        gpuInUse = (env == "1");
    }
    else
    {
        gpuInUse = (mode == "gpu") || (mode == "auto" && renderNodeFound);
        setenv ("XEN_WEBVIEW_GPU", gpuInUse ? "1" : "0", 1);
    }
    if (! gpuInUse)
        setenv ("WEBKIT_DISABLE_DMABUF_RENDERER", "1", 0);
    const auto dmabufDisabled = juce::SystemStats::getEnvironmentVariable ("WEBKIT_DISABLE_DMABUF_RENDERER", {}).trim();
    xenLog ("web view drawing: " + juce::String (gpuInUse ? "GPU" : "CPU")
            + " (saved=" + mode + ", renderNode=" + juce::String (renderNodeFound ? "yes" : "no")
            + (env.isNotEmpty() ? ", env=" + env : juce::String())
            + (dmabufDisabled.isNotEmpty() ? ", dmabufDisabled=" + dmabufDisabled : juce::String()) + ")");
   #endif
}
