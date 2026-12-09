# DESKTOP-GFX-01 (Linux): JUCE sets the web view's hardware acceleration policy to NEVER, so WebKit paints every frame
# of the page (canvas, particles, waves) on the CPU. This lets the shell choose at start: XEN_WEBVIEW_GPU=1 in the
# environment (set by Main.cpp from the "Drawing" setting) asks for ON_DEMAND (0) instead.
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

string(FIND "${src}" "XEN_WEBVIEW_GPU" done_gpu)
if(done_gpu EQUAL -1)
  set(old_gpu "static constexpr int webkitHadwareAccelerationPolicyNeverFlag = 2;")
  string(FIND "${src}" "${old_gpu}" at_gpu)
  if(at_gpu EQUAL -1)
    message(WARNING "XenSonar: JUCE web view source changed, GPU drawing patch not applied")
  else()
    string(REPLACE "${old_gpu}"
      "const int webkitHadwareAccelerationPolicyNeverFlag = SystemStats::getEnvironmentVariable (\"XEN_WEBVIEW_GPU\", {}) == \"1\" ? 0 : 2; // XenSonar DESKTOP-GFX-01"
      src "${src}")
    set(changed TRUE)
    message(STATUS "XenSonar: JUCE web view may use GPU drawing (XEN_WEBVIEW_GPU)")
  endif()
endif()

# DESKTOP-AUTOPLAY-01 (Linux): XenSonar is a standalone desktop instrument, not an untrusted ad page.
# WebKitGTK's default autoplay gate blocks AudioContext.resume() without a browser gesture, which can
# stall Power / MIDI / hotkey audio startup in Web View mode. Allow Web Audio autoplay on this WebView.
string(FIND "${src}" "XEN_WEBVIEW_AUTOPLAY" done_ap)
if(done_ap EQUAL -1)
  set(old_decl "JUCE_DECLARE_SINGLETON_SINGLETHREADED_MINIMAL_INLINE (WebKitSymbols)")
  set(old_new "auto* webviewWidget = WebKitSymbols::getInstance()->juce_webkit_web_view_new_with_settings (settings);")
  string(FIND "${src}" "${old_decl}" at_decl)
  string(FIND "${src}" "${old_new}" at_new)
  if(at_decl EQUAL -1 OR at_new EQUAL -1)
    message(WARNING "XenSonar: JUCE web view source changed, autoplay patch not applied")
  else()
    set(helper "GtkWidget* xenCreateWebViewAllowAutoplay (WebKitSettings* settings) // XEN_WEBVIEW_AUTOPLAY\n    {\n        using SetGestureFn = void (*) (WebKitSettings*, int);\n        if (auto* fn = reinterpret_cast<SetGestureFn> (webkitLib.getFunction (\"webkit_settings_set_media_playback_requires_user_gesture\")))\n            fn (settings, 0);\n        using GetTypeFn = unsigned long (*) ();\n        using PoliciesNewFn = void* (*) (const char*, ...);\n        using ObjNewFn = void* (*) (unsigned long, const char*, ...);\n        auto* getType = reinterpret_cast<GetTypeFn> (webkitLib.getFunction (\"webkit_web_view_get_type\"));\n        auto* makePol = reinterpret_cast<PoliciesNewFn> (webkitLib.getFunction (\"webkit_website_policies_new_with_policies\"));\n        auto* objNew  = reinterpret_cast<ObjNewFn> (gtkLib.getFunction (\"g_object_new\"));\n        if (getType && makePol && objNew)\n        {\n            if (auto* pol = makePol (\"autoplay\", 0, nullptr))\n            {\n                auto* w = static_cast<GtkWidget*> (objNew (getType(), \"settings\", settings, \"website-policies\", pol, nullptr));\n                juce_g_object_unref (pol);\n                if (w != nullptr) return w;\n            }\n        }\n        return juce_webkit_web_view_new_with_settings (settings);\n    }\n\n    JUCE_DECLARE_SINGLETON_SINGLETHREADED_MINIMAL_INLINE (WebKitSymbols)")
    string(REPLACE "${old_decl}" "${helper}" src "${src}")
    string(REPLACE "${old_new}"
      "auto* webviewWidget = WebKitSymbols::getInstance()->xenCreateWebViewAllowAutoplay (settings); // XEN_WEBVIEW_AUTOPLAY"
      src "${src}")
    set(changed TRUE)
    message(STATUS "XenSonar: JUCE web view allows Web Audio autoplay (DESKTOP-AUTOPLAY-01)")
  endif()
endif()

if(changed)
  file(WRITE "${f}" "${src}")
endif()
