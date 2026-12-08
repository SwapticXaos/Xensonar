#include "Log.h"
#include "ShellComponent.h"
#include "BinaryData.h"
#include <iostream>

static const juce::String nativeRackPortId = "xen-native-rack";

ShellComponent::ShellComponent (AudioEngine& e, RackWindow& r, const juce::String& url) : engine (e), rack (r)
{
    browser = std::make_unique<juce::WebBrowserComponent> (makeOptions());
    addAndMakeVisible (*browser);
    for (auto& input : juce::MidiInput::getAvailableDevices())
        engine.getDeviceManager().addMidiInputDeviceCallback (input.identifier, this);
    engine.onRackChanged = [prev = engine.onRackChanged, this]
    {
        if (prev) prev();
        if (browser) browser->emitEventIfBrowserIsVisible ("xenRack", engine.describe());
    };
    xenLog ("web view created, loading " + url);
    browser->goToURL (url);
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LOG", {}).isNotEmpty())
        startTimer (5000);   // timerCallback: page state into the log
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty())
        juce::Timer::callAfterDelay (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_DELAY", "15000").getIntValue(), [self = juce::Component::SafePointer<ShellComponent> (this)]
        {
            if (self == nullptr) return;
            xenLog ("self-test script starts");
            // the test script: XEN_DESKTOP_SELFTEST_SCRIPT (a file) or the built-in basic probe; it ends with __xenSelfTestReport (result)
            const auto file = juce::File (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_SCRIPT", {}));
            const auto body = file.existsAsFile() ? file.loadFileAsString()
                                                  : juce::String::fromUTF8 (BinaryData::selftest_basic_js, BinaryData::selftest_basic_jsSize);
            self->browser->evaluateJavascript ("window.__xenSelfTestReport = r => window.__JUCE__.backend.emitEvent('__juce__invoke', { name: 'xenSelfTest', params: [r], resultId: 999999 });\n"
                                               "(async () => { try {\n" + body + "\n} catch (e) { window.__xenSelfTestReport({ fatal: String(e && e.stack || e) }); } })();\n0;",
                                               [] (juce::WebBrowserComponent::EvaluationResult r)
                                               { xenLog (r.getError() != nullptr ? "self-test script error: " + r.getError()->message : "self-test script evaluated"); });
        });
}

ShellComponent::~ShellComponent()
{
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
        .withNativeFunction ("xenDesktopInfo", info)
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

void ShellComponent::timerCallback()
{
    browser->evaluateJavascript ("[document.readyState, document.scripts.length, document.documentElement.outerHTML.length,"
                                 " !!window.__JUCE__, !!window.__XenDesktop, (document.querySelector('#root') || {children: []}).children.length,"
                                 " (window.__xenDesktopErrors || []).length].join(' ')",
                                 [] (juce::WebBrowserComponent::EvaluationResult r)
                                 {
                                     if (r.getError() != nullptr) xenLog ("page probe error: " + r.getError()->message);
                                     else if (r.getResult() != nullptr) xenLog ("page: state scripts chars juce bridge rootChildren errors = " + r.getResult()->toString());
                                 });
}
