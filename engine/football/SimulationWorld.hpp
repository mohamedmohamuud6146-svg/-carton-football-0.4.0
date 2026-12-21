#pragma once

#include "core/DeterministicRng.hpp"
#include "core/EventBus.hpp"
#include "football/SharedContracts.hpp"

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace cf::football {

struct NearestPlayerResult {
    const PlayerSimState* player{nullptr};
    double distance{1e9};
};

/**
 * Decoupled headless simulation world for C++20 football systems.
 * Mirrors GameplayContext invariants: O(1) lookup, atomic possession transitions,
 * sent-off filtering, deterministic PRNG, and thread-safe event bus.
 */
class SimulationWorld {
public:
    explicit SimulationWorld(PitchSpec pitch = {}, uint32_t seed = 1337u);

    void AddPlayer(PlayerSimState player);
    [[nodiscard]] PlayerSimState* FindPlayer(const std::string& id);
    [[nodiscard]] const PlayerSimState* FindPlayer(const std::string& id) const;

    [[nodiscard]] NearestPlayerResult FindNearestTeammate(const PlayerSimState& origin) const;
    [[nodiscard]] NearestPlayerResult FindNearestOpponent(const PlayerSimState& origin) const;

    bool TransitionPossession(
        const std::string& nextOwnerId,
        BallPossessionState nextState,
        PossessionTransitionReason reason);

    void AdvanceTick(double dt);

    PitchSpec pitch;
    core::DeterministicRng rng;
    core::EventBus<GameplayEvent> events;
    WeatherMode weather{WeatherMode::Day};
    BallSimState ball;
    uint64_t tick{0};
    double simTime{0.0};

    [[nodiscard]] const std::vector<PlayerSimState>& GetPlayers() const { return players_; }
    [[nodiscard]] const std::vector<PossessionTransitionRecord>& GetPossessionHistory() const { return history_; }

private:
    std::vector<PlayerSimState> players_;
    std::unordered_map<std::string, size_t> indexById_;
    std::vector<PossessionTransitionRecord> history_;
};

} // namespace cf::football
