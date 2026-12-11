# XenSonar native graph (NATIVE-GRAPH-01): the Web Audio rendering model, JUCE-free.
cmake_minimum_required (VERSION 3.22)
project (XenSonarGraph LANGUAGES CXX)
set (CMAKE_CXX_STANDARD 20)
set (CMAKE_CXX_STANDARD_REQUIRED ON)

add_library (xg STATIC xg_param.cpp xg_graph.cpp xg_sources.cpp xg_filters.cpp xg_buffer.cpp xg_dynamics.cpp xg_engine.cpp xg_worklet.cpp xg_native_worklets.cpp xg_native_myzel.cpp xg_native_psylab.cpp xg_native_capture.cpp xg_stretch.cpp xg_morph.cpp xg_extract.cpp xg_timbre.cpp xg_spectrogram.cpp)
target_include_directories (xg SYSTEM PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
# no -ffast-math: the A/B tests compare against Chromium sample by sample
if (NOT MSVC)
    target_compile_options (xg PRIVATE -O2 -fno-fast-math -ffp-contract=off -Wall -Wextra -Wno-unused-parameter -Wno-missing-field-initializers)
endif()

# AudioWorklets run on JavaScriptCore: Linux the javascriptcoregtk of WebKitGTK, macOS the system framework.
# Elsewhere (Windows) the graph builds without them and the shim reports worklets as unavailable.
set (XG_HAVE_JSC 0)
if (APPLE)
    set (XG_HAVE_JSC 1)
    target_link_libraries (xg PUBLIC "-framework JavaScriptCore")
elseif (UNIX)
    find_package (PkgConfig)
    if (PKG_CONFIG_FOUND)
        pkg_check_modules (XG_JSC IMPORTED_TARGET javascriptcoregtk-4.1)
        if (XG_JSC_FOUND)
            set (XG_HAVE_JSC 1)
            target_link_libraries (xg PUBLIC PkgConfig::XG_JSC)
        endif()
    endif()
endif()
if (XG_HAVE_JSC)
    # the scope's prelude is compiled in as a string literal
    file (READ ${CMAKE_CURRENT_SOURCE_DIR}/xg_jsc_prelude.js XG_PRELUDE)
    file (WRITE ${CMAKE_CURRENT_BINARY_DIR}/generated/xg_jsc_prelude.inc "R\"XGPRELUDE(${XG_PRELUDE})XGPRELUDE\"\n")
    set_property (DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/xg_jsc_prelude.js)
    target_sources (xg PRIVATE xg_jsc.cpp)
    target_include_directories (xg PRIVATE ${CMAKE_CURRENT_BINARY_DIR}/generated)
endif()
target_compile_definitions (xg PUBLIC XG_HAVE_JSC=${XG_HAVE_JSC})
if (NOT PROJECT_IS_TOP_LEVEL)
    set (XG_HAVE_JSC ${XG_HAVE_JSC} PARENT_SCOPE)
endif()

add_executable (xg_render xg_render.cpp)
target_link_libraries (xg_render PRIVATE xg)
