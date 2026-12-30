# XenSonar Desktop — native shell (JUCE 9). The existing web instrument (index.html) runs unchanged in an embedded
# WebView served from 127.0.0.1; audio leaves through a native device and a VST3 / AU / LV2 plug-in host.
# Build:  cmake -S native/desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release && cmake --build build/desktop
# JUCE:   fetched (tag below) unless -DXEN_JUCE_DIR=/path/to/JUCE is given.
cmake_minimum_required(VERSION 3.22)
project(XenSonarDesktop VERSION 0.3.1 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(APPLE)
  enable_language(OBJCXX)
  set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "")
endif()

set(XEN_JUCE_TAG "9.0.7" CACHE STRING "JUCE release tag")
set(XEN_JUCE_DIR "" CACHE PATH "Local JUCE checkout (optional)")
set(XEN_BUILD_ID "" CACHE STRING "Monotonic build identifier for clean upgrades")
if(NOT XEN_BUILD_ID)
  string(TIMESTAMP XEN_BUILD_ID "%Y%m%d.%H%M" UTC)
endif()
# DESKTOP-GFX-01: cmake/patch_juce_webview.cmake lets the Linux web view draw with the GPU (see there)
set(XEN_JUCE_PATCH ${CMAKE_CURRENT_SOURCE_DIR}/cmake/patch_juce_webview.cmake)
if(XEN_JUCE_DIR)
  execute_process(COMMAND ${CMAKE_COMMAND} -DJUCE_DIR=${XEN_JUCE_DIR} -P ${XEN_JUCE_PATCH})
  add_subdirectory(${XEN_JUCE_DIR} ${CMAKE_BINARY_DIR}/JUCE)
else()
  include(FetchContent)
  FetchContent_Declare(JUCE GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG ${XEN_JUCE_TAG} GIT_SHALLOW TRUE
    PATCH_COMMAND ${CMAKE_COMMAND} -DJUCE_DIR=<SOURCE_DIR> -P ${XEN_JUCE_PATCH})
  FetchContent_MakeAvailable(JUCE)
  if(DEFINED juce_SOURCE_DIR)
    execute_process(COMMAND ${CMAKE_COMMAND} -DJUCE_DIR=${juce_SOURCE_DIR} -P ${XEN_JUCE_PATCH})
  endif()
endif()

set(XEN_ROOT ${CMAKE_CURRENT_SOURCE_DIR}/../..)

option(BUILD_TESTING "Build native shell and audio graph tests" OFF)
include(CTest)
if(BUILD_TESTING)
  add_executable(xen_native_resampler_test tests/native_resampler.cpp)
  target_compile_definitions(xen_native_resampler_test PRIVATE JUCE_USE_CURL=0)
  target_link_libraries(xen_native_resampler_test PRIVATE juce::juce_audio_basics)
  add_test(NAME xen_native_resampler_test COMMAND xen_native_resampler_test)

  find_package(Threads REQUIRED)
  add_executable(xen_server_lifetime_test tests/server_lifetime.cpp Source/LocalServer.cpp)
  target_compile_definitions(xen_server_lifetime_test PRIVATE JUCE_USE_CURL=0)
  target_link_libraries(xen_server_lifetime_test PRIVATE Threads::Threads juce::juce_core)
  add_test(NAME xen_server_lifetime_test COMMAND xen_server_lifetime_test)

  add_executable(xen_plugin_lifetime_test tests/plugin_lifetime.cpp)
  target_link_libraries(xen_plugin_lifetime_test PRIVATE Threads::Threads)
  add_test(NAME xen_plugin_lifetime_test COMMAND xen_plugin_lifetime_test)

  add_executable(xen_event_telemetry_test tests/event_telemetry.cpp)
  add_test(NAME xen_event_telemetry_test COMMAND xen_event_telemetry_test)

  add_executable(xen_spectrogram_cancel_test tests/spectrogram_cancel.cpp ${XEN_ROOT}/native/graph/xg_spectrogram.cpp)
  target_include_directories(xen_spectrogram_cancel_test PRIVATE ${XEN_ROOT}/native/graph)
  target_link_libraries(xen_spectrogram_cancel_test PRIVATE Threads::Threads)
  add_test(NAME xen_spectrogram_cancel_test COMMAND xen_spectrogram_cancel_test)

  add_executable(xen_slot_midi_queue_test tests/slot_midi_queue.cpp)
  target_link_libraries(xen_slot_midi_queue_test PRIVATE Threads::Threads)
  add_test(NAME xen_slot_midi_queue_test COMMAND xen_slot_midi_queue_test)
endif()

# NATIVE-GRAPH-01: the native Web Audio engine (JUCE-free, own folder; xg_render is its offline A/B renderer)
add_subdirectory(${XEN_ROOT}/native/graph ${CMAKE_BINARY_DIR}/graph)
file(READ ${XEN_ROOT}/package.json XEN_PKG)
string(REGEX MATCH "\"version\"[ ]*:[ ]*\"([^\"]+)\"" _ ${XEN_PKG})
set(XEN_WEB_VERSION ${CMAKE_MATCH_1})

juce_add_gui_app(XenSonarDesktop
  PRODUCT_NAME "XenSonar"
  COMPANY_NAME "XenSonar"
  BUNDLE_ID "org.xensonar.desktop"
  VERSION ${PROJECT_VERSION}
  ICON_BIG ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png
  NEEDS_WEB_BROWSER TRUE
  NEEDS_WEBVIEW2 TRUE
  NEEDS_CURL FALSE
  MICROPHONE_PERMISSION_ENABLED TRUE
  MICROPHONE_PERMISSION_TEXT "XenSonar records audio inputs when you ask it to."
  PLIST_TO_MERGE "<plist><dict><key>NSAppSleepDisabled</key><true/></dict></plist>"
  PLUGINHOST_AU TRUE)

juce_generate_juce_header(XenSonarDesktop)

target_sources(XenSonarDesktop PRIVATE
  Source/Main.cpp
  Source/LocalServer.cpp
  Source/AudioEngine.cpp
  Source/WebStreamProcessor.cpp
  Source/NativeAudioHost.cpp
  Source/RackWindow.cpp
  Source/ShellComponent.cpp
  Source/LinuxIntegration.cpp
  Source/LinuxWindowState.cpp
  Source/WebAudioOutput.cpp
  Source/WebViewDrawing.cpp)

if(APPLE)
  target_sources(XenSonarDesktop PRIVATE Source/MacOSActivity.mm)
endif()

# Linux (DESKTOP-LAT-02): a small GStreamer plugin gives WebKitGTK's Web Audio a low-latency sink. It is compiled into
# XenSonarDesktop only (via XenSonarGstSink) and written to the user's cache at start (WebAudioOutput.cpp). Needs
# libgstreamer1.0-dev to build; without it the shell builds as before and the web view keeps the system sink.
set(XEN_HAVE_GST_SINK 0)
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  find_package(PkgConfig REQUIRED)
  pkg_check_modules(XEN_GST IMPORTED_TARGET gstreamer-1.0)
  if(XEN_GST_FOUND)
    add_library(xensonarsink SHARED gst/xensonarsink.c)
    target_link_libraries(xensonarsink PRIVATE PkgConfig::XEN_GST)
    set_target_properties(xensonarsink PROPERTIES PREFIX "lib" OUTPUT_NAME "gstxensonarsink"
                          LIBRARY_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/gst")
    target_link_options(xensonarsink PRIVATE -s)
    set(XEN_GST_SINK_FILE "${CMAKE_BINARY_DIR}/gst/libgstxensonarsink.so")
    set_source_files_properties(${XEN_GST_SINK_FILE} PROPERTIES GENERATED TRUE)
    juce_add_binary_data(XenSonarGstSink
      HEADER_NAME GstSinkBinaryData.h
      NAMESPACE XenGstData
      SOURCES ${XEN_GST_SINK_FILE})
    add_dependencies(XenSonarGstSink xensonarsink)
    set(XEN_HAVE_GST_SINK 1)
  else()
    message(WARNING "gstreamer-1.0 development files not found: building without the low-latency web audio sink")
  endif()
endif()

# The web instrument and the desktop bridge script are compiled into the binary.
# Kept strictly free of GStreamer/WebKitGTK artifacts so XenSonarEngine never embeds or builds xensonarsink.
juce_add_binary_data(XenSonarWeb SOURCES
  ${XEN_ROOT}/index.html
  ${XEN_ROOT}/favicon.ico
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/desktop_bridge.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/desktop_worklet_url_policy.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/native_audio_shim.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/native_audio_transport.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/desktop_selftest_runner.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png
  ${CMAKE_CURRENT_SOURCE_DIR}/tests/selftest_basic.js)

target_compile_definitions(XenSonarDesktop PRIVATE
  JUCE_WEB_BROWSER=1
  XEN_HAVE_GST_SINK=${XEN_HAVE_GST_SINK}
  JUCE_USE_CURL=0
  JUCE_APPLICATION_NAME_STRING="$<TARGET_PROPERTY:XenSonarDesktop,JUCE_PRODUCT_NAME>"
  JUCE_APPLICATION_VERSION_STRING="$<TARGET_PROPERTY:XenSonarDesktop,JUCE_VERSION>"
  XEN_BUILD_ID="${XEN_BUILD_ID}"
  XEN_WEB_VERSION="${XEN_WEB_VERSION}"
  JUCE_PLUGINHOST_VST3=1
  JUCE_PLUGINHOST_LV2=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=$<IF:$<PLATFORM_ID:Windows>,1,0>
  JUCE_WASAPI=1
  JUCE_DIRECTSOUND=1
  JUCE_ALSA=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_JACK=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_USE_FLAC=1
  JUCE_USE_OGGVORBIS=1
  JUCE_DISPLAY_SPLASH_SCREEN=0
  JUCE_STRICT_REFCOUNTEDPOINTER=1
  JUCE_SILENCE_XCODE_15_LINKER_WARNING=1)

# Source files are UTF-8 (non-ASCII literals go through CharPointer_UTF8).
target_compile_options(XenSonarDesktop PRIVATE $<$<CXX_COMPILER_ID:MSVC>:/utf-8>)

target_link_libraries(XenSonarDesktop PRIVATE
  XenSonarWeb
  xg
  juce::juce_audio_utils
  juce::juce_audio_processors
  juce::juce_gui_extra
  juce::juce_dsp
  PUBLIC
  juce::juce_recommended_config_flags
  juce::juce_recommended_lto_flags
  juce::juce_recommended_warning_flags)
if(XEN_HAVE_GST_SINK)
  target_link_libraries(XenSonarDesktop PRIVATE XenSonarGstSink)
endif()

# Headless Linux studio engine sidecar for the Chromium/Electron shell (and Snap).
# Compiled with JUCE_WEB_BROWSER=0 so it never links WebKit2GTK / JavaScriptCore / GStreamer.
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  juce_add_gui_app(XenSonarEngine
    PRODUCT_NAME "XenSonar-Engine"
    COMPANY_NAME "XenSonar"
    BUNDLE_ID "org.xensonar.engine"
    VERSION ${PROJECT_VERSION}
    ICON_BIG ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png
    NEEDS_WEB_BROWSER FALSE
    NEEDS_CURL FALSE
    MICROPHONE_PERMISSION_ENABLED TRUE
    MICROPHONE_PERMISSION_TEXT "XenSonar records audio inputs when you ask it to.")

  juce_generate_juce_header(XenSonarEngine)

  target_sources(XenSonarEngine PRIVATE
    Source/Main.cpp
    Source/LocalServer.cpp
    Source/AudioEngine.cpp
    Source/WebStreamProcessor.cpp
    Source/NativeAudioHost.cpp
    Source/RackWindow.cpp)

  target_compile_definitions(XenSonarEngine PRIVATE
    JUCE_WEB_BROWSER=0
    XEN_HAVE_GST_SINK=0
    JUCE_USE_CURL=0
    JUCE_APPLICATION_NAME_STRING="XenSonar"
    JUCE_APPLICATION_VERSION_STRING="$<TARGET_PROPERTY:XenSonarEngine,JUCE_VERSION>"
    XEN_BUILD_ID="${XEN_BUILD_ID}"
    XEN_WEB_VERSION="${XEN_WEB_VERSION}"
    JUCE_PLUGINHOST_VST3=1
    JUCE_PLUGINHOST_LV2=1
    JUCE_ALSA=1
    JUCE_JACK=1
    JUCE_USE_FLAC=1
    JUCE_USE_OGGVORBIS=1
    JUCE_DISPLAY_SPLASH_SCREEN=0
    JUCE_STRICT_REFCOUNTEDPOINTER=1)

  target_link_libraries(XenSonarEngine PRIVATE
    XenSonarWeb
    xg_nojsc
    juce::juce_audio_utils
    juce::juce_audio_processors
    juce::juce_gui_extra
    juce::juce_dsp
    PUBLIC
    juce::juce_recommended_config_flags
    juce::juce_recommended_lto_flags
    juce::juce_recommended_warning_flags)
endif()

# Packages: .deb + .tar.gz on Linux, .zip elsewhere (Windows installer: Inno Setup, macOS: .dmg — see .github/workflows/desktop.yml)
if(UNIX AND NOT APPLE)
  include(GNUInstallDirs)
  install(TARGETS XenSonarDesktop RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR} COMPONENT app)
  install(FILES ${CMAKE_CURRENT_SOURCE_DIR}/Resources/xensonar.desktop DESTINATION share/applications COMPONENT app)
  install(FILES ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png DESTINATION share/icons/hicolor/512x512/apps RENAME xensonar.png COMPONENT app)
  set(CPACK_PACKAGE_NAME "xensonar")
  set(CPACK_PACKAGE_VERSION "${PROJECT_VERSION}+${XEN_BUILD_ID}")
  set(CPACK_DEBIAN_PACKAGE_VERSION "${CPACK_PACKAGE_VERSION}")
  set(CPACK_PACKAGE_VENDOR "XenSonar")
  set(CPACK_PACKAGE_DESCRIPTION_SUMMARY "XenSonar — microtonal instrument and spectral lab (desktop shell with VST3 / LV2 host)")
  set(CPACK_PACKAGE_CONTACT "XenSonar")
  set(CPACK_DEBIAN_PACKAGE_DEPENDS "libwebkit2gtk-4.1-0, libgtk-3-0, libasound2 | libasound2t64, libfreetype6, libfontconfig1")
  set(CPACK_DEBIAN_PACKAGE_RECOMMENDS "libjack-jackd2-0 | pipewire-jack")
  set(CPACK_DEBIAN_PACKAGE_CONTROL_EXTRA "${CMAKE_CURRENT_SOURCE_DIR}/packaging/linux/postinst")
  set(CPACK_GENERATOR "DEB")   # the portable .tar.gz is assembled in CI (one folder, see packaging/linux/README.txt)
  set(CPACK_RESOURCE_FILE_LICENSE ${XEN_ROOT}/LICENSE.md)
  install(FILES ${XEN_ROOT}/LICENSE.md DESTINATION share/doc/xensonar COMPONENT app)
  install(FILES ${XEN_ROOT}/native/graph/THIRD_PARTY_NOTICES.md DESTINATION share/doc/xensonar RENAME THIRD_PARTY_NOTICES_native_graph.md COMPONENT app)
  # Only our own files: JUCE's install rules (headers, juceaide) stay out of the package.
  set(CPACK_INSTALL_CMAKE_PROJECTS "${CMAKE_BINARY_DIR};XenSonarDesktop;app;/")
  set(CPACK_STRIP_FILES ON)
  set(CPACK_DEBIAN_PACKAGE_SECTION "sound")
  set(CPACK_DEBIAN_PACKAGE_SHLIBDEPS OFF)
  include(CPack)
endif()
