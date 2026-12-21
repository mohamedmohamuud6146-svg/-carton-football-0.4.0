import {
  SIMULATION_PIPELINE_ORDER,
  type ISimulationContext,
  type ISimulationSystem,
  type SimulationSystemId,
} from './types';

/**
 * Phase 8 — PlayerAnimationSystem
 * Strictly read-only consumer of simulation state. Derives animation clip tag
 * and continuous stride phase without mutating player kinematics or ball physics.
 */
export class PlayerAnimationSystem implements ISimulationSystem {
  public readonly id: SimulationSystemId = 'player_animation';
  public readonly order: number = SIMULATION_PIPELINE_ORDER.indexOf('player_animation');
  public readonly phaseTag = 'PHASE_8';
  public readonly implemented = true;

  public update(context: ISimulationContext, dt: number): void {
    for (const p of context.players) {
      if (p.fallTimer > 0) {
        p.animationState = 'FALL';
      } else if (p.stunTimer > 0 || p.staggerTimer > 0) {
        p.animationState = 'STUMBLE';
      } else if (p.isGK && p.gkState !== 'NONE' && p.gkState !== 'READY') {
        p.animationState = `GK_${p.gkState}`;
      } else if (p.slideTimer > 0) {
        p.animationState = 'SLIDE_TACKLE';
      } else if (p.standingTackleTimer > 0) {
        p.animationState = 'TACKLE';
      } else if (p.skillTimer > 0 && p.activeSkill !== 'NONE') {
        p.animationState = `SKILL_${p.activeSkill}`;
      } else if (p.kickTimer > 0) {
        p.animationState = 'KICK';
      } else if (p.headerTimer > 0) {
        p.animationState = 'HEADER';
      } else {
        p.animationState = p.gait;
      }

      // Advance continuous animation phase proportionally to actual speed (prevents foot skating)
      const rate = p.speed > 0.25 ? (p.speed / 1.35) * 2.1 : 1.0;
      p.animationPhase = (p.animationPhase + dt * rate) % (Math.PI * 200);
    }
  }

  public reset(): void {
    // Stateless per-tick reader
  }
}
