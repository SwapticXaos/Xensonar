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
            const int want = (int) juce::jmin<juce::int64> (kBuf, remaining);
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

    // If a user previously added a portable copy (~/.local/share/applications/xensonar.desktop) and later installs
    // the system .deb (/usr/bin/XenSonar), XDG menus prefer the user-local entry and keep launching the old binary!
    // Remove only the shadowing launcher and ~/.local/share/XenSonar/app binary folder; user storage stays untouched.
    void removeShadowingPortableInstall()
    {
        const auto entry = menuEntry();
        if (! entry.existsAsFile())
            return;
        const auto text = entry.loadFileAsString();
        const auto portablePath = appDir().getFullPathName();
        if (! text.contains (portablePath))
            return;
        entry.deleteFile();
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
    if (path.startsWith ("/usr/") || path.startsWith ("/opt/") || path.startsWith ("/snap/"))
    {
        removeShadowingPortableInstall();
        return;                                                // system package (.deb) is now the active launcher
    }
    if (self == installedExe())
        return;                                                // already running the menu-installed copy
    if (choiceFile().loadFileAsString().trim() == "never")
        return;

    const bool present = installedExe().existsAsFile() && menuEntry().existsAsFile();
    if (present && filesEqual (self, installedExe()))
        return;                                                // exact same binary is already installed in the menu

    const auto oldVer = versionFile().loadFileAsString().trim();
    const auto oldBuild = buildFile().loadFileAsString().trim();
    const auto oldLabel = displayVersion (oldVer.isNotEmpty() ? oldVer : juce::String ("installed"), oldBuild);
    const auto newLabel = displayVersion (version(), buildId());

    const auto title = present ? juce::String ("Update XenSonar in your applications?")
                               : juce::String ("Add XenSonar to your applications?");
    const auto text = present
        ? "Your applications menu has XenSonar " + oldLabel + ". Replace it with this build ("
              + newLabel + ")? Your settings, rack and plug-ins stay."
        : juce::String ("XenSonar then appears in your applications menu (search for \"XenSonar\") and starts with one click. "
                        "It is copied into your home folder, so the downloaded folder can be deleted afterwards. "
                        "No password, nothing outside your home folder.");

    juce::Component::SafePointer<juce::Component> safeParent (parent);
    juce::AlertWindow::showAsync (juce::MessageBoxOptions()
                                      .withIconType (juce::MessageBoxIconType::QuestionIcon)
                                      .withTitle (title)
                                      .withMessage (text)
                                      .withButton (present ? "Update" : "Add", 1)
                                      .withButton ("Not now", 0)
                                      .withButton ("Never ask", 2)
                                      .withAssociatedComponent (parent),
        [safeParent, present] (int result)
        {
            if (result == 2)
            {
                choiceFile().getParentDirectory().createDirectory();
                choiceFile().replaceWithText ("never");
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
