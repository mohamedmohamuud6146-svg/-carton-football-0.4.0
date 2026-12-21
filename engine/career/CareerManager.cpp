#include "career/CareerManager.hpp"
#include "core/Types.hpp"

#include <algorithm>
#include <cmath>

namespace cf::career {

CareerEngine::CareerEngine(uint32_t seed) : rng_(seed) {}

void CareerEngine::AddClub(ClubRecord club) {
    clubs_.push_back(std::move(club));
}

ClubRecord* CareerEngine::FindClubMutable(const std::string& id) {
    for (auto& c : clubs_) {
        if (c.id == id) return &c;
    }
    return nullptr;
}

const ClubRecord* CareerEngine::FindClub(const std::string& id) const {
    for (const auto& c : clubs_) {
        if (c.id == id) return &c;
    }
    return nullptr;
}

void CareerEngine::GenerateRoundRobinSchedule() {
    fixtures_.clear();
    currentRound_ = 1;
    if (clubs_.size() < 2) return;

    std::vector<std::string> ids;
    for (const auto& c : clubs_) ids.push_back(c.id);
    if (ids.size() % 2 == 1) ids.push_back("__BYE__");

    const size_t n = ids.size();
    const size_t rounds = n - 1;
    for (size_t r = 0; r < rounds; ++r) {
        for (size_t i = 0; i < n / 2; ++i) {
            const auto& home = ids[i];
            const auto& away = ids[n - 1 - i];
            if (home != "__BYE__" && away != "__BYE__") {
                fixtures_.push_back({static_cast<uint32_t>(r + 1), home, away, false, 0, 0});
            }
        }
        // Circle rotation keeping index 0 anchored
        std::rotate(ids.begin() + 1, ids.end() - 1, ids.end());
    }
}

bool CareerEngine::SimulateNextRound() {
    bool playedAny = false;
    for (auto& fx : fixtures_) {
        if (fx.played || fx.round != currentRound_) continue;
        ClubRecord* home = FindClubMutable(fx.homeClubId);
        ClubRecord* away = FindClubMutable(fx.awayClubId);
        if (!home || !away) continue;

        const double homeStr = 1.25 + home->reputation * 1.4 + home->morale * 0.45 + 0.25;
        const double awayStr = 1.05 + away->reputation * 1.3 + away->morale * 0.45;
        const uint16_t hg = static_cast<uint16_t>(std::max(0, static_cast<int>(std::round(rng_.Range(0.0, homeStr)))));
        const uint16_t ag = static_cast<uint16_t>(std::max(0, static_cast<int>(std::round(rng_.Range(0.0, awayStr)))));

        fx.homeGoals = hg;
        fx.awayGoals = ag;
        fx.played = true;

        ++home->played; ++away->played;
        home->goalsFor = static_cast<uint16_t>(home->goalsFor + hg);
        home->goalsAgainst = static_cast<uint16_t>(home->goalsAgainst + ag);
        away->goalsFor = static_cast<uint16_t>(away->goalsFor + ag);
        away->goalsAgainst = static_cast<uint16_t>(away->goalsAgainst + hg);

        if (hg > ag) {
            ++home->won; home->points = static_cast<uint16_t>(home->points + 3);
            ++away->lost;
            home->morale = core::Clamp(home->morale + 0.04, 0.1, 1.0);
            away->morale = core::Clamp(away->morale - 0.03, 0.1, 1.0);
        } else if (ag > hg) {
            ++away->won; away->points = static_cast<uint16_t>(away->points + 3);
            ++home->lost;
            away->morale = core::Clamp(away->morale + 0.05, 0.1, 1.0);
            home->morale = core::Clamp(home->morale - 0.04, 0.1, 1.0);
        } else {
            ++home->drawn; ++away->drawn;
            ++home->points; ++away->points;
        }
        playedAny = true;
    }
    if (playedAny) ++currentRound_;
    return playedAny;
}

bool CareerEngine::NegotiateTransfer(const TransferOffer& offer) {
    ClubRecord* buyer = FindClubMutable(offer.toClubId);
    ClubRecord* seller = FindClubMutable(offer.fromClubId);
    if (!buyer || !seller || offer.fee < 0 || offer.weeklyWage < 0) return false;
    if (buyer->transferBudget < offer.fee || buyer->weeklyWageBudget < offer.weeklyWage) return false;

    buyer->transferBudget -= offer.fee;
    buyer->weeklyWageBudget -= offer.weeklyWage;
    seller->transferBudget += offer.fee;
    return true;
}

bool CareerEngine::UpgradeStadium(const std::string& clubId, int64_t cost) {
    ClubRecord* c = FindClubMutable(clubId);
    if (!c || cost <= 0 || c->transferBudget < cost || c->stadiumLevel >= 5) return false;
    c->transferBudget -= cost;
    ++c->stadiumLevel;
    c->reputation = core::Clamp(c->reputation + 0.04, 0.1, 1.0);
    return true;
}

bool CareerEngine::UpgradeAcademy(const std::string& clubId, int64_t cost) {
    ClubRecord* c = FindClubMutable(clubId);
    if (!c || cost <= 0 || c->transferBudget < cost || c->academyLevel >= 5) return false;
    c->transferBudget -= cost;
    ++c->academyLevel;
    return true;
}

void CareerEngine::ApplyPressConferenceResponse(const std::string& clubId, int8_t moraleDeltaSteps) {
    ClubRecord* c = FindClubMutable(clubId);
    if (!c) return;
    c->morale = core::Clamp(c->morale + static_cast<double>(moraleDeltaSteps) * 0.05, 0.1, 1.0);
}

std::vector<ClubRecord> CareerEngine::GetStandings() const {
    std::vector<ClubRecord> table = clubs_;
    std::sort(table.begin(), table.end(), [](const ClubRecord& a, const ClubRecord& b) {
        if (a.points != b.points) return a.points > b.points;
        const int gdA = static_cast<int>(a.goalsFor) - static_cast<int>(a.goalsAgainst);
        const int gdB = static_cast<int>(b.goalsFor) - static_cast<int>(b.goalsAgainst);
        if (gdA != gdB) return gdA > gdB;
        return a.goalsFor > b.goalsFor;
    });
    return table;
}

} // namespace cf::career
