#pragma once

#include "core/Types.hpp"

#include <cstdint>
#include <string>

namespace cf::football {

using cf::core::Vec3;

enum class TeamSide : uint8_t {
    Home = 0,
    Away = 1,
};

enum class WeatherMode : uint8_t {
    Day = 0,
    Sunset = 1,
    Night = 2,
    Rain = 3,
    Snow = 4,
};

enum class BallPossessionState : uint8_t {
    Free = 0,
    Controlled = 1,
    Contested = 2,
    InFlightPass = 3,
    InFlightShot = 4,
    SetPiece = 5,
};

enum class PossessionTransitionReason : uint8_t {
    Kickoff = 0,
    Trap,
    Interception,
    Tackle,
    PassRelease,
    ShotRelease,
    Clearance,
    GkSave,
    GkClaim,
    OutOfBounds,
    Foul,
    Goal,
    Dispossession,
    SetPieceReset,
};

enum class CommandActionType : uint8_t {
    None = 0,
    Pass,
    Through,
    Cross,
    Shot,
    Finesse,
    Chip,
    Driven,
    Knuckle,
    Stunning,
    Blitz,
    Skill,
    DoubleTouch,
    Rainbow,
    FakeShot,
    Slide,
    StandingTackle,
    SwitchPlayer,
};

enum class PlayerArchetype : uint8_t {
    Balanced = 0,
    Dribbler,
    Winger,
    Playmaker,
    Finisher,
    Destroyer,
    CenterBack,
    BoxToBox,
    Goalkeeper,
};

enum class PlayerPersonality : uint8_t {
    TeamPlayer = 0,
    Leader,
    Playmaker,
    Finisher,
    Dribbler,
    Warrior,
    Creative,
    DefensiveSpecialist,
    Speedster,
};

enum class LocomotionGait : uint8_t {
    Idle = 0,
    Walk,
    Jog,
    Run,
    Sprint,
    Backpedal,
    Strafe,
    Jockey,
};

enum class DribbleMode : uint8_t {
    CloseControl = 0,
    RunningControl,
    SprintDribble,
    Shielding,
};

enum class SkillMoveId : uint8_t {
    None = 0,
    BallRoll,
    StepOver,
    DoubleTouch,
    BodyFeint,
    ShoulderFeint,
    Roulette,
    DragBack,
    LaCroqueta,
    Elastico,
    ReverseElastico,
    HeelChop,
    FakeShot,
    FakePass,
    Nutmeg,
    RainbowFlick,
    Sombrero,
    StopAndGo,
    ExplosiveTouch,
};

enum class PassKind : uint8_t {
    Short = 0,
    Driven,
    Through,
    LoftedThrough,
    Long,
    Cross,
    EarlyCross,
    LowCross,
    Backheel,
};

enum class ShotKind : uint8_t {
    Normal = 0,
    Power,
    Finesse,
    Knuckle,
    Chip,
    LowDriven,
    Volley,
    Header,
};

enum class TacticalStyle : uint8_t {
    Balanced = 0,
    Possession,
    QuickCounter,
    DirectAttack,
    WingPlay,
    HighPress,
    LowBlock,
    LongBall,
};

enum class GkActionState : uint8_t {
    None = 0,
    Ready,
    DiveLow,
    DiveHigh,
    Catch,
    Punch,
    RushSpread,
    Punt,
};

enum class MatchPhase : uint8_t {
    Kickoff = 0,
    LivePlay,
    GoalScored,
    FoulStoppage,
    PenaltyKick,
    FreeKick,
    CornerKick,
    ThrowIn,
    GoalKick,
    HalfTime,
    FullTime,
};

/**
 * Shared 10-stat player attribute contract matching src/types/game.ts.
 * Single source of truth for Gameplay, AI, Animation, Career, My Club, and Online Sync.
 */
struct PlayerAttributes {
    uint8_t pac{75};
    uint8_t acc{75};
    uint8_t sho{75};
    uint8_t pas{75};
    uint8_t dri{75};
    uint8_t def{70};
    uint8_t phy{75};
    uint8_t sta{78};
    uint8_t cur{72};
    uint8_t pos{75};
    uint8_t weakFoot{3}; // 1..5 stars
};

struct PitchSpec {
    double length{124.0};
    double width{80.0};
    double halfL{62.0};
    double halfW{40.0};
    double goalWidth{10.8};
    double goalHeight{3.55};
    double goalDepth{4.1};
    double runoffX{9.0};
    double runoffZ{7.5};
};

struct NormalizedCommand {
    std::string playerId;
    double moveX{0.0};
    double moveZ{0.0};
    double moveMag{0.0};
    double aimX{0.0};
    double aimZ{0.0};
    double actionCharge{0.0};
    double shotCurve{0.0};
    double shotElevation{0.0};
    bool sprint{false};
    bool closeControl{false};
    bool jockey{false};
    bool shield{false};
    bool callRun{false};
    bool gkRush{false};
    bool skillCancel{false};
    CommandActionType action{CommandActionType::None};
    SkillMoveId requestedSkill{SkillMoveId::None};
};

struct TeamTacticalState {
    TeamSide team{TeamSide::Home};
    TacticalStyle style{TacticalStyle::Balanced};
    double defensiveLineX{0.0};
    double pressingIntensity{0.5};
    double widthFactor{0.7};
    double compactnessFactor{0.6};
    bool offsideTrapActive{false};
    double mentalityBias{0.0}; // -1 defensive .. +1 all-out attack
    uint16_t score{0};
};

struct PlayerSimState {
    std::string id;
    TeamSide team{TeamSide::Home};
    uint8_t slotIndex{0};
    bool isGK{false};
    bool isHumanControlled{false};
    PlayerArchetype archetype{PlayerArchetype::Balanced};
    PlayerPersonality personality{PlayerPersonality::TeamPlayer};
    PlayerAttributes attrs;

    // Normalized tactical anchor in [-1, 1]
    double homeNx{0.0};
    double homeNz{0.0};
    double heightCm{180.0};
    double massKg{76.0};
    char preferredFoot{'R'};
    char lastTouchFoot{'R'};

    // Kinematics
    Vec3 position;
    Vec3 velocity;
    double yaw{0.0};
    double targetYaw{0.0};
    double speed{0.0};
    double bodyLeanForward{0.0};
    double bodyLeanLateral{0.0};

    // Physical state
    double stamina{100.0};
    double balance{1.0};
    double form{1.0}; // 0.7..1.15
    double morale{0.75}; // 0..1
    bool grounded{true};
    bool shielding{false};
    LocomotionGait gait{LocomotionGait::Idle};
    DribbleMode dribbleMode{DribbleMode::CloseControl};

    // Timers
    double touchCooldown{0.0};
    double kickTimer{0.0};
    double slideTimer{0.0};
    double standingTackleTimer{0.0};
    double skillTimer{0.0};
    double skillCooldown{0.0};
    SkillMoveId activeSkill{SkillMoveId::None};
    double stunTimer{0.0};
    double fallTimer{0.0};
    double recoveryTimer{0.0};
    double aiDecisionCooldown{0.0};
    double gkActionTimer{0.0};
    GkActionState gkState{GkActionState::None};

    // Discipline & animation sync
    bool sentOff{false};
    uint8_t yellowCards{0};
    double stridePhase{0.0};
    std::string animationState{"IDLE"};
    std::string aiRoleTag{"HOLD"};
    double distanceCoveredM{0.0};
    double sprintDistanceM{0.0};
};

struct BallSimState {
    Vec3 position{0.0, core::kBallRadius, 0.0};
    Vec3 velocity{0.0, 0.0, 0.0};
    Vec3 angularVelocity{0.0, 0.0, 0.0}; // x=topspin, y=sidespin(Magnus), z=roll
    Vec3 visualSpin{0.0, 0.0, 0.0};
    double radius{core::kBallRadius};
    double mass{core::kBallMass};
    BallPossessionState possessionState{BallPossessionState::Free};
    std::string ownerId;
    std::string lastTouchPlayerId;
    std::string lastShooterId;
    std::string intendedReceiverId;
    bool hasLastTouchTeam{false};
    TeamSide lastTouchTeam{TeamSide::Home};
    bool isInGoalNet{false};
    double knuckleFactor{0.0};
    double passLockTimer{0.0};
    double contactCooldown{0.0};
};

struct PossessionTransitionRecord {
    uint64_t tick{0};
    double simTime{0.0};
    std::string previousOwnerId;
    std::string nextOwnerId;
    BallPossessionState previousState{BallPossessionState::Free};
    BallPossessionState nextState{BallPossessionState::Free};
    PossessionTransitionReason reason{PossessionTransitionReason::Kickoff};
};

enum class GameplayEventType : uint8_t {
    PossessionChanged = 0,
    BallTouched,
    PassExecuted,
    ShotExecuted,
    SkillExecuted,
    TackleAttempted,
    FoulCalled,
    GoalScored,
    GkSave,
    OffsideCalled,
    CardIssued,
};

struct GameplayEvent {
    GameplayEventType type{GameplayEventType::PossessionChanged};
    uint64_t tick{0};
    double simTime{0.0};
    TeamSide team{TeamSide::Home};
    std::string actorId;
    std::string targetId;
    Vec3 position;
    double value{0.0};
    bool flag{false};
    PossessionTransitionReason reason{PossessionTransitionReason::Kickoff};
};

} // namespace cf::football
