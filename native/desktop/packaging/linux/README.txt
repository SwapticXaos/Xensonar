XenSonar Desktop for Linux (64-bit)

Install / Update (recommended — 1 click, no password needed):
         Double-click "Install XenSonar" (or right-click "install.sh" -> "Run as a Program",
         or run ./install.sh in a terminal).
         It installs or updates XenSonar in ~/.local/share/XenSonar/app, adds it to your
         applications menu, creates ~/.local/bin/xensonar, and launches the new build.
         Your settings, projects, rack and plug-ins stay untouched.
         After installing, this downloaded folder can be deleted.

Lightweight future updates (~1.5–15 MB instead of ~100 MB):
         Open "Native ▾ -> Updates" inside XenSonar to fetch SHA-256-verified delta updates
         in one click with automatic rollback safety — Chromium is reused automatically.

Start directly without installing:
         Double-click "XenSonar" in this folder. On start it also offers to install/replace
         itself in your applications menu.

Remove:  Run ~/.local/share/XenSonar/app/uninstall.sh (removes app & menu icon while
         preserving your settings and projects in ~/.config/XenSonar and ~/.local/share/XenSonar).

Engine:  Bundled Pro-Audio Chromium studio shell + C++20 Studio Engine (VST3/LV2 rack,
         multi-core DSP, native libFLAC). ALSA stays free in Direct mode so audio flows
         crackle-free; ALSA / JACK / PipeWire can be switched live in Native ▾.

Licence: GNU AGPL v3, see LICENSE.md. Source: https://github.com/SwapticXaos/Xensonar
