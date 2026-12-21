#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

namespace cf::ball {

struct GoalCrossingResult {
    bool crossed{false};
    bool awayGoalSide{false}; // true => +halfL (home scored), false => -halfL (away scored)
    double t{0.0};
};

struct BallStepResult {
    bool bounced{false};
    bool hitGoalFrame{false};
    bool goalScored{false};
    football::TeamSide scoringTeam{football::TeamSide::Home};
};

[[nodiscard]] GoalCrossingResult SolveSweptGoalPlaneCrossing(
    const core::Vec3& prevPos,
    const core::Vec3& nextPos,
    const football::PitchSpec& pitch,
    double ballRadius);

/**
 * Integrates independent unattached ball physics for one fixed simulation step:
 * - Gravity, quadratic air drag, 3D Magnus curve, topspin/backspin dip, knuckle wobble
 * - Weather-dependent turf bounce & rolling friction
 * - Elastic goalpost and crossbar collision
 * - Swept anti-tunneling goal-line detection and goal-net interior damping
 */
BallStepResult StepBallPhysics(football::SimulationWorld& world, double dt);

} // namespace cf::ball
