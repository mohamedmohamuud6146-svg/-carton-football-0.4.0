#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

#include <string>
#include <vector>

namespace cf::ai {

/**
 * Updates team tactical line, pressing intensity, width, and compactness from
 * tactical style, scoreline, and remaining match time.
 */
void UpdateTeamTactics(
    football::TeamTacticalState& tactics,
    const football::SimulationWorld& world,
    double matchProgress01,
    int32_t scoreDiff);

/**
 * Generates role-based AI commands for all non-human players:
 * - Strictly enforces anti-swarming (only 1 designated presser chases the ball)
 * - Attackers make support, overlapping, diagonal, and space-creation runs
 * - Defenders hold line, mark/cover teammates, and block passing lanes
 */
std::vector<football::NormalizedCommand> ComputeTacticalAICommands(
    const football::SimulationWorld& world,
    const football::TeamTacticalState& homeTactics,
    const football::TeamTacticalState& awayTactics);

} // namespace cf::ai
