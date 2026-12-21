#include "tactical_ai/TacticalAI.hpp"

#include <cmath>
#include <limits>

namespace cf::ai {

using cf::core::Clamp;
using cf::football::NormalizedCommand;
using cf::football::PlayerSimState;
using cf::football::SimulationWorld;
using cf::football::TacticalStyle;
using cf::football::TeamSide;
using cf::football::TeamTacticalState;

void UpdateTeamTactics(
    TeamTacticalState& tactics,
    const SimulationWorld& world,
    double matchProgress01,
    int32_t scoreDiff) {
    double basePress = 0.50;
    double baseWidth = 0.72;
    double baseCompact = 0.60;
    double lineOffset = 0.0;

    switch (tactics.style) {
        case TacticalStyle::HighPress:
            basePress = 0.88; baseCompact = 0.76; lineOffset = 10.0; break;
        case TacticalStyle::LowBlock:
            basePress = 0.25; baseCompact = 0.86; lineOffset = -12.0; break;
        case TacticalStyle::Possession:
            basePress = 0.56; baseWidth = 0.84; lineOffset = 4.0; break;
        case TacticalStyle::QuickCounter:
            basePress = 0.42; baseCompact = 0.72; lineOffset = -4.0; break;
        case TacticalStyle::WingPlay:
            baseWidth = 0.94; basePress = 0.52; break;
        case TacticalStyle::DirectAttack:
            basePress = 0.60; lineOffset = 6.0; break;
        case TacticalStyle::LongBall:
            basePress = 0.38; baseCompact = 0.68; lineOffset = -6.0; break;
        case TacticalStyle::Balanced:
            break;
    }

    // Dynamic late-game adaptation: trailing team pushes higher, leading team protects shape
    double latePush = 0.0;
    if (matchProgress01 > 0.72 && scoreDiff < 0) latePush = 0.25;
    else if (matchProgress01 > 0.78 && scoreDiff > 0) latePush = -0.22;

    tactics.mentalityBias = Clamp(latePush + (scoreDiff < -1 ? 0.2 : scoreDiff > 1 ? -0.15 : 0.0), -1.0, 1.0);
    tactics.pressingIntensity = Clamp(basePress + tactics.mentalityBias * 0.22, 0.15, 0.98);
    tactics.widthFactor = Clamp(baseWidth, 0.4, 1.0);
    tactics.compactnessFactor = Clamp(baseCompact, 0.35, 0.95);
    const double attackDir = tactics.team == TeamSide::Home ? 1.0 : -1.0;
    tactics.defensiveLineX = Clamp((world.ball.position.x * 0.35) + attackDir * (lineOffset + tactics.mentalityBias * 8.0), -world.pitch.halfL + 16.0, world.pitch.halfL - 16.0);
    tactics.offsideTrapActive = (tactics.style == TacticalStyle::HighPress && world.ball.position.x * attackDir < 12.0);
}

static std::string PickSinglePresserId(const SimulationWorld& world, TeamSide team) {
    std::string bestId;
    double bestDist = std::numeric_limits<double>::max();
    for (const auto& p : world.GetPlayers()) {
        if (p.sentOff || p.isGK || p.team != team) continue;
        const double d = std::hypot(world.ball.position.x - p.position.x, world.ball.position.z - p.position.z);
        if (d < bestDist) {
            bestDist = d;
            bestId = p.id;
        }
    }
    return bestId;
}

std::vector<NormalizedCommand> ComputeTacticalAICommands(
    const SimulationWorld& world,
    const TeamTacticalState& homeTactics,
    const TeamTacticalState& awayTactics) {
    std::vector<NormalizedCommand> out;
    const PlayerSimState* owner = !world.ball.ownerId.empty() ? world.FindPlayer(world.ball.ownerId) : nullptr;
    const bool homeHasBall = owner && owner->team == TeamSide::Home;
    const bool awayHasBall = owner && owner->team == TeamSide::Away;

    const std::string homePresser = !homeHasBall ? PickSinglePresserId(world, TeamSide::Home) : "";
    const std::string awayPresser = !awayHasBall ? PickSinglePresserId(world, TeamSide::Away) : "";

    for (const auto& p : world.GetPlayers()) {
        if (p.sentOff || p.isHumanControlled || p.isGK) continue;

        const auto& tac = p.team == TeamSide::Home ? homeTactics : awayTactics;
        const bool inPossession = p.team == TeamSide::Home ? homeHasBall : awayHasBall;
        const double attackDir = p.team == TeamSide::Home ? 1.0 : -1.0;
        const std::string& presserId = p.team == TeamSide::Home ? homePresser : awayPresser;

        NormalizedCommand cmd;
        cmd.playerId = p.id;

        if (owner && owner->id == p.id) {
            // Simple tactical ball-carrier decision: advance toward opponent goal
            cmd.moveX = attackDir;
            cmd.moveZ = Clamp(-p.position.z * 0.04, -0.4, 0.4);
            cmd.moveMag = 0.85;
            cmd.sprint = false;
            out.push_back(cmd);
            continue;
        }

        double targetX = p.homeNx * world.pitch.halfL * 0.85 * attackDir;
        double targetZ = p.homeNz * world.pitch.halfW * tac.widthFactor;

        if (inPossession) {
            // Attacking off-ball shape shifts forward and creates wide/diagonal lanes
            targetX += world.ball.position.x * 0.28 + attackDir * (8.0 + tac.mentalityBias * 10.0);
            if (std::abs(p.homeNz) > 0.55) {
                targetX += attackDir * 6.0; // Wing overlap/support run
            }
        } else if (p.id == presserId) {
            // ONLY the single designated presser closes down the ball carrier!
            targetX = world.ball.position.x;
            targetZ = world.ball.position.z;
            cmd.sprint = tac.pressingIntensity > 0.65;
        } else {
            // Rest of team holds compact shape / defensive cover / blocks lanes
            targetX = p.homeNx * world.pitch.halfL * 0.65 * attackDir + world.ball.position.x * 0.30 * (1.0 - tac.compactnessFactor * 0.25);
            targetZ = p.homeNz * world.pitch.halfW * (0.85 - tac.compactnessFactor * 0.25) + world.ball.position.z * 0.28;
            cmd.jockey = std::hypot(world.ball.position.x - p.position.x, world.ball.position.z - p.position.z) < 8.0;
        }

        targetX = Clamp(targetX, -world.pitch.halfL + 3.0, world.pitch.halfL - 3.0);
        targetZ = Clamp(targetZ, -world.pitch.halfW + 3.0, world.pitch.halfW - 3.0);

        const double dx = targetX - p.position.x;
        const double dz = targetZ - p.position.z;
        const double d = std::hypot(dx, dz);
        if (d > 1.0) {
            cmd.moveX = dx / d;
            cmd.moveZ = dz / d;
            cmd.moveMag = Clamp(d / 6.0, 0.25, 1.0);
        }
        out.push_back(cmd);
    }

    return out;
}

} // namespace cf::ai
