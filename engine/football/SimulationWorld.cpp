#include "football/SimulationWorld.hpp"

#include <cmath>
#include <utility>

namespace cf::football {

SimulationWorld::SimulationWorld(PitchSpec pitchSpec, uint32_t seed)
    : pitch(pitchSpec), rng(seed) {}

void SimulationWorld::AddPlayer(PlayerSimState player) {
    if (auto it = indexById_.find(player.id); it != indexById_.end()) {
        players_[it->second] = std::move(player);
        return;
    }
    const size_t idx = players_.size();
    indexById_.emplace(player.id, idx);
    players_.push_back(std::move(player));
}

PlayerSimState* SimulationWorld::FindPlayer(const std::string& id) {
    auto it = indexById_.find(id);
    return it == indexById_.end() ? nullptr : &players_[it->second];
}

const PlayerSimState* SimulationWorld::FindPlayer(const std::string& id) const {
    auto it = indexById_.find(id);
    return it == indexById_.end() ? nullptr : &players_[it->second];
}

NearestPlayerResult SimulationWorld::FindNearestTeammate(const PlayerSimState& origin) const {
    NearestPlayerResult best;
    for (const auto& p : players_) {
        if (p.id == origin.id || p.sentOff || p.team != origin.team) continue;
        const double d = std::hypot(p.position.x - origin.position.x, p.position.z - origin.position.z);
        if (d < best.distance) {
            best.player = &p;
            best.distance = d;
        }
    }
    return best;
}

NearestPlayerResult SimulationWorld::FindNearestOpponent(const PlayerSimState& origin) const {
    NearestPlayerResult best;
    for (const auto& p : players_) {
        if (p.sentOff || p.team == origin.team) continue;
        const double d = std::hypot(p.position.x - origin.position.x, p.position.z - origin.position.z);
        if (d < best.distance) {
            best.player = &p;
            best.distance = d;
        }
    }
    return best;
}

bool SimulationWorld::TransitionPossession(
    const std::string& nextOwnerId,
    BallPossessionState nextState,
    PossessionTransitionReason reason) {
    // Validate owner exists and is active (not sent off) when non-empty
    if (!nextOwnerId.empty()) {
        const PlayerSimState* owner = FindPlayer(nextOwnerId);
        if (!owner || owner->sentOff) {
            return false;
        }
    }

    if (ball.ownerId == nextOwnerId && ball.possessionState == nextState) {
        return false;
    }

    PossessionTransitionRecord rec;
    rec.tick = tick;
    rec.simTime = simTime;
    rec.previousOwnerId = ball.ownerId;
    rec.nextOwnerId = nextOwnerId;
    rec.previousState = ball.possessionState;
    rec.nextState = nextState;
    rec.reason = reason;
    history_.push_back(rec);

    ball.ownerId = nextOwnerId;
    ball.possessionState = nextState;
    if (!nextOwnerId.empty()) {
        if (const PlayerSimState* owner = FindPlayer(nextOwnerId)) {
            ball.lastTouchPlayerId = owner->id;
            ball.lastTouchTeam = owner->team;
            ball.hasLastTouchTeam = true;
        }
    }

    GameplayEvent evt;
    evt.type = GameplayEventType::PossessionChanged;
    evt.tick = tick;
    evt.simTime = simTime;
    evt.actorId = rec.previousOwnerId;
    evt.targetId = rec.nextOwnerId;
    evt.position = ball.position;
    evt.reason = reason;
    events.Emit(std::move(evt));
    return true;
}

void SimulationWorld::AdvanceTick(double dt) {
    ++tick;
    simTime += dt;
}

} // namespace cf::football
