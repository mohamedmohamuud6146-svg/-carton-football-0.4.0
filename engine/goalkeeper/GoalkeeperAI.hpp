#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

namespace cf::goalkeeper {

struct GkDecision {
    football::GkActionState state{football::GkActionState::Ready};
    double targetX{0.0};
    double targetZ{0.0};
    bool savedShot{false};
};

GkDecision StepGoalkeeperAI(
    football::SimulationWorld& world,
    football::PlayerSimState& gk,
    double dt);

} // namespace cf::goalkeeper
