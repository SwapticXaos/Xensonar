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
string(FIND "${src}" "XEN_WEBVIEW_GPU" done)
if(NOT done EQUAL -1)
  return()
endif()
set(old "static constexpr int webkitHadwareAccelerationPolicyNeverFlag = 2;")
string(FIND "${src}" "${old}" at)
if(at EQUAL -1)
  message(WARNING "XenSonar: JUCE web view source changed, GPU drawing patch not applied")
  return()
endif()
string(REPLACE "${old}"
  "const int webkitHadwareAccelerationPolicyNeverFlag = SystemStats::getEnvironmentVariable (\"XEN_WEBVIEW_GPU\", {}) == \"1\" ? 0 : 2; // XenSonar DESKTOP-GFX-01"
  src "${src}")
file(WRITE "${f}" "${src}")
message(STATUS "XenSonar: JUCE web view may use GPU drawing (XEN_WEBVIEW_GPU)")
