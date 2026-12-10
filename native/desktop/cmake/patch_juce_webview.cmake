# DESKTOP-GFX-01 (Linux): JUCE sets the web view's hardware acceleration policy to NEVER, so WebKit paints every frame
# of the page (canvas, particles, waves, Room 3 gate, scrolling) on the CPU. This lets the shell choose at start:
# XEN_WEBVIEW_GPU=1 in the environment (set by Main.cpp from the "Drawing" setting) asks for ALWAYS (1) instead,
# keeping 2D canvas, CSS transforms/masks, and page scrolling on the GPU compositor rather than falling back to CPU.
# Run as a script: cmake -DJUCE_DIR=<juce checkout> -P patch_juce_webview.cmake (default: the current directory, as
# FetchContent's PATCH_COMMAND runs it). Idempotent: a marker in the file.
if(NOT JUCE_DIR)
  set(JUCE_DIR "${CMAKE_CURRENT_BINARY_DIR}")
endif()
set(f "${JUCE_DIR}/modules/juce_gui_extra/native/juce_WebBrowserComponent_linux.cpp")
if(NOT EXISTS "${f}")
  return()
endif()
file(READ "${f}" src)
set(changed FALSE)

set(gpu_patch_always "const int webkitHadwareAccelerationPolicyNeverFlag = SystemStats::getEnvironmentVariable (\"XEN_WEBVIEW_GPU\", {}) == \"1\" ? 1 : 2; // XenSonar DESKTOP-GFX-01")
set(gpu_patch_ondemand "const int webkitHadwareAccelerationPolicyNeverFlag = SystemStats::getEnvironmentVariable (\"XEN_WEBVIEW_GPU\", {}) == \"1\" ? 0 : 2; // XenSonar DESKTOP-GFX-01")
string(FIND "${src}" "${gpu_patch_always}" done_gpu)
if(done_gpu EQUAL -1)
  string(FIND "${src}" "${gpu_patch_ondemand}" at_prev_gpu)
  if(NOT at_prev_gpu EQUAL -1)
    string(REPLACE "${gpu_patch_ondemand}" "${gpu_patch_always}" src "${src}")
    set(changed TRUE)
    message(STATUS "XenSonar: upgraded JUCE web view GPU policy from ON_DEMAND (0) to ALWAYS (1)")
  else()
    set(old_gpu "static constexpr int webkitHadwareAccelerationPolicyNeverFlag = 2;")
    string(FIND "${src}" "${old_gpu}" at_gpu)
    if(at_gpu EQUAL -1)
      message(WARNING "XenSonar: JUCE web view source changed, GPU drawing patch not applied")
    else()
      string(REPLACE "${old_gpu}" "${gpu_patch_always}" src "${src}")
      set(changed TRUE)
      message(STATUS "XenSonar: JUCE web view may use GPU drawing ALWAYS (XEN_WEBVIEW_GPU)")
    endif()
  endif()
endif()

# DESKTOP-AUTOPLAY-01 & DESKTOP-SHELL-01 (Linux): XenSonar is a standalone desktop instrument, not an untrusted ad page.
# - Allow Web Audio autoplay on this WebView (avoids Power / MIDI / hotkey stalls in Web View mode).
# - Disable GTK3 overlay scrollbars on GtkSettings so scrollbars stay visible before, during and after scrolling.
# - Enable smooth scrolling and set the WebKitWebView background to XenSonar's dark obsidian (#050608) so startup and
#   window resizing never flash white.
string(FIND "${src}" "XEN_WEBVIEW_SHELL_POLISH" done_ap)
set(canvas_gpu_snippet "        if (SystemStats::getEnvironmentVariable (\"XEN_WEBVIEW_GPU\", {}) == \"1\") // XEN_WEBVIEW_CANVAS_GPU\n        {\n            if (auto* fn = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_enable_2d_canvas_acceleration\")))\n                fn (settings, 1);\n            else if (auto* fnLegacy = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_enable_accelerated_2d_canvas\")))\n                fnLegacy (settings, 1);\n            if (auto* fnGl = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_enable_webgl\")))\n                fnGl (settings, 1);\n        }")
if(done_ap EQUAL -1)
  set(old_decl "JUCE_DECLARE_SINGLETON_SINGLETHREADED_MINIMAL_INLINE (WebKitSymbols)")
  set(old_new "auto* webviewWidget = WebKitSymbols::getInstance()->juce_webkit_web_view_new_with_settings (settings);")
  string(FIND "${src}" "${old_decl}" at_decl)
  string(FIND "${src}" "${old_new}" at_new)
  if(at_decl EQUAL -1 OR at_new EQUAL -1)
    message(WARNING "XenSonar: JUCE web view source changed, autoplay/shell polish patch not applied")
  else()
    set(helper "GtkWidget* xenCreateWebViewAllowAutoplay (WebKitSettings* settings) // XEN_WEBVIEW_AUTOPLAY XEN_WEBVIEW_SHELL_POLISH\n    {\n        using SetBoolFn = void (*) (WebKitSettings*, int);\n        if (auto* fn = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_media_playback_requires_user_gesture\")))\n            fn (settings, 0);\n        if (auto* fn = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_enable_smooth_scrolling\")))\n            fn (settings, 1);\n${canvas_gpu_snippet}\n        using GtkSettingsDefaultFn = void* (*) ();\n        using GObjectSetFn = void (*) (void*, const char*, ...);\n        auto* getGtkSettings = reinterpret_cast<GtkSettingsDefaultFn> (gtkLib.getFunction (\"gtk_settings_get_default\"));\n        auto* gObjSet        = reinterpret_cast<GObjectSetFn> (gtkLib.getFunction (\"g_object_set\"));\n        if (getGtkSettings && gObjSet)\n        {\n            if (auto* gs = getGtkSettings())\n                gObjSet (gs, \"gtk-overlay-scrolling\", 0, nullptr);\n        }\n        GtkWidget* w = nullptr;\n        using GetTypeFn = unsigned long (*) ();\n        using PoliciesNewFn = void* (*) (const char*, ...);\n        using ObjNewFn = void* (*) (unsigned long, const char*, ...);\n        auto* getType = reinterpret_cast<GetTypeFn> (webkitLib.getFunction (\"webkit_web_view_get_type\"));\n        auto* makePol = reinterpret_cast<PoliciesNewFn> (webkitLib.getFunction (\"webkit_website_policies_new_with_policies\"));\n        auto* objNew  = reinterpret_cast<ObjNewFn> (gtkLib.getFunction (\"g_object_new\"));\n        if (getType && makePol && objNew)\n        {\n            if (auto* pol = makePol (\"autoplay\", 0, nullptr))\n            {\n                w = static_cast<GtkWidget*> (objNew (getType(), \"settings\", settings, \"website-policies\", pol, nullptr));\n                juce_g_object_unref (pol);\n            }\n        }\n        if (w == nullptr)\n            w = juce_webkit_web_view_new_with_settings (settings);\n        if (w != nullptr)\n        {\n            struct XenGdkRgba { double red, green, blue, alpha; };\n            using SetBgFn = void (*) (void*, const XenGdkRgba*);\n            if (auto* setBg = reinterpret_cast<SetBgFn> (webkitLib.getFunction (\"webkit_web_view_set_background_color\")))\n            {\n                const XenGdkRgba darkBg { 5.0 / 255.0, 6.0 / 255.0, 8.0 / 255.0, 1.0 };\n                setBg (w, &darkBg);\n            }\n        }\n        return w;\n    }\n\n    JUCE_DECLARE_SINGLETON_SINGLETHREADED_MINIMAL_INLINE (WebKitSymbols)")
    string(REPLACE "${old_decl}" "${helper}" src "${src}")
    string(REPLACE "${old_new}"
      "auto* webviewWidget = WebKitSymbols::getInstance()->xenCreateWebViewAllowAutoplay (settings); // XEN_WEBVIEW_AUTOPLAY XEN_WEBVIEW_SHELL_POLISH"
      src "${src}")
    set(changed TRUE)
    message(STATUS "XenSonar: JUCE web view allows autoplay + 2D canvas GPU + dark bg + non-overlay scrollbars (DESKTOP-AUTOPLAY-01 / DESKTOP-SHELL-01)")
  endif()
else()
  string(FIND "${src}" "XEN_WEBVIEW_CANVAS_GPU" done_canvas_gpu)
  if(done_canvas_gpu EQUAL -1)
    set(smooth_anchor "        if (auto* fn = reinterpret_cast<SetBoolFn> (webkitLib.getFunction (\"webkit_settings_set_enable_smooth_scrolling\")))\n            fn (settings, 1);")
    string(FIND "${src}" "${smooth_anchor}" at_smooth)
    if(NOT at_smooth EQUAL -1)
      string(REPLACE "${smooth_anchor}" "${smooth_anchor}\n${canvas_gpu_snippet}" src "${src}")
      set(changed TRUE)
      message(STATUS "XenSonar: upgraded cached JUCE web view patch with 2D canvas GPU acceleration (XEN_WEBVIEW_CANVAS_GPU)")
    endif()
  endif()
endif()

if(changed)
  file(WRITE "${f}" "${src}")
endif()
