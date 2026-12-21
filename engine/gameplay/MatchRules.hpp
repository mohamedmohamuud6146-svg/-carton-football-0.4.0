#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

#include <cstdint>
#include <string>

namespace cf::gameplay {

struct MatchRulesState {
    football::MatchPhase phase{football::MatchPhase::Kickoff};
    uint8_t half{1};
    double clockSeconds{0.0};
    double halfDurationSeconds{180.0}; // configurable 3m..45m real half
    uint8_t addedMinutes{0};
    double stoppageAccumSec{0.0};
    bool extraTimeEnabled{false};
    bool inExtraTime{false};
    uint8_t homeSubsUsed{0};
    uint8_t awaySubsUsed{0};
    uint8_t maxSubstitutions{5};
    uint16_t homeScore{0};
    uint16_t awayScore{0};

    // Advantage rule state
    bool advantageActive{false};
    football::TeamSide advantageTeam{football::TeamSide::Home};
    double advantageTimer{0.0};
};

struct OutOfBoundsOutcome {
    bool out{false};
    football::MatchPhase restartPhase{football::MatchPhase::LivePlay};
    football::TeamSide restartTeam{football::TeamSide::Home};
};

void StepMatchClock(MatchRulesState& rules, double dt);
[[nodiscard]] OutOfBoundsOutcome CheckOutOfBounds(const football::SimulationWorld& world);
void ActivateAdvantage(MatchRulesState& rules, football::TeamSide benefitingTeam, double windowSec = 3.0);
bool RegisterSubstitution(MatchRulesState& rules, football::TeamSide team);
void RecordGoal(MatchRulesState& rules, football::TeamSide scoringTeam);

} // namespace cf::gameplay
