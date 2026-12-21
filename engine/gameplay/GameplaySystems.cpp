#include "gameplay/GameplaySystems.hpp"

#include "player/PlayerMovement.hpp"

#include <algorithm>
#include <cmath>
#include <vector>

namespace cf::gameplay {

using cf::core::Clamp;
using cf::football::BallPossessionState;
using cf::football::CommandActionType;
using cf::football::GameplayEvent;
using cf::football::GameplayEventType;
using cf::football::NormalizedCommand;
using cf::football::PassKind;
using cf::football::PlayerSimState;
using cf::football::PossessionTransitionReason;
using cf::football::ShotKind;
using cf::football::SimulationWorld;
using cf::football::SkillMoveId;
using cf::football::TeamSide;

SkillOutcome TryExecuteSkillMove(
    SimulationWorld& world,
    PlayerSimState& player,
    const NormalizedCommand& cmd) {
    SkillOutcome out;
    if (cmd.skillCancel && player.skillTimer > 0.0) {
        player.skillTimer = 0.0;
        player.activeSkill = SkillMoveId::None;
        player.skillCooldown = 0.14;
        return out;
    }

    SkillMoveId requested = cmd.requestedSkill;
    if (requested == SkillMoveId::None) {
        if (cmd.action == CommandActionType::DoubleTouch) requested = SkillMoveId::DoubleTouch;
        else if (cmd.action == CommandActionType::Rainbow) requested = SkillMoveId::RainbowFlick;
        else if (cmd.action == CommandActionType::FakeShot) requested = SkillMoveId::FakeShot;
        else if (cmd.action == CommandActionType::Skill) requested = SkillMoveId::StepOver;
    }

    if (requested == SkillMoveId::None || player.skillCooldown > 0.0 || player.stamina < 6.0) {
        return out;
    }
    if (world.ball.ownerId != player.id || world.ball.possessionState != BallPossessionState::Controlled) {
        return out;
    }

    // Difficulty rating per skill move
    double difficulty = 0.35;
    double duration = 0.36;
    double staminaCost = 3.2;
    switch (requested) {
        case SkillMoveId::BallRoll:
        case SkillMoveId::BodyFeint:
        case SkillMoveId::ShoulderFeint:
        case SkillMoveId::DragBack:
        case SkillMoveId::StopAndGo:
            difficulty = 0.22; duration = 0.30; staminaCost = 2.0; break;
        case SkillMoveId::StepOver:
        case SkillMoveId::DoubleTouch:
        case SkillMoveId::LaCroqueta:
        case SkillMoveId::FakeShot:
        case SkillMoveId::FakePass:
        case SkillMoveId::ExplosiveTouch:
            difficulty = 0.38; duration = 0.34; staminaCost = 3.0; break;
        case SkillMoveId::Roulette:
        case SkillMoveId::HeelChop:
        case SkillMoveId::Nutmeg:
            difficulty = 0.56; duration = 0.44; staminaCost = 4.2; break;
        case SkillMoveId::Elastico:
        case SkillMoveId::ReverseElastico:
        case SkillMoveId::RainbowFlick:
        case SkillMoveId::Sombrero:
            difficulty = 0.72; duration = 0.48; staminaCost = 5.4; break;
        default:
            break;
    }

    const double dri = player.attrs.dri / 100.0;
    const double fatigueFactor = 0.65 + 0.35 * Clamp(player.stamina / 100.0, 0.0, 1.0);
    const auto nearestOpp = world.FindNearestOpponent(player);
    const double pressure = nearestOpp.distance < 1.7 ? 0.16 : 0.0;
    const double successChance = Clamp((0.45 + dri * 0.68 - difficulty * 0.52 - pressure) * fatigueFactor, 0.12, 0.98);

    const double roll = world.rng.Next();
    const bool fumbled = roll > successChance;

    player.stamina = std::max(0.0, player.stamina - staminaCost);
    player.activeSkill = requested;
    player.skillTimer = duration;
    player.skillCooldown = duration + (fumbled ? 0.32 : 0.16);
    player.animationState = fumbled ? "STUMBLE" : "SKILL";

    const double fwdX = std::sin(player.yaw);
    const double fwdZ = std::cos(player.yaw);
    const double rightX = std::cos(player.yaw);
    const double rightZ = -std::sin(player.yaw);
    const double sideSign = player.lastTouchFoot == 'L' ? 1.0 : -1.0;

    if (fumbled) {
        // Heavy mis-touch knocks ball loose into independent physics
        world.ball.velocity.x = fwdX * 6.5 + rightX * sideSign * 2.2;
        world.ball.velocity.z = fwdZ * 6.5 + rightZ * sideSign * 2.2;
        world.ball.velocity.y = requested == SkillMoveId::RainbowFlick ? 3.2 : 0.6;
        world.TransitionPossession("", BallPossessionState::Free, PossessionTransitionReason::Dispossession);
    } else {
        // Clean impulse push matching move identity (zero teleport)
        if (requested == SkillMoveId::RainbowFlick || requested == SkillMoveId::Sombrero) {
            world.ball.velocity.x = fwdX * 6.8 + player.velocity.x * 0.4;
            world.ball.velocity.z = fwdZ * 6.8 + player.velocity.z * 0.4;
            world.ball.velocity.y = 5.4;
        } else if (requested == SkillMoveId::DragBack || requested == SkillMoveId::StopAndGo) {
            world.ball.velocity.x = -fwdX * 3.8;
            world.ball.velocity.z = -fwdZ * 3.8;
        } else {
            world.ball.velocity.x = player.velocity.x + fwdX * 2.4 + rightX * sideSign * 2.8;
            world.ball.velocity.z = player.velocity.z + fwdZ * 2.4 + rightZ * sideSign * 2.8;
            player.velocity.x += fwdX * 1.4 + rightX * sideSign * 1.1;
            player.velocity.z += fwdZ * 1.4 + rightZ * sideSign * 1.1;
        }
        player.lastTouchFoot = player.lastTouchFoot == 'R' ? 'L' : 'R';
    }

    out.executed = true;
    out.fumbled = fumbled;
    out.skillId = requested;
    out.staminaCost = staminaCost;

    GameplayEvent evt;
    evt.type = GameplayEventType::SkillExecuted;
    evt.tick = world.tick;
    evt.simTime = world.simTime;
    evt.team = player.team;
    evt.actorId = player.id;
    evt.position = player.position;
    evt.value = static_cast<double>(requested);
    evt.flag = !fumbled;
    world.events.Emit(std::move(evt));
    return out;
}

PassSelection SelectBestPassTarget(
    const SimulationWorld& world,
    const PlayerSimState& passer,
    double aimX,
    double aimZ,
    PassKind kind) {
    PassSelection best;
    const double aimLen = std::hypot(aimX, aimZ);
    const double dirX = aimLen > 0.05 ? aimX / aimLen : std::sin(passer.yaw);
    const double dirZ = aimLen > 0.05 ? aimZ / aimLen : std::cos(passer.yaw);
    const double attackDir = passer.team == TeamSide::Home ? 1.0 : -1.0;

    for (const auto& mate : world.GetPlayers()) {
        if (mate.id == passer.id || mate.sentOff || mate.team != passer.team) continue;
        const double dx = mate.position.x - passer.position.x;
        const double dz = mate.position.z - passer.position.z;
        const double dist = std::hypot(dx, dz);
        const double maxRange = (kind == PassKind::Cross || kind == PassKind::EarlyCross || kind == PassKind::Long) ? 62.0 : 48.0;
        if (dist < 2.5 || dist > maxRange) continue;

        const double ndx = dx / dist;
        const double ndz = dz / dist;
        const double dot = ndx * dirX + ndz * dirZ;
        if (dot < (kind == PassKind::Cross ? -0.15 : 0.15)) continue;

        double minLane = 12.0;
        for (const auto& opp : world.GetPlayers()) {
            if (opp.sentOff || opp.team == passer.team) continue;
            const double ox = opp.position.x - passer.position.x;
            const double oz = opp.position.z - passer.position.z;
            const double proj = ox * ndx + oz * ndz;
            if (proj < 0.8 || proj > dist + 0.6) continue;
            const double perp = std::abs(ox * -ndz + oz * ndx);
            if (perp < minLane) minLane = perp;
        }

        const double dirScore = (dot + 1.0) * 0.5 * 45.0;
        const double laneScore = Clamp(minLane / 4.5, 0.0, 1.0) * 28.0;
        const double idealDist = (kind == PassKind::Cross) ? 24.0 : (kind == PassKind::Through || kind == PassKind::LoftedThrough) ? 20.0 : 14.0;
        const double distScore = (1.0 - Clamp(std::abs(dist - idealDist) / 36.0, 0.0, 1.0)) * 18.0;
        double bonus = 0.0;
        if (kind == PassKind::Through || kind == PassKind::LoftedThrough) {
            const double forward = (mate.position.x - passer.position.x) * attackDir;
            bonus = forward > 2.0 ? Clamp(forward / 16.0, 0.0, 1.0) * 18.0 : -10.0;
        }

        const double total = dirScore + laneScore + distScore + bonus;
        if (total > best.score) {
            best.target = &mate;
            best.score = total;
            best.laneClearance = minLane;
        }
    }

    return best;
}

bool ExecutePass(SimulationWorld& world, PlayerSimState& passer, const NormalizedCommand& cmd) {
    if (world.ball.ownerId != passer.id || world.ball.possessionState != BallPossessionState::Controlled) {
        return false;
    }
    if (cmd.action != CommandActionType::Pass &&
        cmd.action != CommandActionType::Through &&
        cmd.action != CommandActionType::Cross) {
        return false;
    }

    const double charge = Clamp(cmd.actionCharge, 0.0, 1.0);
    PassKind kind = PassKind::Short;
    if (cmd.action == CommandActionType::Cross) {
        kind = PassKind::Cross;
    } else if (cmd.action == CommandActionType::Through) {
        kind = charge > 0.62 ? PassKind::LoftedThrough : PassKind::Through;
    } else if (charge > 0.68) {
        kind = PassKind::Driven;
    }

    const double aimX = (std::abs(cmd.aimX) + std::abs(cmd.aimZ) > 0.05) ? cmd.aimX : (cmd.moveMag > 0.08 ? cmd.moveX : std::sin(passer.yaw));
    const double aimZ = (std::abs(cmd.aimX) + std::abs(cmd.aimZ) > 0.05) ? cmd.aimZ : (cmd.moveMag > 0.08 ? cmd.moveZ : std::cos(passer.yaw));
    const auto pick = SelectBestPassTarget(world, passer, aimX, aimZ, kind);
    const double attackDir = passer.team == TeamSide::Home ? 1.0 : -1.0;

    core::Vec3 target;
    if (pick.target) {
        const double lead = (kind == PassKind::Through || kind == PassKind::LoftedThrough) ? 0.58 + charge * 0.35 : 0.16;
        target.x = pick.target->position.x + pick.target->velocity.x * lead + ((kind == PassKind::Through || kind == PassKind::LoftedThrough) ? attackDir * (2.6 + charge * 3.8) : 0.0);
        target.z = pick.target->position.z + pick.target->velocity.z * lead;
        world.ball.intendedReceiverId = pick.target->id;
    } else {
        const double len = std::max(1e-4, std::hypot(aimX, aimZ));
        const double fallbackDist = kind == PassKind::Cross ? 24.0 : 12.0 + charge * 18.0;
        target.x = passer.position.x + (aimX / len) * fallbackDist;
        target.z = passer.position.z + (aimZ / len) * fallbackDist;
        world.ball.intendedReceiverId.clear();
    }

    const double dx = target.x - world.ball.position.x;
    const double dz = target.z - world.ball.position.z;
    const double dist = std::max(2.0, std::hypot(dx, dz));
    const double pas = passer.attrs.pas / 100.0;
    const double cur = passer.attrs.cur / 100.0;

    double speed = 13.0 + Clamp(dist / 26.0, 0.0, 1.0) * 8.0 + charge * 3.0;
    double vy = 0.0;
    double spinY = 0.0;
    double topspin = 1.2;

    if (kind == PassKind::Cross) {
        speed = 18.5 + Clamp(dist / 32.0, 0.0, 1.0) * 7.5;
        vy = 6.2 + Clamp(dist / 30.0, 0.0, 1.0) * 2.8;
        spinY = (passer.position.z >= 0.0 ? -1.0 : 1.0) * (3.2 + cur * 3.4);
        topspin = -1.1;
    } else if (kind == PassKind::LoftedThrough) {
        speed = 16.5 + Clamp(dist / 42.0, 0.0, 1.0) * 10.0;
        vy = 5.4 + Clamp(dist / 36.0, 0.0, 1.0) * 3.2;
        topspin = -1.6;
    } else if (kind == PassKind::Driven) {
        speed = 21.5 + charge * 5.0;
    }

    const double disp = world.rng.Signed() * (1.15 - pas * 0.65) * 0.08;
    const double angle = std::atan2(dx, dz) + disp;
    world.ball.velocity.x = std::sin(angle) * speed;
    world.ball.velocity.y = vy;
    world.ball.velocity.z = std::cos(angle) * speed;
    world.ball.angularVelocity = {topspin, spinY, 0.0};
    world.ball.knuckleFactor = 0.0;
    world.ball.passLockTimer = 0.30;
    world.ball.contactCooldown = 0.16;

    passer.kickTimer = 0.24;
    passer.touchCooldown = 0.22;
    passer.animationState = "PASS";
    world.TransitionPossession("", BallPossessionState::InFlightPass, PossessionTransitionReason::PassRelease);

    GameplayEvent evt;
    evt.type = GameplayEventType::PassExecuted;
    evt.tick = world.tick;
    evt.simTime = world.simTime;
    evt.team = passer.team;
    evt.actorId = passer.id;
    evt.targetId = world.ball.intendedReceiverId;
    evt.position = passer.position;
    evt.value = charge;
    world.events.Emit(std::move(evt));
    return true;
}

bool ExecuteShot(SimulationWorld& world, PlayerSimState& shooter, const NormalizedCommand& cmd) {
    if (world.ball.ownerId != shooter.id || world.ball.possessionState != BallPossessionState::Controlled) {
        return false;
    }
    const bool isShot =
        cmd.action == CommandActionType::Shot ||
        cmd.action == CommandActionType::Finesse ||
        cmd.action == CommandActionType::Chip ||
        cmd.action == CommandActionType::Driven ||
        cmd.action == CommandActionType::Knuckle ||
        cmd.action == CommandActionType::Stunning ||
        cmd.action == CommandActionType::Blitz;
    if (!isShot) return false;

    const double charge = Clamp(cmd.actionCharge, 0.0, 1.0);
    const double attackDir = shooter.team == TeamSide::Home ? 1.0 : -1.0;
    const double goalX = attackDir * world.pitch.halfL;
    const double targetZ = Clamp(cmd.aimZ, -1.0, 1.0) * (world.pitch.goalWidth * 0.42);
    const double dx = goalX - world.ball.position.x;
    const double dz = targetZ - world.ball.position.z;
    const double dist = std::max(2.5, std::hypot(dx, dz));
    const double dirX = dx / dist;
    const double dirZ = dz / dist;

    // Body orientation penalty stops 180-degree back-turned laser shots
    const double faceX = std::sin(shooter.yaw);
    const double faceZ = std::cos(shooter.yaw);
    const double bodyAlign = faceX * dirX + faceZ * dirZ;
    const double turnPowerMult = bodyAlign >= 0.55 ? 1.04 : bodyAlign >= 0.0 ? 0.86 : 0.68;
    const double turnDispersion = bodyAlign >= 0.55 ? 0.0 : bodyAlign >= 0.0 ? 0.09 : 0.22;

    const double sho = shooter.attrs.sho / 100.0;
    const double cur = shooter.attrs.cur / 100.0;
    const auto nearestOpp = world.FindNearestOpponent(shooter);
    const double pressureDisp = nearestOpp.distance < 1.8 ? 0.055 : 0.0;

    ShotKind kind = ShotKind::Normal;
    double baseSpeed = 23.0 + charge * 8.0 + sho * 3.0;
    double targetY = Clamp(0.65 + charge * 1.35 + cmd.shotElevation * 0.4, 0.4, world.pitch.goalHeight - 0.35);
    double spinY = cmd.shotCurve * (2.2 + cur * 2.0);
    double topspin = 1.8;
    double knuckle = 0.0;

    if (world.ball.position.y > 1.25) {
        kind = ShotKind::Header;
        baseSpeed = 16.5 + charge * 6.0;
        targetY = 0.9;
    } else if (world.ball.position.y > 0.45 && cmd.action != CommandActionType::Chip) {
        kind = ShotKind::Volley;
        baseSpeed = 25.5 + charge * 7.5 + sho * 3.0;
    } else if (cmd.action == CommandActionType::Chip) {
        kind = ShotKind::Chip;
        baseSpeed = 15.0 + charge * 4.5;
        targetY = 2.4;
        topspin = -2.2;
    } else if (cmd.action == CommandActionType::Finesse || cmd.action == CommandActionType::Blitz) {
        kind = ShotKind::Finesse;
        baseSpeed = 22.0 + charge * 6.5 + sho * 2.5;
        const double curveSign = cmd.shotCurve != 0.0 ? (cmd.shotCurve > 0.0 ? 1.0 : -1.0) : (targetZ >= 0.0 ? -1.0 : 1.0) * attackDir;
        spinY = curveSign * ((cmd.action == CommandActionType::Blitz ? 7.8 : 5.4) + cur * 3.8);
        topspin = cmd.action == CommandActionType::Blitz ? 4.4 : 2.1;
    } else if (cmd.action == CommandActionType::Knuckle) {
        kind = ShotKind::Knuckle;
        baseSpeed = 30.5 + charge * 6.0 + sho * 3.2;
        spinY = 0.0;
        topspin = 0.35;
        knuckle = 0.85;
    } else if (cmd.action == CommandActionType::Driven) {
        kind = ShotKind::LowDriven;
        baseSpeed = 28.0 + charge * 6.0 + sho * 2.8;
        targetY = 0.55;
    } else if (cmd.action == CommandActionType::Stunning || charge > 0.72) {
        kind = ShotKind::Power;
        baseSpeed = 30.0 + charge * 8.0 + sho * 3.5;
        topspin = 3.2;
    }

    const double speed = Clamp(baseSpeed * turnPowerMult, 11.0, 42.0);
    const double approxT = dist / std::max(8.0, speed);
    const double gEff = 18.5 + topspin * 0.9;
    const double vy = Clamp((targetY - world.ball.position.y + 0.5 * gEff * approxT * approxT) / std::max(0.1, approxT), kind == ShotKind::Chip ? 6.5 : 0.4, 18.5);

    const double disp = world.rng.Signed() * ((1.1 - sho * 0.65) * 0.09 + turnDispersion + pressureDisp);
    const double angle = std::atan2(dirX, dirZ) + disp;

    world.ball.velocity.x = std::sin(angle) * speed;
    world.ball.velocity.y = vy;
    world.ball.velocity.z = std::cos(angle) * speed;
    world.ball.angularVelocity = {topspin, spinY, 0.0};
    world.ball.knuckleFactor = knuckle;
    world.ball.lastShooterId = shooter.id;
    world.ball.contactCooldown = 0.20;
    shooter.kickTimer = 0.30;
    shooter.touchCooldown = 0.25;
    shooter.animationState = "SHOT";

    world.TransitionPossession("", BallPossessionState::InFlightShot, PossessionTransitionReason::ShotRelease);

    GameplayEvent evt;
    evt.type = GameplayEventType::ShotExecuted;
    evt.tick = world.tick;
    evt.simTime = world.simTime;
    evt.team = shooter.team;
    evt.actorId = shooter.id;
    evt.position = shooter.position;
    evt.value = static_cast<double>(kind);
    world.events.Emit(std::move(evt));
    return true;
}

TackleOutcome AttemptTackle(SimulationWorld& world, PlayerSimState& tackler, bool sliding) {
    TackleOutcome res;
    if (tackler.sentOff || tackler.slideTimer > 0.0 || tackler.standingTackleTimer > 0.0) {
        return res;
    }

    res.attempted = true;
    const double reach = sliding ? 2.45 : 1.75;
    if (sliding) {
        tackler.slideTimer = 0.55;
        tackler.animationState = "SLIDE_TACKLE";
    } else {
        tackler.standingTackleTimer = 0.32;
        tackler.animationState = "TACKLE";
    }

    const double ballDist = std::hypot(world.ball.position.x - tackler.position.x, world.ball.position.z - tackler.position.z);
    const auto nearestOpp = world.FindNearestOpponent(tackler);
    const double def = tackler.attrs.def / 100.0;
    const double phy = tackler.attrs.phy / 100.0;
    const double ballWinChance = Clamp(0.32 + def * 0.45 + phy * 0.18, 0.2, 0.92);

    if (ballDist <= reach && world.rng.Chance(ballWinChance)) {
        res.wonBall = true;
        world.TransitionPossession(tackler.id, BallPossessionState::Controlled, PossessionTransitionReason::Tackle);
    } else if (nearestOpp.player && nearestOpp.distance <= reach) {
        // Missed ball & clipped opponent => foul risk
        const double foulChance = sliding ? (0.68 - def * 0.28) : (0.38 - def * 0.20);
        if (world.rng.Chance(foulChance)) {
            res.foul = true;
            const double attackDir = nearestOpp.player->team == TeamSide::Home ? 1.0 : -1.0;
            const double oppGoalX = -attackDir * world.pitch.halfL;
            const bool inBox = std::abs(nearestOpp.player->position.x - oppGoalX) < 16.5 && std::abs(nearestOpp.player->position.z) < 20.15;
            res.penalty = inBox;
            if (sliding && world.rng.Chance(0.55)) {
                tackler.yellowCards = static_cast<uint8_t>(tackler.yellowCards + 1);
                res.yellowCard = true;
                if (tackler.yellowCards >= 2) {
                    tackler.sentOff = true;
                    res.redCard = true;
                }
            }
            GameplayEvent foulEvt;
            foulEvt.type = GameplayEventType::FoulCalled;
            foulEvt.tick = world.tick;
            foulEvt.simTime = world.simTime;
            foulEvt.team = tackler.team;
            foulEvt.actorId = tackler.id;
            foulEvt.targetId = nearestOpp.player->id;
            foulEvt.position = nearestOpp.player->position;
            foulEvt.flag = res.penalty;
            world.events.Emit(std::move(foulEvt));
        }
    }

    GameplayEvent evt;
    evt.type = GameplayEventType::TackleAttempted;
    evt.tick = world.tick;
    evt.simTime = world.simTime;
    evt.team = tackler.team;
    evt.actorId = tackler.id;
    evt.position = tackler.position;
    evt.flag = res.wonBall;
    world.events.Emit(std::move(evt));
    return res;
}

bool IsPlayerOffside(const SimulationWorld& world, const PlayerSimState& receiver) {
    const double attackDir = receiver.team == TeamSide::Home ? 1.0 : -1.0;
    const double rx = receiver.position.x * attackDir;
    if (rx <= 0.0) return false; // Own half is never offside
    const double ballX = world.ball.position.x * attackDir;
    if (rx <= ballX) return false; // Behind the ball is never offside

    // Find second-last defender line
    std::vector<double> oppDepths;
    for (const auto& p : world.GetPlayers()) {
        if (p.sentOff || p.team == receiver.team) continue;
        oppDepths.push_back(p.position.x * attackDir);
    }
    if (oppDepths.size() < 2) return false;
    std::sort(oppDepths.begin(), oppDepths.end(), std::greater<double>());
    const double secondLastLine = oppDepths[1];
    return rx > secondLastLine + 0.15;
}

} // namespace cf::gameplay
