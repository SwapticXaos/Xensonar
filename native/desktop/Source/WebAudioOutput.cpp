#include "WebAudioOutput.h"
#include "Log.h"

#if JUCE_LINUX
 #if XEN_HAVE_GST_SINK
  #include "GstSinkBinaryData.h"
 #endif
 #include <spawn.h>
 #include <unistd.h>
 extern char** environ;
#elif JUCE_MAC
 #include <spawn.h>
 #include <unistd.h>
 extern char** environ;
#elif JUCE_WINDOWS
 #include <process.h>
#endif

namespace
{
    constexpr int steps[] = { 10, 15, 30, 60 };
    constexpr int defaultMs = 15;
    int active = 0;          // 0: not in use
    juce::File gstDir;       // where the plugin lives; the web process writes in-use.txt there
    juce::int64 startedAt = 0;

    juce::File settingFile()
    {
        return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar/webaudio-buffer.txt");
    }

    int snap (int ms)
    {
        int best = defaultMs;
        for (int s : steps)
            if (std::abs (s - ms) < std::abs (best - ms))
                best = s;
        return best;
    }
}

int WebAudioOutput::savedBufferMs()
{
    const auto t = settingFile().loadFileAsString().trim();
    return t.isEmpty() ? defaultMs : snap (t.getIntValue());
}

int WebAudioOutput::saveBufferMs (int ms)
{
    const int v = snap (ms);
    settingFile().getParentDirectory().createDirectory();
    settingFile().replaceWithText (juce::String (v));
    return v;
}

bool WebAudioOutput::isAvailable() { return active > 0; }
int  WebAudioOutput::bufferMs()    { return active; }

void WebAudioOutput::prepare()
{
   #if JUCE_LINUX && XEN_HAVE_GST_SINK
    // the cache folder is visible inside WebKit's sandbox (checked: the web process loads the plugin from there)
    const auto xdg = juce::SystemStats::getEnvironmentVariable ("XDG_CACHE_HOME", {});
    const auto cache = juce::File::isAbsolutePath (xdg) ? juce::File (xdg)
                                                         : juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile (".cache");
    const auto dir = cache.getChildFile ("XenSonar/gst");
    gstDir = dir;
    startedAt = juce::Time::currentTimeMillis() / 1000;
    dir.getChildFile ("in-use.txt").deleteFile();
    const auto lib = dir.getChildFile ("libgstxensonarsink.so");
    const juce::MemoryBlock want (XenGstData::libgstxensonarsink_so, (size_t) XenGstData::libgstxensonarsink_soSize);
    juce::MemoryBlock have;
    if (! (lib.loadFileAsData (have) && have == want))
    {
        dir.createDirectory();
        const auto tmp = dir.getChildFile ("libgstxensonarsink.so.new");
        if (! (tmp.replaceWithData (want.getData(), want.getSize()) && tmp.moveFileTo (lib)))
        {
            xenLog ("web audio: cannot write " + lib.getFullPathName() + ", the web view keeps the system sink");
            return;
        }
    }
    const auto old = juce::SystemStats::getEnvironmentVariable ("GST_PLUGIN_PATH", {});
    setenv ("GST_PLUGIN_PATH", (dir.getFullPathName() + (old.isNotEmpty() ? ":" + old : juce::String())).toRawUTF8(), 1);

    // an explicit XEN_WEBAUDIO_BUFFER_MS (tests, experiments) wins over the setting
    auto env = juce::SystemStats::getEnvironmentVariable ("XEN_WEBAUDIO_BUFFER_MS", {});
    active = env.isNotEmpty() ? juce::jlimit (5, 500, env.getIntValue()) : savedBufferMs();
    setenv ("XEN_WEBAUDIO_BUFFER_MS", juce::String (active).toRawUTF8(), 1);
    if (juce::SystemStats::getEnvironmentVariable ("XEN_WEBAUDIO_PERIOD_MS", {}).isEmpty())
        setenv ("XEN_WEBAUDIO_PERIOD_MS", juce::String (juce::jmax (2, active / 3)).toRawUTF8(), 1);
    xenLog ("web audio: low-latency sink, buffer " + juce::String (active) + " ms");
   #endif
}

juce::String WebAudioOutput::confirmedSink()
{
    if (active == 0)
        return {};
    const auto t = gstDir.getChildFile ("in-use.txt").loadFileAsString();
    const auto time = t.fromFirstOccurrenceOf ("time=", false, false).getLargeIntValue();
    if (time < startedAt - 1)
        return {};
    return t.fromFirstOccurrenceOf ("sink=", false, false).upToFirstOccurrenceOf (" ", false, false);
}

void WebAudioOutput::restartApp()
{
   #if JUCE_LINUX
    // a shell waits until this instance has quit (one instance at a time) and any active update finishes, then starts XenSonar again
    const auto exe = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getFullPathName().toStdString();
    const auto pid = std::to_string ((long) getpid());
    const auto xdg = juce::SystemStats::getEnvironmentVariable ("XDG_DATA_HOME", {});
    const auto data = juce::File::isAbsolutePath (xdg) ? juce::File (xdg)
                                                       : juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile (".local/share");
    const auto lockPath = data.getChildFile ("XenSonar/.update.lock").getFullPathName().toStdString();
    const char* argv[] = {
        "/bin/sh", "-c",
        "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; "
        "sleep 0.35; "
        "if command -v flock >/dev/null 2>&1 && [ -f \"$2\" ]; then flock -w 20 \"$2\" true 2>/dev/null || true; fi; "
        "exec \"$0\"",
        exe.c_str(), pid.c_str(), lockPath.c_str(), nullptr
    };
    unsetenv ("XEN_WEBAUDIO_BUFFER_MS");   // set by prepare(): the new instance reads the saved setting again
    unsetenv ("XEN_WEBAUDIO_PERIOD_MS");
    pid_t child = 0;
    if (posix_spawn (&child, "/bin/sh", nullptr, nullptr, const_cast<char* const*> (argv), environ) == 0)
        juce::JUCEApplication::getInstance()->systemRequestedQuit();
   #elif JUCE_MAC
    const auto app = juce::File::getSpecialLocation (juce::File::currentApplicationFile).getFullPathName().toStdString();
    const auto pid = std::to_string ((long) getpid());
    const char* argv[] = {
        "/bin/sh", "-c",
        "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; "
        "sleep 0.25; "
        "if [ -d \"$0\" ]; then exec /usr/bin/open -n \"$0\"; else exec \"$0\"; fi",
        app.c_str(), pid.c_str(), nullptr
    };
    pid_t child = 0;
    if (posix_spawn (&child, "/bin/sh", nullptr, nullptr, const_cast<char* const*> (argv), environ) == 0)
        juce::JUCEApplication::getInstance()->systemRequestedQuit();
   #elif JUCE_WINDOWS
    const auto exe = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getFullPathName();
    const auto pid = juce::String (_getpid());
    const auto psExe = exe.replace ("'", "''");
    const auto script = "try { Wait-Process -Id " + pid + " -Timeout 15 -ErrorAction SilentlyContinue } catch {}; "
                        "Start-Sleep -Milliseconds 250; Start-Process -FilePath '" + psExe + "'";
    juce::ChildProcess child;
    if (child.start (juce::StringArray { "powershell.exe", "-NoProfile", "-WindowStyle", "Hidden", "-Command", script }, 0))
        juce::JUCEApplication::getInstance()->systemRequestedQuit();
   #endif
}
