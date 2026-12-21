#pragma once

#include "football/SharedContracts.hpp"
#include "football/SimulationWorld.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace cf::network {

enum class OnlineMode : uint8_t {
    OneVsOne = 0,
    FiveVsFive,
    ElevenVsEleven,
    ClubMatch,
    Ranked,
};

struct InputPacket {
    uint64_t sequence{0};
    uint64_t tick{0};
    std::string playerId;
    double moveX{0.0};
    double moveZ{0.0};
    double actionCharge{0.0};
    bool sprint{false};
    football::CommandActionType action{football::CommandActionType::None};
};

struct ValidationResult {
    bool valid{true};
    const char* rejectReason{""};
};

struct MatchSnapshotChecksum {
    uint64_t tick{0};
    uint64_t hash{0};
};

[[nodiscard]] ValidationResult ValidateInputPacket(const InputPacket& pkt, uint64_t serverTick);
[[nodiscard]] MatchSnapshotChecksum ComputeWorldChecksum(const football::SimulationWorld& world);

struct QueueEntry {
    std::string userId;
    uint32_t rating{1000};
    std::string region;
    OnlineMode mode{OnlineMode::OneVsOne};
};

class Matchmaker {
public:
    void Enqueue(QueueEntry entry);
    bool TryPairMatch(QueueEntry& outA, QueueEntry& outB, uint32_t maxRatingGap = 250);
    [[nodiscard]] size_t QueueSize() const { return queue_.size(); }

private:
    std::vector<QueueEntry> queue_;
};

} // namespace cf::network
