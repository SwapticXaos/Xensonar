#include "LinuxIntegration.h"
#include "BinaryData.h"
#include "Log.h"
#include <cstring>

#if JUCE_LINUX
namespace
{
    juce::File dataHome()
    {
        const auto xdg = juce::SystemStats::getEnvironmentVariable ("XDG_DATA_HOME", {});
        if (juce::File::isAbsolutePath (xdg))
            return juce::File (xdg);
        return juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile (".local/share");
    }

    // ~/.local/share/XenSonar itself holds the web view's storage (localStorage, IndexedDB): the program goes beside it
    juce::File appDir()       { return dataHome().getChildFile ("XenSonar/app"); }
    juce::File installedExe() { return appDir().getChildFile ("XenSonar"); }
    juce::File versionFile()  { return appDir().getChildFile ("version.txt"); }
    juce::File buildFile()    { return appDir().getChildFile ("build.txt"); }
    juce::File menuEntry()    { return dataHome().getChildFile ("applications/xensonar.desktop"); }
    juce::File choiceFile()
    {
        return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("XenSonar/integration.txt");
    }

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
    void removeShadowingPortableInstall()
    {
        if (! hasShadowingPortableEntry())
            return;
        menuEntry().deleteFile();
        if (appDir().isDirectory())
            appDir().deleteRecursively();
        refreshDesktopMenuAsync();
        xenLog ("linux integration: removed shadowing portable launcher so the installed system package takes over");
    }

    bool install (juce::String& error)
    {
        const auto self = juce::File::getSpecialLocation (juce::File::currentExecutableFile);
        if (! appDir().createDirectory())               { error = "cannot create " + appDir().getFullPathName(); return false; }
        // copy next to it, then rename: replacing a binary in place fails while that copy runs
        const auto tmp = appDir().getChildFile ("XenSonar.new");
        tmp.deleteFile();
        if (! self.copyFileTo (tmp))                    { error = "cannot copy XenSonar to " + appDir().getFullPathName(); return false; }
        tmp.setExecutePermission (true);
        if (! tmp.moveFileTo (installedExe()))          { tmp.deleteFile(); error = "cannot replace " + installedExe().getFullPathName(); return false; }
        const auto icon = writeIcon (appDir());
        versionFile().replaceWithText (version());
        buildFile().replaceWithText (buildId());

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
        xenLog ("linux integration: installed " + displayVersion (version(), buildId()) + " to " + appDir().getFullPathName());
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
    const auto icon = writeIcon (dataHome().getChildFile ("XenSonar/icons"));
    const auto uri = juce::URL (icon).toString (false);
    // runs off the message thread: gio may take a moment on a slow session bus
    juce::Thread::launch ([self, uri]
    {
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
    const auto self = juce::File::getSpecialLocation (juce::File::currentExecutableFile);
    const auto path = self.getFullPathName();
    const auto newLabel = displayVersion (version(), buildId());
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
                                          nullptr);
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
                        return;
                    removeShadowingPortableInstall();
                    juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                                      .withIconType (juce::MessageBoxIconType::InfoIcon)
                                                      .withTitle ("XenSonar")
                                                      .withMessage ("Done. Your applications menu now starts XenSonar " + newLabel + ".")
                                                      .withButton ("OK", 0)
                                                      .withAssociatedComponent (safeParent.getComponent()),
                                                  nullptr);
                });
        }
        return;
    }

    if (self == installedExe())
        return;                                                // already running the menu-installed copy

    const bool present = installedExe().existsAsFile() && menuEntry().existsAsFile();
    if (present && filesEqual (self, installedExe()))
        return;                                                // exact same binary is already installed in the menu

    const auto choice = choiceFile().loadFileAsString().trim();
    if (! present && choice == "never")
        return;                                                // user declined initial install
    if (present && choice == ("skip:" + buildId()))
        return;                                                // user already declined replacing with this exact build

    const auto oldVer = versionFile().loadFileAsString().trim();
    const auto oldBuild = buildFile().loadFileAsString().trim();
    const auto oldLabel = displayVersion (oldVer.isNotEmpty() ? oldVer : juce::String ("installed"), oldBuild);
    const bool debAlsoPresent = juce::File ("/usr/bin/XenSonar").existsAsFile();

    const auto title = present ? juce::String ("Replace XenSonar in your applications?")
                               : juce::String ("Add XenSonar to your applications?");
    juce::String text = present
        ? "Your applications menu currently has XenSonar " + oldLabel + ".\nReplace it with this version ("
              + newLabel + ")? Your settings, projects, rack and plug-ins stay."
        : juce::String ("XenSonar (" + newLabel + ") will appear in your applications menu and start with one click. "
                        "It is copied into your home folder, so the downloaded folder can be deleted afterwards. "
                        "No password, nothing outside your home folder.");
    if (debAlsoPresent)
        text << "\n\nNote: a system .deb package is also installed at /usr/bin/XenSonar. "
                "Installing here makes your menu launch this portable build instead.";

    const auto currentBuild = buildId();
    juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                      .withIconType (juce::MessageBoxIconType::QuestionIcon)
                                      .withTitle (title)
                                      .withMessage (text)
                                      .withButton (present ? "Replace" : "Add", 1)
                                      .withButton ("Not now", 0)
                                      .withButton (present ? "Skip this build" : "Never ask", 2)
                                      .withAssociatedComponent (parent),
        [safeParent, present, currentBuild] (int result)
        {
            if (result == 2)
            {
                choiceFile().getParentDirectory().createDirectory();
                choiceFile().replaceWithText (present ? ("skip:" + currentBuild) : juce::String ("never"));
                return;
            }
            if (result != 1)
                return;
            juce::String error;
            const bool ok = install (error);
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
                                          nullptr);
        });
}
#else
void LinuxIntegration::offerIfUseful (juce::Component*) {}
void LinuxIntegration::markFilesWithIcon() {}
#endif
