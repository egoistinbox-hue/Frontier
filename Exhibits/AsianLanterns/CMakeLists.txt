#==========================================================================================================================================
#                                                              CMAKELISTS.TXT
#==========================================================================================================================================
# 🧩 Stand-alone build of the Asian lantern validation and portrait tool. Needs nothing but a C++20 compiler and threads

cmake_minimum_required(VERSION 3.20)
project(AsianLanterns LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release)
endif()

get_filename_component(FRONTIER_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../.." ABSOLUTE)
find_package(Threads REQUIRED)

#------------------------------------------------------------------------------------------------------------------------
#                                                       ENGINE SOURCES
#------------------------------------------------------------------------------------------------------------------------

include("${CMAKE_CURRENT_SOURCE_DIR}/AsianLanternSources.cmake")
list(TRANSFORM ASIAN_LANTERN_REUSED_SOURCES PREPEND "${FRONTIER_ROOT}/")
list(TRANSFORM ASIAN_LANTERN_ENGINE_SOURCES PREPEND "${FRONTIER_ROOT}/")

add_library(AsianLanternEngine STATIC ${ASIAN_LANTERN_REUSED_SOURCES} ${ASIAN_LANTERN_ENGINE_SOURCES} Code/PavilionProof.cpp)
target_include_directories(AsianLanternEngine PUBLIC "${FRONTIER_ROOT}")
target_link_libraries(AsianLanternEngine PUBLIC Threads::Threads)
if(MSVC)
    target_compile_options(AsianLanternEngine PUBLIC /utf-8 /W4)
else()
    target_compile_options(AsianLanternEngine PUBLIC -Wall -Wextra)
endif()

#------------------------------------------------------------------------------------------------------------------------
#                                                           TARGETS
#------------------------------------------------------------------------------------------------------------------------

add_executable(AsianLanternsValidation Code/AsianLanternsValidation.cpp)
target_link_libraries(AsianLanternsValidation PRIVATE AsianLanternEngine)
add_executable(AsianLanternPortrait Code/LanternPortraitLaunch.cpp Code/LanternPortraitTracer.cpp)
target_link_libraries(AsianLanternPortrait PRIVATE AsianLanternEngine)

enable_testing()
add_test(NAME AsianLanternsValidation COMMAND AsianLanternsValidation 6)
