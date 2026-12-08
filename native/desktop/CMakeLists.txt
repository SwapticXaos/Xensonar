# XenSonar Desktop — native shell (JUCE 9). The existing web instrument (index.html) runs unchanged in an embedded
# WebView served from 127.0.0.1; audio leaves through a native device and a VST3 / AU / LV2 plug-in host.
# Build:  cmake -S native/desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release && cmake --build build/desktop
# JUCE:   fetched (tag below) unless -DXEN_JUCE_DIR=/path/to/JUCE is given.
cmake_minimum_required(VERSION 3.22)
project(XenSonarDesktop VERSION 0.1.1 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(APPLE)
  set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "")
endif()

set(XEN_JUCE_TAG "9.0.7" CACHE STRING "JUCE release tag")
set(XEN_JUCE_DIR "" CACHE PATH "Local JUCE checkout (optional)")
if(XEN_JUCE_DIR)
  add_subdirectory(${XEN_JUCE_DIR} ${CMAKE_BINARY_DIR}/JUCE)
else()
  include(FetchContent)
  FetchContent_Declare(JUCE GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG ${XEN_JUCE_TAG} GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(JUCE)
endif()

set(XEN_ROOT ${CMAKE_CURRENT_SOURCE_DIR}/../..)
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
  PLUGINHOST_AU TRUE)

juce_generate_juce_header(XenSonarDesktop)

target_sources(XenSonarDesktop PRIVATE
  Source/Main.cpp
  Source/LocalServer.cpp
  Source/AudioEngine.cpp
  Source/WebStreamProcessor.cpp
  Source/RackWindow.cpp
  Source/ShellComponent.cpp
  Source/LinuxIntegration.cpp)

# The web instrument and the desktop bridge script are compiled into the binary.
juce_add_binary_data(XenSonarWeb SOURCES
  ${XEN_ROOT}/index.html
  ${XEN_ROOT}/favicon.ico
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/desktop_bridge.js
  ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png
  ${CMAKE_CURRENT_SOURCE_DIR}/tests/selftest_basic.js)

target_compile_definitions(XenSonarDesktop PRIVATE
  JUCE_WEB_BROWSER=1
  JUCE_USE_CURL=0
  JUCE_APPLICATION_NAME_STRING="$<TARGET_PROPERTY:XenSonarDesktop,JUCE_PRODUCT_NAME>"
  JUCE_APPLICATION_VERSION_STRING="$<TARGET_PROPERTY:XenSonarDesktop,JUCE_VERSION>"
  XEN_WEB_VERSION="${XEN_WEB_VERSION}"
  JUCE_PLUGINHOST_VST3=1
  JUCE_PLUGINHOST_LV2=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=$<IF:$<PLATFORM_ID:Windows>,1,0>
  JUCE_WASAPI=1
  JUCE_DIRECTSOUND=1
  JUCE_ALSA=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_JACK=$<IF:$<PLATFORM_ID:Linux>,1,0>
  JUCE_DISPLAY_SPLASH_SCREEN=0
  JUCE_STRICT_REFCOUNTEDPOINTER=1
  JUCE_SILENCE_XCODE_15_LINKER_WARNING=1)

# Source files are UTF-8 (non-ASCII literals go through CharPointer_UTF8).
target_compile_options(XenSonarDesktop PRIVATE $<$<CXX_COMPILER_ID:MSVC>:/utf-8>)

target_link_libraries(XenSonarDesktop PRIVATE
  XenSonarWeb
  juce::juce_audio_utils
  juce::juce_audio_processors
  juce::juce_gui_extra
  juce::juce_dsp
  PUBLIC
  juce::juce_recommended_config_flags
  juce::juce_recommended_lto_flags
  juce::juce_recommended_warning_flags)

# Packages: .deb + .tar.gz on Linux, .zip elsewhere (Windows installer: Inno Setup, macOS: .dmg — see .github/workflows/desktop.yml)
if(UNIX AND NOT APPLE)
  include(GNUInstallDirs)
  install(TARGETS XenSonarDesktop RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR} COMPONENT app)
  install(FILES ${CMAKE_CURRENT_SOURCE_DIR}/Resources/xensonar.desktop DESTINATION share/applications COMPONENT app)
  install(FILES ${CMAKE_CURRENT_SOURCE_DIR}/Resources/icon.png DESTINATION share/icons/hicolor/512x512/apps RENAME xensonar.png COMPONENT app)
  set(CPACK_PACKAGE_NAME "xensonar")
  set(CPACK_PACKAGE_VENDOR "XenSonar")
  set(CPACK_PACKAGE_DESCRIPTION_SUMMARY "XenSonar — microtonal instrument and spectral lab (desktop shell with VST3 / LV2 host)")
  set(CPACK_PACKAGE_CONTACT "XenSonar")
  set(CPACK_DEBIAN_PACKAGE_DEPENDS "libwebkit2gtk-4.1-0, libgtk-3-0, libasound2 | libasound2t64, libfreetype6, libfontconfig1")
  set(CPACK_DEBIAN_PACKAGE_RECOMMENDS "libjack-jackd2-0 | pipewire-jack")
  set(CPACK_GENERATOR "DEB")   # the portable .tar.gz is assembled in CI (one folder, see packaging/linux/README.txt)
  set(CPACK_RESOURCE_FILE_LICENSE ${XEN_ROOT}/LICENSE.md)
  install(FILES ${XEN_ROOT}/LICENSE.md DESTINATION share/doc/xensonar COMPONENT app)
  # Only our own files: JUCE's install rules (headers, juceaide) stay out of the package.
  set(CPACK_INSTALL_CMAKE_PROJECTS "${CMAKE_BINARY_DIR};XenSonarDesktop;app;/")
  set(CPACK_STRIP_FILES ON)
  set(CPACK_DEBIAN_PACKAGE_SECTION "sound")
  set(CPACK_DEBIAN_PACKAGE_SHLIBDEPS OFF)
  include(CPack)
endif()
