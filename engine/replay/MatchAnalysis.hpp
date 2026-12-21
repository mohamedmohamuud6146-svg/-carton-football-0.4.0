#pragma once

#include "football/SharedContracts.hpp"

#include <array>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace cf::replay {

struct MatchStatsSnapshot {
    uint32_t homeGoals{0};
    uint32_t awayGoals{0};
    uint32_t homeShots{0};
    uint32_t awayShots{0};
    uint32_t homePasses{0};
    uint32_t awayPasses{0};
    uint32_t homeTackles{0};
    uint32_t awayTackles{0};
    uint32_t homeSaves{0};
    uint32_t awaySaves{0};
    uint64_t homePossessionTicks{0};
    uint64_t awayPossessionTicks{0};

    [[nodiscard]] double HomePossessionPct() const {
        const uint64_t total = homePossessionTicks + awayPossessionTicks;
        return total == 0 ? 50.0 : (100.0 * static_cast<double>(homePossessionTicks) / static_cast<double>(total));
    }
};

struct ReplayFrame {
    uint64_t tick{0};
    double simTime{0.0};
    core::Vec3 ballPos;
    core::Vec3 ballVel;
    football::BallPossessionState possessionState{football::BallPossessionState::Free};
};

struct PassOrShotMapPoint {
    uint64_t tick{0};
    football::TeamSide team{football::TeamSide::Home};
    std::string actorId;
    core::Vec3 position;
    bool isShot{false};
};

class MatchAnalyzer {
public:
    static constexpr size_t kHeatCols = 12;
    static constexpr size_t kHeatRows = 8;
    static constexpr size_t kMaxReplayFrames = 1800; // 30s at 60Hz

    void RecordEvent(const football::GameplayEvent& evt, const football::PitchSpec& pitch);
    void RecordSample(uint64_t tick, double simTime, const football::BallSimState& ball, bool hasOwner, football::TeamSide ownerTeam, const football::PitchSpec& pitch);
    void Reset();

    [[nodiscard]] const MatchStatsSnapshot& GetStats() const { return stats_; }
    [[nodiscard]] const std::vector<PassOrShotMapPoint>& GetEventMap() const { return eventMap_; }
    [[nodiscard]] const std::vector<ReplayFrame>& GetReplayFrames() const { return frames_; }
    [[nodiscard]] uint32_t GetHeatCell(size_t col, size_t row) const {
        if (col >= kHeatCols || row >= kHeatRows) return 0u;
        return heatGrid_[row * kHeatCols + col];
    }

private:
    MatchStatsSnapshot stats_;
    std::array<uint32_t, kHeatCols * kHeatRows> heatGrid_{};
    std::vector<PassOrShotMapPoint> eventMap_;
    std::vector<ReplayFrame> frames_;
};

} // namespace cf::replay
