CXX      ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall -Wextra -Wpedantic -pthread -I.
BUILD_DIR := build

SRCS := \
	core/DeterministicRng.cpp \
	core/FixedClock.cpp \
	core/JobSystem.cpp \
	core/Log.cpp \
	platform/Platform.cpp \
	football/SimulationWorld.cpp \
	football/PlayerDevelopment.cpp \
	player/PlayerMovement.cpp \
	ball/BallPhysics.cpp \
	ball/BallControl.cpp \
	gameplay/GameplaySystems.cpp \
	gameplay/MatchRules.cpp \
	tactical_ai/TacticalAI.cpp \
	goalkeeper/GoalkeeperAI.cpp \
	replay/MatchAnalysis.cpp \
	career/CareerManager.cpp \
	network/OnlineProtocol.cpp \
	studio/StudioContentApi.cpp \
	testing/test_main.cpp

OBJS := $(patsubst %.cpp,$(BUILD_DIR)/%.o,$(SRCS))
TEST_BIN := $(BUILD_DIR)/cf_engine_tests

.PHONY: all test clean

all: $(TEST_BIN)

$(BUILD_DIR)/%.o: %.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -c $< -o $@

$(TEST_BIN): $(OBJS)
	$(CXX) $(CXXFLAGS) $(OBJS) -o $@

test: $(TEST_BIN)
	./$(TEST_BIN)

clean:
	rm -rf $(BUILD_DIR)
