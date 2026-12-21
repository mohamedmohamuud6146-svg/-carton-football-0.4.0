#pragma once

#include "football/SharedContracts.hpp"

#include <cstdint>
#include <string>

namespace cf::player {

enum class TrainingFocus : uint8_t {
    Balanced = 0,
    Physical,
    Shooting,
    Passing,
    Dribbling,
    Defending,
    Tactical,
    Goalkeeping,
};

struct DevelopmentProfile {
    uint8_t age{21};
    uint8_t overall{75};
    uint8_t potential{88};
    uint32_t experienceXp{0};
    double injuryWeeks{0.0};
    double chemistryBoost{0.0}; // 0..1
    football::PlayerPersonality personality{football::PlayerPersonality::TeamPlayer};
    football::PlayerAttributes attrs;
};

struct GrowthResult {
    bool leveledUp{false};
    uint8_t newOverall{75};
    double riskAdjustment{0.0};
};

[[nodiscard]] uint8_t ComputeOverall(const football::PlayerAttributes& attrs);
GrowthResult ApplyTrainingAndExperience(DevelopmentProfile& dev, TrainingFocus focus, double matchMinutesPlayed, double matchRating);
void RecoverInjuryWeek(DevelopmentProfile& dev);
[[nodiscard]] double ComputeChemistryScore(const DevelopmentProfile& a, const DevelopmentProfile& b, bool sameClub, bool sameTacticStyle);
[[nodiscard]] double GetPersonalityPassRiskBias(football::PlayerPersonality p);

} // namespace cf::player
