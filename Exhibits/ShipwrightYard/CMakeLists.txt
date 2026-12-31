#============================================================================================================================================
#                                                              CMAKELISTS.TXT
#============================================================================================================================================
# 🧩 Stand-alone build of the vessel generator, destruction solvers and their validations: native tools, or a WebAssembly unit under Emscripten.

cmake_minimum_required(VERSION 3.24)
project(ShipwrightYard LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release)
endif()
get_filename_component(FRONTIER_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../.." ABSOLUTE)

#------------------------------------------------------------------------------------------------------------------------
#                                                        DEPENDENCIES
#------------------------------------------------------------------------------------------------------------------------

# 📝 Same pinned JoltPhysics and the same deterministic settings as the engine build
include("${FRONTIER_ROOT}/Automation/JoltPhysics.cmake")
find_package(Threads)

#------------------------------------------------------------------------------------------------------------------------
#                                                       ENGINE SOURCES
#------------------------------------------------------------------------------------------------------------------------

# Kept in one list, so the root CMakeLists.txt, this file and the WebAssembly unit can never drift apart
include("${CMAKE_CURRENT_SOURCE_DIR}/ShipwrightSources.cmake")
list(TRANSFORM SHIPWRIGHT_ENGINE_SOURCES PREPEND "${FRONTIER_ROOT}/")
list(TRANSFORM SHIPWRIGHT_REUSED_SOURCES PREPEND "${FRONTIER_ROOT}/")

add_library(ShipwrightEngine STATIC ${SHIPWRIGHT_ENGINE_SOURCES} ${SHIPWRIGHT_REUSED_SOURCES})
target_include_directories(ShipwrightEngine PUBLIC "${FRONTIER_ROOT}" "${FRONTIER_ROOT}/ExternalPackages/tomlpp/include" "${FRONTIER_ROOT}/ExternalPackages/stb")
target_link_libraries(ShipwrightEngine PUBLIC Jolt)
if(Threads_FOUND)
    target_link_libraries(ShipwrightEngine PUBLIC Threads::Threads)
endif()

#------------------------------------------------------------------------------------------------------------------------
#                                                           TARGETS
#------------------------------------------------------------------------------------------------------------------------

if(EMSCRIPTEN)
    # 📝 The browser build carries construction, the engineering solver, XPBD rigging and playback. The Jolt-backed live solver and wreck colliders stay native
    set(SHIPWRIGHT_WEB_SOURCES ${SHIPWRIGHT_ENGINE_SOURCES} ${SHIPWRIGHT_REUSED_SOURCES})
    list(FILTER SHIPWRIGHT_WEB_SOURCES EXCLUDE REGEX "VesselDestruction\\.cpp|PrebakedWreck\\.cpp|PhysicsSpace/|SimulationAeroBuoyancyAdapter|SimulationFractureCouplingAdapter")
    add_executable(FrontierShipwright Web/ShipwrightWebExchange.cpp ${SHIPWRIGHT_WEB_SOURCES})
    target_include_directories(FrontierShipwright PRIVATE "${FRONTIER_ROOT}")
    target_compile_options(FrontierShipwright PRIVATE -O2)
    target_link_options(FrontierShipwright PRIVATE
        -sSINGLE_FILE=1 -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=ConstructShipwright -sENVIRONMENT=web,worker
        -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=67108864 -sSTACK_SIZE=1048576 -sFILESYSTEM=0 -sMALLOC=emmalloc
        "-sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPU16,HEAP16,HEAPU32,HEAP32,HEAPF32,HEAPF64,UTF8ToString,stringToUTF8"
        "-sEXPORTED_FUNCTIONS=_malloc,_free")
else()
    add_executable(ShipwrightValidation Code/ShipwrightValidation.cpp)
    target_link_libraries(ShipwrightValidation PRIVATE ShipwrightEngine)
    add_executable(ShipwrightPortrait Code/ShipwrightPortraitLaunch.cpp Code/MarinePortraitRasterizer.cpp)
    target_link_libraries(ShipwrightPortrait PRIVATE ShipwrightEngine)
    add_executable(ReferenceParityTool Code/ReferenceParityTool.cpp)
    target_link_libraries(ReferenceParityTool PRIVATE ShipwrightEngine)

    enable_testing()
    add_test(NAME ShipwrightValidation COMMAND ShipwrightValidation)
endif()
