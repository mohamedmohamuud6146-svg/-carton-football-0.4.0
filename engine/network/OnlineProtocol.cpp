#include "network/OnlineProtocol.hpp"

#include <cmath>
#include <cstring>

namespace cf::network {

ValidationResult ValidateInputPacket(const InputPacket& pkt, uint64_t serverTick) {
    if (pkt.playerId.empty()) {
        return {false, "missing_player_id"};
    }
    if (!std::isfinite(pkt.moveX) || !std::isfinite(pkt.moveZ) || !std::isfinite(pkt.actionCharge)) {
        return {false, "non_finite_input"};
    }
    if (std::hypot(pkt.moveX, pkt.moveZ) > 1.05) {
        return {false, "speed_vector_out_of_bounds"};
    }
    if (pkt.actionCharge < 0.0 || pkt.actionCharge > 1.0) {
        return {false, "charge_out_of_bounds"};
    }
    if (pkt.tick > serverTick + 30u || (serverTick > 180u && pkt.tick < serverTick - 180u)) {
        return {false, "stale_or_future_tick"};
    }
    return {true, ""};
}

static uint64_t MixHash(uint64_t h, uint64_t v) {
    h ^= v + 0x9e3779b97f4a7c15ULL + (h << 6) + (h >> 2);
    return h;
}

static uint64_t QuantizeDouble(double v) {
    const int64_t q = static_cast<int64_t>(std::llround(v * 1000.0));
    return static_cast<uint64_t>(q);
}

MatchSnapshotChecksum ComputeWorldChecksum(const football::SimulationWorld& world) {
    uint64_t h = 0xcbf29ce484222325ULL;
    h = MixHash(h, world.tick);
    h = MixHash(h, QuantizeDouble(world.ball.position.x));
    h = MixHash(h, QuantizeDouble(world.ball.position.y));
    h = MixHash(h, QuantizeDouble(world.ball.position.z));
    h = MixHash(h, static_cast<uint64_t>(world.ball.possessionState));
    for (const auto& p : world.GetPlayers()) {
        h = MixHash(h, QuantizeDouble(p.position.x));
        h = MixHash(h, QuantizeDouble(p.position.z));
        h = MixHash(h, static_cast<uint64_t>(p.sentOff ? 1 : 0));
    }
    return {world.tick, h};
}

void Matchmaker::Enqueue(QueueEntry entry) {
    queue_.push_back(std::move(entry));
}

bool Matchmaker::TryPairMatch(QueueEntry& outA, QueueEntry& outB, uint32_t maxRatingGap) {
    for (size_t i = 0; i < queue_.size(); ++i) {
        for (size_t j = i + 1; j < queue_.size(); ++j) {
            const auto& a = queue_[i];
            const auto& b = queue_[j];
            if (a.mode != b.mode || a.region != b.region) continue;
            const uint32_t gap = a.rating >= b.rating ? (a.rating - b.rating) : (b.rating - a.rating);
            if (gap <= maxRatingGap) {
                outA = a;
                outB = b;
                queue_.erase(queue_.begin() + static_cast<ptrdiff_t>(j));
                queue_.erase(queue_.begin() + static_cast<ptrdiff_t>(i));
                return true;
            }
        }
    }
    return false;
}

} // namespace cf::network
