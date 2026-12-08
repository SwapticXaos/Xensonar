#pragma once
#include <JuceHeader.h>

/* DESKTOP-LINUX-01: click-only setup on Linux, no terminal, no password.

   The portable download is a folder (XenSonar/XenSonar, double-click to start). On such a start XenSonar offers once to
   add itself to the applications menu: it copies itself to ~/.local/share/XenSonar/app (XDG_DATA_HOME), writes its icon there
   and a menu entry to ~/.local/share/applications/xensonar.desktop. Everything stays in the user's home; the downloaded
   folder can be deleted afterwards. A newer download offers to update that copy.

   Not offered when XenSonar runs from a system package (/usr, /opt), from the copy itself, or in self-test mode.
   "Never ask" is remembered in ~/.config/XenSonar/integration.txt. Does nothing on other systems. */
namespace LinuxIntegration
{
    void offerIfUseful (juce::Component* parent);

    /* DESKTOP-ICON-03: Linux programs carry no icon of their own, so the file manager showed its generic
       "application" gear for XenSonar. At every start the portable copy gives itself (and its folder) XenSonar's icon
       through GNOME's file metadata (gio set … metadata::custom-icon); the icon file lives in
       ~/.local/share/XenSonar/icons. Shown from the first start on; not for /usr, /opt or self-test runs. */
    void markFilesWithIcon();
}
