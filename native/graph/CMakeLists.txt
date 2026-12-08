# XenSonar native graph (NATIVE-GRAPH-01): the Web Audio rendering model, JUCE-free.
cmake_minimum_required (VERSION 3.22)
project (XenSonarGraph LANGUAGES CXX)
set (CMAKE_CXX_STANDARD 20)
set (CMAKE_CXX_STANDARD_REQUIRED ON)

add_library (xg STATIC xg_param.cpp xg_graph.cpp xg_sources.cpp xg_filters.cpp xg_buffer.cpp xg_dynamics.cpp xg_engine.cpp)
target_include_directories (xg SYSTEM PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
# no -ffast-math: the A/B tests compare against Chromium sample by sample
if (NOT MSVC)
    target_compile_options (xg PRIVATE -O2 -fno-fast-math -ffp-contract=off -Wall -Wextra -Wno-unused-parameter -Wno-missing-field-initializers)
endif()

add_executable (xg_render xg_render.cpp)
target_link_libraries (xg_render PRIVATE xg)
