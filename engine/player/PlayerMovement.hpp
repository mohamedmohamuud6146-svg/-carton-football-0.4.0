#pragma once

#include "football/SharedContracts.hpp"

namespace cf::player {

struct BiomechanicalProfile {
    double walkSpeed{2.1};
    double jogSpeed{4.8};
    double runSpeed{7.2};
    double sprintSpeed{9.4};
    double accelRate{13.0};
    double decelRate{16.0};
    double turnRateRad{7.2};
    double balanceStability{0.8};
    double staminaDrainPerSec{5.5};
    double weakFootQuality{0.8};
};

[[nodiscard]] football::NormalizedCommand NormalizeCommand(
    const football::NormalizedCommand& raw,
    double deadZone = 0.12,
    bool lockedOut = false);

[[nodiscard]] BiomechanicalProfile DeriveBiomechanicalProfile(const football::PlayerSimState& player);

/**
 * Steps 360-degree analog locomotion, inertia, braking, body rotation/lean,
 * stamina drain/recovery, distance tracking, and pitch bounds clamping.
 */
void StepPlayerMovement(
    football::PlayerSimState& player,
    const football::NormalizedCommand& cmd,
    const football::PitchSpec& pitch,
    double dt);

} // namespace cf::player
