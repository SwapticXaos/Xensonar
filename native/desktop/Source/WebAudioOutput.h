#pragma once
#include <JuceHeader.h>

/* DESKTOP-LAT-02: the web view's own audio output.

   Linux: WebKitGTK plays Web Audio through GStreamer, whose sinks buffer far more than a browser (measured end to end,
   page note to sound server: 92 ms, Chromium on the same machine 40 ms). XenSonar carries a tiny GStreamer plugin
   (gst/xensonarsink.c, compiled into this binary); prepare() writes it to the user's cache folder, puts that folder on
   GST_PLUGIN_PATH and sets its buffer (XEN_WEBAUDIO_BUFFER_MS / _PERIOD_MS) before the web view starts. The web process
   inherits all of it; nothing outside XenSonar changes. Measured with the plugin: 15 ms buffer 42 ms, 10 ms 38 ms.

   The buffer is a setting (10 / 15 / 30 / 60 ms, default 15; ~/.config/XenSonar/webaudio-buffer.txt) and applies when
   the web view starts, i.e. after a restart. Smaller is earlier but needs a computer that never stalls the web audio
   thread; crackles mean: one step larger. On Windows and macOS the web views already play with browser latency and
   this does nothing (isAvailable() is false). */
namespace WebAudioOutput
{
    void prepare();                 // call once before any web view exists
    bool isAvailable();             // the plugin is in use (Linux, written successfully)
    int  bufferMs();                // in use since start
    int  savedBufferMs();           // applies at the next start
    int  saveBufferMs (int ms);     // returns the stored value (snapped to the offered steps)
    void restartApp();              // start a fresh XenSonar once this one has quit, then quit
    juce::String confirmedSink();   // the sink the web view reported since this start ("" when none: system sink)
}
