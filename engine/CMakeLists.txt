cmake_minimum_required(VERSION 3.22)
project(CartoonFootballEngine VERSION 0.7.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

option(CF_BUILD_TESTS "Build native C++20 engine unit and integration tests" ON)
option(CF_ENABLE_WARNINGS_AS_ERRORS "Treat compiler warnings as errors" OFF)

find_package(Threads REQUIRED)

function(cf_apply_warnings target_name)
    if(MSVC)
        target_compile_options(${target_name} PRIVATE /W4 /permissive-)
        if(CF_ENABLE_WARNINGS_AS_ERRORS)
            target_compile_options(${target_name} PRIVATE /WX)
        endif()
    else()
        target_compile_options(${target_name} PRIVATE -Wall -Wextra -Wpedantic)
        if(CF_ENABLE_WARNINGS_AS_ERRORS)
            target_compile_options(${target_name} PRIVATE -Werror)
        endif()
    endif()
endfunction()

if(WIN32)
    set(CF_PLATFORM_MACRO CF_PLATFORM_WINDOWS=1)
elseif(ANDROID)
    set(CF_PLATFORM_MACRO CF_PLATFORM_ANDROID=1)
else()
    set(CF_PLATFORM_MACRO CF_PLATFORM_LINUX=1)
endif()

add_library(cf_core STATIC
    core/DeterministicRng.cpp
    core/FixedClock.cpp
    core/JobSystem.cpp
    core/Log.cpp
)
target_include_directories(cf_core PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_compile_definitions(cf_core PUBLIC ${CF_PLATFORM_MACRO})
target_link_libraries(cf_core PUBLIC Threads::Threads)
cf_apply_warnings(cf_core)

add_library(cf_platform STATIC
    platform/Platform.cpp
)
target_include_directories(cf_platform PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(cf_platform PUBLIC cf_core)
cf_apply_warnings(cf_platform)

add_library(cf_football STATIC
    football/SimulationWorld.cpp
    football/PlayerDevelopment.cpp
)
target_include_directories(cf_football PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(cf_football PUBLIC cf_core cf_platform)
cf_apply_warnings(cf_football)

add_library(cf_player STATIC
    player/PlayerMovement.cpp
)
target_include_directories(cf_player PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(cf_player PUBLIC cf_core cf_football)
cf_apply_warnings(cf_player)

add_library(cf_ball STATIC
    ball/BallPhysics.cpp
    ball/BallControl.cpp
)
target_include_directories(cf_ball PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(cf_ball PUBLIC cf_core cf_football cf_player)
cf_apply_warnings(cf_ball)

add_library(cf_gameplay STATIC
    gameplay/GameplaySystems.cpp
    gameplay/MatchRules.cpp
    tactical_ai/TacticalAI.cpp
    goalkeeper/GoalkeeperAI.cpp
    replay/MatchAnalysis.cpp
    career/CareerManager.cpp
    network/OnlineProtocol.cpp
    studio/StudioContentApi.cpp
)
target_include_directories(cf_gameplay PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(cf_gameplay PUBLIC cf_core cf_football cf_player cf_ball)
cf_apply_warnings(cf_gameplay)

if(CF_BUILD_TESTS)
    enable_testing()
    add_executable(cf_engine_tests
        testing/test_main.cpp
    )
    target_link_libraries(cf_engine_tests PRIVATE cf_gameplay cf_ball cf_player cf_football cf_platform cf_core Threads::Threads)
    cf_apply_warnings(cf_engine_tests)
    add_test(NAME cf_engine_unit_tests COMMAND cf_engine_tests)
endif()
