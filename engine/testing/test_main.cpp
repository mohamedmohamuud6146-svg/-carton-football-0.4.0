#include "ball/BallControl.hpp"
#include "ball/BallPhysics.hpp"
#include "career/CareerManager.hpp"
#include "core/DeterministicRng.hpp"
#include "core/Ecs.hpp"
#include "core/FixedClock.hpp"
#include "core/JobSystem.hpp"
#include "core/MemoryPool.hpp"
#include "football/PlayerDevelopment.hpp"
#include "football/SimulationWorld.hpp"
#include "gameplay/GameplaySystems.hpp"
#include "gameplay/MatchRules.hpp"
#include "goalkeeper/GoalkeeperAI.hpp"
#include "network/OnlineProtocol.hpp"
#include "platform/Platform.hpp"
#include "player/PlayerMovement.hpp"
#include "replay/MatchAnalysis.hpp"
#include "studio/StudioContentApi.hpp"
#include "tactical_ai/TacticalAI.hpp"
#include "testing/TestRunner.hpp"

#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>

using namespace cf;

static football::PlayerSimState MakePlayer(
    const std::string& id,
    football::TeamSide team,
    double x,
    double z,
    double yaw = 0.0,
    bool isGK = false,
    football::PlayerArchetype arch = football::PlayerArchetype::Balanced) {
    football::PlayerSimState p;
    p.id = id;
    p.team = team;
    p.position = {x, 0.0, z};
    p.yaw = yaw;
    p.targetYaw = yaw;
    p.isGK = isGK;
    p.archetype = arch;
    p.attrs.pac = 86;
    p.attrs.acc = 87;
    p.attrs.sho = 85;
    p.attrs.pas = 88;
    p.attrs.dri = 90;
    p.attrs.def = 80;
    p.attrs.phy = 80;
    p.attrs.sta = 88;
    p.attrs.cur = 87;
    p.attrs.pos = 86;
    p.attrs.weakFoot = 4;
    return p;
}

int main() {
    testing::TestSuite suite;

    suite.Add("core::DeterministicRng repeatable Mulberry32", [](testing::TestContext& t) {
        core::DeterministicRng a(42u);
        core::DeterministicRng b(42u);
        for (int i = 0; i < 64; ++i) {
            const double va = a.Next();
            const double vb = b.Next();
            CF_EXPECT_NEAR(t, va, vb, 1e-12);
            CF_EXPECT(t, va >= 0.0 && va < 1.0);
        }
        a.Reset();
        b.Reset(42u);
        CF_EXPECT_NEAR(t, a.Next(), b.Next(), 1e-12);
    });

    suite.Add("core::FixedClock 60Hz invariance and spike clamp", [](testing::TestContext& t) {
        core::FixedClock c60(core::kFixedSimDt);
        core::FixedClock c120(core::kFixedSimDt);
        for (int i = 0; i < 60; ++i) c60.Advance(1.0 / 60.0);
        for (int i = 0; i < 120; ++i) c120.Advance(1.0 / 120.0);
        CF_EXPECT(t, c60.GetTotalSteps() == 60u);
        CF_EXPECT(t, c120.GetTotalSteps() == 60u);

        core::FixedClock spike(core::kFixedSimDt, 0.05, 8);
        const auto res = spike.Advance(5.0);
        CF_EXPECT(t, res.clampedDelta <= 0.05 + 1e-9);
        CF_EXPECT(t, res.steps <= 3);
    });

    suite.Add("core::MemoryPool acquire, exhaust, release, and reuse", [](testing::TestContext& t) {
        struct Node { int v{0}; explicit Node(int x) : v(x) {} };
        core::MemoryPool<Node> pool(4);
        Node* n1 = pool.Acquire(10);
        Node* n2 = pool.Acquire(20);
        Node* n3 = pool.Acquire(30);
        Node* n4 = pool.Acquire(40);
        Node* n5 = pool.Acquire(50);
        CF_EXPECT(t, n1 && n2 && n3 && n4 && !n5);
        CF_EXPECT(t, pool.ActiveCount() == 4u);
        CF_EXPECT(t, pool.Release(n2));
        CF_EXPECT(t, !pool.Release(n2));
        Node* nReused = pool.Acquire(99);
        CF_EXPECT(t, nReused != nullptr && nReused->v == 99);
        CF_EXPECT(t, pool.ActiveCount() == 4u);
    });

    suite.Add("core::JobSystem ParallelFor executes all jobs safely", [](testing::TestContext& t) {
        core::JobSystem jobs(2);
        std::atomic<int> sum{0};
        constexpr size_t kN = 200;
        jobs.ParallelFor(kN, [&sum](size_t i) {
            sum.fetch_add(static_cast<int>(i + 1), std::memory_order_relaxed);
        });
        CF_EXPECT(t, sum.load() == static_cast<int>((kN * (kN + 1)) / 2));
    });

    suite.Add("platform::PlatformInfo reports valid OS and monotonic clock", [](testing::TestContext& t) {
        const auto info = platform::GetPlatformInfo();
        CF_EXPECT(t, info.logicalCores >= 1u);
        const double t0 = platform::GetMonotonicTimeSeconds();
        const double t1 = platform::GetMonotonicTimeSeconds();
        CF_EXPECT(t, t1 >= t0);
        CF_EXPECT(t, !platform::GetDefaultUserDataPath().empty());
    });

    suite.Add("football::SimulationWorld atomic possession and sent-off filtering", [](testing::TestContext& t) {
        football::SimulationWorld world;
        auto p1 = MakePlayer("p1", football::TeamSide::Home, 0, 0);
        auto p2 = MakePlayer("p2", football::TeamSide::Home, 5, 0);
        p2.sentOff = true;
        auto p3 = MakePlayer("p3", football::TeamSide::Home, 12, 0);
        auto opp = MakePlayer("opp", football::TeamSide::Away, 7, 0);
        world.AddPlayer(p1);
        world.AddPlayer(p2);
        world.AddPlayer(p3);
        world.AddPlayer(opp);

        CF_EXPECT(t, world.TransitionPossession("p1", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap));
        CF_EXPECT(t, !world.TransitionPossession("p1", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap));
        CF_EXPECT(t, !world.TransitionPossession("p2", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap));
        CF_EXPECT(t, world.GetPossessionHistory().size() == 1u);

        const auto mate = world.FindNearestTeammate(p1);
        CF_EXPECT(t, mate.player && mate.player->id == "p3");
        CF_EXPECT_NEAR(t, mate.distance, 12.0, 1e-6);
    });

    suite.Add("player::PlayerMovement progressive analog speeds, 360 turning, and stamina", [](testing::TestContext& t) {
        football::PitchSpec pitch;
        auto gentle = MakePlayer("w", football::TeamSide::Home, 0, 0, core::kPi * 0.5, false, football::PlayerArchetype::Winger);
        auto sprint = MakePlayer("s", football::TeamSide::Home, 0, 0, core::kPi * 0.5, false, football::PlayerArchetype::Winger);
        football::NormalizedCommand cGentle; cGentle.moveX = 0.28; cGentle.moveZ = 0.0;
        football::NormalizedCommand cSprint; cSprint.moveX = 1.0; cSprint.moveZ = 0.0; cSprint.sprint = true;

        for (int i = 0; i < 60; ++i) {
            player::StepPlayerMovement(gentle, cGentle, pitch, core::kFixedSimDt);
            player::StepPlayerMovement(sprint, cSprint, pitch, core::kFixedSimDt);
        }
        CF_EXPECT(t, gentle.speed > 0.4 && gentle.speed < 2.8);
        CF_EXPECT(t, sprint.speed > 7.5);
        CF_EXPECT(t, sprint.stamina < gentle.stamina);
        CF_EXPECT(t, sprint.distanceCoveredM > gentle.distanceCoveredM * 3.0);

        // Sudden 180-degree reversal must rotate smoothly (not teleport yaw in 1 tick)
        const double beforeYaw = sprint.yaw;
        football::NormalizedCommand rev; rev.moveX = -1.0;
        player::StepPlayerMovement(sprint, rev, pitch, core::kFixedSimDt);
        CF_EXPECT(t, std::abs(core::NormalizeAngleDiff(sprint.yaw, beforeYaw)) < 0.35);
    });

    suite.Add("ball::BallControl unattached dribble distance scales & releases past maxReach", [](testing::TestContext& t) {
        football::SimulationWorld world;
        auto p = MakePlayer("drib", football::TeamSide::Home, 0, 0, core::kPi * 0.5, false, football::PlayerArchetype::Dribbler);
        world.AddPlayer(p);
        world.ball.position = {0.6, core::kBallRadius, 0.0};
        world.TransitionPossession("drib", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap);

        football::NormalizedCommand walkCmd; walkCmd.moveX = 0.45; walkCmd.moveMag = 0.45; walkCmd.closeControl = true;
        auto* carrier = world.FindPlayer("drib");
        for (int i = 0; i < 30; ++i) {
            player::StepPlayerMovement(*carrier, walkCmd, world.pitch, core::kFixedSimDt);
            ball::StepUnattachedDribble(world, *carrier, walkCmd, 0.0, 0.0, false, core::kFixedSimDt);
        }
        const double closeDist = std::hypot(world.ball.position.x - carrier->position.x, world.ball.position.z - carrier->position.z);
        CF_EXPECT(t, closeDist > 0.25 && closeDist < 1.35);

        // Force separation beyond maxReach -> must release ball to Free (never glued!)
        world.ball.position.x = carrier->position.x + 3.5;
        const auto rel = ball::StepUnattachedDribble(world, *carrier, walkCmd, 0.0, 0.0, false, core::kFixedSimDt);
        CF_EXPECT(t, rel.released);
        CF_EXPECT(t, world.ball.possessionState == football::BallPossessionState::Free);
    });

    suite.Add("ball::BallPhysics Magnus curve, knuckle wobble, post rebound, and swept 42 m/s goal", [](testing::TestContext& t) {
        football::SimulationWorld wNoSpin, wSpin;
        wNoSpin.ball.position = {0, 1.0, 0}; wNoSpin.ball.velocity = {26.0, 4.0, 0.0};
        wSpin.ball.position = {0, 1.0, 0}; wSpin.ball.velocity = {26.0, 4.0, 0.0}; wSpin.ball.angularVelocity = {0.0, 8.0, 0.0};
        for (int i = 0; i < 45; ++i) {
            ball::StepBallPhysics(wNoSpin, core::kFixedSimDt);
            ball::StepBallPhysics(wSpin, core::kFixedSimDt);
        }
        CF_EXPECT(t, std::abs(wSpin.ball.position.z - wNoSpin.ball.position.z) > 1.0);

        football::SimulationWorld wPost;
        wPost.ball.position = {wPost.pitch.halfL - 0.35, 1.4, wPost.pitch.goalWidth * 0.5};
        wPost.ball.velocity = {22.0, 0.0, 0.0};
        wPost.ball.possessionState = football::BallPossessionState::InFlightShot;
        bool hitPost = false;
        for (int i = 0; i < 10; ++i) {
            if (ball::StepBallPhysics(wPost, core::kFixedSimDt).hitGoalFrame) hitPost = true;
        }
        CF_EXPECT(t, hitPost && wPost.ball.velocity.x < 0.0 && !wPost.ball.isInGoalNet);

        football::SimulationWorld wGoal;
        wGoal.ball.position = {wGoal.pitch.halfL - 0.2, 1.5, 0.0};
        wGoal.ball.velocity = {42.0, 0.0, 0.0};
        wGoal.ball.possessionState = football::BallPossessionState::InFlightShot;
        const auto g = ball::StepBallPhysics(wGoal, core::kFixedSimDt);
        CF_EXPECT(t, g.goalScored && wGoal.ball.isInGoalNet);
    });

    suite.Add("gameplay::Passing, Shooting (body-turn & knuckle), Skills, Tackling, and Offside", [](testing::TestContext& t) {
        football::SimulationWorld world({}, 77u);
        auto passer = MakePlayer("cm", football::TeamSide::Home, 0, 0, core::kPi * 0.5);
        auto blocked = MakePlayer("blk", football::TeamSide::Home, 16, 0.4);
        auto openMate = MakePlayer("open", football::TeamSide::Home, 15, 5.5);
        auto opp = MakePlayer("def", football::TeamSide::Away, 8, 0.2);
        auto oppGK = MakePlayer("gk", football::TeamSide::Away, 60, 0, -core::kPi * 0.5, true);
        world.AddPlayer(passer); world.AddPlayer(blocked); world.AddPlayer(openMate); world.AddPlayer(opp); world.AddPlayer(oppGK);

        const auto pick = gameplay::SelectBestPassTarget(world, passer, 1.0, 0.1, football::PassKind::Short);
        CF_EXPECT(t, pick.target && pick.target->id == "open");

        world.TransitionPossession("cm", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap);
        football::NormalizedCommand skillCmd; skillCmd.requestedSkill = football::SkillMoveId::BallRoll;
        const auto sk = gameplay::TryExecuteSkillMove(world, *world.FindPlayer("cm"), skillCmd);
        CF_EXPECT(t, sk.executed && sk.staminaCost > 0.0);

        // Execute knuckle shot if still controlled
        world.TransitionPossession("cm", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap);
        football::NormalizedCommand kShot; kShot.action = football::CommandActionType::Knuckle; kShot.actionCharge = 0.8;
        CF_EXPECT(t, gameplay::ExecuteShot(world, *world.FindPlayer("cm"), kShot));
        CF_EXPECT(t, world.ball.knuckleFactor > 0.5);

        // Offside test: striker past second-last defender and ball
        auto runner = MakePlayer("st", football::TeamSide::Home, 45, 0);
        world.AddPlayer(runner);
        world.ball.position = {10.0, core::kBallRadius, 0.0};
        CF_EXPECT(t, gameplay::IsPlayerOffside(world, *world.FindPlayer("st")));

        // Tackle test
        auto tackler = world.FindPlayer("def");
        world.ball.position = {tackler->position.x + 0.8, core::kBallRadius, tackler->position.z};
        const auto tk = gameplay::AttemptTackle(world, *tackler, true);
        CF_EXPECT(t, tk.attempted);
    });

    suite.Add("ai::TacticalAI anti-swarming & goalkeeper::GoalkeeperAI dive prediction", [](testing::TestContext& t) {
        football::SimulationWorld world({}, 101u);
        auto h1 = MakePlayer("h1", football::TeamSide::Home, 0, 0); h1.homeNx = 0.0; h1.homeNz = 0.0;
        world.AddPlayer(h1);
        for (int i = 0; i < 4; ++i) {
            auto d = MakePlayer("a" + std::to_string(i), football::TeamSide::Away, 12.0 + i * 3.0, -6.0 + i * 4.0);
            d.homeNx = 0.4 + i * 0.08; d.homeNz = -0.3 + i * 0.2;
            world.AddPlayer(d);
        }
        auto gk = MakePlayer("agk", football::TeamSide::Away, 60.0, 0.0, -core::kPi * 0.5, true);
        world.AddPlayer(gk);
        world.TransitionPossession("h1", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Trap);

        football::TeamTacticalState hTac{.team = football::TeamSide::Home, .style = football::TacticalStyle::Possession};
        football::TeamTacticalState aTac{.team = football::TeamSide::Away, .style = football::TacticalStyle::HighPress};
        ai::UpdateTeamTactics(aTac, world, 0.85, -1); // trailing late => higher press
        const auto cmds = ai::ComputeTacticalAICommands(world, hTac, aTac);
        int sprinters = 0;
        for (const auto& c : cmds) {
            if (c.sprint) ++sprinters;
        }
        CF_EXPECT(t, sprinters == 1); // ONLY 1 designated presser sprints at the ball!

        // Shot toward away goal => GK enters DiveHigh or DiveLow
        world.ball.position = {45.0, 1.5, 0.0};
        world.ball.velocity = {30.0, 1.0, 1.2};
        world.TransitionPossession("", football::BallPossessionState::InFlightShot, football::PossessionTransitionReason::ShotRelease);
        const auto gkDec = goalkeeper::StepGoalkeeperAI(world, *world.FindPlayer("agk"), core::kFixedSimDt);
        CF_EXPECT(t, gkDec.state == football::GkActionState::DiveHigh || gkDec.state == football::GkActionState::DiveLow);
    });

    suite.Add("perf::22-player 600-tick headless C++20 match & MatchAnalyzer", [](testing::TestContext& t) {
        football::SimulationWorld world({}, 2026u);
        replay::MatchAnalyzer analyzer;
        for (int i = 0; i < 11; ++i) {
            auto h = MakePlayer("H" + std::to_string(i), football::TeamSide::Home, -45.0 + i * 5.0, -25.0 + (i % 5) * 12.0, core::kPi * 0.5, i == 0);
            h.homeNx = -0.75 + i * 0.14; h.homeNz = -0.6 + (i % 5) * 0.3;
            auto a = MakePlayer("A" + std::to_string(i), football::TeamSide::Away, 45.0 - i * 5.0, -25.0 + (i % 5) * 12.0, -core::kPi * 0.5, i == 0);
            a.homeNx = -0.75 + i * 0.14; a.homeNz = -0.6 + (i % 5) * 0.3;
            world.AddPlayer(h); world.AddPlayer(a);
        }
        football::TeamTacticalState hTac{.team = football::TeamSide::Home, .style = football::TacticalStyle::Balanced};
        football::TeamTacticalState aTac{.team = football::TeamSide::Away, .style = football::TacticalStyle::QuickCounter};
        world.ball.position = {-45.0 + 5.0 * 5.0 + 0.55, core::kBallRadius, -25.0};
        world.TransitionPossession("H5", football::BallPossessionState::Controlled, football::PossessionTransitionReason::Kickoff);

        const auto t0 = std::chrono::steady_clock::now();
        for (int tick = 0; tick < 600; ++tick) {
            ai::UpdateTeamTactics(hTac, world, tick / 600.0, 0);
            ai::UpdateTeamTactics(aTac, world, tick / 600.0, 0);
            const auto cmds = ai::ComputeTacticalAICommands(world, hTac, aTac);
            for (const auto& c : cmds) {
                if (auto* p = world.FindPlayer(c.playerId)) {
                    player::StepPlayerMovement(*p, c, world.pitch, core::kFixedSimDt);
                    if (world.ball.ownerId == p->id) {
                        ball::StepUnattachedDribble(world, *p, c, 0, 0, false, core::kFixedSimDt);
                    }
                }
            }
            ball::StepBallPhysics(world, core::kFixedSimDt);
            for (const auto& ev : world.events.Drain()) {
                analyzer.RecordEvent(ev, world.pitch);
            }
            const auto* owner = !world.ball.ownerId.empty() ? world.FindPlayer(world.ball.ownerId) : nullptr;
            analyzer.RecordSample(world.tick, world.simTime, world.ball, owner != nullptr, owner ? owner->team : football::TeamSide::Home, world.pitch);
            world.AdvanceTick(core::kFixedSimDt);
        }
        const auto t1 = std::chrono::steady_clock::now();
        const double totalMs = std::chrono::duration<double, std::milli>(t1 - t0).count();
        std::printf("  [CPP-PERF-22P-600F] total=%.2fms avgTick=%.4fms\n", totalMs, totalMs / 600.0);
        CF_EXPECT(t, totalMs < 2000.0);
        CF_EXPECT(t, analyzer.GetReplayFrames().size() == 600u);
        CF_EXPECT(t, analyzer.GetStats().homePossessionTicks + analyzer.GetStats().awayPossessionTicks > 0u);
    });

    suite.Add("core::Ecs dense component pool create, query, remove, and recycle", [](testing::TestContext& t) {
        core::EntityRegistry reg;
        core::ComponentPool<core::Vec3> positions;
        const auto e1 = reg.CreateEntity();
        const auto e2 = reg.CreateEntity();
        positions.Emplace(e1, core::Vec3{1.0, 2.0, 3.0});
        positions.Emplace(e2, core::Vec3{4.0, 5.0, 6.0});
        CF_EXPECT(t, positions.Size() == 2u);
        CF_EXPECT(t, positions.Remove(e1));
        reg.DestroyEntity(e1);
        CF_EXPECT(t, positions.Size() == 1u && !positions.Has(e1) && positions.Has(e2));
        CF_EXPECT(t, reg.CreateEntity() == e1);
    });

    suite.Add("gameplay::MatchRules clock, extra time, advantage, subs, and corner/throw-in", [](testing::TestContext& t) {
        gameplay::MatchRulesState rules;
        rules.phase = football::MatchPhase::LivePlay;
        rules.halfDurationSeconds = 60.0;
        rules.extraTimeEnabled = true;
        gameplay::ActivateAdvantage(rules, football::TeamSide::Home, 2.0);
        CF_EXPECT(t, rules.advantageActive);
        for (int i = 0; i < 61; ++i) gameplay::StepMatchClock(rules, 1.0);
        CF_EXPECT(t, rules.phase == football::MatchPhase::HalfTime && rules.half == 2);
        CF_EXPECT(t, !rules.advantageActive);

        for (int i = 0; i < 5; ++i) CF_EXPECT(t, gameplay::RegisterSubstitution(rules, football::TeamSide::Home));
        CF_EXPECT(t, !gameplay::RegisterSubstitution(rules, football::TeamSide::Home));

        football::SimulationWorld w;
        w.ball.position = {w.pitch.halfL + 0.5, core::kBallRadius, 0.0};
        w.ball.hasLastTouchTeam = true;
        w.ball.lastTouchTeam = football::TeamSide::Away;
        const auto oob = gameplay::CheckOutOfBounds(w);
        CF_EXPECT(t, oob.out && oob.restartPhase == football::MatchPhase::CornerKick && oob.restartTeam == football::TeamSide::Home);
    });

    suite.Add("player::PlayerDevelopment training XP, potential cap, chemistry, and injury recovery", [](testing::TestContext& t) {
        player::DevelopmentProfile dev;
        dev.age = 19;
        dev.potential = 88;
        dev.personality = football::PlayerPersonality::Playmaker;
        dev.overall = player::ComputeOverall(dev.attrs);
        bool leveled = false;
        for (int i = 0; i < 6; ++i) {
            const auto gr = player::ApplyTrainingAndExperience(dev, player::TrainingFocus::Passing, 90.0, 8.2);
            if (gr.leveledUp) leveled = true;
        }
        CF_EXPECT(t, leveled && dev.overall <= dev.potential);
        dev.injuryWeeks = 2.0;
        player::RecoverInjuryWeek(dev);
        CF_EXPECT_NEAR(t, dev.injuryWeeks, 1.0, 1e-6);
        CF_EXPECT(t, player::ComputeChemistryScore(dev, dev, true, true) > 0.85);
    });

    suite.Add("career::CareerEngine round-robin league, transfer validation, upgrades, and standings", [](testing::TestContext& t) {
        career::CareerEngine ce(2026u);
        for (int i = 0; i < 4; ++i) {
            career::ClubRecord c;
            c.id = "c" + std::to_string(i);
            c.name = "Club " + std::to_string(i);
            c.transferBudget = 10000000;
            c.weeklyWageBudget = 200000;
            ce.AddClub(c);
        }
        ce.GenerateRoundRobinSchedule();
        CF_EXPECT(t, ce.GetFixtures().size() == 6u);
        for (int r = 0; r < 3; ++r) CF_EXPECT(t, ce.SimulateNextRound());
        const auto table = ce.GetStandings();
        CF_EXPECT(t, table.size() == 4u && table[0].played == 3u && table[0].points >= table[3].points);
        CF_EXPECT(t, ce.NegotiateTransfer({"p1", "c0", "c1", 4000000, 35000, 3}));
        CF_EXPECT(t, !ce.NegotiateTransfer({"p2", "c0", "c1", 99000000, 35000, 3}));
        CF_EXPECT(t, ce.UpgradeStadium("c1", 2000000));
        CF_EXPECT(t, ce.FindClub("c1")->stadiumLevel == 2u);
    });

    suite.Add("network::OnlineProtocol anti-cheat validation, checksum determinism, and matchmaker", [](testing::TestContext& t) {
        network::InputPacket bad{.sequence = 1, .tick = 10, .playerId = "p1", .moveX = 5.0, .moveZ = 0.0};
        CF_EXPECT(t, !network::ValidateInputPacket(bad, 10).valid);
        network::InputPacket good{.sequence = 2, .tick = 10, .playerId = "p1", .moveX = 0.7, .moveZ = 0.7, .actionCharge = 0.5};
        CF_EXPECT(t, network::ValidateInputPacket(good, 10).valid);

        football::SimulationWorld w1({}, 9), w2({}, 9);
        CF_EXPECT(t, network::ComputeWorldChecksum(w1).hash == network::ComputeWorldChecksum(w2).hash);

        network::Matchmaker mm;
        mm.Enqueue({"u1", 1200, "eu-west", network::OnlineMode::OneVsOne});
        mm.Enqueue({"u2", 1290, "eu-west", network::OnlineMode::OneVsOne});
        network::QueueEntry a, b;
        CF_EXPECT(t, mm.TryPairMatch(a, b, 200));
        CF_EXPECT(t, mm.QueueSize() == 0u);
    });

    suite.Add("studio::StudioContentApi enforces coin-only packs, stat bounds, and safe asset paths", [](testing::TestContext& t) {
        studio::StudioPackDefinition realMoneyPack;
        realMoneyPack.id = "bad";
        realMoneyPack.coinCost = 1000;
        realMoneyPack.realMoneyEnabled = true;
        realMoneyPack.playerIds = {"p1"};
        CF_EXPECT(t, !studio::ValidatePackDefinition(realMoneyPack).valid);

        studio::StudioPackDefinition coinPack = realMoneyPack;
        coinPack.id = "good";
        coinPack.realMoneyEnabled = false;
        CF_EXPECT(t, studio::ValidatePackDefinition(coinPack).valid);

        const auto badManifest = studio::ValidateAssetManifest({{"a1", "model_glb", "../secret.glb", 1}});
        CF_EXPECT(t, !badManifest.valid);
        const auto okManifest = studio::ValidateAssetManifest({{"a1", "model_glb", "players/hero.glb", 1}});
        CF_EXPECT(t, okManifest.valid);
    });

    return suite.RunAll();
}
