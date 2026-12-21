#include "ball/BallControl.hpp"

#include "player/PlayerMovement.hpp"

#include <algorithm>
#include <cmath>

namespace cf::ball {

using cf::core::Clamp;
using cf::football::BallPossessionState;
using cf::football::DribbleMode;
using cf::football::GameplayEvent;
using cf::football::GameplayEventType;
using cf::football::NormalizedCommand;
using cf::football::PlayerSimState;
using cf::football::PossessionTransitionReason;

FirstTouchResult EvaluateFirstTouch(
    const PlayerSimState& receiver,
    const football::BallSimState& ball,
    const NormalizedCommand& cmd,
    double nearestDefenderDist,
    double rngRoll) {
    FirstTouchResult out;
    const auto bio = player::DeriveBiomechanicalProfile(receiver);
    const double dri = receiver.attrs.dri / 100.0;
    const double inSpeed = ball.velocity.LengthXZ();

    // Local right offset decides natural receiving boot
    const double rightX = std::cos(receiver.yaw);
    const double rightZ = -std::sin(receiver.yaw);
    const double localRight =
        (ball.position.x - receiver.position.x) * rightX + (ball.position.z - receiver.position.z) * rightZ;
    out.usedFoot = std::abs(localRight) > 0.14 ? (localRight > 0.0 ? 'R' : 'L') : receiver.preferredFoot;
    const bool weakFoot = out.usedFoot != receiver.preferredFoot;

    const double pressurePenalty = nearestDefenderDist < 1.5 ? 0.22 : nearestDefenderDist < 2.8 ? 0.10 : 0.0;
    const double speedPenalty = Clamp((inSpeed - 10.0) / 26.0, 0.0, 0.36);
    const double heightPenalty = ball.position.y > 0.9 ? 0.14 : 0.0;
    const double sprintPenalty = cmd.sprint ? 0.15 : 0.0;
    const double closeBonus = cmd.closeControl ? 0.14 : 0.0;
    const double weakPenalty = weakFoot ? (1.0 - bio.weakFootQuality) * 0.45 : 0.0;

    const double controlScore = Clamp(
        0.58 + dri * 0.42 + closeBonus - pressurePenalty - speedPenalty - heightPenalty - sprintPenalty - weakPenalty,
        0.05,
        0.99);

    out.bobble = rngRoll > controlScore + 0.18 && !receiver.isGK;
    out.heavyTouch = !out.bobble && (rngRoll > controlScore || (cmd.sprint && inSpeed > 15.0));
    out.controlled = !out.bobble;

    const double cushion = out.bobble ? 0.48 : out.heavyTouch ? 0.34 : 0.14;
    const double dirX = cmd.moveMag > 0.12 ? cmd.moveX : std::sin(receiver.yaw);
    const double dirZ = cmd.moveMag > 0.12 ? cmd.moveZ : std::cos(receiver.yaw);
    const double dirLen = std::max(1e-4, std::hypot(dirX, dirZ));

    out.residualVx = ball.velocity.x * cushion + (dirX / dirLen) * (out.heavyTouch ? 2.4 : 0.75);
    out.residualVz = ball.velocity.z * cushion + (dirZ / dirLen) * (out.heavyTouch ? 2.4 : 0.75);
    out.touchCooldown = out.bobble ? 0.22 : out.heavyTouch ? 0.15 : 0.08;
    return out;
}

DribbleStepResult StepUnattachedDribble(
    football::SimulationWorld& world,
    PlayerSimState& carrier,
    const NormalizedCommand& cmd,
    double nearestDefenderX,
    double nearestDefenderZ,
    bool hasDefender,
    double dt) {
    DribbleStepResult res;
    auto& b = world.ball;
    if (b.possessionState != BallPossessionState::Controlled || b.ownerId != carrier.id) {
        return res;
    }

    const double dxNow = b.position.x - carrier.position.x;
    const double dzNow = b.position.z - carrier.position.z;
    const double distNow = std::hypot(dxNow, dzNow);
    res.ballDistance = distNow;

    const double maxReach = carrier.isGK ? 2.1 : (cmd.sprint ? 2.65 : 1.95);
    if (distNow > maxReach) {
        world.TransitionPossession("", BallPossessionState::Free, PossessionTransitionReason::Dispossession);
        res.released = true;
        return res;
    }

    const double dri = carrier.attrs.dri / 100.0;
    const double speedRatio = Clamp(carrier.speed / 9.2, 0.0, 1.0);

    // Dynamic ball distance: close & tight while walking/shielding, pushed further when sprinting
    double targetDist = 0.62;
    if (carrier.dribbleMode == DribbleMode::Shielding) {
        targetDist = 0.56;
    } else if (carrier.dribbleMode == DribbleMode::CloseControl) {
        targetDist = 0.58 + (1.0 - dri) * 0.14;
    } else if (carrier.dribbleMode == DribbleMode::SprintDribble) {
        targetDist = 1.05 + speedRatio * 0.52 + (1.0 - dri) * 0.28;
    } else {
        targetDist = 0.72 + speedRatio * 0.28 + (1.0 - dri) * 0.16;
    }

    double fwdX = std::sin(carrier.yaw);
    double fwdZ = std::cos(carrier.yaw);
    if (cmd.moveMag > 0.12) {
        const double ml = std::max(1e-4, std::hypot(cmd.moveX, cmd.moveZ));
        fwdX = cmd.moveX / ml;
        fwdZ = cmd.moveZ / ml;
    }

    // Shielding pushes the ball away from the nearest defender
    if (cmd.shield && hasDefender) {
        const double ax = carrier.position.x - nearestDefenderX;
        const double az = carrier.position.z - nearestDefenderZ;
        const double al = std::hypot(ax, az);
        if (al > 0.05 && al < 3.2) {
            fwdX = ax / al;
            fwdZ = az / al;
        }
    }

    // Slight lateral offset for alternating left/right foot dribble pocket
    const double sideSign = carrier.lastTouchFoot == 'L' ? -1.0 : 1.0;
    const double rightX = std::cos(carrier.yaw);
    const double rightZ = -std::sin(carrier.yaw);
    const double pocketX = carrier.position.x + fwdX * targetDist + rightX * sideSign * 0.14;
    const double pocketZ = carrier.position.z + fwdZ * targetDist + rightZ * sideSign * 0.14;

    // Spring-damper physical velocity steering (never teleports ball to pocket!)
    const double errX = pocketX - b.position.x;
    const double errZ = pocketZ - b.position.z;
    const double stiffness = carrier.dribbleMode == DribbleMode::CloseControl ? 26.0 : carrier.dribbleMode == DribbleMode::SprintDribble ? 15.0 : 21.0;
    const double desiredVx = carrier.velocity.x + errX * stiffness * (0.78 + dri * 0.32);
    const double desiredVz = carrier.velocity.z + errZ * stiffness * (0.78 + dri * 0.32);

    const double blend = Clamp(dt * 14.0, 0.0, 1.0);
    b.velocity.x = core::Lerp(b.velocity.x, desiredVx, blend);
    b.velocity.z = core::Lerp(b.velocity.z, desiredVz, blend);
    b.velocity.y = b.position.y > b.radius + 0.02 ? b.velocity.y - 18.5 * dt : 0.0;

    b.position.x += b.velocity.x * dt;
    b.position.z += b.velocity.z * dt;
    b.position.y = std::max(b.radius, b.position.y + b.velocity.y * dt);
    if (b.position.y <= b.radius) b.velocity.y = 0.0;

    // Rolling spin synced to ground travel
    b.visualSpin.x += (b.velocity.z / b.radius) * dt;
    b.visualSpin.z -= (b.velocity.x / b.radius) * dt;

    // Periodic alternating foot touch event
    if (carrier.touchCooldown <= 0.0 && carrier.speed > 0.4) {
        carrier.lastTouchFoot = carrier.lastTouchFoot == 'R' ? 'L' : 'R';
        carrier.touchCooldown = carrier.dribbleMode == DribbleMode::SprintDribble ? 0.34 : 0.22;
        res.touchedFoot = true;
        res.usedFoot = carrier.lastTouchFoot;

        GameplayEvent evt;
        evt.type = GameplayEventType::BallTouched;
        evt.tick = world.tick;
        evt.simTime = world.simTime;
        evt.team = carrier.team;
        evt.actorId = carrier.id;
        evt.position = b.position;
        world.events.Emit(std::move(evt));
    }

    res.ballDistance = std::hypot(b.position.x - carrier.position.x, b.position.z - carrier.position.z);
    return res;
}

} // namespace cf::ball
