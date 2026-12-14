#include "LinuxIntegration.h"
#include "BinaryData.h"
#include "Log.h"
#include <atomic>
#include <cstring>

#if JUCE_LINUX
#include <fcntl.h>
#include <sys/file.h>
#include <unistd.h>

namespace
{
    std::atomic<bool> updateFlowActive { false };

    juce::File dataHome()
    {
        const auto xdg = juce::SystemStats::getEnvironmentVariable ("XDG_DATA_HOME", {});
        if (juce::File::isAbsolutePath (xdg))
            return juce::File (xdg);
        return juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile (".local/share");
    }

    // ~/.local/share/XenSonar itself holds the web view's storage (localStorage, IndexedDB): the program goes beside it
    juce::File xenDataDir()   { return dataHome().getChildFile ("XenSonar"); }
    juce::File appDir()       { return xenDataDir().getChildFile ("app"); }
    juce::File installedExe() { return appDir().getChildFile ("XenSonar"); }
    juce::File updateLockFile() { return xenDataDir().getChildFile (".update.lock"); }
    juce::File versionFile()  { return appDir().getChildFile ("version.txt"); }
    juce::File buildFile()    { return appDir().getChildFile ("build.txt"); }
    juce::File menuEntry()    { return dataHome().getChildFile ("applications/xensonar.desktop"); }
    juce::File choiceFile()
    {
        return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar/integration.txt");
    }

    // Shared with packaging/linux/install.sh so an in-app update and an external installer never race.
    struct ScopedUpdateLock
    {
        int fd = -1;
        bool locked = false;

        ScopedUpdateLock()
        {
            xenDataDir().createDirectory();
            const auto path = updateLockFile().getFullPathName().toRawUTF8();
            fd = ::open (path, O_CREAT | O_RDWR | O_CLOEXEC, 0644);
            if (fd >= 0)
            {
                if (::flock (fd, LOCK_EX | LOCK_NB) == 0)
                    locked = true;
                else
                {
                    ::close (fd);
                    fd = -1;
                }
            }
        }

        ~ScopedUpdateLock()
        {
            if (fd >= 0)
            {
                if (locked)
                    ::flock (fd, LOCK_UN);
                ::close (fd);
            }
        }

        ScopedUpdateLock (const ScopedUpdateLock&) = delete;
        ScopedUpdateLock& operator= (const ScopedUpdateLock&) = delete;
    };

    juce::String version() { return juce::JUCEApplication::getInstance()->getApplicationVersion(); }

    juce::String buildId()
    {
       #ifdef XEN_BUILD_ID
        const juce::String b (XEN_BUILD_ID);
        if (b.isNotEmpty())
            return b;
       #endif
        return version();
    }

    juce::String displayVersion (const juce::String& ver, const juce::String& bld)
    {
        if (bld.isNotEmpty() && bld != ver)
            return ver + " (" + bld + ")";
        return ver;
    }

    bool filesEqual (const juce::File& a, const juce::File& b)
    {
        if (! a.existsAsFile() || ! b.existsAsFile())
            return false;
        const auto size = a.getSize();
        if (size != b.getSize())
            return false;
        auto inA = a.createInputStream();
        auto inB = b.createInputStream();
        if (inA == nullptr || inB == nullptr)
            return false;
        constexpr int kBuf = 65536;
        juce::HeapBlock<char> bufA (kBuf), bufB (kBuf);
        juce::int64 remaining = size;
        while (remaining > 0)
        {
            const int want = (int) std::min<juce::int64> (kBuf, remaining);
            const int gotA = inA->read (bufA.getData(), want);
            const int gotB = inB->read (bufB.getData(), want);
            if (gotA != want || gotB != want || std::memcmp (bufA.getData(), bufB.getData(), (size_t) want) != 0)
                return false;
            remaining -= want;
        }
        return true;
    }

    juce::String iconHash()
    {
        juce::uint32 fnv = 2166136261u;                                   // FNV-1a over the icon's bytes
        for (int i = 0; i < BinaryData::icon_pngSize; ++i)
            fnv = (fnv ^ (juce::uint8) BinaryData::icon_png[i]) * 16777619u;
        return juce::String::toHexString ((juce::int64) fnv);
    }

    // the icon as a file whose name carries a hash of its content: desktops cache icons by path, so a new picture
    // under an old name kept showing the old one (DESKTOP-ICON-02); older icon files in that folder are removed
    juce::File writeIcon (const juce::File& dir)
    {
        const auto icon = dir.getChildFile ("xensonar-" + iconHash() + ".png");
        if (icon.existsAsFile() && icon.getSize() == BinaryData::icon_pngSize)
            return icon;
        dir.createDirectory();
        for (const auto& old : dir.findChildFiles (juce::File::findFiles, false, "xensonar*.png"))
            old.deleteFile();
        icon.replaceWithData (BinaryData::icon_png, (size_t) BinaryData::icon_pngSize);
        return icon;
    }

    void runQuietly (const juce::StringArray& args)
    {
        juce::ChildProcess p;
        if (p.start (args, 0))
            p.waitForProcessToFinish (3000);
    }

    void refreshDesktopMenuAsync()
    {
        const auto appsDir = menuEntry().getParentDirectory().getFullPathName();
        juce::Thread::launch ([appsDir]
        {
            runQuietly ({ "update-desktop-database", "-q", appsDir });
        });
    }

    // desktop entry values: quote the path (spaces) and escape what the spec reserves inside quotes
    juce::String quotedExec (const juce::File& f)
    {
        auto p = f.getFullPathName().replace ("\\", "\\\\").replace ("\"", "\\\"").replace ("`", "\\`").replace ("$", "\\$").replace ("%", "%%");
        return "\"" + p.replace ("\\", "\\\\") + "\"";
    }

    juce::File upgradedMarkerFile()
    {
        return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar/upgraded-from-portable.txt");
    }

    bool hasShadowingPortableEntry()
    {
        const auto entry = menuEntry();
        if (! entry.existsAsFile())
            return false;
        return entry.loadFileAsString().contains (appDir().getFullPathName());
    }

    // If a user previously added a portable copy (~/.local/share/applications/xensonar.desktop) and later installs
    // the system .deb (/usr/bin/XenSonar), XDG menus prefer the user-local entry and keep launching the old binary!
    // Remove only the shadowing launcher and ~/.local/share/XenSonar/app binary folder; user storage stays untouched.
    bool removeShadowingPortableInstall()
    {
        ScopedUpdateLock lock;
        if (! lock.locked)
        {
            xenLog ("linux integration: update lock busy while removing shadowing portable launcher");
            return false;
        }
        if (! hasShadowingPortableEntry())
            return true;
        menuEntry().deleteFile();
        if (appDir().isDirectory())
            appDir().deleteRecursively();
        refreshDesktopMenuAsync();
        xenLog ("linux integration: removed shadowing portable launcher so the installed system package takes over");
        return true;
    }

    bool install (const juce::File& self, const juce::String& appVer, const juce::String& appBuild, juce::String& error)
    {
        ScopedUpdateLock lock;
        if (! lock.locked)
        {
            error = "another XenSonar update is already running";
            return false;
        }
        if (! appDir().createDirectory())               { error = "cannot create " + appDir().getFullPathName(); return false; }
        // copy next to it under a PID-unique staging name, then rename atomically: replacing a binary in place fails while that copy runs
        const auto tmp = appDir().getChildFile ("XenSonar.new." + juce::String ((int) ::getpid()));
        tmp.deleteFile();
        if (! self.copyFileTo (tmp))                    { error = "cannot copy XenSonar to " + appDir().getFullPathName(); return false; }
        tmp.setExecutePermission (true);
        if (! tmp.moveFileTo (installedExe()))          { tmp.deleteFile(); error = "cannot replace " + installedExe().getFullPathName(); return false; }
        const auto icon = writeIcon (appDir());
        versionFile().replaceWithText (appVer);
        buildFile().replaceWithText (appBuild);

        juce::String entry;
        entry << "[Desktop Entry]\n"
              << "Type=Application\n"
              << "Name=XenSonar\n"
              << "Comment=Microtonal instrument and spectral lab\n"
              << "Exec=" << quotedExec (installedExe()) << "\n"
              << "Icon=" << icon.getFullPathName() << "\n"
              << "Categories=AudioVideo;Audio;Music;\n"
              << "StartupWMClass=XenSonar\n"
              << "Terminal=false\n";
        if (! menuEntry().getParentDirectory().createDirectory() || ! menuEntry().replaceWithText (entry))
        {
            error = "cannot write " + menuEntry().getFullPathName();
            return false;
        }
        menuEntry().setExecutePermission (true);   // some file managers only launch entries marked executable
        refreshDesktopMenuAsync();
        xenLog ("linux integration: installed " + displayVersion (appVer, appBuild) + " to " + appDir().getFullPathName());
        return true;
    }
}

void LinuxIntegration::markFilesWithIcon()
{
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty())
        return;
    const auto self = juce::File::getSpecialLocation (juce::File::currentExecutableFile);
    const auto path = self.getFullPathName();
    if (path.startsWith ("/usr/") || path.startsWith ("/opt/") || path.startsWith ("/snap/"))
        return;
    const auto iconsDir = dataHome().getChildFile ("XenSonar/icons");
    // runs off the message thread: icon write and gio may take a moment on a slow session bus
    juce::Thread::launch ([self, iconsDir]
    {
        const auto icon = writeIcon (iconsDir);
        const auto uri = juce::URL (icon).toString (false);
        runQuietly ({ "gio", "set", "-t", "string", self.getFullPathName(), "metadata::custom-icon", uri });
        const auto folder = self.getParentDirectory();
        if (folder.getFileName().startsWithIgnoreCase ("XenSonar"))
            runQuietly ({ "gio", "set", "-t", "string", folder.getFullPathName(), "metadata::custom-icon", uri });
    });
}

void LinuxIntegration::offerIfUseful (juce::Component* parent)
{
    if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isNotEmpty())
        return;
    if (updateFlowActive.exchange (true, std::memory_order_acq_rel))
        return;

    const auto self = juce::File::getSpecialLocation (juce::File::currentExecutableFile);
    const auto path = self.getFullPathName();
    const auto appVer = version();
    const auto currentBuild = buildId();
    const auto newLabel = displayVersion (appVer, currentBuild);
    juce::Component::SafePointer<juce::Component> safeParent (parent);

    if (path.startsWith ("/usr/") || path.startsWith ("/opt/") || path.startsWith ("/snap/"))
    {
        // System package (.deb): transparently inform if postinst replaced an older portable launcher.
        const auto marker = upgradedMarkerFile();
        if (marker.existsAsFile())
        {
            const auto raw = marker.loadFileAsString().trim();
            marker.deleteFile();
            const auto oldVer = raw.upToFirstOccurrenceOf ("|", false, false).trim();
            const auto oldBld = raw.fromFirstOccurrenceOf ("|", false, false).trim();
            const auto oldLabel = displayVersion (oldVer.isNotEmpty() ? oldVer : juce::String ("earlier portable"), oldBld);
            juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                              .withIconType (juce::MessageBoxIconType::InfoIcon)
                                              .withTitle ("XenSonar updated")
                                              .withMessage ("XenSonar " + newLabel + " (.deb) has replaced your earlier portable installation ("
                                                            + oldLabel + ") in the applications menu. Your settings, projects and plug-ins were kept.")
                                              .withButton ("OK", 0)
                                              .withAssociatedComponent (parent),
                                          [] (int) { updateFlowActive.store (false, std::memory_order_release); });
            return;
        }
        // If a shadowing portable launcher still exists (e.g. installed without SUDO_USER), ask explicitly instead of
        // silently switching behind the user's back.
        if (hasShadowingPortableEntry())
        {
            const auto oldVer = versionFile().loadFileAsString().trim();
            const auto oldBuild = buildFile().loadFileAsString().trim();
            const auto oldLabel = displayVersion (oldVer.isNotEmpty() ? oldVer : juce::String ("portable"), oldBuild);
            juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                              .withIconType (juce::MessageBoxIconType::QuestionIcon)
                                              .withTitle ("Replace old portable XenSonar in menu?")
                                              .withMessage ("Your applications menu still points to an older portable XenSonar (" + oldLabel
                                                            + "), which overrides this installed package (" + newLabel
                                                            + "). Replace the old menu launcher with this version? Your settings and projects stay.")
                                              .withButton ("Replace (Recommended)", 1)
                                              .withButton ("Keep old", 0)
                                              .withAssociatedComponent (parent),
                [safeParent, newLabel] (int result)
                {
                    if (result != 1)
                    {
                        updateFlowActive.store (false, std::memory_order_release);
                        return;
                    }
                    juce::Thread::launch ([safeParent, newLabel]
                    {
                        const bool ok = removeShadowingPortableInstall();
                        juce::MessageManager::callAsync ([safeParent, newLabel, ok]
                        {
                            if (safeParent == nullptr)
                            {
                                updateFlowActive.store (false, std::memory_order_release);
                                return;
                            }
                            juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                                              .withIconType (ok ? juce::MessageBoxIconType::InfoIcon : juce::MessageBoxIconType::WarningIcon)
                                                              .withTitle ("XenSonar")
                                                              .withMessage (ok ? ("Done. Your applications menu now starts XenSonar " + newLabel + ".")
                                                                               : juce::String ("Another XenSonar update is currently running. Please try again shortly."))
                                                              .withButton ("OK", 0)
                                                              .withAssociatedComponent (safeParent.getComponent()),
                                                          [] (int) { updateFlowActive.store (false, std::memory_order_release); });
                        });
                    });
                });
            return;
        }
        updateFlowActive.store (false, std::memory_order_release);
        return;
    }

    if (self == installedExe())
    {
        updateFlowActive.store (false, std::memory_order_release);
        return;                                                // already running the menu-installed copy
    }

    // Perform binary comparison and metadata checks off the message thread so startup/UI never stalls.
    juce::Thread::launch ([self, appVer, currentBuild, newLabel, safeParent]
    {
        struct ProbeResult
        {
            bool shouldPrompt = false;
            bool present = false;
            bool debAlsoPresent = false;
            juce::String oldLabel;
        };

        ProbeResult probe;
        {
            ScopedUpdateLock lock;
            if (! lock.locked)
            {
                xenLog ("linux integration: update lock busy, skipping portable update prompt");
                updateFlowActive.store (false, std::memory_order_release);
                return;
            }
            const bool present = installedExe().existsAsFile() && menuEntry().existsAsFile();
            if (present && filesEqual (self, installedExe()))
            {
                updateFlowActive.store (false, std::memory_order_release);
                return;                                        // exact same binary is already installed in the menu
            }
            const auto choice = choiceFile().loadFileAsString().trim();
            if (! present && choice == "never")
            {
                updateFlowActive.store (false, std::memory_order_release);
                return;                                        // user declined initial install
            }
            if (present && choice == ("skip:" + currentBuild))
            {
                updateFlowActive.store (false, std::memory_order_release);
                return;                                        // user already declined replacing with this exact build
            }

            const auto oldVer = versionFile().loadFileAsString().trim();
            const auto oldBuild = buildFile().loadFileAsString().trim();
            probe.shouldPrompt = true;
            probe.present = present;
            probe.oldLabel = displayVersion (oldVer.isNotEmpty() ? oldVer : juce::String ("installed"), oldBuild);
            probe.debAlsoPresent = juce::File ("/usr/bin/XenSonar").existsAsFile();
        }

        if (! probe.shouldPrompt)
        {
            updateFlowActive.store (false, std::memory_order_release);
            return;
        }

        juce::MessageManager::callAsync ([self, appVer, currentBuild, newLabel, safeParent, probe]
        {
            if (safeParent == nullptr)
            {
                updateFlowActive.store (false, std::memory_order_release);
                return;
            }

            const auto title = probe.present ? juce::String ("Replace XenSonar in your applications?")
                                             : juce::String ("Add XenSonar to your applications?");
            juce::String text = probe.present
                ? "Your applications menu currently has XenSonar " + probe.oldLabel + ".\nReplace it with this version ("
                      + newLabel + ")? Your settings, projects, rack and plug-ins stay."
                : juce::String ("XenSonar (" + newLabel + ") will appear in your applications menu and start with one click. "
                                "It is copied into your home folder, so the downloaded folder can be deleted afterwards. "
                                "No password, nothing outside your home folder.");
            if (probe.debAlsoPresent)
                text << "\n\nNote: a system .deb package is also installed at /usr/bin/XenSonar. "
                        "Installing here makes your menu launch this portable build instead.";

            juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                              .withIconType (juce::MessageBoxIconType::QuestionIcon)
                                              .withTitle (title)
                                              .withMessage (text)
                                              .withButton (probe.present ? "Replace" : "Add", 1)
                                              .withButton ("Not now", 0)
                                              .withButton (probe.present ? "Skip this build" : "Never ask", 2)
                                              .withAssociatedComponent (safeParent.getComponent()),
                [self, appVer, currentBuild, safeParent, present = probe.present] (int result)
                {
                    if (result == 2)
                    {
                        choiceFile().getParentDirectory().createDirectory();
                        choiceFile().replaceWithText (present ? ("skip:" + currentBuild) : juce::String ("never"));
                        updateFlowActive.store (false, std::memory_order_release);
                        return;
                    }
                    if (result != 1)
                    {
                        updateFlowActive.store (false, std::memory_order_release);
                        return;
                    }
                    // Copy & replace off the message thread under the shared .update.lock.
                    juce::Thread::launch ([self, appVer, currentBuild, safeParent, present]
                    {
                        juce::String error;
                        const bool ok = install (self, appVer, currentBuild, error);
                        juce::MessageManager::callAsync ([safeParent, present, ok, error]
                        {
                            if (safeParent == nullptr)
                            {
                                updateFlowActive.store (false, std::memory_order_release);
                                return;
                            }
                            juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                                              .withIconType (ok ? juce::MessageBoxIconType::InfoIcon : juce::MessageBoxIconType::WarningIcon)
                                                              .withTitle ("XenSonar")
                                                              .withMessage (ok ? juce::String (present ? "Done. Your installed XenSonar has been updated. "
                                                                                                         "You can delete the downloaded folder."
                                                                                                       : "Done. XenSonar is now in your applications menu. "
                                                                                                         "You can delete the downloaded folder.")
                                                                               : "That did not work: " + error + ". XenSonar keeps running from here.")
                                                              .withButton ("OK", 0)
                                                              .withAssociatedComponent (safeParent.getComponent()),
                                                          [] (int) { updateFlowActive.store (false, std::memory_order_release); });
                        });
                    });
                });
        });
    });
}
#else
void LinuxIntegration::offerIfUseful (juce::Component*) {}
void LinuxIntegration::markFilesWithIcon() {}
#endif
