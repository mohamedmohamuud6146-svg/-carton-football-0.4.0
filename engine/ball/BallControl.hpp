#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

namespace cf::ball {

struct FirstTouchResult {
    bool controlled{false};
    bool heavyTouch{false};
    bool bobble{false};
    char usedFoot{'R'};
    double touchCooldown{0.1};
    double residualVx{0.0};
    double residualVz{0.0};
};

struct DribbleStepResult {
    bool released{false};
    bool touchedFoot{false};
    double ballDistance{0.0};
    char usedFoot{'R'};
};

/**
 * Evaluates directional first-touch control quality weighted by player DRI, ball velocity,
 * height, body orientation, weak foot, defender pressure, and deterministic RNG.
 */
[[nodiscard]] FirstTouchResult EvaluateFirstTouch(
    const football::PlayerSimState& receiver,
    const football::BallSimState& ball,
    const football::NormalizedCommand& cmd,
    double nearestDefenderDist,
    double rngRoll);

/**
 * Unattached spring-damper dribbling pocket:
 * - Dynamic ball-to-foot distance scales with speed, control stat, sprint & shielding
 * - Zero ball teleporting/gluing: automatically releases to Free if separation > maxControlReach
 * - Alternating L/R foot contact & rolling spin synchronization
 */
DribbleStepResult StepUnattachedDribble(
    football::SimulationWorld& world,
    football::PlayerSimState& carrier,
    const football::NormalizedCommand& cmd,
    double nearestDefenderX,
    double nearestDefenderZ,
    bool hasDefender,
    double dt);

} // namespace cf::ball
