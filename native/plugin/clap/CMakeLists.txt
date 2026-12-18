# CORE-ABI-01: Standalone, JUCE-free CLAP 1.2 multi-plugin build for XenSonar.clap
# (exports both XenSonar PsyLab and XenSonar Myzel-G from the shared C++20 libxg core).
cmake_minimum_required (VERSION 3.22)
project (XenSonarClapPlugins LANGUAGES CXX)
set (CMAKE_CXX_STANDARD 20)
set (CMAKE_CXX_STANDARD_REQUIRED ON)
set (CMAKE_POSITION_INDEPENDENT_CODE ON)

if (NOT TARGET xg)
    set (BUILD_TESTING OFF CACHE BOOL "" FORCE)
    add_subdirectory (${CMAKE_CURRENT_SOURCE_DIR}/../../graph ${CMAKE_CURRENT_BINARY_DIR}/xg_build)
endif()

add_library (XenSonar_clap MODULE
    xensonar_clap_bundle.cpp
    xensonar_psylab_clap.cpp
    xensonar_myzel_clap.cpp
)
target_compile_definitions (XenSonar_clap PRIVATE XENSONAR_CLAP_BUNDLE=1)
target_link_libraries (XenSonar_clap PRIVATE xg)
target_include_directories (XenSonar_clap PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})

set_target_properties (XenSonar_clap PROPERTIES
    OUTPUT_NAME "XenSonar"
    PREFIX ""
    SUFFIX ".clap"
    CXX_VISIBILITY_PRESET hidden
    VISIBILITY_INLINES_HIDDEN ON
)

if (APPLE)
    set_target_properties (XenSonar_clap PROPERTIES
        BUNDLE TRUE
        BUNDLE_EXTENSION "clap"
        MACOSX_BUNDLE_GUI_IDENTIFIER "com.xensonar.plugins.clap"
        MACOSX_BUNDLE_BUNDLE_NAME "XenSonar"
        MACOSX_BUNDLE_BUNDLE_VERSION "1.0.0"
        MACOSX_BUNDLE_SHORT_VERSION_STRING "1.0.0"
    )
elseif (UNIX)
    target_link_options (XenSonar_clap PRIVATE -Wl,--no-undefined)
endif()
