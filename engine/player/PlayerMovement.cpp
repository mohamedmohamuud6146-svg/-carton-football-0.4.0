#include "player/PlayerMovement.hpp"

#include <algorithm>
#include <cmath>

namespace cf::player {

using cf::core::Clamp;
using cf::core::NormalizeAngleDiff;
using cf::football::DribbleMode;
using cf::football::LocomotionGait;
using cf::football::NormalizedCommand;
using cf::football::PitchSpec;
using cf::football::PlayerArchetype;
using cf::football::PlayerSimState;

NormalizedCommand NormalizeCommand(const NormalizedCommand& raw, double deadZone, bool lockedOut) {
    NormalizedCommand out = raw;
    if (lockedOut) {
        out.moveX = 0.0;
        out.moveZ = 0.0;
        out.moveMag = 0.0;
        out.sprint = false;
        out.closeControl = false;
        out.jockey = false;
        out.shield = false;
        out.callRun = false;
        out.gkRush = false;
        out.action = football::CommandActionType::None;
        out.requestedSkill = football::SkillMoveId::None;
        out.actionCharge = 0.0;
        return out;
    }

    const double rx = std::isfinite(raw.moveX) ? raw.moveX : 0.0;
    const double rz = std::isfinite(raw.moveZ) ? raw.moveZ : 0.0;
    const double magRaw = std::hypot(rx, rz);

    if (magRaw <= deadZone) {
        out.moveX = 0.0;
        out.moveZ = 0.0;
        out.moveMag = 0.0;
    } else {
        const double normMag = Clamp((magRaw - deadZone) / (1.0 - deadZone), 0.0, 1.0);
        // Smooth nonlinear curve so gentle stick tilt produces calm walking control
        const double curved = std::pow(normMag, 1.25);
        out.moveX = (rx / magRaw) * curved;
        out.moveZ = (rz / magRaw) * curved;
        out.moveMag = curved;
    }

    out.shield = raw.shield;
    out.closeControl = raw.closeControl || raw.shield;
    out.jockey = raw.jockey && !raw.shield;
    out.sprint = raw.sprint && !out.closeControl && !out.jockey && out.moveMag > 0.35;
    out.actionCharge = Clamp(std::isfinite(raw.actionCharge) ? raw.actionCharge : 0.0, 0.0, 1.0);
    out.shotCurve = Clamp(std::isfinite(raw.shotCurve) ? raw.shotCurve : 0.0, -1.0, 1.0);
    out.shotElevation = Clamp(std::isfinite(raw.shotElevation) ? raw.shotElevation : 0.0, -1.0, 1.0);
    return out;
}

BiomechanicalProfile DeriveBiomechanicalProfile(const PlayerSimState& player) {
    const double pac = player.attrs.pac / 100.0;
    const double acc = player.attrs.acc / 100.0;
    const double dri = player.attrs.dri / 100.0;
    const double phy = player.attrs.phy / 100.0;
    const double sta = player.attrs.sta / 100.0;
    const double fatigue = 0.72 + 0.28 * Clamp(player.stamina / 100.0, 0.0, 1.0);

    BiomechanicalProfile p;
    p.walkSpeed = 1.9 + dri * 0.45;
    p.jogSpeed = (4.1 + pac * 1.1) * fatigue;
    p.runSpeed = (6.3 + pac * 1.55) * fatigue;
    p.sprintSpeed = (7.9 + pac * 2.55) * fatigue * Clamp(player.form, 0.85, 1.12);
    p.accelRate = (10.5 + acc * 8.0) * fatigue;
    p.decelRate = 13.5 + dri * 6.0;
    p.turnRateRad = 5.4 + dri * 4.4;
    p.balanceStability = Clamp(0.45 + phy * 0.35 + dri * 0.20, 0.35, 1.0);
    p.staminaDrainPerSec = Clamp(7.6 - sta * 3.1, 3.2, 8.2);
    p.weakFootQuality = Clamp(0.55 + static_cast<double>(player.attrs.weakFoot) * 0.09, 0.6, 1.0);

    switch (player.archetype) {
        case PlayerArchetype::Dribbler:
        case PlayerArchetype::Winger:
            p.turnRateRad *= 1.16;
            p.accelRate *= 1.09;
            break;
        case PlayerArchetype::Playmaker:
            p.turnRateRad *= 1.10;
            p.decelRate *= 1.08;
            break;
        case PlayerArchetype::CenterBack:
        case PlayerArchetype::Destroyer:
            p.balanceStability = Clamp(p.balanceStability * 1.12, 0.35, 1.0);
            p.turnRateRad *= 0.90;
            break;
        case PlayerArchetype::BoxToBox:
            p.staminaDrainPerSec *= 0.82;
            break;
        case PlayerArchetype::Goalkeeper:
            p.sprintSpeed *= 0.88;
            p.turnRateRad *= 0.95;
            break;
        default:
            break;
    }

    return p;
}

void StepPlayerMovement(
    PlayerSimState& player,
    const NormalizedCommand& rawCmd,
    const PitchSpec& pitch,
    double dt) {
    // Tick down action timers cleanly
    auto decTimer = [dt](double& t) { t = std::max(0.0, t - dt); };
    decTimer(player.touchCooldown);
    decTimer(player.kickTimer);
    decTimer(player.slideTimer);
    decTimer(player.standingTackleTimer);
    decTimer(player.skillTimer);
    decTimer(player.skillCooldown);
    decTimer(player.stunTimer);
    decTimer(player.fallTimer);
    decTimer(player.recoveryTimer);
    decTimer(player.aiDecisionCooldown);
    decTimer(player.gkActionTimer);
    if (player.skillTimer <= 0.0) player.activeSkill = football::SkillMoveId::None;

    const bool locked = player.sentOff || player.stunTimer > 0.0 || player.fallTimer > 0.0;
    const NormalizedCommand cmd = NormalizeCommand(rawCmd, 0.12, locked);
    const BiomechanicalProfile bio = DeriveBiomechanicalProfile(player);

    // Progressive analog speed target: gentle stick => walk, medium => jog/run, full => run/sprint
    double targetSpeed = 0.0;
    if (cmd.moveMag > 0.01) {
        if (cmd.shield) {
            targetSpeed = bio.walkSpeed * 1.35 * cmd.moveMag;
            player.dribbleMode = DribbleMode::Shielding;
        } else if (cmd.closeControl) {
            targetSpeed = bio.jogSpeed * 0.92 * cmd.moveMag;
            player.dribbleMode = DribbleMode::CloseControl;
        } else if (cmd.jockey) {
            targetSpeed = bio.jogSpeed * 0.85 * cmd.moveMag;
        } else if (cmd.sprint && cmd.moveMag > 0.35) {
            targetSpeed = bio.runSpeed + (bio.sprintSpeed - bio.runSpeed) * Clamp((cmd.moveMag - 0.35) / 0.65, 0.0, 1.0);
            player.dribbleMode = DribbleMode::SprintDribble;
        } else if (cmd.moveMag < 0.38) {
            targetSpeed = bio.walkSpeed * (cmd.moveMag / 0.38);
            player.dribbleMode = DribbleMode::CloseControl;
        } else if (cmd.moveMag < 0.72) {
            const double t = (cmd.moveMag - 0.38) / 0.34;
            targetSpeed = core::Lerp(bio.walkSpeed, bio.jogSpeed, t);
            player.dribbleMode = DribbleMode::RunningControl;
        } else {
            const double t = (cmd.moveMag - 0.72) / 0.28;
            targetSpeed = core::Lerp(bio.jogSpeed, bio.runSpeed, t);
            player.dribbleMode = DribbleMode::RunningControl;
        }
    }

    const double prevSpeed = player.velocity.LengthXZ();
    const double dirLen = std::hypot(cmd.moveX, cmd.moveZ);
    double desiredVx = 0.0;
    double desiredVz = 0.0;
    if (dirLen > 1e-4 && targetSpeed > 0.0) {
        desiredVx = (cmd.moveX / dirLen) * targetSpeed;
        desiredVz = (cmd.moveZ / dirLen) * targetSpeed;
        player.targetYaw = std::atan2(cmd.moveX, cmd.moveZ);
    }

    // Smooth 360-degree body turning (never snaps instantaneously)
    const double yawDelta = NormalizeAngleDiff(player.targetYaw, player.yaw);
    const double speedTurnPenalty = 1.0 - Clamp(prevSpeed / (bio.sprintSpeed * 1.45), 0.0, 0.48);
    const double maxTurnStep = bio.turnRateRad * speedTurnPenalty * dt;
    player.yaw += Clamp(yawDelta, -maxTurnStep, maxTurnStep);

    // Sharp turn inertia: slows forward velocity briefly during pivot/cut
    const double turnAbs = std::abs(yawDelta);
    if (turnAbs > 1.25 && prevSpeed > 3.5) {
        desiredVx *= 0.72;
        desiredVz *= 0.72;
    }

    // Acceleration / deceleration / braking integration
    const double dvx = desiredVx - player.velocity.x;
    const double dvz = desiredVz - player.velocity.z;
    const double dvLen = std::hypot(dvx, dvz);
    const bool decelerating = targetSpeed < prevSpeed - 0.25 || (dirLen < 1e-4 && prevSpeed > 0.01);
    const double rate = decelerating ? bio.decelRate : bio.accelRate;
    const double maxDv = rate * dt;

    if (dvLen <= maxDv) {
        player.velocity.x = desiredVx;
        player.velocity.z = desiredVz;
    } else if (dvLen > 1e-6) {
        player.velocity.x += (dvx / dvLen) * maxDv;
        player.velocity.z += (dvz / dvLen) * maxDv;
    }

    // Prevent micro-drift when idle
    const double newSpeed = player.velocity.LengthXZ();
    if (dirLen < 1e-4 && newSpeed < 0.08) {
        player.velocity.x = 0.0;
        player.velocity.z = 0.0;
    }

    player.speed = player.velocity.LengthXZ();
    player.shielding = cmd.shield;

    // Body lean & weight transfer cues for animation blending
    const double accelMag = (player.speed - prevSpeed) / std::max(1e-4, dt);
    player.bodyLeanForward = Clamp(accelMag * 0.025, -0.32, 0.38);
    player.bodyLeanLateral = Clamp(yawDelta * (player.speed / std::max(1.0, bio.sprintSpeed)) * 0.45, -0.42, 0.42);

    // Stamina drain & recovery
    if (cmd.sprint && player.speed > bio.runSpeed * 0.8) {
        player.stamina = Clamp(player.stamina - bio.staminaDrainPerSec * dt, 0.0, 100.0);
    } else if (player.speed < bio.walkSpeed * 1.1) {
        player.stamina = Clamp(player.stamina + 4.8 * dt, 0.0, 100.0);
    } else {
        player.stamina = Clamp(player.stamina + 1.4 * dt, 0.0, 100.0);
    }

    // Classify locomotion gait
    if (cmd.jockey) {
        player.gait = LocomotionGait::Jockey;
    } else if (player.speed < 0.25) {
        player.gait = LocomotionGait::Idle;
    } else if (turnAbs > 2.1 && player.speed < bio.jogSpeed) {
        player.gait = LocomotionGait::Backpedal;
    } else if (player.speed < bio.walkSpeed + 0.5) {
        player.gait = LocomotionGait::Walk;
    } else if (player.speed < bio.jogSpeed + 0.6) {
        player.gait = LocomotionGait::Jog;
    } else if (cmd.sprint && player.speed > bio.runSpeed * 0.92) {
        player.gait = LocomotionGait::Sprint;
    } else {
        player.gait = LocomotionGait::Run;
    }

    // Position integration + distance metrics
    const double stepDist = player.speed * dt;
    player.position.x = Clamp(player.position.x + player.velocity.x * dt, -pitch.halfL - pitch.runoffX + 0.6, pitch.halfL + pitch.runoffX - 0.6);
    player.position.z = Clamp(player.position.z + player.velocity.z * dt, -pitch.halfW - pitch.runoffZ + 0.6, pitch.halfW + pitch.runoffZ - 0.6);
    player.distanceCoveredM += stepDist;
    if (player.gait == LocomotionGait::Sprint) {
        player.sprintDistanceM += stepDist;
    }

    // Non-skating stride phase proportional to actual travel speed
    player.stridePhase += (player.speed / std::max(0.8, 1.35)) * dt * 2.1;

    // Balance recovery toward 1.0 when grounded and steady
    const double targetBal = locked ? 0.25 : 1.0;
    player.balance = Clamp(core::Lerp(player.balance, targetBal, dt * 3.8 * bio.balanceStability), 0.15, 1.0);
}

} // namespace cf::player
