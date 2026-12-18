#include "Log.h"
#include "ShellComponent.h"
#include "WebAudioOutput.h"
#include "WebViewDrawing.h"
#include "LinuxWindowState.h"
#include "BinaryData.h"
#include <iostream>

static const juce::String nativeRackPortId = "xen-native-rack";

static bool selfTestDiagnosticsEnabled()
{
    return juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty()
        && juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_DIAGNOSTICS", {}) == "1";
}

// Independent message-thread and audio-progress clocks. No WebKit evaluation,
// audio-thread I/O, or reads of consuming peak accumulators.
struct ShellComponent::SelfTestHeartbeat : private juce::Timer, private juce::Thread
{
    explicit SelfTestHeartbeat (ShellComponent& o)
        : juce::Thread ("XenSonar selftest diagnostics"), owner (o)
    {
        startTimer (1000);
        startThread();
    }

    ~SelfTestHeartbeat() override
    {
        stopTimer();
        signalThreadShouldExit();
        notify();
        waitForThreadToExit (-1);
    }

    void timerCallback() override
    {
        xenLog ("self-test diagnostic JUCE heartbeat stage=" + owner.lastSelfTestStage);
    }

    void run() override
    {
        while (! threadShouldExit())
        {
            auto& audio = owner.engine.getNativeAudio();
            xenLog ("self-test diagnostic AUDIO deviceSamples="
                    + juce::String (audio.getDeviceSamples())
                    + " overruns=" + juce::String ((juce::int64) audio.getOverruns()));
            wait (1000);
        }
    }

    ShellComponent& owner;
};

ShellComponent::ShellComponent (AudioEngine& e, RackWindow& r, const juce::String& url, const juce::String& token, WindowHost host)
    : engine (e), rack (r), serverToken (token), windowHost (std::move (host))
{
    setOpaque (true);
    selfTest = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty();
    pageUrl = url;
    if (selfTestDiagnosticsEnabled())
        selfTestHeartbeat = std::make_unique<SelfTestHeartbeat> (*this);
    browser = std::make_unique<juce::WebBrowserComponent> (makeOptions());
    addAndMakeVisible (*browser);
    for (auto& input : juce::MidiInput::getAvailableDevices())
        engine.getDeviceManager().addMidiInputDeviceCallback (input.identifier, this);
    // NATIVE-GRAPH-01: events of the native engine (clock, ended, analyser data) to the page
    engine.getNativeAudio().sendEvents = [this] (const juce::var& events)
    {
        if (browser) browser->emitEventIfBrowserIsVisible ("xenNativeAudio", events);
    };
    juce::Component::SafePointer<ShellComponent> safeThis (this);
    engine.onRackChanged = [prev = engine.onRackChanged, safeThis]
    {
        if (prev) prev();
        if (auto* self = safeThis.getComponent())
        {
            if (self->browser)
            {
                auto& engine = self->engine;
                self->browser->emitEventIfBrowserIsVisible ("xenRack", engine.describe (false));
                auto* lat = new juce::DynamicObject();
                const double sr = juce::jmax (1.0, engine.getNativeAudio().getDeviceRate());
                lat->setProperty ("type", "latency");
                lat->setProperty ("sampleRate", sr);
                lat->setProperty ("baseLatency", 128.0 / sr);
                lat->setProperty ("outputLatency", engine.getOutputLatencySeconds());
                juce::Array<juce::var> ev;
                ev.add (juce::var (lat));
                self->browser->emitEventIfBrowserIsVisible ("xenNativeAudio", juce::var (ev));
            }
        }
    };
    engine.onWavePluginChanged = [this] (const juce::var& payload)
    {
        if (browser) browser->emitEventIfBrowserIsVisible ("xenWavePluginChanged", payload);
    };
    xenLog ("web view created, loading " + url);
    browser->goToURL (url);
   #if JUCE_WINDOWS
    startTimer (500); // Recover the first navigation if WebView2 has not installed its document scripts yet.
   #else
    if (! selfTest)
        startTimer (500); // Tests announce progress via the bridge without WebKit evaluation requests.
   #endif
}

juce::String ShellComponent::makeSelfTestScript() const
{
    // the test script: XEN_DESKTOP_SELFTEST_SCRIPT (a file) or the built-in basic probe; it ends with __xenSelfTestReport (result)
    const auto scriptEnv = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_SCRIPT", {}).trim();
    const auto file = scriptEnv.isEmpty() ? juce::File()
                                          : (juce::File::isAbsolutePath (scriptEnv)
                                                 ? juce::File (scriptEnv)
                                                 : juce::File::getCurrentWorkingDirectory().getChildFile (scriptEnv));
    const bool fromFile = file.existsAsFile();
    const auto body = fromFile ? file.loadFileAsString()
                               : juce::String::fromUTF8 (BinaryData::selftest_basic_js, BinaryData::selftest_basic_jsSize);
    xenLog ("self-test script registered (" + (fromFile ? file.getFileName() : juce::String ("builtin:selftest_basic.js"))
            + ", " + juce::String ((int) body.getNumBytesAsUTF8()) + " bytes)");
    const auto delay = juce::jmax (1, juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_DELAY", "15000").getIntValue());
    const auto runner = juce::String::fromUTF8 (BinaryData::desktop_selftest_runner_js, BinaryData::desktop_selftest_runner_jsSize);
    return "\n;(() => {\n" + runner + "\nstartDesktopSelfTest (" + juce::JSON::toString (juce::var (pageUrl), true)
           + ", " + juce::String (delay) + ", async () => {\n" + body + "\n});\n})();\n";
}

ShellComponent::~ShellComponent()
{
    selfTestHeartbeat.reset();
    resizePacer.stopTimer();
    for (auto& pending : activeSaves)
        if (pending && pending->cancel)
            pending->cancel (false, true, {}, "window closing");
    activeSaves.clear();
    engine.onWavePluginChanged = nullptr;
    rack.closeWaveEditor ("*");
    engine.closeWavePluginSession ("*");
    engine.getNativeAudio().sendEvents = nullptr;
    engine.getNativeAudio().closeAll();
    for (auto& input : juce::MidiInput::getAvailableDevices())
        engine.getDeviceManager().removeMidiInputDeviceCallback (input.identifier, this);
}

void ShellComponent::paint (juce::Graphics& g)
{
    g.fillAll (juce::Colour (0xff050608));
}

void ShellComponent::applyBrowserBoundsNow()
{
    if (browser == nullptr)
        return;
    const auto target = getLocalBounds();
    if (browser->getBounds() != target)
        browser->setBounds (target);
    lastBrowserResizeMs = juce::Time::getMillisecondCounter();
}

void ShellComponent::resized()
{
    if (browser == nullptr)
        return;
    // Frame-pace WebKitGTK/WebView backing-store reallocations to ~120 Hz on GPU (8 ms) or ~60 Hz on CPU (16 ms)
    // during high-rate mouse drags while applying the very first resize and discrete snaps immediately.
    const juce::uint32 paceMs = WebViewDrawing::inUse() ? 8u : 16u;
    const auto now = juce::Time::getMillisecondCounter();
    if (browser->getBounds().isEmpty() || (now - lastBrowserResizeMs) >= paceMs)
    {
        resizePacer.stopTimer();
        applyBrowserBoundsNow();
    }
    else if (! resizePacer.isTimerRunning())
    {
        resizePacer.startTimer ((int) paceMs);
    }
}

juce::var ShellComponent::buildWindowState() const
{
    const bool fs = windowHost.isFullscreen ? windowHost.isFullscreen() : false;
    const bool active = windowHost.isActive ? windowHost.isActive() : true;
    const auto bounds = windowHost.getWindowBounds ? windowHost.getWindowBounds() : getScreenBounds();
    auto* o = new juce::DynamicObject();
    o->setProperty ("fullscreen", fs);
    o->setProperty ("resizable", ! fs);
    o->setProperty ("focused", active);
    o->setProperty ("x", bounds.getX());
    o->setProperty ("y", bounds.getY());
    o->setProperty ("width", bounds.getWidth());
    o->setProperty ("height", bounds.getHeight());
    return juce::var (o);
}

void ShellComponent::notifyWindowState()
{
    if (browser != nullptr)
        browser->emitEventIfBrowserIsVisible ("xenWindowState", buildWindowState());
}

static juce::String sanitizeFileName (const juce::String& raw)
{
    auto name = raw.replaceCharacter ('\\', '/').fromLastOccurrenceOf ("/", false, false).trim();
    name = name.retainCharacters ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-+ ()[]");
    while (name.startsWithChar ('.'))
        name = name.substring (1);
    if (name.isEmpty())
        name = "xensonar-export";
    return name;
}

void ShellComponent::saveUploadedFile (const juce::File& tempFile, const juce::String& suggestedName, bool selftestMode, SaveCallback done)
{
    const auto safeName = sanitizeFileName (suggestedName);
    if (selftestMode && selfTest)
    {
        if (done) done (tempFile.existsAsFile(), false, safeName, tempFile.existsAsFile() ? juce::String() : juce::String ("missing temp file"));
        return;
    }

    auto savedDirPath = engine.getSettings().getValue ("lastSaveDir");
    juce::File initialDir = savedDirPath.isNotEmpty() ? juce::File (savedDirPath) : juce::File();
    if (! initialDir.isDirectory())
    {
        const auto downloads = juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile ("Downloads");
        initialDir = downloads.isDirectory() ? downloads : juce::File::getSpecialLocation (juce::File::userDocumentsDirectory);
    }
    const auto rawExt = safeName.containsChar ('.') ? safeName.fromLastOccurrenceOf (".", true, false) : juce::String();
    const auto ext = rawExt.length() > 1 ? ("*" + rawExt) : juce::String ("*");
    auto entry = std::make_shared<PendingSave>();
    entry->chooser = std::make_shared<juce::FileChooser> ("Save file", initialDir.getChildFile (safeName), ext, true);
    entry->cancel = done;
    activeSaves.push_back (entry);

    juce::Component::SafePointer<ShellComponent> self (this);
    entry->chooser->launchAsync (juce::FileBrowserComponent::saveMode
                                 | juce::FileBrowserComponent::canSelectFiles
                                 | juce::FileBrowserComponent::warnAboutOverwriting,
                                 [self, entry, tempFile] (const juce::FileChooser& fc)
    {
        auto cb = std::move (entry->cancel);
        entry->cancel = nullptr;
        if (self != nullptr)
            self->activeSaves.erase (std::remove (self->activeSaves.begin(), self->activeSaves.end(), entry), self->activeSaves.end());

        const auto target = fc.getResult();
        if (target == juce::File())
        {
            if (cb) cb (false, true, {}, {});
            return;
        }
        // copyFileTo works across Linux mount points (e.g. /tmp tmpfs -> $HOME ext4) where rename() fails with EXDEV
        const bool copied = tempFile.copyFileTo (target);
        if (copied && self != nullptr)
        {
            self->engine.getSettings().setValue ("lastSaveDir", target.getParentDirectory().getFullPathName());
            self->engine.getSettings().saveIfNeeded();
        }
        if (cb) cb (copied, false, target.getFileName(), copied ? juce::String() : juce::String ("Could not write file"));
    });
}

juce::WebBrowserComponent::Options ShellComponent::makeOptions()
{
    using Options = juce::WebBrowserComponent::Options;
    const auto dataDir = juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar");
    const auto tokenScript = "window.__xenDesktopToken = " + juce::JSON::toString (juce::var (serverToken)) + ";\n"
                           + (selfTest ? juce::String ("window.__xenDesktopSelfTest = true;\n") : juce::String())
                           + (selfTestDiagnosticsEnabled() ? juce::String ("window.__xenSelfTestDiagnostics = true;\n") : juce::String());
    juce::String workletPolicy;
   #if JUCE_LINUX
    // Default to the safe scheme on Linux WebKitGTK. The original blob
    // strategy can only be selected for an explicitly enabled self-test.
    const auto workletMode = selfTest && juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_WORKLET_URL", {}) == "blob"
                             ? juce::String ("blob") : juce::String ("data");
    workletPolicy = "window.__xenDesktopWorkletUrlPolicyConfig = { mode: "
        + juce::JSON::toString (juce::var (workletMode), true)
        + ", url: " + juce::JSON::toString (juce::var (pageUrl), true) + " };\n"
        + juce::String::fromUTF8 (BinaryData::desktop_worklet_url_policy_js, BinaryData::desktop_worklet_url_policy_jsSize);
   #endif
    const auto bridge = tokenScript + workletPolicy + juce::String::fromUTF8 (BinaryData::desktop_bridge_js, BinaryData::desktop_bridge_jsSize);
    // NATIVE-GRAPH-01: the native sound engine. On Linux (where WebKitGTK's GStreamer Web Audio adds 100-250 ms
    // of worklet/sink latency) it defaults to ON so live play is lower latency than Chromium out of the box.
    // XEN_DESKTOP_NATIVE_ENGINE=1 / =0 forces it on/off without the menu (self-tests).
    const auto nativeEnv = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_NATIVE_ENGINE", {});
    const bool forceNative = nativeEnv == "1";
    const bool forceWeb = nativeEnv == "0";
   #if JUCE_LINUX
    const bool defaultNative = NativeAudioHost::hasWorklets();
   #else
    const bool defaultNative = false;
   #endif
    const auto nativeInfo = "window.__xenNativeAudioInfo = { sampleRate: " + juce::String (engine.getNativeAudio().getDeviceRate())
                          + ", outputLatency: " + juce::String (engine.getOutputLatencySeconds(), 6)
                          + ", force: " + (forceNative ? "true" : "false")
                          + ", forceOff: " + (forceWeb ? "true" : "false")
                          + ", defaultOn: " + (defaultNative ? "true" : "false")
                          + ", asyncLargePcm: true"
                          + ", worklets: " + (NativeAudioHost::hasWorklets() ? "true" : "false")
                          + ", nativeWorklets: " + juce::String ((int) NativeAudioHost::nativeWorkletCount())
                          + ", jscWorklets: " + (NativeAudioHost::hasJscWorklets() ? "true" : "false") + " };\n";
    const auto transport = juce::String::fromUTF8 (BinaryData::native_audio_transport_js, BinaryData::native_audio_transport_jsSize);
    const auto shim = juce::String::fromUTF8 (BinaryData::native_audio_shim_js, BinaryData::native_audio_shim_jsSize);
    auto info = [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("app", JUCE_APPLICATION_VERSION_STRING);
       #ifdef XEN_BUILD_ID
        o->setProperty ("build", XEN_BUILD_ID);
       #else
        o->setProperty ("build", JUCE_APPLICATION_VERSION_STRING);
       #endif
        o->setProperty ("web", XEN_WEB_VERSION);
        o->setProperty ("os", juce::SystemStats::getOperatingSystemName());
        o->setProperty ("engine", engine.describe (false));
        done (juce::var (o));
    };
    return Options{}
        .withBackend (Options::Backend::webview2)
        .withWinWebView2Options (Options::WinWebView2{}.withUserDataFolder (dataDir.getChildFile ("WebView2"))
                                                      .withStatusBarDisabled()
                                                      .withBackgroundColour (juce::Colour (0xff050608)))
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withNativeIntegrationEnabled()
        .withUserScript (bridge + (selfTest ? makeSelfTestScript() : juce::String()))
        .withUserScript (nativeInfo + transport)
        .withUserScript (shim)
        .withNativeFunction ("xenDesktopInfo", info)
        /* LIVE-LAT-01: query or live-switch the native JUCE audio device buffer size (frames) without restart */
        .withNativeFunction ("xenNativeBuffer", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                done (engine.setNativeBufferSize (a.isEmpty() ? 0 : (int) a[0]));
            })
        /* PRO-AUDIO-01: enumerate and live-switch native audio backends (JACK, ALSA, WASAPI, CoreAudio) */
        .withNativeFunction ("xenAudioBackends", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto want = a.size() > 0 ? a[0].toString().trim() : juce::String();
                done (want.isNotEmpty() ? engine.setAudioBackend (want) : engine.describeBackends());
            })
        /* PRO-AUDIO-02: route external hardware / JACK stereo input through the native VST3/LV2/AU master insert rack */
        .withNativeFunction ("xenInputMonitor", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                done (a.size() > 0 ? engine.setInputMonitor ((bool) a[0]) : engine.describeBackends());
            })
        /* DESKTOP-LAT-02: the web view's own output buffer (Linux); a change applies after a restart */
        .withNativeFunction ("xenWebAudio", [] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (a.size() > 0 && (int) a[0] > 0)
                    WebAudioOutput::saveBufferMs ((int) a[0]);
                auto* o = new juce::DynamicObject();
                o->setProperty ("available", WebAudioOutput::isAvailable());
                o->setProperty ("bufferMs", WebAudioOutput::bufferMs());
                o->setProperty ("savedMs", WebAudioOutput::savedBufferMs());
                o->setProperty ("confirmedSink", WebAudioOutput::confirmedSink());
                o->setProperty ("steps", juce::Array<juce::var> { 10, 15, 30, 60 });
                done (juce::var (o));
            })
        /* DESKTOP-WIN-01: window functions for the page's header (the window has no system title bar)
           xenWindow ("state" | "minimise" | "fullscreen" | "enterFullscreen" | "leaveFullscreen" | "close" | "dragStart" | "dragTo", dx, dy) */
        .withNativeFunction ("xenWindow", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                auto* w = dynamic_cast<juce::DocumentWindow*> (getTopLevelComponent());
                const auto what = a.size() > 0 ? a[0].toString() : juce::String ("state");
                if (w != nullptr)
                {
                    const bool isFs = windowHost.isFullscreen ? windowHost.isFullscreen()
                                                              : (juce::Desktop::getInstance().getKioskModeComponent() == w);
                    if (what == "minimise")
                    {
                        w->setMinimised (true);
                    }
                    else if (what == "fullscreen" || what == "enterFullscreen" || what == "leaveFullscreen")
                    {
                        const bool wantFs = (what == "enterFullscreen") ? true : (what == "leaveFullscreen" ? false : ! isFs);
                        if (selfTest)
                            xenLog ("self-test window: " + what + " -> " + (wantFs ? "fullscreen" : "windowed"));
                        if (windowHost.setFullscreen)
                            windowHost.setFullscreen (wantFs);
                        else
                            juce::Desktop::getInstance().setKioskModeComponent (wantFs ? w : nullptr, false);
                        if (selfTest)
                            xenLog ("self-test window done: " + what);
                    }
                    else if (what == "close")
                    {
                        juce::MessageManager::callAsync ([] { juce::JUCEApplication::getInstance()->systemRequestedQuit(); });
                    }
                    else if (what == "nativeMove" && ! isFs)
                    {
                        bool started = false;
                        if (auto* peer = w->getPeer())
                        {
                            const float scale = static_cast<float> (peer->getPlatformScaleFactor());
                            const auto mousePos = juce::Desktop::getInstance().getMainMouseSource().getScreenPosition();
                            const int rx = a.size() >= 3 ? (int) std::round ((double) a[1] * scale) : (int) std::round (mousePos.x * scale);
                            const int ry = a.size() >= 3 ? (int) std::round ((double) a[2] * scale) : (int) std::round (mousePos.y * scale);
                            started = LinuxWindowState::beginNativeMove (peer->getNativeHandle(), rx, ry);
                        }
                        auto state = buildWindowState();
                        if (auto* obj = state.getDynamicObject())
                            obj->setProperty ("nativeMove", started);
                        done (state);
                        return;
                    }
                    else if (what == "dragStart" && ! isFs)
                    {
                        dragOrigin = w->getPosition();
                    }
                    else if (what == "dragTo" && a.size() >= 3 && ! isFs)
                    {
                        auto target = dragOrigin + juce::Point<int> ((int) a[1], (int) a[2]);
                        const auto& displays = juce::Desktop::getInstance().getDisplays();
                        if (const auto* disp = displays.getDisplayForPoint (target + juce::Point<int> (w->getWidth() / 2, 24)))
                        {
                            const auto area = disp->userArea;
                            const int keepVisibleX = juce::jmin (180, w->getWidth());
                            target.x = juce::jlimit (area.getX() - w->getWidth() + keepVisibleX, area.getRight() - keepVisibleX, target.x);
                            target.y = juce::jlimit (area.getY(), juce::jmax (area.getY(), area.getBottom() - 48), target.y);
                        }
                        if (w->getPosition() != target)
                            w->setTopLeftPosition (target);
                    }
                }
                done (buildWindowState());
            })
        .withNativeFunction ("xenOpenExternal", [] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto url = a.size() > 0 ? a[0].toString().trim() : juce::String();
                if (url.startsWithIgnoreCase ("https://") || url.startsWithIgnoreCase ("http://"))
                    done (juce::URL (url).launchInDefaultBrowser());
                else
                    done (false);
            })
        .withNativeFunction ("xenClipboardWrite", [] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (a.size() > 0)
                    juce::SystemClipboard::copyTextToClipboard (a[0].toString());
                done (true);
            })
        .withNativeFunction ("xenClipboardRead", [] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                done (juce::SystemClipboard::getTextFromClipboard());
            })
        .withNativeFunction ("xenRestart", [] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { done (true); juce::MessageManager::callAsync ([] { WebAudioOutput::restartApp(); }); })
        /* DESKTOP-GFX-01: Linux web view drawing mode ("auto" | "gpu" | "cpu"); applies after a restart */
        .withNativeFunction ("xenDrawing", [] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (a.size() > 0 && a[0].toString().isNotEmpty())
                    WebViewDrawing::save (a[0].toString());
                auto* o = new juce::DynamicObject();
                o->setProperty ("available", WebViewDrawing::isAvailable());
                o->setProperty ("saved", WebViewDrawing::saved());
                o->setProperty ("gpu", WebViewDrawing::inUse());
                o->setProperty ("renderNode", WebViewDrawing::hasRenderNode());
                done (juce::var (o));
            })
        .withNativeFunction ("xenOpenRack", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { rack.setVisible (true); rack.toFront (true); done (true); })
        .withNativeFunction ("xenAudioSettings", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { rack.showAudioSettings(); done (true); })
        .withNativeFunction ("xenScanPlugins", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { rack.showPluginScanner(); done (true); })
        .withNativeFunction ("xenRackMidi", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2) engine.sendMidi (a[0].toString(), (int) a[1], a.size() > 2 ? (int) a[2] : 0, a.size() > 3 ? (int) a[3] : 0); done (true); })
        /* MOD-SYNTH-01 / MPE-01: per-slot polyphonic microtonal MPE for live VST3/LV2/AU instruments */
        .withNativeFunction ("xenRackMpe", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (! a.isEmpty())
                {
                    const auto action = a[0].toString();
                    const int slotUid = a.size() > 1 ? (int) a[1] : 0;
                    if (action == "noteOn" && a.size() >= 5)
                        engine.mpeNoteOn (slotUid, a[2].toString(), (double) a[3], (float) (double) a[4], a.size() > 5 ? (int) a[5] : 48);
                    else if (action == "bend" && a.size() >= 4)
                        engine.mpeNoteBend (slotUid, a[2].toString(), (double) a[3]);
                    else if (action == "timbre" && a.size() >= 4)
                        engine.mpeNoteTimbre (slotUid, a[2].toString(), (float) (double) a[3]);
                    else if (action == "pressure" && a.size() >= 4)
                        engine.mpeNotePressure (slotUid, a[2].toString(), (float) (double) a[3]);
                    else if (action == "expression" && a.size() >= 3)
                        engine.mpeExpression (slotUid, (float) (double) a[2]);
                    else if (action == "noteOff" && a.size() >= 3)
                        engine.mpeNoteOff (slotUid, a[2].toString());
                    else if (action == "allNotesOff")
                        engine.mpeAllNotesOff (slotUid);
                    else if (action == "setBendRange" && a.size() >= 3)
                        engine.mpeSetBendRange (slotUid, (int) a[2]);
                }
                done (true);
            })
        .withNativeFunction ("xenMidiPorts", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { done (midiPorts()); })
        .withNativeFunction ("xenMidiSend", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2 && a[1].isArray()) midiSend (a[0].toString(), *a[1].getArray()); done (true); })
        .withEventListener ("xenSelfTestStage", [this] (const juce::var& payload)
            {
                if (! selfTest)
                    return;
                lastSelfTestStage = payload["stage"].toString().trim().substring (0, 120);
                if (lastSelfTestStage.isEmpty())
                    lastSelfTestStage = "-";
                xenLog ("self-test stage: " + lastSelfTestStage);
            })
        .withNativeFunction ("xenSelfTest", [] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                // XEN_DESKTOP_SELFTEST=1: the page reports what it can do, the shell prints it and quits (CI smoke test)
                const auto report = juce::JSON::toString (a.isEmpty() ? juce::var() : a[0], true);
                xenLog ("self-test report received");
                std::cout << "XEN-SELFTEST " << report.toStdString() << std::endl;
                // Windows GUI apps have no console: XEN_DESKTOP_SELFTEST_OUT=<file> also writes the report there
                const auto out = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_OUT", {});
                if (out.isNotEmpty())
                    juce::File (out).replaceWithText ("XEN-SELFTEST " + report + "\n");
                done (true);
                juce::MessageManager::callAsync ([] { juce::JUCEApplication::getInstance()->systemRequestedQuit(); });
            })
        /* rack control for a web-side rack UI */
        .withNativeFunction ("xenRackState", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { done (engine.describe()); })
        .withNativeFunction ("xenPluginList", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { done (engine.describePlugins()); })
        .withNativeFunction ("xenPluginScan", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto fmt = a.isEmpty() ? juce::String ("VST3") : a[0].toString();
                const bool logScan = selfTest;
                if (logScan)
                    xenLog ("self-test plugin scan: " + fmt);
                engine.scanFormat (fmt, [done, fmt, logScan] (int found)
                {
                    if (logScan)
                        xenLog ("self-test plugin scan done: " + fmt + " found=" + juce::String (found));
                    done (found);
                });
            })
        .withNativeFunction ("xenRackAdd", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (a.size() < 2) { done ("kind and plug-in id required"); return; }
                const auto id = a[1].toString();
                const bool logAdd = selfTest;
                if (logAdd)
                    xenLog ("self-test rack add: " + id);
                engine.addPluginById (a[0].toString() == "instrument" ? AudioEngine::SlotKind::instrument : AudioEngine::SlotKind::insert,
                                      id, [done, logAdd] (juce::String error)
                                      {
                                          if (logAdd)
                                              xenLog ("self-test rack add done: " + (error.isEmpty() ? juce::String ("ok") : error));
                                          done (error);
                                      });
            })
        .withNativeFunction ("xenRackRemove", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (! a.isEmpty()) engine.removeSlot ((int) a[0]); done (true); })
        .withNativeFunction ("xenRackBypass", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2) engine.setBypassed ((int) a[0], (bool) a[1]); done (true); })
        .withNativeFunction ("xenRackMove", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2) engine.moveSlot ((int) a[0], (int) a[1]); done (true); })
        .withNativeFunction ("xenRackEditor", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (! a.isEmpty()) rack.openEditor ((int) a[0]); done (true); })
        .withNativeFunction ("xenWavePluginOpen", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto stageKey = a.size() > 0 ? a[0].toString() : juce::String();
                const auto pluginId = a.size() > 1 ? a[1].toString() : juce::String();
                const auto stateB64 = a.size() > 2 ? a[2].toString() : juce::String();
                if (! engine.hasWavePluginSession (stageKey, pluginId))
                    rack.closeWaveEditor (stageKey);
                auto res = engine.openWavePluginSession (stageKey, pluginId, stateB64);
                if ((bool) res["ok"])
                    rack.openWaveEditor (stageKey);
                done (res);
            })
        .withNativeFunction ("xenWavePluginState", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto stageKey = a.size() > 0 ? a[0].toString() : juce::String();
                done (engine.getWavePluginSessionState (stageKey));
            })
        .withNativeFunction ("xenWavePluginClose", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                const auto stageKey = a.size() > 0 ? a[0].toString() : juce::String ("*");
                rack.closeWaveEditor (stageKey);
                engine.closeWavePluginSession (stageKey);
                done (true);
            })
        .withNativeFunction ("xenWebLatency", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (! a.isEmpty()) { engine.getWebStreams().setTargetLatencyMs ((double) a[0]); engine.saveState(); } done (engine.getWebStreams().getTargetLatencyMs()); })
        .withEventListener ("xenNativeAudio", [this] (const juce::var& p)
        {
            auto& host = engine.getNativeAudio();
            const auto t = p["t"].toString(), s = p["s"].toString();
            const int c = (int) p["c"];
            if (t == "post")        host.post (s, c, p["j"].toString());
            else if (t == "open")   host.open (s, c, (double) p["sr"]);
            else if (t == "upload") { if (auto* ch = p["ch"].getArray()) host.upload (s, c, (int) p["id"], (double) p["sr"], (int) p["len"], *ch); }
            else if (t == "run")          host.setRunning (s, c, (bool) p["on"]);
            else if (t == "close")        host.close (s, c);
            else if (t == "closeSession") host.closeSession (s);
        })
        .withEventListener ("xenPcm", [this] (const juce::var& p)
        {
            juce::MemoryOutputStream bytes;
            if (! juce::Base64::convertFromBase64 (bytes, p["data"].toString())) return;
            const int frames = (int) (bytes.getDataSize() / (2 * sizeof (float)));
            if (frames > 0)
                engine.getWebStreams().push (p["id"].toString(), (double) p["sr"], static_cast<const float*> (bytes.getData()), frames);
        });
}

juce::var ShellComponent::midiPorts() const
{
    juce::Array<juce::var> ins, outs;
    auto port = [] (const juce::String& id, const juce::String& name) { auto* o = new juce::DynamicObject(); o->setProperty ("id", id); o->setProperty ("name", name); return juce::var (o); };
    for (auto& d : juce::MidiInput::getAvailableDevices()) ins.add (port (d.identifier, d.name));
    outs.add (port (nativeRackPortId, "XenSonar Native Rack"));
    for (auto& d : juce::MidiOutput::getAvailableDevices()) outs.add (port (d.identifier, d.name));
    auto* o = new juce::DynamicObject();
    o->setProperty ("inputs", ins);
    o->setProperty ("outputs", outs);
    return juce::var (o);
}

void ShellComponent::midiSend (const juce::String& id, const juce::Array<juce::var>& bytes)
{
    juce::MemoryBlock data;
    for (auto& b : bytes) { const auto v = (juce::uint8) juce::jlimit (0, 255, (int) b); data.append (&v, 1); }
    if (data.isEmpty()) return;
    const auto* raw = static_cast<const juce::uint8*> (data.getData());
    // a buffer may hold several messages (running status is not used by the web instrument)
    for (int pos = 0; pos < (int) data.getSize();)
    {
        int used = 0;
        juce::MidiMessage m (raw + pos, (int) data.getSize() - pos, used, 0);
        if (used <= 0) break;
        pos += used;
        if (id == nativeRackPortId) engine.sendRawMidi (m);
        else
        {
            auto& out = outputs[id];
            if (out == nullptr) out = juce::MidiOutput::openDevice (id);
            if (out != nullptr) out->sendMessageNow (m);
        }
    }
}

void ShellComponent::handleIncomingMidiMessage (juce::MidiInput* source, const juce::MidiMessage& m)
{
    const auto id = source != nullptr ? source->getIdentifier() : juce::String();
    juce::Array<juce::var> data;
    for (int i = 0; i < m.getRawDataSize(); ++i) data.add ((int) m.getRawData()[i]);
    juce::Component::SafePointer<ShellComponent> self (this);
    juce::MessageManager::callAsync ([self, id, data]
    {
        if (self == nullptr || self->browser == nullptr) return;
        auto* o = new juce::DynamicObject();
        o->setProperty ("id", id);
        o->setProperty ("data", data);
        self->browser->emitEventIfBrowserIsVisible ("xenMidiIn", juce::var (o));
    });
}

/* Every 500 ms until the page is up with its bridge (then every 5 s, for the log only):
   - WebView2 registers the scripts it injects at document start (JUCE's native integration and desktop_bridge.js)
     asynchronously; the first navigation can run before that and the page then has neither window.__JUCE__ nor
     window.__XenDesktop (seen on the Windows CI runner). A page that finished loading without them is loaded once more.
   - The document script launches self-tests after mount. The Windows watchdog still handles bridge installation. */
void ShellComponent::setOnBootSettled (std::function<void()> cb)
{
    onBootSettled = std::move (cb);
    if (bootSettled && onBootSettled)
    {
        auto fn = std::move (onBootSettled);
        juce::MessageManager::callAsync (std::move (fn));
    }
}

void ShellComponent::fireBootSettled()
{
    if (bootSettled)
        return;
    bootSettled = true;
    xenLog ("boot mandala settled");
    if (onBootSettled)
    {
        auto fn = std::move (onBootSettled);
        juce::Timer::callAfterDelay (600, [self = juce::Component::SafePointer<ShellComponent> (this), fn = std::move (fn)] () mutable
        {
            if (self != nullptr && fn)
                fn();
        });
    }
}

void ShellComponent::timerCallback()
{
    const auto now = juce::Time::getMillisecondCounter();
    if (probeInFlight)
    {
        if (selfTest || (now - probeStartedMs) >= 5000u)
            xenLog ("page probe stalled (" + juce::String ((juce::int64) (now - probeStartedMs))
                    + " ms, stage=" + lastSelfTestStage + ")");
        return;
    }
    probeInFlight = true;
    probeStartedMs = now;
    // cheap on purpose: it runs while audio flows (no outerHTML: serialising the 10 MB page stalls it)
    const auto expectedUrl = juce::JSON::toString (juce::var (pageUrl), true);
    browser->evaluateJavascript ("[document.readyState, document.scripts.length, document.body ? document.body.children.length : -1,"
                                 " !!window.__JUCE__, !!window.__XenDesktop, (document.querySelector('#root') || {children: []}).children.length,"
                                 " (window.__xenDesktopErrors || []).length, location.href.split('#')[0] === " + expectedUrl +
                                 ", window.__xenDesktopSelfTest ? window.__xenSelfTestStage || '-' : '-',"
                                 " (window.__XenBoot && typeof window.__XenBoot.isBooting === 'function' && window.__XenBoot.isBooting()) ? 'booting' : 'settled'].join(' ')",
                                 [self = juce::Component::SafePointer<ShellComponent> (this)] (juce::WebBrowserComponent::EvaluationResult r)
                                 {
                                     if (self == nullptr) return;
                                     self->probeInFlight = false;
                                     if (r.getError() != nullptr) { xenLog ("page probe error: " + r.getError()->message); return; }
                                     if (r.getResult() == nullptr) return;
                                     const auto state = r.getResult()->toString();
                                     self->onPageProbe (juce::StringArray::fromTokens (state, " ", {}), state);
                                 });
}

void ShellComponent::onPageProbe (const juce::StringArray& t, const juce::String& raw)
{
    const auto now = juce::Time::getMillisecondCounter();
    const auto stageToken = t.size() >= 9 ? t[8] : juce::String ("-");
    if (stageToken != "-")
        lastSelfTestStage = stageToken;
    if (now - lastLogged >= 5000 || (selfTest && stageToken != lastLoggedStage))
    {
        xenLog ("page: state scripts bodyChildren juce bridge rootChildren errors appUrl selfTestStage boot = " + raw);
        lastLogged = now;
        lastLoggedStage = stageToken;
    }
    // User scripts can already be installed on about:blank. Only the app document can start a probe.
    if (t.size() < 8 || t[0] != "complete" || t[7] != "true")
        return;
    const bool bridge = t[3] == "true" && t[4] == "true";
    if (! bridge)
    {
        if (! reloadedForBridge)
        {
            reloadedForBridge = true;
            xenLog ("page loaded without its bridge (web view not ready at the first navigation): loading it again");
            browser->goToURL (pageUrl);
        }
        return;
    }
    const bool mandalaBooting = (t.size() >= 10 && t[9] == "booting");
    // Load completion and bridge injection can precede React mounting the controls the probe drives.
    if (! ready)
    {
        if (selfTest && t[5].getIntValue() <= 0)
            return;
        ready = true;
        readyAtMs = now;
        xenLog ("page and bridge ready");
        const bool logProgress = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LOG", {}).isNotEmpty();
        if (selfTest)
        {
            stopTimer();
            return;
        }
        if (! mandalaBooting)
        {
            fireBootSettled();
            stopTimer();
            if (logProgress)
                startTimer (5000);
        }
        return;
    }
    if (! selfTest && ! bootSettled)
    {
        if (! mandalaBooting || (now - readyAtMs) >= 15000u)
        {
            fireBootSettled();
            stopTimer();
            if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LOG", {}).isNotEmpty())
                startTimer (5000);
        }
    }
}
