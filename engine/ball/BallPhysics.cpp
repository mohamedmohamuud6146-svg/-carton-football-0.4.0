#include "ball/BallPhysics.hpp"

#include <algorithm>
#include <cmath>

namespace cf::ball {

using cf::core::Clamp;
using cf::core::Vec3;
using cf::football::BallPossessionState;
using cf::football::GameplayEvent;
using cf::football::GameplayEventType;
using cf::football::PitchSpec;
using cf::football::PossessionTransitionReason;
using cf::football::TeamSide;
using cf::football::WeatherMode;

GoalCrossingResult SolveSweptGoalPlaneCrossing(
    const Vec3& prevPos,
    const Vec3& nextPos,
    const PitchSpec& pitch,
    double ballRadius) {
    GoalCrossingResult out;
    const double halfGoalW = pitch.goalWidth * 0.5 - ballRadius * 0.25;
    const double maxGoalY = pitch.goalHeight - ballRadius * 0.15;

    auto checkPlane = [&](double planeX, bool positiveSide) -> bool {
        const double prevSigned = positiveSide ? (prevPos.x - planeX) : (planeX - prevPos.x);
        const double nextSigned = positiveSide ? (nextPos.x - planeX) : (planeX - nextPos.x);
        if (prevSigned < 0.0 && nextSigned >= 0.0) {
            const double denom = std::max(1e-6, nextSigned - prevSigned);
            const double t = Clamp(-prevSigned / denom, 0.0, 1.0);
            const double crossY = prevPos.y + (nextPos.y - prevPos.y) * t;
            const double crossZ = prevPos.z + (nextPos.z - prevPos.z) * t;
            if (crossY >= 0.0 && crossY <= maxGoalY && std::abs(crossZ) <= halfGoalW) {
                out.crossed = true;
                out.awayGoalSide = positiveSide;
                out.t = t;
                return true;
            }
        }
        return false;
    };

    if (checkPlane(pitch.halfL, true)) return out;
    checkPlane(-pitch.halfL, false);
    return out;
}

BallStepResult StepBallPhysics(football::SimulationWorld& world, double dt) {
    BallStepResult result;
    auto& b = world.ball;
    if (b.possessionState == BallPossessionState::Controlled && !b.ownerId.empty()) {
        return result;
    }

    const Vec3 prevPos = b.position;

    // 1. Weather coefficients matching src/game/physicsAdapter.ts
    double dragCoeff = 0.011;
    double rollFriction = 0.985;
    double bounceRestitution = 0.62;
    if (world.weather == WeatherMode::Rain) {
        dragCoeff = 0.0125;
        rollFriction = 0.991; // slick wet grass
        bounceRestitution = 0.66;
    } else if (world.weather == WeatherMode::Snow) {
        dragCoeff = 0.0135;
        rollFriction = 0.972; // heavy snowy turf
        bounceRestitution = 0.54;
    }

    const double speed = b.velocity.Length();
    const bool airborne = b.position.y > b.radius + 0.015;

    // 2. Gravity + quadratic aerodynamic drag
    constexpr double kGravity = 18.5;
    if (airborne || b.velocity.y > 0.0) {
        b.velocity.y -= kGravity * dt;
    }

    if (speed > 1e-4) {
        const double dragFactor = std::max(0.0, 1.0 - std::min(0.48, dragCoeff * speed) * dt);
        b.velocity.x *= dragFactor;
        b.velocity.z *= dragFactor;
        if (airborne) {
            b.velocity.y *= std::max(0.0, 1.0 - dragCoeff * 0.5 * speed * dt);
        }
    }

    // 3. 3D Magnus curve & topspin/backspin vertical dip
    const double horizSpeed = b.velocity.LengthXZ();
    if (horizSpeed > 1.0) {
        const double invH = 1.0 / horizSpeed;
        const double dirX = b.velocity.x * invH;
        const double dirZ = b.velocity.z * invH;
        const double sideX = -dirZ;
        const double sideZ = dirX;

        const double magnusLateral = b.angularVelocity.y * 0.155 * 0.28 * horizSpeed;
        b.velocity.x += sideX * magnusLateral * dt;
        b.velocity.z += sideZ * magnusLateral * dt;

        // Topspin dip / backspin lift
        b.velocity.y -= b.angularVelocity.x * std::min(1.45, horizSpeed / 19.5) * 1.18 * dt;

        // Knuckleball irregular lateral/vertical oscillation for low-spin high-speed strikes
        if (b.knuckleFactor > 0.05 && horizSpeed > 18.0 && airborne) {
            const double phase = world.simTime * 19.0;
            const double wobble = b.knuckleFactor * 4.2 * std::sin(phase) * std::cos(phase * 0.63);
            b.velocity.x += sideX * wobble * dt;
            b.velocity.z += sideZ * wobble * dt;
            b.velocity.y += b.knuckleFactor * 2.1 * std::cos(phase * 1.37) * dt;
        }
    }

    // Spin decay
    const double spinDecay = std::pow(0.986, dt * 60.0);
    b.angularVelocity *= spinDecay;

    // 4. Integrate position
    b.position += b.velocity * dt;

    // 5. Ground contact, bounce, and rolling friction
    if (b.position.y <= b.radius) {
        b.position.y = b.radius;
        if (b.velocity.y < -1.1) {
            b.velocity.y = -b.velocity.y * bounceRestitution;
            result.bounced = true;
        } else {
            b.velocity.y = 0.0;
        }
        const double groundDamp = std::pow(rollFriction, dt * 60.0);
        b.velocity.x *= groundDamp;
        b.velocity.z *= groundDamp;
        // Rolling visual spin sync
        b.visualSpin.x += (b.velocity.z / b.radius) * dt;
        b.visualSpin.z -= (b.velocity.x / b.radius) * dt;
    }

    // 6. Swept goalpost & crossbar elastic collisions (prevents fast shots tunneling past post center)
    const auto& pitch = world.pitch;
    const double halfGoalW = pitch.goalWidth * 0.5;
    constexpr double kPostRadius = 0.085;

    if (!b.isInGoalNet && (std::abs(b.position.x) > pitch.halfL - 0.8 || std::abs(prevPos.x) > pitch.halfL - 0.8)) {
        const double sideSign = (std::abs(prevPos.x) >= std::abs(b.position.x) ? prevPos.x : b.position.x) >= 0.0 ? 1.0 : -1.0;
        const double sideX = sideSign * pitch.halfL;
        const double minD = b.radius + kPostRadius;

        // Upright posts
        for (double postZ : {-halfGoalW, halfGoalW}) {
            const double segX = b.position.x - prevPos.x;
            const double segZ = b.position.z - prevPos.z;
            const double segLenSq = segX * segX + segZ * segZ;
            const double t = segLenSq > 1e-8
                ? Clamp(((sideX - prevPos.x) * segX + (postZ - prevPos.z) * segZ) / segLenSq, 0.0, 1.0)
                : 1.0;
            const double closestX = prevPos.x + segX * t;
            const double closestY = prevPos.y + (b.position.y - prevPos.y) * t;
            const double closestZ = prevPos.z + segZ * t;

            if (closestY <= pitch.goalHeight + b.radius) {
                const double dx = closestX - sideX;
                const double dz = closestZ - postZ;
                const double d = std::hypot(dx, dz);
                if (d < minD) {
                    // Use incoming offset if segment crossed right over the post center
                    const double refX = d > 1e-4 ? dx : (prevPos.x - sideX);
                    const double refZ = d > 1e-4 ? dz : (prevPos.z - postZ);
                    const double refLen = std::max(1e-4, std::hypot(refX, refZ));
                    const double nx = refX / refLen;
                    const double nz = refZ / refLen;
                    b.position.x = sideX + nx * (minD + 0.01);
                    b.position.z = postZ + nz * (minD + 0.01);
                    const double vn = b.velocity.x * nx + b.velocity.z * nz;
                    if (vn < 0.0) {
                        b.velocity.x = (b.velocity.x - 1.72 * vn * nx) * 0.86;
                        b.velocity.z = (b.velocity.z - 1.72 * vn * nz) * 0.86;
                        result.hitGoalFrame = true;
                    }
                }
            }
        }

        // Crossbar
        if (!result.hitGoalFrame && std::abs(b.position.z) <= halfGoalW + kPostRadius) {
            const double segX = b.position.x - prevPos.x;
            const double segY = b.position.y - prevPos.y;
            const double segLenSq = segX * segX + segY * segY;
            const double t = segLenSq > 1e-8
                ? Clamp(((sideX - prevPos.x) * segX + (pitch.goalHeight - prevPos.y) * segY) / segLenSq, 0.0, 1.0)
                : 1.0;
            const double closestX = prevPos.x + segX * t;
            const double closestY = prevPos.y + segY * t;
            const double dx = closestX - sideX;
            const double dy = closestY - pitch.goalHeight;
            const double d = std::hypot(dx, dy);
            if (d < minD) {
                const double refX = d > 1e-4 ? dx : (prevPos.x - sideX);
                const double refY = d > 1e-4 ? dy : (prevPos.y - pitch.goalHeight);
                const double refLen = std::max(1e-4, std::hypot(refX, refY));
                const double nx = refX / refLen;
                const double ny = refY / refLen;
                b.position.x = sideX + nx * (minD + 0.01);
                b.position.y = pitch.goalHeight + ny * (minD + 0.01);
                const double vn = b.velocity.x * nx + b.velocity.y * ny;
                if (vn < 0.0) {
                    b.velocity.x -= 1.72 * vn * nx;
                    b.velocity.y -= 1.72 * vn * ny;
                    result.hitGoalFrame = true;
                }
            }
        }
    }

    // 7. Swept anti-tunneling goal-line detection
    if (!b.isInGoalNet) {
        const auto check = SolveSweptGoalPlaneCrossing(prevPos, b.position, pitch, b.radius);
        if (check.crossed) {
            b.isInGoalNet = true;
            result.goalScored = true;
            result.scoringTeam = check.awayGoalSide ? TeamSide::Home : TeamSide::Away;

            GameplayEvent evt;
            evt.type = GameplayEventType::GoalScored;
            evt.tick = world.tick;
            evt.simTime = world.simTime;
            evt.team = result.scoringTeam;
            evt.actorId = !b.lastShooterId.empty() ? b.lastShooterId : b.lastTouchPlayerId;
            evt.position = b.position;
            evt.reason = PossessionTransitionReason::Goal;
            world.events.Emit(std::move(evt));
        }
    }

    // 8. Goal-net interior damping
    if (b.isInGoalNet) {
        const double backX = pitch.halfL + pitch.goalDepth - b.radius;
        if (std::abs(b.position.x) > backX) {
            b.position.x = (b.position.x >= 0.0 ? 1.0 : -1.0) * backX;
            b.velocity.x *= -0.18;
        }
        if (std::abs(b.position.z) > halfGoalW - b.radius) {
            b.position.z = (b.position.z >= 0.0 ? 1.0 : -1.0) * (halfGoalW - b.radius);
            b.velocity.z *= -0.22;
        }
        if (b.position.y > pitch.goalHeight - b.radius) {
            b.position.y = pitch.goalHeight - b.radius;
            b.velocity.y *= -0.2;
        }
        const double netDrag = std::exp(-3.8 * dt);
        b.velocity.x *= netDrag;
        b.velocity.z *= netDrag;
        return result;
    }

    // 9. Stadium runoff bounds
    const double maxX = pitch.halfL + pitch.runoffX;
    const double maxZ = pitch.halfW + pitch.runoffZ;
    if (std::abs(b.position.x) > maxX) {
        b.position.x = Clamp(b.position.x, -maxX, maxX);
        b.velocity.x *= -0.45;
    }
    if (std::abs(b.position.z) > maxZ) {
        b.position.z = Clamp(b.position.z, -maxZ, maxZ);
        b.velocity.z *= -0.45;
    }

    // 10. Settle in-flight ball back to Free when velocity drops low
    if ((b.possessionState == BallPossessionState::InFlightPass ||
         b.possessionState == BallPossessionState::InFlightShot) &&
        b.velocity.Length() < 2.2 &&
        b.position.y <= b.radius + 0.02) {
        world.TransitionPossession("", BallPossessionState::Free, PossessionTransitionReason::Dispossession);
    }

    return result;
}

} // namespace cf::ball
