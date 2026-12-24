#include "RackWindow.h"
#include "BinaryData.h"

namespace
{
const juce::Colour bg (0xff0d1418), panel (0xff15212a), accent (0xff31a3c4), text (0xffd6e6ee), dim (0xff7f97a3);

struct EditorWindow : IconWindow
{
    EditorWindow (const juce::String& name, juce::AudioProcessor& p, std::function<void()> onCloseCb = {})
        : IconWindow (name, bg, closeButton | minimiseButton), onClose (std::move (onCloseCb))
    {
        setUsingNativeTitleBar (true);
        juce::AudioProcessorEditor* ed = p.hasEditor() ? p.createEditorIfNeeded() : nullptr;
        if (ed == nullptr) ed = new juce::GenericAudioProcessorEditor (p);
        setContentOwned (ed, true);
        setResizable (ed->isResizable(), false);
        centreWithSize (getWidth(), getHeight());
        setVisible (true);
    }
    void closeButtonPressed() override
    {
        setVisible (false);
        if (isOnDesktop())
            removeFromDesktop();
        if (onClose) onClose();
    }
    std::function<void()> onClose;
};
}

class RackWindow::Content : public juce::Component, private juce::Timer
{
public:
    Content (RackWindow& w, AudioEngine& e) : window (w), engine (e)
    {
        for (auto* b : { &audioButton, &scanButton, &addInstrument, &addInsert })
        {
            addAndMakeVisible (*b);
            b->setColour (juce::TextButton::buttonColourId, panel);
            b->setColour (juce::TextButton::textColourOffId, text);
        }
        audioButton.onClick = [this] { window.showAudioSettings(); };
        scanButton.onClick = [this] { window.showPluginScanner(); };
        addInstrument.onClick = [this] { addMenu (AudioEngine::SlotKind::instrument); };
        addInsert.onClick = [this] { addMenu (AudioEngine::SlotKind::insert); };

        addAndMakeVisible (latency);
        latency.setRange (20, 300, 1);
        latency.setTextValueSuffix (" ms");
        latency.setValue (engine.getWebStreams().getTargetLatencyMs(), juce::dontSendNotification);
        latency.onValueChange = [this] { engine.getWebStreams().setTargetLatencyMs (latency.getValue()); };
        latency.onDragEnd = [this] { engine.saveState(); };
        addAndMakeVisible (latencyLabel);
        latencyLabel.setText ("Web instrument buffer", juce::dontSendNotification);
        latencyLabel.setColour (juce::Label::textColourId, dim);
        rebuildRows();
        setSize (560, 520);
    }

    void setStatusPolling (bool active)
    {
        if (active)
        {
            refreshStatus();
            startTimerHz (4);
        }
        else
        {
            stopTimer();
        }
    }

    void rebuildRows()
    {
        rows.clear();
        for (auto& s : engine.getSlots())
            rows.push_back (std::make_unique<Row> (*this, s));
        for (auto& r : rows) addAndMakeVisible (*r);
        resized();
        repaint();
    }

    void paint (juce::Graphics& g) override
    {
        g.fillAll (bg);
        g.setColour (text);
        g.setFont (juce::FontOptions (15.0f, juce::Font::bold));
        g.drawText (juce::String (juce::CharPointer_UTF8 ("XENSONAR · NATIVE RACK")), 16, 10, getWidth() - 32, 22, juce::Justification::left);
        g.setFont (juce::FontOptions (13.0f));
        g.setColour (dim);
        g.drawText (status, 16, 34, getWidth() - 32, 18, juce::Justification::left);
        g.setColour (accent);
        g.drawText ("INSTRUMENTS  (played by MIDI inputs and the web UI)", 16, instrumentsY, getWidth() - 32, 18, juce::Justification::left);
        g.drawText (juce::String (juce::CharPointer_UTF8 ("MASTER INSERTS  (web instrument + instruments ► … ► output)")), 16, insertsY, getWidth() - 32, 18, juce::Justification::left);
    }

    void resized() override
    {
        audioButton.setBounds (16, 58, 150, 26);
        scanButton.setBounds (174, 58, 150, 26);
        latencyLabel.setBounds (16, 90, 160, 22);
        latency.setBounds (176, 90, getWidth() - 192, 22);
        int y = 122;
        instrumentsY = y; y += 22;
        for (auto& r : rows) if (r->kind == AudioEngine::SlotKind::instrument) { r->setBounds (16, y, getWidth() - 32, 28); y += 32; }
        addInstrument.setBounds (16, y, 170, 26); y += 40;
        insertsY = y; y += 22;
        for (auto& r : rows) if (r->kind == AudioEngine::SlotKind::insert) { r->setBounds (16, y, getWidth() - 32, 28); y += 32; }
        addInsert.setBounds (16, y, 170, 26);
    }

private:
    struct Row : juce::Component
    {
        Row (Content& c, const AudioEngine::Slot& s) : owner (c), uid (s.uid), kind (s.kind), name (s.description.name + juce::String (juce::CharPointer_UTF8 ("  ·  ")) + s.description.pluginFormatName)
        {
            for (auto* b : { &edit, &bypass, &up, &down, &remove })
            {
                addAndMakeVisible (*b);
                b->setColour (juce::TextButton::buttonColourId, panel);
                b->setColour (juce::TextButton::textColourOffId, text);
                b->setColour (juce::TextButton::buttonOnColourId, juce::Colour (0xff7a4a1c));
            }
            bypass.setClickingTogglesState (true);
            bypass.setToggleState (s.bypassed, juce::dontSendNotification);
            edit.onClick = [this] { owner.window.openEditor (uid); };
            bypass.onClick = [this] { owner.engine.setBypassed (uid, bypass.getToggleState()); };
            up.onClick = [this] { owner.engine.moveSlot (uid, -1); };
            down.onClick = [this] { owner.engine.moveSlot (uid, 1); };
            remove.onClick = [this] { auto& e = owner.engine; const int id = uid; juce::MessageManager::callAsync ([&e, id] { e.removeSlot (id); }); };
        }
        void paint (juce::Graphics& g) override
        {
            g.setColour (panel);
            g.fillRoundedRectangle (getLocalBounds().toFloat(), 4.0f);
            g.setColour (text);
            g.setFont (juce::FontOptions (13.0f));
            g.drawText (name, 10, 0, getWidth() - 250, getHeight(), juce::Justification::centredLeft, true);
        }
        void resized() override
        {
            int x = getWidth() - 236;
            for (auto* b : { (juce::Button*) &edit, (juce::Button*) &bypass }) { b->setBounds (x, 2, 64, getHeight() - 4); x += 68; }
            for (auto* b : { &up, &down, &remove }) { b->setBounds (x, 2, 28, getHeight() - 4); x += 30; }
        }
        Content& owner;
        int uid;
        AudioEngine::SlotKind kind;
        juce::String name;
        juce::TextButton edit { "Editor" }, bypass { "Bypass" }, up { "^" }, down { "v" }, remove { "x" };
    };

    void addMenu (AudioEngine::SlotKind kind)
    {
        auto& list = engine.getKnownPlugins();
        juce::Array<juce::PluginDescription> types;
        for (auto& t : list.getTypes())
            if (t.isInstrument == (kind == AudioEngine::SlotKind::instrument))
                types.add (t);
        juce::PopupMenu menu;
        if (types.isEmpty())
        {
            menu.addItem (1, "No " + juce::String (kind == AudioEngine::SlotKind::instrument ? "instruments" : "effects") + juce::String (juce::CharPointer_UTF8 (" found: scan for plug-ins…")));
            menu.showMenuAsync ({}, [this] (int r) { if (r == 1) window.showPluginScanner(); });
            return;
        }
        juce::KnownPluginList::addToMenu (menu, types, juce::KnownPluginList::sortByManufacturer);
        menu.showMenuAsync ({}, [this, kind, types] (int r)
        {
            const int index = juce::KnownPluginList::getIndexChosenByMenu (types, r);
            if (index < 0) return;
            status = "Loading " + types[index].name + juce::String (juce::CharPointer_UTF8 ("…"));
            repaint();
            engine.addPlugin (kind, types[index], [this] (juce::String error) { status = error.isEmpty() ? juce::String ("Loaded.") : "Error: " + error; repaint(); });
        });
    }

    void refreshStatus()
    {
        auto d = engine.describe (false);
        juce::String s;
        if (d["device"].toString().isEmpty()) s = juce::String (juce::CharPointer_UTF8 ("No audio device — open Audio settings."));
        else s << d["deviceType"].toString() << juce::String (juce::CharPointer_UTF8 (" · ")) << d["device"].toString() << juce::String (juce::CharPointer_UTF8 (" · ")) << (int) (double) d["sampleRate"] << juce::String (juce::CharPointer_UTF8 (" Hz · "))
               << (int) d["bufferSize"] << juce::String (juce::CharPointer_UTF8 (" samples · output ≈ ")) << juce::String ((double) d["outputLatencyMs"], 1) << " ms";
        if (s != status && ! status.startsWith ("Loading") && ! status.startsWith ("Error")) { status = s; repaint(); }
    }

    void timerCallback() override
    {
        if (! window.isVisible())
        {
            stopTimer();
            return;
        }
        refreshStatus();
    }

    RackWindow& window;
    AudioEngine& engine;
    juce::TextButton audioButton { "Audio settings..." }, scanButton { "Scan plug-ins..." }, addInstrument { "+ Add instrument" }, addInsert { "+ Add effect" };
    juce::Slider latency { juce::Slider::LinearHorizontal, juce::Slider::TextBoxRight };
    juce::Label latencyLabel;
    std::vector<std::unique_ptr<Row>> rows;
    juce::String status;
    int instrumentsY = 0, insertsY = 0;
};

RackWindow::RackWindow (AudioEngine& e)
    : IconWindow (juce::String (juce::CharPointer_UTF8 ("XenSonar · Native Rack")), bg, closeButton | minimiseButton, false), engine (e)
{
    setUsingNativeTitleBar (true);
    setIcon (icon());
    auto* content = new Content (*this, engine);
    setContentOwned (content, true);
    setResizable (true, false);
    centreWithSize (getWidth(), getHeight());
    juce::Component::SafePointer<RackWindow> safeWin (this);
    juce::Component::SafePointer<Content> safeContent (content);
    engine.onRackChanged = [prev = engine.onRackChanged, safeWin, safeContent]
    {
        if (prev) prev();
        if (auto* c = safeContent.getComponent()) c->rebuildRows();
        if (auto* w = safeWin.getComponent()) w->closeEditorsOfMissingSlots();
    };
}

void RackWindow::present()
{
    if (! isOnDesktop())
        addToDesktop (getDesktopWindowStyleFlags());
    if (isMinimised())
        setMinimised (false);
    setVisible (true);
    toFront (true);
}

void RackWindow::closeButtonPressed()
{
    setVisible (false);
    if (isOnDesktop())
        removeFromDesktop();
}

void RackWindow::visibilityChanged()
{
    IconWindow::visibilityChanged();
    if (auto* c = dynamic_cast<Content*> (getContentComponent()))
        c->setStatusPolling (isVisible());
}

void RackWindow::closeEditorsOfMissingSlots()
{
    for (auto it = editors.begin(); it != editors.end();)
        if (engine.getProcessor (it->first) == nullptr) it = editors.erase (it); else ++it;
}

void RackWindow::openEditor (int uid)
{
    if (auto it = editors.find (uid); it != editors.end())
    {
        if (! it->second->isOnDesktop())
            it->second->addToDesktop (it->second->getDesktopWindowStyleFlags());
        it->second->setVisible (true);
        it->second->toFront (true);
        return;
    }
    if (auto* p = engine.getProcessor (uid))
        editors[uid] = std::make_unique<EditorWindow> (p->getName(), *p);
}

void RackWindow::openWaveEditor (const juce::String& stageKey)
{
    if (auto it = waveEditors.find (stageKey); it != waveEditors.end())
    {
        if (engine.getWavePluginProcessor (stageKey) != nullptr)
        {
            if (! it->second->isOnDesktop())
                it->second->addToDesktop (it->second->getDesktopWindowStyleFlags());
            it->second->setVisible (true);
            it->second->toFront (true);
            return;
        }
        waveEditors.erase (it);
    }
    if (auto* p = engine.getWavePluginProcessor (stageKey))
    {
        waveEditors[stageKey] = std::make_unique<EditorWindow> (
            engine.getWavePluginTitle (stageKey), *p,
            [this, stageKey] { engine.notifyWavePluginWindowClosed (stageKey); });
    }
}

void RackWindow::closeWaveEditor (const juce::String& stageKey)
{
    if (stageKey.isEmpty() || stageKey == "*")
    {
        waveEditors.clear();
        return;
    }
    waveEditors.erase (stageKey);
}

void RackWindow::showAudioSettings()
{
    engine.ensureAudioDeviceOpen();
    auto* selector = new juce::AudioDeviceSelectorComponent (engine.getDeviceManager(), 0, 2, 2, 2, true, false, true, false);
    selector->setSize (520, 440);
    juce::DialogWindow::LaunchOptions o;
    o.content.setOwned (selector);
    o.dialogTitle = juce::String (juce::CharPointer_UTF8 ("XenSonar · Audio settings"));
    o.dialogBackgroundColour = bg;
    o.useNativeTitleBar = true;
    o.resizable = true;
    o.launchAsync();
}

void RackWindow::showPluginScanner()
{
    if (scannerWindow == nullptr)
    {
        struct ScannerWindow : IconWindow
        {
            ScannerWindow (AudioEngine& e) : IconWindow (juce::String (juce::CharPointer_UTF8 ("XenSonar · Plug-ins")), bg, closeButton, false)
            {
                setUsingNativeTitleBar (true);
                auto* list = new juce::PluginListComponent (e.getFormatManager(), e.getKnownPlugins(), e.getDeadMansPedalFile(), &e.getSettings(), true);
                list->setSize (640, 480);
                setContentOwned (list, true);
                setResizable (true, false);
                centreWithSize (getWidth(), getHeight());
            }
            void closeButtonPressed() override
            {
                setVisible (false);
                if (isOnDesktop())
                    removeFromDesktop();
            }
        };
        scannerWindow = std::make_unique<ScannerWindow> (engine);
    }
    if (! scannerWindow->isOnDesktop())
        scannerWindow->addToDesktop (scannerWindow->getDesktopWindowStyleFlags());
    scannerWindow->setVisible (true);
    scannerWindow->toFront (true);
}
