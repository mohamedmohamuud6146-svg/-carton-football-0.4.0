#include "replay/MatchAnalysis.hpp"

#include <algorithm>

namespace cf::replay {

using cf::core::Clamp;
using cf::football::GameplayEvent;
using cf::football::GameplayEventType;
using cf::football::PitchSpec;
using cf::football::TeamSide;

void MatchAnalyzer::RecordEvent(const GameplayEvent& evt, const PitchSpec& /*pitch*/) {
    switch (evt.type) {
        case GameplayEventType::GoalScored:
            if (evt.team == TeamSide::Home) ++stats_.homeGoals;
            else ++stats_.awayGoals;
            break;
        case GameplayEventType::ShotExecuted:
            if (evt.team == TeamSide::Home) ++stats_.homeShots;
            else ++stats_.awayShots;
            eventMap_.push_back({evt.tick, evt.team, evt.actorId, evt.position, true});
            break;
        case GameplayEventType::PassExecuted:
            if (evt.team == TeamSide::Home) ++stats_.homePasses;
            else ++stats_.awayPasses;
            eventMap_.push_back({evt.tick, evt.team, evt.actorId, evt.position, false});
            break;
        case GameplayEventType::TackleAttempted:
            if (evt.team == TeamSide::Home) ++stats_.homeTackles;
            else ++stats_.awayTackles;
            break;
        case GameplayEventType::GkSave:
            if (evt.team == TeamSide::Home) ++stats_.homeSaves;
            else ++stats_.awaySaves;
            break;
        default:
            break;
    }
}

void MatchAnalyzer::RecordSample(
    uint64_t tick,
    double simTime,
    const football::BallSimState& ball,
    bool hasOwner,
    TeamSide ownerTeam,
    const PitchSpec& pitch) {
    if (hasOwner) {
        if (ownerTeam == TeamSide::Home) ++stats_.homePossessionTicks;
        else ++stats_.awayPossessionTicks;
    }

    const double nx = Clamp((ball.position.x + pitch.halfL) / std::max(1.0, pitch.length), 0.0, 0.9999);
    const double nz = Clamp((ball.position.z + pitch.halfW) / std::max(1.0, pitch.width), 0.0, 0.9999);
    const size_t col = static_cast<size_t>(nx * static_cast<double>(kHeatCols));
    const size_t row = static_cast<size_t>(nz * static_cast<double>(kHeatRows));
    ++heatGrid_[row * kHeatCols + col];

    if (frames_.size() >= kMaxReplayFrames) {
        frames_.erase(frames_.begin());
    }
    frames_.push_back({tick, simTime, ball.position, ball.velocity, ball.possessionState});
}

void MatchAnalyzer::Reset() {
    stats_ = {};
    heatGrid_.fill(0u);
    eventMap_.clear();
    frames_.clear();
}

} // namespace cf::replay
