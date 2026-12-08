XenSonar Desktop for Linux (64-bit)

Start:   double-click "XenSonar" in this folder.
Menu:    on the first start XenSonar asks "Add XenSonar to your applications?".
         Click "Add": it copies itself into your home folder (~/.local/share/XenSonar/app)
         and appears in your applications menu. No password, nothing outside your home folder.
         This folder can be deleted afterwards. A newer download offers to update that copy.
Remove:  delete ~/.local/share/XenSonar/app and ~/.local/share/applications/xensonar.desktop
         (settings and rack: ~/.config/XenSonar, page data: ~/.local/share/XenSonar).
Sound:   ALSA by default; JACK / PipeWire can be chosen in Native Rack -> Audio settings.
Needs:   WebKitGTK 4.1 (libwebkit2gtk-4.1-0; part of Ubuntu 22.04+ desktops) and GTK 3.

Licence: GNU AGPL v3, see LICENSE.md. Source: https://github.com/SwapticXaos/Xensonar
