#include "Log.h"
#include "ShellComponent.h"
#include "WebAudioOutput.h"
#include "WebViewDrawing.h"
#include "BinaryData.h"
#include <iostream>

static const juce::String nativeRackPortId = "xen-native-rack";

ShellComponent::ShellComponent (AudioEngine& e, RackWindow& r, const juce::String& url) : engine (e), rack (r)
{
    browser = std::make_unique<juce::WebBrowserComponent> (makeOptions());
    addAndMakeVisible (*browser);
    for (auto& input : juce::MidiInput::getAvailableDevices())
        engine.getDeviceManager().addMidiInputDeviceCallback (input.identifier, this);
    // NATIVE-GRAPH-01: events of the native engine (clock, ended, analyser data) to the page
    engine.getNativeAudio().sendEvents = [this] (const juce::var& events)
    {
        if (browser) browser->emitEventIfBrowserIsVisible ("xenNativeAudio", events);
    };
    engine.onRackChanged = [prev = engine.onRackChanged, this]
    {
        if (prev) prev();
        if (browser) browser->emitEventIfBrowserIsVisible ("xenRack", engine.describe());
    };
    xenLog ("web view created, loading " + url);
    pageUrl = url;
    browser->goToURL (url);
    selfTest = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty();
    startTimer (500);   // timerCallback: bridge watchdog, self-test start, progress log
}

void ShellComponent::runSelfTest()
{
    xenLog ("self-test script starts");
    // the test script: XEN_DESKTOP_SELFTEST_SCRIPT (a file) or the built-in basic probe; it ends with __xenSelfTestReport (result)
    const auto file = juce::File (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_SCRIPT", {}));
    const auto body = file.existsAsFile() ? file.loadFileAsString()
                                          : juce::String::fromUTF8 (BinaryData::selftest_basic_js, BinaryData::selftest_basic_jsSize);
    browser->evaluateJavascript ("window.__xenSelfTestReport = r => window.__JUCE__.backend.emitEvent('__juce__invoke', { name: 'xenSelfTest', params: [r], resultId: 999999 });\n"
                                 "(async () => { try {\n" + body + "\n} catch (e) { window.__xenSelfTestReport({ fatal: String(e && e.stack || e) }); } })();\n0;",
                                 [] (juce::WebBrowserComponent::EvaluationResult r)
                                 { xenLog (r.getError() != nullptr ? "self-test script error: " + r.getError()->message : "self-test script evaluated"); });
}

ShellComponent::~ShellComponent()
{
    engine.getNativeAudio().sendEvents = nullptr;
    engine.getNativeAudio().closeAll();
    for (auto& input : juce::MidiInput::getAvailableDevices())
        engine.getDeviceManager().removeMidiInputDeviceCallback (input.identifier, this);
}

void ShellComponent::resized()
{
    browser->setBounds (getLocalBounds());
}

juce::WebBrowserComponent::Options ShellComponent::makeOptions()
{
    using Options = juce::WebBrowserComponent::Options;
    const auto dataDir = juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar");
    const auto bridge = juce::String::fromUTF8 (BinaryData::desktop_bridge_js, BinaryData::desktop_bridge_jsSize);
    // NATIVE-GRAPH-01: the native sound engine. The transport installs itself only when the page chose it (Native
    // menu); the device rate is handed over up front so contexts open without a round trip.
    // XEN_DESKTOP_NATIVE_ENGINE=1 turns it on without the menu (self-tests)
    const bool forceNative = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_NATIVE_ENGINE", {}) == "1";
    const auto nativeInfo = "window.__xenNativeAudioInfo = { sampleRate: " + juce::String (engine.getNativeAudio().getDeviceRate())
                          + ", force: " + (forceNative ? "true" : "false")
                          + ", worklets: " + (NativeAudioHost::hasWorklets() ? "true" : "false") + " };\n";
    const auto transport = juce::String::fromUTF8 (BinaryData::native_audio_transport_js, BinaryData::native_audio_transport_jsSize);
    const auto shim = juce::String::fromUTF8 (BinaryData::native_audio_shim_js, BinaryData::native_audio_shim_jsSize);
    auto info = [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("app", JUCE_APPLICATION_VERSION_STRING);
        o->setProperty ("web", XEN_WEB_VERSION);
        o->setProperty ("os", juce::SystemStats::getOperatingSystemName());
        o->setProperty ("engine", engine.describe());
        done (juce::var (o));
    };
    return Options{}
        .withBackend (Options::Backend::webview2)
        .withWinWebView2Options (Options::WinWebView2{}.withUserDataFolder (dataDir.getChildFile ("WebView2"))
                                                      .withStatusBarDisabled()
                                                      .withBackgroundColour (juce::Colours::black))
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withNativeIntegrationEnabled()
        .withUserScript (bridge)
        .withUserScript (nativeInfo + transport)
        .withUserScript (shim)
        .withNativeFunction ("xenDesktopInfo", info)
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
           xenWindow ("state" | "minimise" | "fullscreen" | "close" | "dragStart" | "dragTo", dx, dy) */
        .withNativeFunction ("xenWindow", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                auto* w = dynamic_cast<juce::DocumentWindow*> (getTopLevelComponent());
                const auto what = a.size() > 0 ? a[0].toString() : juce::String ("state");
                if (w != nullptr)
                {
                    if (what == "minimise")        w->setMinimised (true);
                    else if (what == "fullscreen")
                    {
                        // DESKTOP-WIN-02: real fullscreen (kiosk mode: _NET_WM_STATE_FULLSCREEN on Linux, covers top bar and
                        // dock) and back. setFullScreen() only maximised into the work area, and under a window manager its
                        // state got lost, so the button could not leave it again.
                        auto& desk = juce::Desktop::getInstance();
                        desk.setKioskModeComponent (desk.getKioskModeComponent() == w ? nullptr : w, false);
                    }
                    else if (what == "close")      juce::MessageManager::callAsync ([] { juce::JUCEApplication::getInstance()->systemRequestedQuit(); });
                    else if (what == "dragStart")  dragOrigin = w->getPosition();
                    else if (what == "dragTo" && a.size() >= 3 && juce::Desktop::getInstance().getKioskModeComponent() != w)
                        w->setTopLeftPosition (dragOrigin + juce::Point<int> ((int) a[1], (int) a[2]));
                }
                auto* o = new juce::DynamicObject();
                o->setProperty ("fullscreen", w != nullptr && juce::Desktop::getInstance().getKioskModeComponent() == w);
                done (juce::var (o));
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
        .withNativeFunction ("xenMidiPorts", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { done (midiPorts()); })
        .withNativeFunction ("xenMidiSend", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2 && a[1].isArray()) midiSend (a[0].toString(), *a[1].getArray()); done (true); })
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
            { engine.scanFormat (a.isEmpty() ? juce::String ("VST3") : a[0].toString(), [done] (int found) { done (found); }); })
        .withNativeFunction ("xenRackAdd", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            {
                if (a.size() < 2) { done ("kind and plug-in id required"); return; }
                engine.addPluginById (a[0].toString() == "instrument" ? AudioEngine::SlotKind::instrument : AudioEngine::SlotKind::insert,
                                      a[1].toString(), [done] (juce::String error) { done (error); });
            })
        .withNativeFunction ("xenRackRemove", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (! a.isEmpty()) engine.removeSlot ((int) a[0]); done (true); })
        .withNativeFunction ("xenRackBypass", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2) engine.setBypassed ((int) a[0], (bool) a[1]); done (true); })
        .withNativeFunction ("xenRackMove", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (a.size() >= 2) engine.moveSlot ((int) a[0], (int) a[1]); done (true); })
        .withNativeFunction ("xenRackEditor", [this] (const juce::Array<juce::var>& a, juce::WebBrowserComponent::NativeFunctionCompletion done)
            { if (! a.isEmpty()) rack.openEditor ((int) a[0]); done (true); })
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
            else if (t == "run")    host.setRunning (s, c, (bool) p["on"]);
            else if (t == "close")  host.close (s, c);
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
   - The self-test (XEN_DESKTOP_SELFTEST) starts XEN_DESKTOP_SELFTEST_DELAY ms after the page and its bridge are ready. */
void ShellComponent::timerCallback()
{
    // cheap on purpose: it runs while audio flows (no outerHTML: serialising the 10 MB page stalls it)
    browser->evaluateJavascript ("[document.readyState, document.scripts.length, document.body ? document.body.children.length : -1,"
                                 " !!window.__JUCE__, !!window.__XenDesktop, (document.querySelector('#root') || {children: []}).children.length,"
                                 " (window.__xenDesktopErrors || []).length].join(' ')",
                                 [self = juce::Component::SafePointer<ShellComponent> (this)] (juce::WebBrowserComponent::EvaluationResult r)
                                 {
                                     if (self == nullptr) return;
                                     if (r.getError() != nullptr) { xenLog ("page probe error: " + r.getError()->message); return; }
                                     if (r.getResult() == nullptr) return;
                                     const auto state = r.getResult()->toString();
                                     self->onPageProbe (juce::StringArray::fromTokens (state, " ", {}), state);
                                 });
}

void ShellComponent::onPageProbe (const juce::StringArray& t, const juce::String& raw)
{
    const auto now = juce::Time::getMillisecondCounter();
    if (now - lastLogged >= 5000)
    {
        xenLog ("page: state scripts bodyChildren juce bridge rootChildren errors = " + raw);
        lastLogged = now;
    }
    if (t.size() < 7 || t[0] != "complete")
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
    if (! ready)
    {
        ready = true;
        readyAt = now;
        xenLog ("page and bridge ready");
        stopTimer();
        startTimer (selfTest ? 500 : 5000);
    }
    if (selfTest && ! selfTestStarted
        && (int) (now - readyAt) >= juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_DELAY", "15000").getIntValue())
    {
        selfTestStarted = true;
        runSelfTest();
    }
    if (! selfTest || selfTestStarted)
    {
        if (! juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LOG", {}).isNotEmpty())
            stopTimer();
        else if (getTimerInterval() != 5000)
            startTimer (5000);
    }
}
