#pragma once

#include "core/DeterministicRng.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace cf::career {

struct ClubRecord {
    std::string id;
    std::string name;
    int64_t transferBudget{10000000};
    int64_t weeklyWageBudget{250000};
    uint8_t stadiumLevel{1};
    uint8_t academyLevel{1};
    double morale{0.75};
    double reputation{0.65};
    uint16_t played{0};
    uint16_t won{0};
    uint16_t drawn{0};
    uint16_t lost{0};
    uint16_t goalsFor{0};
    uint16_t goalsAgainst{0};
    uint16_t points{0};
};

struct LeagueFixture {
    uint32_t round{1};
    std::string homeClubId;
    std::string awayClubId;
    bool played{false};
    uint16_t homeGoals{0};
    uint16_t awayGoals{0};
};

struct TransferOffer {
    std::string playerId;
    std::string fromClubId;
    std::string toClubId;
    int64_t fee{0};
    int64_t weeklyWage{0};
    uint8_t contractYears{3};
};

class CareerEngine {
public:
    explicit CareerEngine(uint32_t seed = 2026u);

    void AddClub(ClubRecord club);
    void GenerateRoundRobinSchedule();
    bool SimulateNextRound();
    bool NegotiateTransfer(const TransferOffer& offer);
    bool UpgradeStadium(const std::string& clubId, int64_t cost);
    bool UpgradeAcademy(const std::string& clubId, int64_t cost);
    void ApplyPressConferenceResponse(const std::string& clubId, int8_t moraleDeltaSteps);

    [[nodiscard]] std::vector<ClubRecord> GetStandings() const;
    [[nodiscard]] const std::vector<LeagueFixture>& GetFixtures() const { return fixtures_; }
    [[nodiscard]] const ClubRecord* FindClub(const std::string& id) const;
    [[nodiscard]] uint32_t GetCurrentRound() const { return currentRound_; }

private:
    ClubRecord* FindClubMutable(const std::string& id);

    core::DeterministicRng rng_;
    std::vector<ClubRecord> clubs_;
    std::vector<LeagueFixture> fixtures_;
    uint32_t currentRound_{1};
};

} // namespace cf::career
