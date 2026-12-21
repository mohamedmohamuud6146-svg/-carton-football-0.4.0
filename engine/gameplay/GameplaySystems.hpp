#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

#include <string>

namespace cf::gameplay {

struct SkillOutcome {
    bool executed{false};
    bool fumbled{false};
    football::SkillMoveId skillId{football::SkillMoveId::None};
    double staminaCost{0.0};
};

struct PassSelection {
    const football::PlayerSimState* target{nullptr};
    double score{-1e9};
    double laneClearance{0.0};
};

struct TackleOutcome {
    bool attempted{false};
    bool wonBall{false};
    bool foul{false};
    bool yellowCard{false};
    bool redCard{false};
    bool penalty{false};
};

SkillOutcome TryExecuteSkillMove(
    football::SimulationWorld& world,
    football::PlayerSimState& player,
    const football::NormalizedCommand& cmd);

[[nodiscard]] PassSelection SelectBestPassTarget(
    const football::SimulationWorld& world,
    const football::PlayerSimState& passer,
    double aimX,
    double aimZ,
    football::PassKind kind);

bool ExecutePass(
    football::SimulationWorld& world,
    football::PlayerSimState& passer,
    const football::NormalizedCommand& cmd);

bool ExecuteShot(
    football::SimulationWorld& world,
    football::PlayerSimState& shooter,
    const football::NormalizedCommand& cmd);

TackleOutcome AttemptTackle(
    football::SimulationWorld& world,
    football::PlayerSimState& tackler,
    bool sliding);

[[nodiscard]] bool IsPlayerOffside(
    const football::SimulationWorld& world,
    const football::PlayerSimState& receiver);

} // namespace cf::gameplay
