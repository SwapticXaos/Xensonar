# CORE-ABI-01 / CLAP-01: Standalone, JUCE-free CLAP 1.2 build for XenSonar PsyLab.
# Links the exact same C++20 libxg core used by XenSonar Desktop and WebAssembly.
cmake_minimum_required (VERSION 3.22)
project (XenSonarClapPlugins LANGUAGES CXX)
set (CMAKE_CXX_STANDARD 20)
set (CMAKE_CXX_STANDARD_REQUIRED ON)
set (CMAKE_POSITION_INDEPENDENT_CODE ON)

if (NOT TARGET xg)
    set (BUILD_TESTING OFF CACHE BOOL "" FORCE)
    add_subdirectory (${CMAKE_CURRENT_SOURCE_DIR}/../../graph ${CMAKE_CURRENT_BINARY_DIR}/xg_build)
endif()

add_library (XenSonarPsyLab_clap MODULE xensonar_psylab_clap.cpp)
target_link_libraries (XenSonarPsyLab_clap PRIVATE xg)
target_include_directories (XenSonarPsyLab_clap PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})

set_target_properties (XenSonarPsyLab_clap PROPERTIES
    OUTPUT_NAME "XenSonarPsyLab"
    PREFIX ""
    SUFFIX ".clap"
    CXX_VISIBILITY_PRESET hidden
    VISIBILITY_INLINES_HIDDEN ON
)

if (APPLE)
    set_target_properties (XenSonarPsyLab_clap PROPERTIES
        BUNDLE TRUE
        BUNDLE_EXTENSION "clap"
        MACOSX_BUNDLE_GUI_IDENTIFIER "com.xensonar.psylab.clap"
        MACOSX_BUNDLE_BUNDLE_NAME "XenSonarPsyLab"
        MACOSX_BUNDLE_BUNDLE_VERSION "1.0.0"
        MACOSX_BUNDLE_SHORT_VERSION_STRING "1.0.0"
    )
elseif (UNIX)
    target_link_options (XenSonarPsyLab_clap PRIVATE -Wl,--no-undefined)
endif()
