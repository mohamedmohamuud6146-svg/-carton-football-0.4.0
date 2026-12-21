#include "football/PlayerDevelopment.hpp"

#include <algorithm>
#include <cmath>

namespace cf::player {

using cf::core::Clamp;
using cf::football::PlayerAttributes;
using cf::football::PlayerPersonality;

uint8_t ComputeOverall(const PlayerAttributes& attrs) {
    const double avg =
        (attrs.pac + attrs.acc + attrs.sho + attrs.pas + attrs.dri +
         attrs.def + attrs.phy + attrs.sta + attrs.cur + attrs.pos) / 10.0;
    return static_cast<uint8_t>(std::round(Clamp(avg, 40.0, 99.0)));
}

static void BumpStat(uint8_t& stat, uint8_t maxPot, uint8_t delta) {
    stat = static_cast<uint8_t>(std::min<int>({99, static_cast<int>(maxPot), static_cast<int>(stat) + static_cast<int>(delta)}));
}

GrowthResult ApplyTrainingAndExperience(
    DevelopmentProfile& dev,
    TrainingFocus focus,
    double matchMinutesPlayed,
    double matchRating) {
    GrowthResult out;
    if (dev.injuryWeeks > 0.0) {
        out.newOverall = dev.overall;
        return out;
    }

    const double ageMult = dev.age <= 22 ? 1.35 : dev.age <= 26 ? 1.0 : dev.age <= 30 ? 0.55 : 0.15;
    const uint32_t xpGain = static_cast<uint32_t>(std::round((40.0 + matchMinutesPlayed * 1.2) * Clamp(matchRating / 7.0, 0.5, 1.5) * ageMult));
    dev.experienceXp += xpGain;

    if (dev.experienceXp >= 250u && dev.overall < dev.potential) {
        dev.experienceXp -= 250u;
        out.leveledUp = true;
        switch (focus) {
            case TrainingFocus::Physical:
                BumpStat(dev.attrs.pac, dev.potential, 1);
                BumpStat(dev.attrs.acc, dev.potential, 1);
                BumpStat(dev.attrs.sta, dev.potential, 1);
                BumpStat(dev.attrs.phy, dev.potential, 1);
                break;
            case TrainingFocus::Shooting:
                BumpStat(dev.attrs.sho, dev.potential, 2);
                BumpStat(dev.attrs.cur, dev.potential, 1);
                break;
            case TrainingFocus::Passing:
                BumpStat(dev.attrs.pas, dev.potential, 2);
                BumpStat(dev.attrs.cur, dev.potential, 1);
                break;
            case TrainingFocus::Dribbling:
                BumpStat(dev.attrs.dri, dev.potential, 2);
                BumpStat(dev.attrs.acc, dev.potential, 1);
                break;
            case TrainingFocus::Defending:
                BumpStat(dev.attrs.def, dev.potential, 2);
                BumpStat(dev.attrs.phy, dev.potential, 1);
                break;
            case TrainingFocus::Tactical:
            case TrainingFocus::Goalkeeping:
                BumpStat(dev.attrs.pos, dev.potential, 2);
                BumpStat(dev.attrs.pas, dev.potential, 1);
                break;
            case TrainingFocus::Balanced:
            default:
                BumpStat(dev.attrs.pac, dev.potential, 1);
                BumpStat(dev.attrs.pas, dev.potential, 1);
                BumpStat(dev.attrs.dri, dev.potential, 1);
                BumpStat(dev.attrs.pos, dev.potential, 1);
                break;
        }
    }

    // Age decline past 32 on raw pace/stamina
    if (dev.age >= 32 && dev.attrs.pac > 50) {
        dev.attrs.pac = static_cast<uint8_t>(dev.attrs.pac - 1);
    }

    dev.overall = ComputeOverall(dev.attrs);
    out.newOverall = dev.overall;
    out.riskAdjustment = GetPersonalityPassRiskBias(dev.personality);
    return out;
}

void RecoverInjuryWeek(DevelopmentProfile& dev) {
    dev.injuryWeeks = std::max(0.0, dev.injuryWeeks - 1.0);
}

double ComputeChemistryScore(const DevelopmentProfile& a, const DevelopmentProfile& b, bool sameClub, bool sameTacticStyle) {
    double score = 0.35;
    if (sameClub) score += 0.35;
    if (sameTacticStyle) score += 0.20;
    if (a.personality == PlayerPersonality::Leader || b.personality == PlayerPersonality::Leader) score += 0.10;
    return Clamp(score, 0.0, 1.0);
}

double GetPersonalityPassRiskBias(PlayerPersonality p) {
    switch (p) {
        case PlayerPersonality::Creative:
        case PlayerPersonality::Playmaker: return 0.18;
        case PlayerPersonality::Dribbler:
        case PlayerPersonality::Finisher:  return 0.12;
        case PlayerPersonality::DefensiveSpecialist:
        case PlayerPersonality::TeamPlayer: return -0.10;
        case PlayerPersonality::Leader:
        case PlayerPersonality::Warrior:
        case PlayerPersonality::Speedster:
        default: return 0.0;
    }
}

} // namespace cf::player
