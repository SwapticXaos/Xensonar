XenSonar Desktop for Linux (64-bit)

Install / Update (recommended):
         Right-click "install.sh" -> "Run as a Program" (or run ./install.sh in a terminal).
         It shows the old and new version/build, asks for confirmation, installs XenSonar into
         ~/.local/share/XenSonar/app, updates your applications menu, and starts the new build.
         No password needed; your settings, projects, rack and plug-ins stay untouched.
         After installing, this downloaded folder can be deleted.

Start directly without installing:
         Double-click "XenSonar" in this folder. On start it also offers to add/replace itself
         in your applications menu.

Remove:  delete ~/.local/share/XenSonar/app and ~/.local/share/applications/xensonar.desktop
         (settings and rack: ~/.config/XenSonar, page data: ~/.local/share/XenSonar).
Sound:   Native low-latency JUCE engine is enabled by default on Linux (ALSA / JACK / PipeWire
         can be chosen in Native -> Audio device and buffer).
Needs:   WebKitGTK 4.1 (libwebkit2gtk-4.1-0; part of Ubuntu 22.04+ desktops) and GTK 3.

Licence: GNU AGPL v3, see LICENSE.md. Source: https://github.com/SwapticXaos/Xensonar
