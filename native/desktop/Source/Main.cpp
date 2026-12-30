#include <JuceHeader.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <iostream>
#include <map>
#include <mutex>
#include <set>
#include <thread>
#include <vector>
#if JUCE_WINDOWS
 #ifndef NOMINMAX
  #define NOMINMAX
 #endif
 #include <windows.h>
#else
 #include <poll.h>
 #include <unistd.h>
#endif
#include "Log.h"
#include "BinaryData.h"
#if JUCE_WEB_BROWSER
#include "IconWindow.h"
#endif
#include "AudioEngine.h"
#include "LocalServer.h"
#include "RackWindow.h"
#if JUCE_WEB_BROWSER
#include "ShellComponent.h"
#include "LinuxIntegration.h"
#include "WebAudioOutput.h"
#include "WebViewDrawing.h"
#include "LinuxWindowState.h"
#endif
#include "MacOSActivity.h"
#include "xg_stretch.h"
#include "xg_morph.h"
#include "xg_extract.h"
#include "xg_timbre.h"
#include "xg_spectrogram.h"
#include "SpectrogramJobRegistry.h"

#if JUCE_WEB_BROWSER
class MainWindow : public IconWindow, private juce::Timer
{
public:
    static constexpr juce::uint32 kShellBgArgb = 0xff050608u;

    MainWindow (AudioEngine& engineRef, RackWindow& rack, const juce::String& url, const juce::String& serverToken, const juce::String& windowTitle)
        : IconWindow (windowTitle, juce::Colour (kShellBgArgb), allButtons), engine (engineRef)
    {
        // DESKTOP-WIN-01: no system title bar. The page's own header is the title bar: it is the drag zone and carries
        // minimise / fullscreen / close. A 6 px border stays outside the native WebView child so all 4 edges + corners
        // remain unobstructed and resizable on Linux X11 / Wayland (XWayland).
        setUsingNativeTitleBar (false);
        setTitleBarHeight (0);
        setOpaque (true);

        ShellComponent::WindowHost host;
        host.setFullscreen = [this] (bool want) { setFullscreenMode (want); };
        host.isFullscreen = [this] { return isFullscreenMode(); };
        host.getWindowBounds = [this] { return getBounds(); };
        host.isActive = [this] { return isActiveWindow(); };

        auto* content = new ShellComponent (engine, rack, url, serverToken, std::move (host));
        shell = content;
        setContentOwned (content, false);
        setResizable (true, false);
        setResizeLimits (900, 600, 10000, 10000);

        normalBounds = loadSavedBounds();
        setBounds (normalBounds);
        setVisible (true);
        configureSmoothNativeSurface();
    }

    ~MainWindow() override
    {
        stopTimer();
        saveWindowBounds();
        if (juce::Desktop::getInstance().getKioskModeComponent() == this)
            juce::Desktop::getInstance().setKioskModeComponent (nullptr, false);
    }

    ShellComponent* getShell() const noexcept { return shell.getComponent(); }

    void parentHierarchyChanged() override
    {
        IconWindow::parentHierarchyChanged();
        configureSmoothNativeSurface();
    }

    void activeWindowStatusChanged() override
    {
        IconWindow::activeWindowStatusChanged();
        repaint();
        notifyShellWindowState();
    }

    juce::BorderSize<int> getBorderThickness() const override
    {
        // 0 px in fullscreen (edge-to-edge), 6 px when windowed so JUCE's ResizableBorderComponent
        // sits cleanly outside the Linux X11 WebKitGTK child window and stays easy to grab.
        return fullscreenActive ? juce::BorderSize<int> (0) : juce::BorderSize<int> (6);
    }

    void paint (juce::Graphics& g) override
    {
        g.fillAll (juce::Colour (kShellBgArgb));
        if (! fullscreenActive)
        {
            const auto b = getLocalBounds();
            const bool active = isActiveWindow();
            // Subtle inner rail framing the WebView + crisp focus-reactive outer hairline
            g.setColour (juce::Colour (0xff101720));
            g.drawRect (b.reduced (5), 1);
            g.setColour (juce::Colour (active ? 0xff32465a : 0xff1c2530));
            g.drawRect (b, 1);

            // Refined bottom corner resize-grip ticks inside the 6 px frame margin
            g.setColour (juce::Colour (active ? 0xff496680 : 0xff273443));
            const int r = b.getRight();
            const int bt = b.getBottom();
            g.fillRect (r - 12, bt - 3, 9, 1);
            g.fillRect (r - 3, bt - 12, 1, 9);
            g.fillRect (3, bt - 3, 9, 1);
            g.fillRect (2, bt - 12, 1, 9);
        }
    }

    void moved() override
    {
        IconWindow::moved();
        captureNormalBoundsIfWindowed();
        scheduleWindowBoundsSettle();
    }

    void resized() override
    {
        IconWindow::resized();
        captureNormalBoundsIfWindowed();
        scheduleWindowBoundsSettle();
    }

    bool isFullscreenMode() const
    {
        if (fullscreenActive || juce::Desktop::getInstance().getKioskModeComponent() == this)
            return true;
        if (auto* peer = getPeer())
            return LinuxWindowState::isFullscreen (peer->getNativeHandle());
        return false;
    }

    void setFullscreenMode (bool wantFullscreen)
    {
        if (wantFullscreen)
        {
            captureNormalBoundsIfWindowed();
            transitioningFullscreen = true;
            fullscreenActive = true;
            juce::Desktop::getInstance().setKioskModeComponent (this, false);
            if (auto* peer = getPeer())
                LinuxWindowState::setFullscreen (peer->getNativeHandle(), true);
            resized();
            repaint();
            transitioningFullscreen = false;
            notifyShellWindowState();
            return;
        }

        // DESKTOP-WIN-03: leaving fullscreen on Linux X11 / GNOME Mutter / KWin / XWayland.
        // JUCE 9's XWindowSystem::setBounds() clears peer->fullScreen before checking whether to remove
        // _NET_WM_STATE_FULLSCREEN, so the EWMH remove message is never sent and Mutter ignores XMoveResizeWindow.
        // Send _NET_WM_STATE REMOVE directly via X11 and verify/force actual X11 geometry after the WM settles.
        const auto restore = sanitizeWindowedBounds (normalBounds);
        normalBounds = restore;
        transitioningFullscreen = true;
        fullscreenActive = false;

        auto& desk = juce::Desktop::getInstance();
        if (desk.getKioskModeComponent() == this)
            desk.setKioskModeComponent (nullptr, false);
        if (isFullScreen())
            setFullScreen (false);
        if (isMinimised())
            setMinimised (false);

       #if JUCE_LINUX
        setResizable (true, false);
       #else
        if (! isResizable())
            setResizable (true, false);
       #endif
        setResizeLimits (900, 600, 10000, 10000);
        if (auto* peer = getPeer())
            LinuxWindowState::setFullscreen (peer->getNativeHandle(), false);
        setBounds (restore);
        applyNativeWindowedBounds (restore, false);
        configureSmoothNativeSurface();
        resized();
        repaint();
        toFront (true);
        transitioningFullscreen = false;
        notifyShellWindowState();

       #if JUCE_LINUX
        // Re-assert _NET_WM_STATE removal & server-side X11 geometry after the WM finishes un-fullscreening.
        // Scoped to Linux X11/EWMH so macOS AppKit/WKWebView never experiences delayed setResizable/NSWindow churn.
        juce::Component::SafePointer<MainWindow> self (this);
        for (const int delayMs : { 60, 180, 360 })
        {
            juce::Timer::callAfterDelay (delayMs, [self, restore]
            {
                if (self == nullptr || self->fullscreenActive) return;
                auto& d = juce::Desktop::getInstance();
                if (d.getKioskModeComponent() == self.getComponent())
                    d.setKioskModeComponent (nullptr, false);
                if (self->isFullScreen())
                    self->setFullScreen (false);
                self->setResizable (true, false);
                self->setResizeLimits (900, 600, 10000, 10000);
                self->applyNativeWindowedBounds (restore, true);
                if (self->getBounds() != restore)
                    self->setBounds (restore);
                self->resized();
                self->repaint();
                self->notifyShellWindowState();
            });
        }
       #endif
    }

    void closeButtonPressed() override { juce::JUCEApplication::getInstance()->systemRequestedQuit(); }

private:
    void timerCallback() override
    {
        stopTimer();
        saveWindowBounds();
        notifyShellWindowState();
    }

    void scheduleWindowBoundsSettle()
    {
        if (! transitioningFullscreen && isVisible())
            startTimer (450);
    }

    void configureSmoothNativeSurface()
    {
        if (auto* peer = getPeer())
        {
            if (auto* handle = peer->getNativeHandle())
                LinuxWindowState::configureSmoothResize (handle, kShellBgArgb & 0x00ffffffu);
        }
    }

    static juce::Rectangle<int> getDisplayAreaFor (juce::Point<int> pt, bool total)
    {
        const auto& displays = juce::Desktop::getInstance().getDisplays();
        if (const auto* d = displays.getDisplayForPoint (pt))
            return total ? d->totalArea : d->userArea;
        if (const auto* p = displays.getPrimaryDisplay())
            return total ? p->totalArea : p->userArea;
        return { 0, 0, 1280, 800 };
    }

    static bool isCoveringFullDisplay (const juce::Rectangle<int>& b)
    {
        const auto total = getDisplayAreaFor (b.getCentre(), true);
        return b.getWidth() >= total.getWidth() - 16 && b.getHeight() >= total.getHeight() - 16;
    }

    static juce::Rectangle<int> computeDefaultBounds()
    {
        const auto area = getDisplayAreaFor ({ 0, 0 }, false);
        const int maxW = juce::jmax (640, area.getWidth() - 60);
        const int maxH = juce::jmax (480, area.getHeight() - 60);
        const int w = juce::jmin (1560, maxW);
        const int h = juce::jmin (960, maxH);
        return juce::Rectangle<int> (w, h).withCentre (area.getCentre());
    }

    static juce::Rectangle<int> sanitizeWindowedBounds (juce::Rectangle<int> b)
    {
        if (b.isEmpty() || b.getWidth() < 400 || b.getHeight() < 300)
            return computeDefaultBounds();
        const auto area = getDisplayAreaFor (b.getCentre(), false);
        const int maxW = juce::jmax (640, area.getWidth() - 40);
        const int maxH = juce::jmax (480, area.getHeight() - 40);
        const int minW = juce::jmin (900, maxW);
        const int minH = juce::jmin (600, maxH);
        int w = juce::jlimit (minW, maxW, b.getWidth());
        int h = juce::jlimit (minH, maxH, b.getHeight());
        if (isCoveringFullDisplay ({ b.getX(), b.getY(), w, h }))
        {
            w = juce::jmin (w, maxW);
            h = juce::jmin (h, maxH);
        }
        const auto safeArea = area.reduced (12);
        int x = juce::jlimit (safeArea.getX(), juce::jmax (safeArea.getX(), safeArea.getRight() - w), b.getX());
        int y = juce::jlimit (safeArea.getY(), juce::jmax (safeArea.getY(), safeArea.getBottom() - h), b.getY());
        return { x, y, w, h };
    }

    juce::Rectangle<int> loadSavedBounds() const
    {
        auto& s = engine.getSettings();
        const int w = s.getIntValue ("windowW", 0);
        const int h = s.getIntValue ("windowH", 0);
        if (w >= 640 && h >= 480)
        {
            const int x = s.getIntValue ("windowX", 40);
            const int y = s.getIntValue ("windowY", 40);
            return sanitizeWindowedBounds ({ x, y, w, h });
        }
        return computeDefaultBounds();
    }

    void applyNativeWindowedBounds (const juce::Rectangle<int>& logicalRestore, bool onlyIfStale)
    {
        auto* peer = getPeer();
        if (peer == nullptr)
            return;
        auto* handle = peer->getNativeHandle();
        if (handle == nullptr)
            return;
        if (LinuxWindowState::isFullscreen (handle))
            LinuxWindowState::setFullscreen (handle, false);

        const float scale = static_cast<float> (peer->getPlatformScaleFactor());
        const auto phys = (logicalRestore.toFloat() * scale).toNearestInt();
        if (onlyIfStale)
        {
            int ax = 0, ay = 0, aw = 0, ah = 0;
            if (LinuxWindowState::getActualBounds (handle, ax, ay, aw, ah))
            {
                const bool matches = std::abs (aw - phys.getWidth()) <= 4
                                  && std::abs (ah - phys.getHeight()) <= 4
                                  && std::abs (ax - phys.getX()) <= 8
                                  && std::abs (ay - phys.getY()) <= 8;
                if (matches)
                    return;
            }
        }
        LinuxWindowState::forceMoveResize (handle, phys.getX(), phys.getY(), phys.getWidth(), phys.getHeight());
    }

    void captureNormalBoundsIfWindowed()
    {
        // Fast local-state check ONLY: never perform X11 round-trips inside live moved()/resized() callbacks!
        if (fullscreenActive || transitioningFullscreen || isMinimised() || ! isVisible() || isFullScreen())
            return;
        if (juce::Desktop::getInstance().getKioskModeComponent() == this)
            return;
        const auto b = getBounds();
        if (b.getWidth() >= 640 && b.getHeight() >= 480 && ! isCoveringFullDisplay (b))
            normalBounds = b;
    }

    void saveWindowBounds()
    {
        captureNormalBoundsIfWindowed();
        if (normalBounds.getWidth() >= 640 && normalBounds.getHeight() >= 480)
        {
            auto& s = engine.getSettings();
            s.setValue ("windowX", normalBounds.getX());
            s.setValue ("windowY", normalBounds.getY());
            s.setValue ("windowW", normalBounds.getWidth());
            s.setValue ("windowH", normalBounds.getHeight());
            s.saveIfNeeded();
        }
    }

    void notifyShellWindowState()
    {
        if (shell != nullptr)
            shell->notifyWindowState();
    }

    AudioEngine& engine;
    juce::Component::SafePointer<ShellComponent> shell;
    juce::Rectangle<int> normalBounds;
    bool fullscreenActive = false;
    bool transitioningFullscreen = false;
};
#endif

static juce::StringPairArray parseQuery (const juce::String& query)
{
    juce::StringPairArray out;
    for (const auto& part : juce::StringArray::fromTokens (query, "&", {}))
    {
        if (part.isEmpty()) continue;
        const int eq = part.indexOfChar ('=');
        if (eq > 0)
            out.set (juce::URL::removeEscapeChars (part.substring (0, eq)),
                     juce::URL::removeEscapeChars (part.substring (eq + 1)));
    }
    return out;
}

/* Headless C++ studio engine bridge for the Chromium/Electron desktop shell (--engine-only).
   Runs AudioEngine (VST3/LV2/AU host, native MIDI, JACK/ALSA/CoreAudio/WASAPI), RackWindow (native plugin editor
   windows on demand), and LocalServer (C++20 multi-core DSP, libFLAC, /__xen_rpc, binary /__xen_pcm) without ever
   instantiating WebKitGTK. Pushes real-time rack/MIDI/plugin events to stdout as single-line JSON for Electron. */
class EngineSidecarBridge : private juce::MidiInputCallback, private juce::Timer
{
public:
    EngineSidecarBridge (AudioEngine& e, RackWindow& r) : engine (e), rack (r)
    {
        refreshMidiDevices (false);
        startTimer (1500);

        engine.onRackChanged = [prev = engine.onRackChanged, this]
        {
            if (prev) prev();
            emitEvent ("xenRack", engine.describe (false));
        };
        engine.onWavePluginChanged = [this] (const juce::var& payload)
        {
            emitEvent ("xenWavePluginChanged", payload);
        };
    }

    ~EngineSidecarBridge() override
    {
        stopTimer();
        stopParentWatch();
        engine.onRackChanged = nullptr;
        engine.onWavePluginChanged = nullptr;
        for (const auto& id : openMidiInputs)
            engine.getDeviceManager().removeMidiInputDeviceCallback (id, this);
        openMidiInputs.clear();
        midiOutputs.clear();
    }

    void emitLine (const char* prefix, const juce::String& json)
    {
        const std::lock_guard<std::mutex> lock (stdoutMutex);
        std::cout << prefix << json.toStdString() << '\n' << std::flush;
    }

    void emitEvent (const juce::String& eventName, const juce::var& payload)
    {
        auto* o = new juce::DynamicObject();
        o->setProperty ("event", eventName);
        o->setProperty ("payload", payload);
        emitLine ("XEN-ENGINE-EVENT ", juce::JSON::toString (juce::var (o), true));
    }

    void startParentWatch()
    {
        watchStop.store (false, std::memory_order_release);
        watchThread = std::thread ([this]
        {
           #if ! JUCE_WINDOWS
            while (! watchStop.load (std::memory_order_acquire))
            {
                struct pollfd pfd {};
                pfd.fd = STDIN_FILENO;
                pfd.events = POLLIN;
                const int rc = ::poll (&pfd, 1, 100);
                if (rc > 0)
                {
                    if ((pfd.revents & (POLLHUP | POLLERR | POLLNVAL)) != 0)
                        break;
                    if ((pfd.revents & POLLIN) != 0)
                    {
                        char buf[64];
                        const ssize_t n = ::read (STDIN_FILENO, buf, sizeof (buf));
                        if (n <= 0)
                            break;
                    }
                }
            }
           #else
            HANDLE hIn = ::GetStdHandle (STD_INPUT_HANDLE);
            if (hIn == nullptr || hIn == INVALID_HANDLE_VALUE)
                return;
            while (! watchStop.load (std::memory_order_acquire))
            {
                DWORD avail = 0;
                if (! ::PeekNamedPipe (hIn, nullptr, 0, nullptr, &avail, nullptr))
                {
                    const DWORD err = ::GetLastError();
                    if (err == ERROR_BROKEN_PIPE || err == ERROR_PIPE_NOT_CONNECTED || err == ERROR_INVALID_HANDLE)
                        break;
                    // Not a pipe (e.g. console/NUL in manual dev launch): exit watchdog quietly.
                    return;
                }
                if (avail > 0)
                {
                    char buf[64];
                    DWORD readBytes = 0;
                    if (! ::ReadFile (hIn, buf, (DWORD) sizeof (buf), &readBytes, nullptr) || readBytes == 0)
                        break;
                }
                else
                {
                    ::Sleep (100);
                }
            }
           #endif
            if (! watchStop.load (std::memory_order_acquire))
            {
                juce::MessageManager::callAsync ([]
                {
                    if (auto* app = juce::JUCEApplication::getInstance())
                        app->systemRequestedQuit();
                });
            }
        });
    }

    void stopParentWatch()
    {
        watchStop.store (true, std::memory_order_release);
        if (watchThread.joinable())
            watchThread.join();
    }

    // Lock-free / zero-MessageManager-hop realtime fast path for HTTP worker threads.
    // Handles xenRackMidi, xenRackMpe, and xenMidiSend(xen-native-rack) directly in <5us
    // without waiting on the GTK/OS UI message loop.
    bool tryDispatchRealtimeRpc (const juce::String& name, const juce::Array<juce::var>& a, juce::var& outResult)
    {
        static const juce::String nativeRackPortId = "xen-native-rack";

        if (name == "xenRackMidi")
        {
            if (a.size() >= 2)
                engine.sendMidi (a[0].toString(), (int) a[1], a.size() > 2 ? (int) a[2] : 0, a.size() > 3 ? (int) a[3] : 0);
            outResult = true;
            return true;
        }
        if (name == "xenRackMpe")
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
            outResult = true;
            return true;
        }
        if (name == "xenMidiSend" && a.size() >= 2 && a[1].isArray() && a[0].toString() == nativeRackPortId)
        {
            juce::MemoryBlock data;
            for (auto& b : *a[1].getArray())
            {
                const auto v = (juce::uint8) juce::jlimit (0, 255, (int) b);
                data.append (&v, 1);
            }
            const auto* raw = static_cast<const juce::uint8*> (data.getData());
            for (int pos = 0; pos < (int) data.getSize();)
            {
                int used = 0;
                juce::MidiMessage m (raw + pos, (int) data.getSize() - pos, used, 0);
                if (used <= 0) break;
                pos += used;
                engine.sendRawMidi (m);
            }
            outResult = true;
            return true;
        }
        return false;
    }

    void dispatchRpc (const juce::String& name, const juce::Array<juce::var>& a, std::function<void (juce::var)> done)
    {
        static const juce::String nativeRackPortId = "xen-native-rack";
        juce::var rtResult;
        if (tryDispatchRealtimeRpc (name, a, rtResult))
        {
            done (std::move (rtResult));
            return;
        }

        if (name == "xenDesktopInfo")
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("app", webAppVersionOverride.isNotEmpty() ? webAppVersionOverride : juce::String (JUCE_APPLICATION_VERSION_STRING));
           #ifdef XEN_BUILD_ID
            o->setProperty ("build", webBuildIdOverride.isNotEmpty() ? webBuildIdOverride : juce::String (XEN_BUILD_ID));
           #else
            o->setProperty ("build", webBuildIdOverride.isNotEmpty() ? webBuildIdOverride : juce::String (JUCE_APPLICATION_VERSION_STRING));
           #endif
            o->setProperty ("web", XEN_WEB_VERSION);
            o->setProperty ("os", juce::SystemStats::getOperatingSystemName());
            o->setProperty ("shell", "chromium-electron");
            o->setProperty ("engine", engine.describe (false));
            done (juce::var (o));
            return;
        }
        if (name == "xenNativeBuffer")
        {
            done (engine.setNativeBufferSize (a.isEmpty() ? 0 : (int) a[0]));
            return;
        }
        if (name == "xenAudioBackends")
        {
            const auto want = a.size() > 0 ? a[0].toString().trim() : juce::String();
            done (want.isNotEmpty() ? engine.setAudioBackend (want) : engine.describeBackends());
            return;
        }
        if (name == "xenInputMonitor")
        {
            done (a.size() > 0 ? engine.setInputMonitor ((bool) a[0]) : engine.describeBackends());
            return;
        }
        if (name == "xenWebAudio")
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("available", false);
            o->setProperty ("bufferMs", 0);
            o->setProperty ("savedMs", 0);
            o->setProperty ("confirmedSink", false);
            o->setProperty ("steps", juce::Array<juce::var>());
            done (juce::var (o));
            return;
        }
        if (name == "xenDrawing")
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("available", false);
            o->setProperty ("saved", "gpu");
            o->setProperty ("gpu", true);
            o->setProperty ("renderNode", true);
            o->setProperty ("renderer", "chromium");
            done (juce::var (o));
            return;
        }
        if (name == "xenOpenRack")      { rack.present(); done (true); return; }
        if (name == "xenAudioSettings") { rack.showAudioSettings(); done (true); return; }
        if (name == "xenScanPlugins")   { rack.showPluginScanner(); done (true); return; }
        if (name == "xenOpenExternal")
        {
            const auto url = a.size() > 0 ? a[0].toString().trim() : juce::String();
            done ((url.startsWithIgnoreCase ("https://") || url.startsWithIgnoreCase ("http://"))
                  ? juce::URL (url).launchInDefaultBrowser() : false);
            return;
        }
        if (name == "xenMidiPorts")
        {
            done (refreshMidiDevices (false));
            return;
        }
        if (name == "xenMidiSend")
        {
            if (a.size() >= 2 && a[1].isArray())
            {
                const auto id = a[0].toString();
                juce::MemoryBlock data;
                for (auto& b : *a[1].getArray())
                {
                    const auto v = (juce::uint8) juce::jlimit (0, 255, (int) b);
                    data.append (&v, 1);
                }
                const auto* raw = static_cast<const juce::uint8*> (data.getData());
                for (int pos = 0; pos < (int) data.getSize();)
                {
                    int used = 0;
                    juce::MidiMessage m (raw + pos, (int) data.getSize() - pos, used, 0);
                    if (used <= 0) break;
                    pos += used;
                    if (id == nativeRackPortId) engine.sendRawMidi (m);
                    else
                    {
                        auto& out = midiOutputs[id];
                        if (out == nullptr) out = juce::MidiOutput::openDevice (id);
                        if (out != nullptr) out->sendMessageNow (m);
                    }
                }
            }
            done (true);
            return;
        }
        if (name == "xenRackState")  { done (engine.describe()); return; }
        if (name == "xenPluginList") { done (engine.describePlugins()); return; }
        if (name == "xenPluginScan")
        {
            const auto fmt = a.isEmpty() ? juce::String ("VST3") : a[0].toString();
            engine.scanFormat (fmt, [done] (int found) { done (found); });
            return;
        }
        if (name == "xenRackAdd")
        {
            if (a.size() < 2) { done ("kind and plug-in id required"); return; }
            engine.addPluginById (a[0].toString() == "instrument" ? AudioEngine::SlotKind::instrument : AudioEngine::SlotKind::insert,
                                  a[1].toString(), [done] (juce::String error) { done (error); });
            return;
        }
        if (name == "xenRackRemove") { if (! a.isEmpty()) engine.removeSlot ((int) a[0]); done (true); return; }
        if (name == "xenRackBypass") { if (a.size() >= 2) engine.setBypassed ((int) a[0], (bool) a[1]); done (true); return; }
        if (name == "xenRackMove")   { if (a.size() >= 2) engine.moveSlot ((int) a[0], (int) a[1]); done (true); return; }
        if (name == "xenRackEditor") { if (! a.isEmpty()) rack.openEditor ((int) a[0]); done (true); return; }
        if (name == "xenWavePluginOpen")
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
            return;
        }
        if (name == "xenWavePluginState")
        {
            done (engine.getWavePluginSessionState (a.size() > 0 ? a[0].toString() : juce::String()));
            return;
        }
        if (name == "xenWavePluginClose")
        {
            const auto stageKey = a.size() > 0 ? a[0].toString() : juce::String ("*");
            rack.closeWaveEditor (stageKey);
            engine.closeWavePluginSession (stageKey);
            done (true);
            return;
        }
        if (name == "xenWebLatency")
        {
            if (! a.isEmpty()) { engine.getWebStreams().setTargetLatencyMs ((double) a[0]); engine.saveState(); }
            done (engine.getWebStreams().getTargetLatencyMs());
            return;
        }
        done (juce::var());
    }

    void setWebBuildIdOverride (const juce::String& buildId) { webBuildIdOverride = buildId; }
    void setWebVersionOverride (const juce::String& appVersion) { webAppVersionOverride = appVersion; }

private:
    void handleIncomingMidiMessage (juce::MidiInput* source, const juce::MidiMessage& m) override
    {
        const auto id = source != nullptr ? source->getIdentifier() : juce::String();
        juce::Array<juce::var> data;
        for (int i = 0; i < m.getRawDataSize(); ++i) data.add ((int) m.getRawData()[i]);
        auto* o = new juce::DynamicObject();
        o->setProperty ("id", id);
        o->setProperty ("data", data);
        emitEvent ("xenMidiIn", juce::var (o));
    }

    void timerCallback() override
    {
        refreshMidiDevices (true);
    }

    juce::var refreshMidiDevices (bool notifyIfChanged)
    {
        static const juce::String nativeRackPortId = "xen-native-rack";
        const auto availInputs = juce::MidiInput::getAvailableDevices();
        const auto availOutputs = juce::MidiOutput::getAvailableDevices();

        std::set<juce::String> currentInputIds;
        juce::Array<juce::var> ins, outs;
        juce::String sig;

        auto port = [] (const juce::String& id, const juce::String& label)
        {
            auto* o = new juce::DynamicObject();
            o->setProperty ("id", id);
            o->setProperty ("name", label);
            return juce::var (o);
        };

        for (const auto& d : availInputs)
        {
            currentInputIds.insert (d.identifier);
            ins.add (port (d.identifier, d.name));
            sig << "I:" << d.identifier << "|" << d.name << ";";
            if (openMidiInputs.find (d.identifier) == openMidiInputs.end())
            {
                engine.getDeviceManager().addMidiInputDeviceCallback (d.identifier, this);
                openMidiInputs.insert (d.identifier);
            }
        }
        for (auto it = openMidiInputs.begin(); it != openMidiInputs.end();)
        {
            if (currentInputIds.find (*it) == currentInputIds.end())
            {
                engine.getDeviceManager().removeMidiInputDeviceCallback (*it, this);
                it = openMidiInputs.erase (it);
            }
            else
            {
                ++it;
            }
        }

        std::set<juce::String> currentOutputIds;
        outs.add (port (nativeRackPortId, "XenSonar Native Rack"));
        for (const auto& d : availOutputs)
        {
            currentOutputIds.insert (d.identifier);
            outs.add (port (d.identifier, d.name));
            sig << "O:" << d.identifier << "|" << d.name << ";";
        }
        for (auto it = midiOutputs.begin(); it != midiOutputs.end();)
        {
            if (currentOutputIds.find (it->first) == currentOutputIds.end())
                it = midiOutputs.erase (it);
            else
                ++it;
        }

        auto* o = new juce::DynamicObject();
        o->setProperty ("inputs", ins);
        o->setProperty ("outputs", outs);
        juce::var payload (o);

        if (sig != lastMidiPortSignature)
        {
            const bool hadBaseline = midiSignatureInitialized;
            lastMidiPortSignature = sig;
            midiSignatureInitialized = true;
            if (notifyIfChanged && hadBaseline)
                emitEvent ("xenMidiPortsChanged", payload);
        }
        return payload;
    }

    AudioEngine& engine;
    RackWindow& rack;
    juce::String webBuildIdOverride;
    juce::String webAppVersionOverride;
    std::mutex stdoutMutex;
    std::set<juce::String> openMidiInputs;
    std::map<juce::String, std::unique_ptr<juce::MidiOutput>> midiOutputs;
    juce::String lastMidiPortSignature;
    bool midiSignatureInitialized = false;
    std::atomic<bool> watchStop { false };
    std::thread watchThread;
};

class XenSonarApplication : public juce::JUCEApplication
{
public:
    const juce::String getApplicationName() override    { return JUCE_APPLICATION_NAME_STRING; }
    const juce::String getApplicationVersion() override { return JUCE_APPLICATION_VERSION_STRING; }
    bool moreThanOneInstanceAllowed() override          { return false; }   // one origin, one storage, one audio device

    void initialise (const juce::String& commandLine) override
    {
       #if JUCE_WEB_BROWSER
        engineOnly = commandLine.contains ("--engine-only")
            || juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_ENGINE_ONLY", {}) == "1";
       #else
        (void) commandLine;
        engineOnly = true;
       #endif
        macActivity = std::make_unique<MacOSActivity>();
        xenLog ("start " + getApplicationVersion() + (engineOnly ? " [engine-only]" : "") + " on " + juce::SystemStats::getOperatingSystemName());
       #if JUCE_LINUX
        // Native pop-ups of the page (<select> lists) are drawn by GTK in the desktop's theme: a light theme put the app's
        // light-grey option text on white. The web view runs in a child process that inherits this; a theme the user
        // chose explicitly (GTK_THEME already set) is kept.
        setenv ("GTK_THEME", "Adwaita:dark", 0);
        // Headless CI runs WebKitGTK inside a fresh dbus-run-session with dummy JACK and no PulseAudio daemon;
        // prevent libpulse autospawn from stalling GStreamer audio sink probing during self-tests.
        if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty())
            setenv ("PULSE_AUTOSPAWN", "0", 0);
       #endif
        const bool isSelftest = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty();
       #if JUCE_WEB_BROWSER
        if (! engineOnly)
        {
            WebViewDrawing::apply();     // before any web view: GPU or CPU drawing (Linux, DESKTOP-GFX-01)
            WebAudioOutput::prepare();   // before any web view: its web process inherits the low-latency sink (Linux)
        }
       #endif
        // In Electron --engine-only mode across Linux (ALSA/Pulse/PipeWire), Windows (WASAPI), and macOS (CoreAudio),
        // keep the JUCE hardware audio device in standby while the user plays Direct in Chromium Web Audio so OS audio
        // drivers never suffer dual-stream contention or sample-rate fights. The device opens automatically on demand
        // as soon as a VST3/LV2/AU plugin, Audio Settings, backend switch, input monitor, or native-rack stream is requested.
        const bool deferAudioDevice = engineOnly && ! isSelftest;
        engine = std::make_unique<AudioEngine> (deferAudioDevice);
        xenLog ("audio engine ready");

        // Optional lightweight Web-Delta override: sibling ../web/index.html placed by the verified in-app updater.
        // Strictly confined to the app bundle's own resources/web/ directory, non-symlink, <= 32 MB, valid HTML.
        juce::String webDeltaBuildId;
        juce::String webDeltaAppVersion;
        {
            const auto exeDir = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getParentDirectory();
            const auto webDir = exeDir.getParentDirectory().getChildFile ("web");
            const auto htmlFile = webDir.getChildFile ("index.html");
            constexpr juce::int64 kMaxWebOverrideBytes = 32 * 1024 * 1024;
            if (htmlFile.existsAsFile() && ! htmlFile.isSymbolicLink())
            {
                const auto sz = htmlFile.getSize();
                if (sz > 1024 && sz <= kMaxWebOverrideBytes)
                {
                    juce::MemoryBlock loaded;
                    if (htmlFile.loadFileAsData (loaded) && loaded.getSize() > 1024)
                    {
                        const auto head = juce::String::fromUTF8 (static_cast<const char*> (loaded.getData()),
                                                                  juce::jmin (256, (int) loaded.getSize())).trimStart();
                        if (head.startsWithIgnoreCase ("<!DOCTYPE html") || head.startsWithIgnoreCase ("<html"))
                        {
                            overrideIndexHtml = std::move (loaded);
                            xenLog ("loaded verified web delta index.html (" + juce::String ((juce::int64) overrideIndexHtml.getSize()) + " bytes)");
                            const auto metaFile = webDir.getChildFile ("build-meta.json");
                            if (metaFile.existsAsFile() && ! metaFile.isSymbolicLink() && metaFile.getSize() <= 65536)
                            {
                                const auto meta = juce::JSON::parse (metaFile);
                                if (meta.isObject())
                                {
                                    webDeltaBuildId = meta["buildId"].toString().trim();
                                    webDeltaAppVersion = meta["appVersion"].toString().trim();
                                    if (webDeltaAppVersion.isEmpty())
                                        webDeltaAppVersion = meta["version"].toString().trim();
                                }
                            }
                        }
                    }
                }
            }
        }
        const char* activeIndexData = overrideIndexHtml.getSize() > 0
            ? static_cast<const char*> (overrideIndexHtml.getData())
            : BinaryData::index_html;
        const int activeIndexSize = overrideIndexHtml.getSize() > 0
            ? (int) overrideIndexHtml.getSize()
            : BinaryData::index_htmlSize;

        server = std::make_unique<LocalServer> ([activeIndexData, activeIndexSize] (const juce::String& path) -> std::optional<LocalServer::File>
        {
            if (path == "/index.html")  return LocalServer::File { activeIndexData, activeIndexSize, "text/html; charset=utf-8" };
            if (path == "/favicon.ico") return LocalServer::File { BinaryData::favicon_ico, BinaryData::favicon_icoSize, "image/x-icon" };
            return std::nullopt;
        });
        if (! server->start())
        {
            if (engineOnly)
                std::cerr << "XEN-ENGINE-ERROR port unavailable (127.0.0.1:47613-47617)" << std::endl;
            else
                juce::NativeMessageBox::showMessageBoxAsync (juce::MessageBoxIconType::WarningIcon, "XenSonar",
                    juce::String (juce::CharPointer_UTF8 ("XenSonar could not open its local port (127.0.0.1:47613–47617). Another program uses them, or XenSonar is already running.")));
            quit();
            return;
        }
        rack = std::make_unique<RackWindow> (*engine);
        juce::uint32 pageHash = 2166136261u;
        for (size_t i = 0; i < activeIndexSize; i += 64)
            pageHash = (pageHash ^ (juce::uint8) activeIndexData[i]) * 16777619u;
        juce::String pageStamp = juce::String::toHexString ((juce::int64) pageHash);
        juce::String windowTitle = "XenSonar " + (webDeltaAppVersion.isNotEmpty() ? webDeltaAppVersion : getApplicationVersion());
        juce::String buildTag = webDeltaBuildId;
       #ifdef XEN_BUILD_ID
        if (buildTag.isEmpty())
            buildTag = juce::String (XEN_BUILD_ID);
       #endif
        if (buildTag.isNotEmpty())
        {
            pageStamp = buildTag + "-" + pageStamp;
            if (buildTag != getApplicationVersion())
                windowTitle << " (" << buildTag << ")";
        }
        const juce::String appUrl = server->getRootUrl() + "?v=" + pageStamp;
        if (engineOnly)
        {
            sidecar = std::make_unique<EngineSidecarBridge> (*engine, *rack);
            if (webDeltaBuildId.isNotEmpty())
                sidecar->setWebBuildIdOverride (webDeltaBuildId);
            if (webDeltaAppVersion.isNotEmpty())
                sidecar->setWebVersionOverride (webDeltaAppVersion);
        }
       #if JUCE_WEB_BROWSER
        else
            main = std::make_unique<MainWindow> (*engine, *rack, appUrl, server->getToken(), windowTitle);

        // Wire authenticated loopback POST routes (file exports via native Save dialog, RPCs, PCM & DSP)
        juce::Component::SafePointer<ShellComponent> shellPtr (main != nullptr ? main->getShell() : nullptr);
       #endif
        auto* sidecarPtr = sidecar.get();
        auto coord = server->getShutdownCoordinator();
        auto specJobs = std::make_shared<xen::SpectrogramJobRegistry>();
        spectrogramJobs = specJobs;
        auto pcmPushMutex = std::make_shared<std::mutex>();
        auto* eng = engine.get();
        auto dispatchToMessageThread = [] (std::function<void()> fn) -> bool
        {
            if (auto* mm = juce::MessageManager::getInstanceWithoutCreating(); mm == nullptr || mm->hasStopMessageBeenSent())
                return false;
            return juce::MessageManager::callAsync (std::move (fn));
        };
        server->setPostHandler ([
           #if JUCE_WEB_BROWSER
            shellPtr,
           #endif
            sidecarPtr, coord, specJobs, pcmPushMutex, eng, dispatchToMessageThread] (LocalServer::PostRequest&& req) -> LocalServer::PostResponse
        {
            const auto params = parseQuery (req.query);
            if (req.path == "/__xen_rpc")
            {
                if (sidecarPtr == nullptr)
                    return { 404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"rpc unavailable\"}" };
                const auto bodyStr = juce::String::fromUTF8 (static_cast<const char*> (req.body.getData()), (int) req.body.getSize());
                const auto parsed = juce::JSON::parse (bodyStr);
                if (! parsed.isObject())
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid rpc json\"}" };
                const auto fnName = parsed["name"].toString();
                juce::Array<juce::var> fnParams;
                if (auto* arr = parsed["params"].getArray())
                    fnParams = *arr;

                // Realtime MIDI/MPE fast-path: executes directly on the HTTP worker thread (0ms MessageManager hop).
                juce::var rtResult;
                if (sidecarPtr->tryDispatchRealtimeRpc (fnName, fnParams, rtResult))
                {
                    auto* out = new juce::DynamicObject();
                    out->setProperty ("ok", true);
                    out->setProperty ("result", rtResult);
                    return { 200, "application/json; charset=utf-8", juce::JSON::toString (juce::var (out), true) };
                }

                auto reqState = std::make_shared<xen::RequestState<juce::var>>();
                const auto status = xen::dispatchAndWait (
                    *coord, dispatchToMessageThread, reqState,
                    [sidecarPtr, fnName, fnParams] (const std::shared_ptr<xen::RequestState<juce::var>>& state,
                                                    const xen::ShutdownCoordinator::LifetimeToken& token)
                    {
                        if (! token->load (std::memory_order_acquire))
                        {
                            state->tryCancel();
                            return;
                        }
                        sidecarPtr->dispatchRpc (fnName, fnParams, [state, token] (juce::var result)
                        {
                            if (! token->load (std::memory_order_acquire))
                            {
                                state->tryCancel();
                                return;
                            }
                            state->tryComplete (std::move (result));
                        });
                    });

                auto* out = new juce::DynamicObject();
                if (status == xen::RequestStatus::completed)
                {
                    out->setProperty ("ok", true);
                    out->setProperty ("result", reqState->takeResult().value_or (juce::var()));
                    return { 200, "application/json; charset=utf-8", juce::JSON::toString (juce::var (out), true) };
                }
                out->setProperty ("ok", false);
                out->setProperty ("error", "shutting down");
                return { 503, "application/json; charset=utf-8", juce::JSON::toString (juce::var (out), true) };
            }

            if (req.path == "/__xen_rpc_batch")
            {
                if (sidecarPtr == nullptr)
                    return { 404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"rpc unavailable\"}" };
                const auto bodyStr = juce::String::fromUTF8 (static_cast<const char*> (req.body.getData()), (int) req.body.getSize());
                const auto parsed = juce::JSON::parse (bodyStr);
                auto* callsArr = parsed.isObject() ? parsed["calls"].getArray() : nullptr;
                if (callsArr == nullptr)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid rpc batch\"}" };
                constexpr int kMaxBatchCalls = 1024;
                const int total = juce::jmin (callsArr->size(), kMaxBatchCalls);

                struct DeferredCall
                {
                    int index = 0;
                    juce::String name;
                    juce::Array<juce::var> params;
                };
                auto results = std::make_shared<std::vector<juce::var>> ((size_t) total);
                std::vector<DeferredCall> deferred;
                deferred.reserve ((size_t) total);

                // Preserve strict causal ordering: execute the zero-UI-hop fast path when every call
                // in the batch is a realtime MIDI/MPE RPC; if a batch mixes structural/UI RPCs
                // (e.g. xenRackBypass + xenRackMpe.noteOn), run the entire batch sequentially on the
                // Message Thread so structural changes always take effect before subsequent notes.
                auto isRealtimeBatchItem = [] (const juce::String& fnName, const juce::Array<juce::var>& fnParams) -> bool
                {
                    if (fnName == "xenRackMidi" || fnName == "xenRackMpe") return true;
                    if (fnName == "xenMidiSend" && fnParams.size() >= 2 && fnParams[0].toString() == "xen-native-rack") return true;
                    return false;
                };

                bool allRealtime = (total > 0);
                std::vector<DeferredCall> parsedCalls;
                parsedCalls.reserve ((size_t) total);
                for (int i = 0; i < total; ++i)
                {
                    const auto& item = (*callsArr)[i];
                    const auto fnName = item.isObject() ? item["name"].toString() : juce::String();
                    juce::Array<juce::var> fnParams;
                    if (item.isObject())
                        if (auto* arr = item["params"].getArray())
                            fnParams = *arr;
                    if (fnName.isEmpty() || ! isRealtimeBatchItem (fnName, fnParams))
                        allRealtime = false;
                    parsedCalls.push_back ({ i, fnName, std::move (fnParams) });
                }

                if (allRealtime)
                {
                    for (const auto& call : parsedCalls)
                    {
                        juce::var rtResult;
                        const bool ok = sidecarPtr->tryDispatchRealtimeRpc (call.name, call.params, rtResult);
                        auto* entry = new juce::DynamicObject();
                        entry->setProperty ("ok", ok);
                        if (ok) entry->setProperty ("result", rtResult);
                        (*results)[(size_t) call.index] = juce::var (entry);
                    }
                }
                else
                {
                    for (const auto& call : parsedCalls)
                    {
                        if (call.name.isNotEmpty())
                        {
                            deferred.push_back (call);
                        }
                        else
                        {
                            auto* entry = new juce::DynamicObject();
                            entry->setProperty ("ok", false);
                            (*results)[(size_t) call.index] = juce::var (entry);
                        }
                    }
                }

                // Second pass: collapse any remaining UI/rack RPCs into a single MessageManager hop.
                if (! deferred.empty())
                {
                    auto deferredPtr = std::make_shared<std::vector<DeferredCall>> (std::move (deferred));
                    auto reqState = std::make_shared<xen::RequestState<bool>>();
                    const auto status = xen::dispatchAndWait (
                        *coord, dispatchToMessageThread, reqState,
                        [sidecarPtr, deferredPtr, results] (const std::shared_ptr<xen::RequestState<bool>>& state,
                                                            const xen::ShutdownCoordinator::LifetimeToken& token)
                        {
                            if (! token->load (std::memory_order_acquire))
                            {
                                state->tryCancel();
                                return;
                            }
                            auto remaining = std::make_shared<std::atomic<int>> ((int) deferredPtr->size());
                            for (const auto& call : *deferredPtr)
                            {
                                const int idx = call.index;
                                sidecarPtr->dispatchRpc (call.name, call.params, [idx, results, remaining, state, token] (juce::var res)
                                {
                                    if (! token->load (std::memory_order_acquire))
                                    {
                                        state->tryCancel();
                                        return;
                                    }
                                    auto* entry = new juce::DynamicObject();
                                    entry->setProperty ("ok", true);
                                    entry->setProperty ("result", std::move (res));
                                    (*results)[(size_t) idx] = juce::var (entry);
                                    if (remaining->fetch_sub (1, std::memory_order_acq_rel) == 1)
                                        state->tryComplete (true);
                                });
                            }
                        });
                    if (status != xen::RequestStatus::completed)
                    {
                        auto* out = new juce::DynamicObject();
                        out->setProperty ("ok", false);
                        out->setProperty ("error", "shutting down");
                        return { 503, "application/json; charset=utf-8", juce::JSON::toString (juce::var (out), true) };
                    }
                }

                juce::Array<juce::var> outResults;
                outResults.ensureStorageAllocated (total);
                for (int i = 0; i < total; ++i)
                    outResults.add ((*results)[(size_t) i]);
                auto* out = new juce::DynamicObject();
                out->setProperty ("ok", true);
                out->setProperty ("results", outResults);
                return { 200, "application/json; charset=utf-8", juce::JSON::toString (juce::var (out), true) };
            }

            if (req.path == "/__xen_pcm")
            {
                if (eng->tryClaimDeferredAudioOpen())
                {
                    auto life = coord->lifetimeToken();
                    dispatchToMessageThread ([life = std::move (life), coord, eng]
                    {
                        if (! life || ! life->load (std::memory_order_acquire) || coord->isShuttingDown()) return;
                        eng->ensureAudioDeviceOpen();
                    });
                }
                const auto id = params.getValue ("id", "ctx1");
                const double sr = params.getValue ("sr", "48000").getDoubleValue();
                const size_t bodyBytes = req.body.getSize();
                constexpr size_t kFrameBytes = 2 * sizeof (float);
                if ((bodyBytes % kFrameBytes) != 0)
                    return { 400, "text/plain", "Unaligned stereo PCM payload" };
                const int frames = (int) (bodyBytes / kFrameBytes);
                if (frames > 0 && sr > 0.0 && std::isfinite (sr))
                {
                    const std::lock_guard<std::mutex> lock (*pcmPushMutex);
                    eng->getWebStreams().push (id, sr, static_cast<const float*> (req.body.getData()), frames);
                }
                return { 204, "text/plain", {} };
            }

            if (req.path == "/__xen_save")
            {
                struct SaveOutcome
                {
                    bool ok = false;
                    bool cancelled = false;
                    juce::String name;
                    juce::String error;
                };
                auto reqState = std::make_shared<xen::RequestState<SaveOutcome>>();
                const auto suggested = params.getValue ("name", "xensonar-export");
                const bool selftestMode = req.headers.getValue ("x-xen-selftest", {}) == "1";
                const juce::int64 byteCount = req.tempFile.getSize();
                const auto tempFile = req.tempFile;

                SaveOutcome result;
               #if JUCE_WEB_BROWSER
                const auto status = xen::dispatchAndWait (
                    *coord, dispatchToMessageThread, reqState,
                    [shellPtr, tempFile, suggested, selftestMode] (const std::shared_ptr<xen::RequestState<SaveOutcome>>& state,
                                                                   const xen::ShutdownCoordinator::LifetimeToken& token)
                    {
                        if (! token->load (std::memory_order_acquire) || shellPtr == nullptr)
                        {
                            state->tryComplete ({ false, true, {}, "window unavailable" });
                            return;
                        }
                        shellPtr->saveUploadedFile (tempFile, suggested, selftestMode,
                            [state, token] (bool ok, bool cancelled, const juce::String& savedName, const juce::String& err)
                            {
                                if (! token->load (std::memory_order_acquire))
                                {
                                    state->tryCancel();
                                    return;
                                }
                                state->tryComplete ({ ok, cancelled, savedName, err });
                            });
                    });

                if (status == xen::RequestStatus::completed)
                {
                    if (auto taken = reqState->takeResult())
                        result = std::move (*taken);
                }
                else
                {
                    result.ok = false;
                    result.cancelled = true;
                    result.error = "shutting down";
                }
               #else
                (void) suggested;
                (void) tempFile;
                (void) reqState;
                result.ok = false;
                result.cancelled = true;
                result.error = "window unavailable";
               #endif

                auto* o = new juce::DynamicObject();
                o->setProperty ("ok", result.ok);
                o->setProperty ("cancelled", result.cancelled);
                o->setProperty ("name", result.name);
                o->setProperty ("bytes", byteCount);
                if (selftestMode) o->setProperty ("selftest", true);
                if (result.error.isNotEmpty()) o->setProperty ("error", result.error);
                return { 200, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
            }

            if (req.path == "/__xen_buffer")
            {
                const auto session = params.getValue ("s", {});
                const int cid = params.getValue ("c", "0").getIntValue();
                const int bufferId = params.getValue ("id", "0").getIntValue();
                const double sr = params.getValue ("sr", "48000").getDoubleValue();
                const int len = params.getValue ("len", "0").getIntValue();
                const int numCh = params.getValue ("ch", "1").getIntValue();
                constexpr int kMaxUploadFrames = 64 * 1024 * 1024;
                const uint64_t expectedBytes = (len >= 0 && numCh >= 1)
                    ? (uint64_t) len * (uint64_t) numCh * sizeof (float) : 0;
                if (len < 0 || len > kMaxUploadFrames || numCh < 1 || numCh > 32
                    || ! std::isfinite (sr) || sr <= 0.0
                    || (len > 0 && req.body.getSize() < expectedBytes))
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid buffer params\"}" };

                // FLUID-03: unpack planar Float32 payload into xg::BufferData on the HTTP worker thread so
                // multi-MB allocations and memcpy never block the JUCE Message Thread (GTK/WebKit UI & live IPC).
                auto data = std::make_shared<xg::BufferData>();
                data->sampleRate = sr;
                data->length = (size_t) len;
                data->channels.reserve ((size_t) numCh);
                const size_t totalFloats = req.body.getSize() / sizeof (float);
                const auto* rawFloats = static_cast<const float*> (req.body.getData());
                const size_t stride = (size_t) len;
                for (int ch = 0; ch < numCh; ++ch)
                {
                    std::vector<float> f (stride, 0.0f);
                    const size_t offset = (size_t) ch * stride;
                    if (rawFloats != nullptr && offset < totalFloats && stride > 0)
                    {
                        const size_t avail = juce::jmin (stride, totalFloats - offset);
                        std::memcpy (f.data(), rawFloats + offset, avail * sizeof (float));
                    }
                    data->channels.push_back (std::move (f));
                }
                req.body.reset();

                auto reqState = std::make_shared<xen::RequestState<bool>>();
                const auto status = xen::dispatchAndWait (
                    *coord, dispatchToMessageThread, reqState,
                    [eng, session, cid, bufferId, data] (const std::shared_ptr<xen::RequestState<bool>>& state,
                                                                   const xen::ShutdownCoordinator::LifetimeToken& token)
                    {
                        bool ok = false;
                        if (token->load (std::memory_order_acquire) && eng != nullptr)
                            ok = eng->getNativeAudio().uploadPrepared (session, cid, bufferId, data);
                        state->tryComplete (ok);
                    });

                const bool ok = (status == xen::RequestStatus::completed) && reqState->takeResult().value_or (false);
                if (! ok)
                    return { 409, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"context not ready\"}" };
                return { 200, "application/json; charset=utf-8", "{\"ok\":true}" };
            }

            if (req.path == "/__xen_blob")
            {
                const auto session = params.getValue ("s", {});
                const int cid = params.getValue ("c", "0").getIntValue();
                const int blobId = params.getValue ("bid", "0").getIntValue();
                if (! eng->getNativeAudio().uploadBlob (session, cid, blobId, req.body.getData(), req.body.getSize()))
                    return { 409, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"context not ready\"}" };
                return { 200, "application/json; charset=utf-8", "{\"ok\":true}" };
            }

            if (req.path == "/__xen_dsp_stretch")
            {
                const double sr    = params.getValue ("sr", "48000").getDoubleValue();
                const int    numCh = juce::jlimit (1, 2, params.getValue ("ch", "1").getIntValue());
                const int    len   = params.getValue ("len", "0").getIntValue();
                const double time  = params.getValue ("time", "1").getDoubleValue();
                const double pitch = params.getValue ("pitch", "1").getDoubleValue();
                const bool   stn   = params.getValue ("stn", "1") != "0";
                const bool   formant = params.getValue ("formant", "0") == "1";
                const bool   transients = params.getValue ("transients", "1") != "0";

                const size_t expectedBytes = (size_t) numCh * (size_t) juce::jmax (0, len) * sizeof (float);
                if (len <= 0 || ! std::isfinite (sr) || sr < 8000.0 || sr > 384000.0
                    || ! std::isfinite (time) || time < 0.125 || time > 8.0
                    || ! std::isfinite (pitch) || pitch < 0.25 || pitch > 4.0
                    || req.body.getSize() < expectedBytes)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid stretch params\"}" };

                std::vector<std::vector<float>> inCh ((size_t) numCh, std::vector<float> ((size_t) len));
                const auto* src = static_cast<const float*> (req.body.getData());
                for (int c = 0; c < numCh; ++c)
                    std::memcpy (inCh[(size_t) c].data(), src + (size_t) c * (size_t) len, (size_t) len * sizeof (float));

                xg::StretchOptions sOpts;
                sOpts.time = time;
                sOpts.pitch = pitch;
                sOpts.stn = stn;
                sOpts.formant = formant;
                sOpts.transients = transients;
                const auto anchorsStr = params.getValue ("anchors", {});
                if (anchorsStr.isNotEmpty())
                {
                    juce::StringArray parts;
                    parts.addTokens (anchorsStr, ",", {});
                    for (const auto& tok : parts)
                        if (tok.isNotEmpty()) sOpts.anchors.push_back (tok.getIntValue());
                }

                const auto stretched = xg::stretchHybrid (inCh, sr, sOpts, [coord] { return coord->isShuttingDown(); });
                if (stretched.cancelled)
                    return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                if (stretched.channels.empty() || stretched.channels[0].empty())
                    return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"stretch returned empty\"}" };

                const size_t outLen = stretched.channels[0].size();
                const size_t outBytes = stretched.channels.size() * outLen * sizeof (float);
                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.setSize (outBytes, false);
                auto* dst = static_cast<float*> (resp.binaryBody.getData());
                for (size_t c = 0; c < stretched.channels.size(); ++c)
                    std::memcpy (dst + c * outLen, stretched.channels[c].data(), outLen * sizeof (float));

                juce::StringArray onsList;
                for (int t : stretched.onsets) onsList.add (juce::String (t));
                resp.extraHeaders.set ("x-xen-onsets", onsList.joinIntoString (","));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_dsp_morph")
            {
                xg::MorphRequest mreq;
                std::string parseErr;
                if (! xg::parseMorphPayload (req.body.getData(), req.body.getSize(), mreq, parseErr))
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (parseErr));
                    return { 400, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                const auto morphed = xg::renderMorph2D (mreq, [coord] { return coord->isShuttingDown(); });
                if (morphed.cancelled)
                    return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                if (morphed.channels.empty() || morphed.channels[0].empty())
                    return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"morph returned empty\"}" };

                const size_t outLen = morphed.channels[0].size();
                const size_t outCh = morphed.channels.size();
                const size_t outBytes = outCh * outLen * sizeof (float);
                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.setSize (outBytes, false);
                auto* dst = static_cast<float*> (resp.binaryBody.getData());
                for (size_t c = 0; c < outCh; ++c)
                    std::memcpy (dst + c * outLen, morphed.channels[c].data(), outLen * sizeof (float));

                resp.extraHeaders.set ("x-xen-peak", juce::String (morphed.peak, 6));
                resp.extraHeaders.set ("x-xen-nonfinite", juce::String (morphed.nonFinite));
                resp.extraHeaders.set ("x-xen-frames", juce::String ((juce::int64) outLen));
                resp.extraHeaders.set ("x-xen-channels", juce::String ((int) outCh));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_dsp_extract")
            {
                xg::ExtractRequest ereq;
                std::string parseErr;
                if (! xg::parseExtractPayload (req.body.getData(), req.body.getSize(), ereq, parseErr))
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (parseErr));
                    return { 400, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                const auto extracted = xg::extractRegion3Band (ereq, [coord] { return coord->isShuttingDown(); });
                if (extracted.cancelled)
                    return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                if (extracted.empty || extracted.channels.empty() || extracted.channels[0].empty())
                {
                    LocalServer::PostResponse resp;
                    resp.status = 200;
                    resp.contentType = "application/octet-stream";
                    resp.extraHeaders.set ("x-xen-empty", "1");
                    resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                    return resp;
                }

                const size_t outLen = extracted.channels[0].size();
                const size_t outCh = extracted.channels.size();
                const size_t outBytes = outCh * outLen * sizeof (float);
                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.setSize (outBytes, false);
                auto* dst = static_cast<float*> (resp.binaryBody.getData());
                for (size_t c = 0; c < outCh; ++c)
                    std::memcpy (dst + c * outLen, extracted.channels[c].data(), outLen * sizeof (float));

                resp.extraHeaders.set ("x-xen-empty", "0");
                resp.extraHeaders.set ("x-xen-peak", juce::String (extracted.peak, 6));
                resp.extraHeaders.set ("x-xen-gain", juce::String (extracted.gain, 6));
                resp.extraHeaders.set ("x-xen-frames", juce::String ((juce::int64) outLen));
                resp.extraHeaders.set ("x-xen-channels", juce::String ((int) outCh));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_dsp_timbre")
            {
                xg::TimbreRequest treq;
                std::string parseErr;
                if (! xg::parseTimbrePayload (req.body.getData(), req.body.getSize(), treq, parseErr))
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (parseErr));
                    return { 400, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                const auto analyzed = xg::analyzeDonorBodyNative (treq, [coord] { return coord->isShuttingDown(); });
                if (analyzed.cancelled)
                    return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                if (! analyzed.ok)
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (analyzed.error.empty() ? "timbre analysis failed" : analyzed.error));
                    return { 400, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/json; charset=utf-8";
                resp.binaryBody.append (analyzed.json.data(), analyzed.json.size());
                resp.extraHeaders.set ("x-xen-frames", juce::String (analyzed.frameCount));
                resp.extraHeaders.set ("x-xen-refhz", juce::String (analyzed.referenceHz, 4));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_dsp_cancel")
            {
                const auto session = req.headers.getValue ("x-xen-session", params.getValue ("s", "default")).toStdString();
                const auto jobId = req.headers.getValue ("x-xen-job-id", params.getValue ("job", {})).toStdString();
                bool matched = false;
                if (jobId == "*")
                    matched = specJobs->cancelSession (session) > 0;
                else if (! jobId.empty())
                    matched = specJobs->cancel (session, jobId);

                auto* o = new juce::DynamicObject();
                o->setProperty ("ok", true);
                o->setProperty ("matched", matched);
                o->setProperty ("active", (int) specJobs->activeCount());
                o->setProperty ("cancelledTotal", (juce::int64) specJobs->cancelledCount());
                return { 200, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
            }

            if (req.path == "/__xen_dsp_spectrogram")
            {
                xg::SpectrogramRequest sreq;
                std::string parseErr;
                if (! xg::parseSpectrogramPayload (req.body.getData(), req.body.getSize(), sreq, parseErr))
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (parseErr));
                    return { 400, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                const auto session = req.headers.getValue ("x-xen-session", params.getValue ("s", "default")).toStdString();
                const auto jobId = req.headers.getValue ("x-xen-job-id", params.getValue ("job", {})).toStdString();
                auto job = specJobs->begin (session, jobId);
                auto jobTok = job.token;
                const auto spec = xg::computeSpectrogramNative (sreq, [coord, jobTok] {
                    return coord->isShuttingDown() || (jobTok && jobTok->load (std::memory_order_acquire));
                });
                if (spec.cancelled)
                {
                    if (coord->isShuttingDown())
                        return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                    return { 499, "application/json; charset=utf-8", "{\"ok\":false,\"cancelled\":true,\"error\":\"cancelled\"}" };
                }
                if (! spec.ok || spec.levels.empty())
                {
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", juce::String (spec.error.empty() ? "spectrogram compute failed" : spec.error));
                    return { 500, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.append (spec.levels.data(), spec.levels.size());
                resp.extraHeaders.set ("x-xen-width", juce::String ((int) sreq.width));
                resp.extraHeaders.set ("x-xen-height", juce::String ((int) sreq.height));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_encode_flac")
            {
                const double sr = params.getValue ("sr", "48000").getDoubleValue();
                const int numCh = juce::jlimit (1, 2, params.getValue ("ch", "2").getIntValue());
                const juce::int64 len = params.getValue ("len", "0").getLargeIntValue();
                const int bits = (params.getValue ("bits", "16").getIntValue() == 24) ? 24 : 16;
                const bool strict = params.getValue ("strict", "0") == "1";
                const int level = juce::jlimit (0, 8, params.getValue ("level", "5").getIntValue());

                const juce::uint64 expectedBytes = (juce::uint64) numCh * (juce::uint64) std::max<juce::int64> (0, len) * sizeof (float);
                if (len < 16 || ! std::isfinite (sr) || sr < 8000.0 || sr > 384000.0 || req.body.getSize() < expectedBytes)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid flac encode params\"}" };

                const auto* src = static_cast<const float*> (req.body.getData());
                if (strict)
                {
                    const size_t totalSamples = (size_t) numCh * (size_t) len;
                    for (size_t i = 0; i < totalSamples; ++i)
                    {
                        const float v = src[i];
                        if (! std::isfinite (v) || v < -1.0f || v > 1.0f)
                            return { 400, "application/json; charset=utf-8",
                                     "{\"ok\":false,\"error\":\"FLAC PCM level outside [-1,1] or nonfinite: export refused to avoid silent clipping.\"}" };
                    }
                }

                juce::FlacAudioFormat flac;
                LocalServer::PostResponse resp;
                std::unique_ptr<juce::OutputStream> memOut = std::make_unique<juce::MemoryOutputStream> (resp.binaryBody, false);
                const auto writerOpts = juce::AudioFormatWriterOptions{}
                    .withSampleRate (sr)
                    .withNumChannels (numCh)
                    .withBitsPerSample (bits)
                    .withQualityOptionIndex (level);
                auto writer = flac.createWriterFor (memOut, writerOpts);
                if (writer == nullptr)
                    return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"native libFLAC writer unavailable\"}" };

                constexpr int kChunk = 65536;
                juce::AudioBuffer<float> tmp (numCh, kChunk);
                juce::int64 pos = 0;
                while (pos < len)
                {
                    if (coord->isShuttingDown())
                    {
                        writer.reset();
                        return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                    }
                    const int n = (int) std::min<juce::int64> ((juce::int64) kChunk, len - pos);
                    const float* sL = src + (size_t) pos;
                    const float* sR = (numCh > 1) ? (src + (size_t) len + (size_t) pos) : nullptr;
                    auto* dstL = tmp.getWritePointer (0);
                    auto* dstR = (numCh > 1) ? tmp.getWritePointer (1) : nullptr;
                    for (int i = 0; i < n; ++i)
                    {
                        const float a = sL[i];
                        dstL[i] = std::isfinite (a) ? juce::jlimit (-1.0f, 1.0f, a) : 0.0f;
                        if (dstR != nullptr)
                        {
                            const float b = sR[i];
                            dstR[i] = std::isfinite (b) ? juce::jlimit (-1.0f, 1.0f, b) : 0.0f;
                        }
                    }
                    if (! writer->writeFromAudioSampleBuffer (tmp, 0, n))
                    {
                        writer.reset();
                        return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"native libFLAC write failed\"}" };
                    }
                    pos += n;
                }
                writer->flush();
                writer.reset();

                if (resp.binaryBody.getSize() < 42)
                    return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"native libFLAC produced empty output\"}" };

                resp.status = 200;
                resp.contentType = "audio/flac";
                resp.extraHeaders.set ("x-xen-bits", juce::String (bits));
                resp.extraHeaders.set ("x-xen-frames", juce::String (len));
                resp.extraHeaders.set ("x-xen-engine", "native-cpp-libflac");
                return resp;
            }

            if (req.path == "/__xen_decode")
            {
                if (req.body.getSize() < 12)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"empty audio payload\"}" };

                juce::AudioFormatManager afm;
                afm.registerBasicFormats();
                std::unique_ptr<juce::InputStream> memStream = std::make_unique<juce::MemoryInputStream> (req.body.getData(), req.body.getSize(), false);
                std::unique_ptr<juce::AudioFormatReader> reader (afm.createReaderFor (std::move (memStream)));
                if (reader == nullptr)
                    return { 415, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"unsupported native decode format\"}" };

                const int numCh = (int) reader->numChannels;
                const double sr = reader->sampleRate;
                const juce::int64 totalFrames = reader->lengthInSamples;
                if (numCh < 1 || numCh > 2 || sr <= 0.0 || totalFrames <= 0)
                    return { 415, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"unsupported channel layout or empty stream\"}" };

                constexpr juce::uint64 kMaxDecodedBytes = 1024ULL * 1024ULL * 1024ULL;
                const juce::uint64 outBytes = (juce::uint64) numCh * (juce::uint64) totalFrames * sizeof (float);
                if (outBytes > kMaxDecodedBytes)
                    return { 413, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"decoded audio exceeds 1024 MB desktop budget\"}" };

                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.setSize ((size_t) outBytes, false);
                auto* dst = static_cast<float*> (resp.binaryBody.getData());

                constexpr int kChunk = 262144;
                juce::AudioBuffer<float> tmp (numCh, kChunk);
                juce::int64 pos = 0;
                while (pos < totalFrames)
                {
                    if (coord->isShuttingDown())
                        return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                    const int toRead = (int) std::min<juce::int64> ((juce::int64) kChunk, totalFrames - pos);
                    if (! reader->read (&tmp, 0, toRead, pos, true, numCh > 1))
                        return { 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"native decode read failed\"}" };
                    for (int c = 0; c < numCh; ++c)
                        std::memcpy (dst + (size_t) c * (size_t) totalFrames + (size_t) pos,
                                     tmp.getReadPointer (c), (size_t) toRead * sizeof (float));
                    pos += toRead;
                }

                resp.extraHeaders.set ("x-xen-sample-rate", juce::String (sr, 2));
                resp.extraHeaders.set ("x-xen-channels", juce::String (numCh));
                resp.extraHeaders.set ("x-xen-frames", juce::String (totalFrames));
                resp.extraHeaders.set ("x-xen-format", reader->getFormatName());
                resp.extraHeaders.set ("x-xen-engine", "native-cpp");
                return resp;
            }

            if (req.path == "/__xen_vst_render")
            {
                const size_t totalBytes = req.body.getSize();
                if (totalBytes < 8)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid vst render payload\"}" };

                const auto* raw = static_cast<const uint8_t*> (req.body.getData());
                uint32_t metaLen = 0;
                std::memcpy (&metaLen, raw, sizeof (uint32_t));
                const size_t pcmOffset = (4u + (size_t) metaLen + 3u) & ~size_t (3u);
                if (metaLen == 0 || metaLen > 16u * 1024u * 1024u || pcmOffset > totalBytes)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"malformed vst render header\"}" };

                const auto metaJson = juce::String::fromUTF8 (reinterpret_cast<const char*> (raw + 4), (int) metaLen);
                const auto meta = juce::JSON::parse (metaJson);
                if (! meta.isObject())
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid vst render metadata\"}" };

                const auto pluginId = meta["pluginId"].toString();
                const auto stageKey = meta["stageKey"].toString();
                const auto stateB64 = meta["stateB64"].toString();
                const double sr = (double) meta["sr"];
                const int numCh = juce::jlimit (1, 2, (int) meta["ch"]);
                const int len = (int) meta["len"];
                const double tailSec = meta.hasProperty ("tailSec") ? (double) meta["tailSec"] : -1.0;

                const size_t expectedPcmBytes = (size_t) numCh * (size_t) std::max (0, len) * sizeof (float);
                if (len <= 0 || sr < 8000.0 || sr > 384000.0 || (totalBytes - pcmOffset) < expectedPcmBytes)
                    return { 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"invalid vst render pcm dimensions\"}" };

                std::vector<std::vector<float>> inCh ((size_t) numCh, std::vector<float> ((size_t) len));
                const auto* src = reinterpret_cast<const float*> (raw + pcmOffset);
                for (int c = 0; c < numCh; ++c)
                    std::memcpy (inCh[(size_t) c].data(), src + (size_t) c * (size_t) len, (size_t) len * sizeof (float));

                const auto rendered = eng->renderWavePluginOffline (
                    pluginId, stageKey, stateB64, inCh, sr, tailSec,
                    [coord] { return coord->isShuttingDown(); });

                if (! rendered.ok)
                {
                    if (rendered.error == "cancelled")
                        return { 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}" };
                    auto* o = new juce::DynamicObject();
                    o->setProperty ("ok", false);
                    o->setProperty ("error", rendered.error.isNotEmpty() ? rendered.error : juce::String ("VST offline render failed"));
                    return { 500, "application/json; charset=utf-8", juce::JSON::toString (juce::var (o)) };
                }

                const size_t outCh = rendered.channels.size();
                const size_t outLen = rendered.channels.empty() ? 0 : rendered.channels[0].size();
                const size_t outBytes = outCh * outLen * sizeof (float);
                LocalServer::PostResponse resp;
                resp.status = 200;
                resp.contentType = "application/octet-stream";
                resp.binaryBody.setSize (outBytes, false);
                auto* dst = static_cast<float*> (resp.binaryBody.getData());
                for (size_t c = 0; c < outCh; ++c)
                    std::memcpy (dst + c * outLen, rendered.channels[c].data(), outLen * sizeof (float));

                resp.extraHeaders.set ("x-xen-frames", juce::String ((juce::int64) outLen));
                resp.extraHeaders.set ("x-xen-channels", juce::String ((int) outCh));
                resp.extraHeaders.set ("x-xen-latency", juce::String (rendered.latencySamples));
                resp.extraHeaders.set ("x-xen-tail-frames", juce::String (rendered.tailFrames));
                resp.extraHeaders.set ("x-xen-plugin", rendered.pluginName.retainCharacters ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ._-+()[]"));
                resp.extraHeaders.set ("x-xen-engine", "native-vst");
                return resp;
            }

            return { 404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"not found\"}" };
        });

        if (engineOnly && sidecar != nullptr)
        {
            auto* ready = new juce::DynamicObject();
            ready->setProperty ("url", appUrl);
            ready->setProperty ("rootUrl", server->getRootUrl());
            ready->setProperty ("port", server->getPort());
            ready->setProperty ("token", server->getToken());
            ready->setProperty ("version", getApplicationVersion());
           #ifdef XEN_BUILD_ID
            ready->setProperty ("build", XEN_BUILD_ID);
           #else
            ready->setProperty ("build", getApplicationVersion());
           #endif
            ready->setProperty ("title", windowTitle);
            sidecar->emitLine ("XEN-ENGINE-READY ", juce::JSON::toString (juce::var (ready), true));
            sidecar->startParentWatch();
            return;
        }

       #if JUCE_WEB_BROWSER
        // Linux portable folder: run integration/update check & icon tagging only after the loading mandala settles
        // so startup audio/WebView/workspace restoration never collides with update I/O or dialogs.
        auto triggerLinuxIntegration = [this]
        {
            if (linuxIntegrationTriggered || main == nullptr)
                return;
            linuxIntegrationTriggered = true;
            LinuxIntegration::offerIfUseful (main.get());
            LinuxIntegration::markFilesWithIcon();   // Linux: the program file and its folder show XenSonar's icon
        };
        if (main != nullptr)
        {
            if (auto* s = main->getShell())
                s->setOnBootSettled (triggerLinuxIntegration);
            juce::Timer::callAfterDelay (18000, [this, triggerLinuxIntegration]
            {
                if (juce::JUCEApplication::getInstance() == this)
                    triggerLinuxIntegration();
            });
        }
       #endif
    }

    void shutdown() override
    {
        // Keep dependencies alive even when JUCE exits without a normal quit request.
        if (spectrogramJobs)
            spectrogramJobs->cancelAll();
        if (server)
            server->beginShutdown (-1, -1);
        sidecar = nullptr;
       #if JUCE_WEB_BROWSER
        main = nullptr;
       #endif
        rack = nullptr;
        server = nullptr;
        engine = nullptr;
        spectrogramJobs.reset();
        macActivity.reset();
    }

    void systemRequestedQuit() override
    {
        if (quitRetryScheduled)
            return;
        if (spectrogramJobs)
            spectrogramJobs->cancelAll();
        // First close admission and cancel requests. Keep pumping UI messages
        // while any worker is still returning or releasing its plug-in.
        if (! server || server->beginShutdown (10, 0))
        {
            quit();
            return;
        }
        quitRetryScheduled = true;
        juce::Timer::callAfterDelay (100, [this]
        {
            if (juce::JUCEApplication::getInstance() == this)
            {
                quitRetryScheduled = false;
                systemRequestedQuit();
            }
        });
    }
    void anotherInstanceStarted (const juce::String&) override
    {
       #if JUCE_WEB_BROWSER
        if (main != nullptr)
        {
            if (main->isMinimised()) main->setMinimised (false);
            main->toFront (true);
        }
       #endif
    }

private:
    bool engineOnly = false;
    bool quitRetryScheduled = false;
   #if JUCE_WEB_BROWSER
    bool linuxIntegrationTriggered = false;
   #endif
    std::unique_ptr<MacOSActivity> macActivity;
    juce::MemoryBlock overrideIndexHtml;
    std::shared_ptr<xen::SpectrogramJobRegistry> spectrogramJobs;
    std::unique_ptr<AudioEngine> engine;
    std::unique_ptr<LocalServer> server;
    std::unique_ptr<RackWindow> rack;
    std::unique_ptr<EngineSidecarBridge> sidecar;
   #if JUCE_WEB_BROWSER
    std::unique_ptr<MainWindow> main;
   #endif
};

START_JUCE_APPLICATION (XenSonarApplication)
