#include "gameplay/MatchRules.hpp"

#include <cmath>

namespace cf::gameplay {

using cf::football::MatchPhase;
using cf::football::SimulationWorld;
using cf::football::TeamSide;

void StepMatchClock(MatchRulesState& rules, double dt) {
    if (rules.phase == MatchPhase::HalfTime || rules.phase == MatchPhase::FullTime) {
        return;
    }

    if (rules.phase != MatchPhase::LivePlay) {
        rules.stoppageAccumSec += dt;
        rules.addedMinutes = static_cast<uint8_t>(std::min(10.0, std::floor(rules.stoppageAccumSec / 12.0)));
        return;
    }

    if (rules.advantageActive) {
        rules.advantageTimer -= dt;
        if (rules.advantageTimer <= 0.0) {
            rules.advantageActive = false;
            rules.advantageTimer = 0.0;
        }
    }

    rules.clockSeconds += dt;
    const double targetEnd = rules.halfDurationSeconds * static_cast<double>(rules.half) + static_cast<double>(rules.addedMinutes) * 2.0;

    if (rules.clockSeconds >= targetEnd) {
        if (rules.half == 1) {
            rules.half = 2;
            rules.phase = MatchPhase::HalfTime;
            rules.stoppageAccumSec = 0.0;
            rules.addedMinutes = 0;
        } else if (rules.half == 2 && rules.extraTimeEnabled && rules.homeScore == rules.awayScore) {
            rules.half = 3;
            rules.inExtraTime = true;
            rules.phase = MatchPhase::Kickoff;
        } else if (rules.half == 3) {
            rules.half = 4;
            rules.phase = MatchPhase::HalfTime;
        } else {
            rules.phase = MatchPhase::FullTime;
        }
    }
}

OutOfBoundsOutcome CheckOutOfBounds(const SimulationWorld& world) {
    OutOfBoundsOutcome out;
    if (world.ball.isInGoalNet) return out;

    const auto& b = world.ball;
    const auto& p = world.pitch;

    if (std::abs(b.position.z) > p.halfW + b.radius) {
        out.out = true;
        out.restartPhase = MatchPhase::ThrowIn;
        out.restartTeam = (b.hasLastTouchTeam && b.lastTouchTeam == TeamSide::Home) ? TeamSide::Away : TeamSide::Home;
        return out;
    }

    if (std::abs(b.position.x) > p.halfL + b.radius) {
        const bool rightGoalLine = b.position.x > 0.0;
        const TeamSide defendingTeam = rightGoalLine ? TeamSide::Away : TeamSide::Home;
        const TeamSide attackingTeam = rightGoalLine ? TeamSide::Home : TeamSide::Away;
        out.out = true;
        if (b.hasLastTouchTeam && b.lastTouchTeam == defendingTeam) {
            out.restartPhase = MatchPhase::CornerKick;
            out.restartTeam = attackingTeam;
        } else {
            out.restartPhase = MatchPhase::GoalKick;
            out.restartTeam = defendingTeam;
        }
    }
    return out;
}

void ActivateAdvantage(MatchRulesState& rules, TeamSide benefitingTeam, double windowSec) {
    rules.advantageActive = true;
    rules.advantageTeam = benefitingTeam;
    rules.advantageTimer = std::max(0.5, windowSec);
}

bool RegisterSubstitution(MatchRulesState& rules, TeamSide team) {
    uint8_t& used = team == TeamSide::Home ? rules.homeSubsUsed : rules.awaySubsUsed;
    if (used >= rules.maxSubstitutions) return false;
    ++used;
    return true;
}

void RecordGoal(MatchRulesState& rules, TeamSide scoringTeam) {
    if (scoringTeam == TeamSide::Home) ++rules.homeScore;
    else ++rules.awayScore;
    rules.phase = MatchPhase::GoalScored;
    rules.advantageActive = false;
}

} // namespace cf::gameplay
