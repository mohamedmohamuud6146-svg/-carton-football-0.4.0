#include "goalkeeper/GoalkeeperAI.hpp"

#include <algorithm>
#include <cmath>

namespace cf::goalkeeper {

using cf::core::Clamp;
using cf::football::BallPossessionState;
using cf::football::GameplayEvent;
using cf::football::GameplayEventType;
using cf::football::GkActionState;
using cf::football::PlayerSimState;
using cf::football::PossessionTransitionReason;
using cf::football::SimulationWorld;
using cf::football::TeamSide;

GkDecision StepGoalkeeperAI(SimulationWorld& world, PlayerSimState& gk, double dt) {
    GkDecision out;
    if (!gk.isGK || gk.sentOff) {
        out.state = GkActionState::None;
        return out;
    }

    const double ownGoalSign = gk.team == TeamSide::Home ? -1.0 : 1.0;
    const double goalLineX = ownGoalSign * world.pitch.halfL;
    const auto& b = world.ball;

    // Default arc positioning bisecting ball-to-goal center angle
    const double depthOut = Clamp(1.6 + std::abs(b.position.x - goalLineX) * 0.08, 1.4, 5.2);
    out.targetX = goalLineX - ownGoalSign * depthOut;
    out.targetZ = Clamp(b.position.z * 0.42, -world.pitch.goalWidth * 0.42, world.pitch.goalWidth * 0.42);
    out.state = GkActionState::Ready;

    // Detect incoming shot toward this keeper's goal
    const bool shotTowardGoal =
        (b.possessionState == BallPossessionState::InFlightShot) &&
        ((ownGoalSign > 0.0 && b.velocity.x > 6.0) || (ownGoalSign < 0.0 && b.velocity.x < -6.0));

    if (shotTowardGoal) {
        const double timeToLine = (goalLineX - b.position.x) / (std::abs(b.velocity.x) > 1e-3 ? b.velocity.x : 1.0);
        if (timeToLine > 0.0 && timeToLine < 1.25) {
            const double predictedZ = b.position.z + b.velocity.z * timeToLine;
            const double predictedY = b.position.y + b.velocity.y * timeToLine - 0.5 * 18.5 * timeToLine * timeToLine;
            out.targetZ = Clamp(predictedZ, -world.pitch.goalWidth * 0.48, world.pitch.goalWidth * 0.48);
            out.state = predictedY > 1.45 ? GkActionState::DiveHigh : GkActionState::DiveLow;

            const double distToBall = std::hypot(b.position.x - gk.position.x, b.position.z - gk.position.z);
            const double reflex = Clamp(0.45 + (gk.attrs.pos / 100.0) * 0.35 + (gk.attrs.acc / 100.0) * 0.2, 0.35, 0.96);
            if (distToBall <= 2.35 && b.position.y <= 2.85 && gk.gkActionTimer <= 0.0) {
                if (world.rng.Chance(reflex)) {
                    out.savedShot = true;
                    gk.gkActionTimer = 0.45;
                    if (b.velocity.Length() > 24.0 || predictedY > 1.8) {
                        out.state = GkActionState::Punch;
                        world.ball.velocity.x = -ownGoalSign * (9.5 + world.rng.Range(0.0, 4.0));
                        world.ball.velocity.z = world.rng.Signed() * 8.0;
                        world.ball.velocity.y = 4.2;
                        world.TransitionPossession("", BallPossessionState::Free, PossessionTransitionReason::GkSave);
                    } else {
                        out.state = GkActionState::Catch;
                        world.TransitionPossession(gk.id, BallPossessionState::Controlled, PossessionTransitionReason::GkClaim);
                    }
                    GameplayEvent evt;
                    evt.type = GameplayEventType::GkSave;
                    evt.tick = world.tick;
                    evt.simTime = world.simTime;
                    evt.team = gk.team;
                    evt.actorId = gk.id;
                    evt.position = b.position;
                    world.events.Emit(std::move(evt));
                }
            }
        }
    }

    // Smooth lateral/depth keeper step
    const double dx = out.targetX - gk.position.x;
    const double dz = out.targetZ - gk.position.z;
    const double d = std::hypot(dx, dz);
    const double moveSpeed = (out.state == GkActionState::DiveHigh || out.state == GkActionState::DiveLow) ? 9.2 : 5.4;
    if (d > 0.08) {
        const double step = std::min(d, moveSpeed * dt);
        gk.position.x += (dx / d) * step;
        gk.position.z += (dz / d) * step;
    }

    gk.gkState = out.state;
    gk.animationState = (out.state == GkActionState::DiveHigh) ? "GK_DIVE_HIGH" :
                        (out.state == GkActionState::DiveLow) ? "GK_DIVE_LOW" :
                        (out.state == GkActionState::Catch) ? "GK_CATCH" :
                        (out.state == GkActionState::Punch) ? "GK_PUNCH" : "GK_READY";
    return out;
}

} // namespace cf::goalkeeper
