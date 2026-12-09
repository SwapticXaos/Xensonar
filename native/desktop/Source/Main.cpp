#include <JuceHeader.h>
#include "Log.h"
#include "BinaryData.h"
#include "IconWindow.h"
#include "AudioEngine.h"
#include "LocalServer.h"
#include "RackWindow.h"
#include "ShellComponent.h"
#include "LinuxIntegration.h"
#include "WebAudioOutput.h"
#include "WebViewDrawing.h"

class MainWindow : public IconWindow
{
public:
    MainWindow (AudioEngine& engine, RackWindow& rack, const juce::String& url)
        : IconWindow ("XenSonar", juce::Colours::black, allButtons)
    {
        // DESKTOP-WIN-01: no system title bar. The page's own header is the title bar: it is the drag zone and carries
        // minimise / fullscreen / close (window functions of ShellComponent); a thin border stays for resizing.
        setUsingNativeTitleBar (false);
        setTitleBarHeight (0);
        setContentOwned (new ShellComponent (engine, rack, url), false);
        setResizable (true, false);
        setResizeLimits (900, 600, 10000, 10000);
        const auto area = juce::Desktop::getInstance().getDisplays().getPrimaryDisplay()->userArea;
        centreWithSize (juce::jmin (1600, area.getWidth() - 40), juce::jmin (1000, area.getHeight() - 40));
        setVisible (true);
    }
    ~MainWindow() override
    {
        if (juce::Desktop::getInstance().getKioskModeComponent() == this)
            juce::Desktop::getInstance().setKioskModeComponent (nullptr, false);
    }
    void closeButtonPressed() override { juce::JUCEApplication::getInstance()->systemRequestedQuit(); }
};

class XenSonarApplication : public juce::JUCEApplication
{
public:
    const juce::String getApplicationName() override    { return JUCE_APPLICATION_NAME_STRING; }
    const juce::String getApplicationVersion() override { return JUCE_APPLICATION_VERSION_STRING; }
    bool moreThanOneInstanceAllowed() override          { return false; }   // one origin, one storage, one audio device

    void initialise (const juce::String&) override
    {
        xenLog ("start " + getApplicationVersion() + " on " + juce::SystemStats::getOperatingSystemName());
       #if JUCE_LINUX
        // Native pop-ups of the page (<select> lists) are drawn by GTK in the desktop's theme: a light theme put the app's
        // light-grey option text on white. The web view runs in a child process that inherits this; a theme the user
        // chose explicitly (GTK_THEME already set) is kept.
        setenv ("GTK_THEME", "Adwaita:dark", 0);
       #endif
        WebViewDrawing::apply();     // before any web view: GPU or CPU drawing (Linux, DESKTOP-GFX-01)
        WebAudioOutput::prepare();   // before any web view: its web process inherits the low-latency sink (Linux)
        engine = std::make_unique<AudioEngine>();
        xenLog ("audio engine ready");
        server = std::make_unique<LocalServer> ([] (const juce::String& path) -> std::optional<LocalServer::File>
        {
            if (path == "/index.html")  return LocalServer::File { BinaryData::index_html, BinaryData::index_htmlSize, "text/html; charset=utf-8" };
            if (path == "/favicon.ico") return LocalServer::File { BinaryData::favicon_ico, BinaryData::favicon_icoSize, "image/x-icon" };
            return std::nullopt;
        });
        if (! server->start())
        {
            juce::NativeMessageBox::showMessageBoxAsync (juce::MessageBoxIconType::WarningIcon, "XenSonar",
                juce::String (juce::CharPointer_UTF8 ("XenSonar could not open its local port (127.0.0.1:47613–47617). Another program uses them, or XenSonar is already running.")));
            quit();
            return;
        }
        rack = std::make_unique<RackWindow> (*engine);
        main = std::make_unique<MainWindow> (*engine, *rack, server->getRootUrl());
        // Linux portable folder: offer once to add XenSonar to the applications menu (no-op elsewhere)
        juce::Timer::callAfterDelay (2500, [this] { if (main != nullptr) LinuxIntegration::offerIfUseful (main.get()); });
        LinuxIntegration::markFilesWithIcon();   // Linux: the program file and its folder show XenSonar's icon
    }

    void shutdown() override
    {
        main = nullptr;
        rack = nullptr;
        server = nullptr;
        engine = nullptr;
    }

    void systemRequestedQuit() override { quit(); }
    void anotherInstanceStarted (const juce::String&) override { if (main) main->toFront (true); }

private:
    std::unique_ptr<AudioEngine> engine;
    std::unique_ptr<LocalServer> server;
    std::unique_ptr<RackWindow> rack;
    std::unique_ptr<MainWindow> main;
};

START_JUCE_APPLICATION (XenSonarApplication)
