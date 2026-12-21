import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..');

describe('Gameplay, Scale, Grass & Online Sync Upgrades Regression', () => {
  it('keeps player and official rig visual scales calibrated and proportional', () => {
    const modelsSrc = fs.readFileSync(path.join(root, 'src/game/models.ts'), 'utf8');
    const playerMatch = modelsSrc.match(/PLAYER_VISUAL_BASE_SCALE\s*=\s*([0-9.]+)/);
    const officialMatch = modelsSrc.match(/OFFICIAL_VISUAL_BASE_SCALE\s*=\s*([0-9.]+)/);
    expect(playerMatch).not.toBeNull();
    expect(officialMatch).not.toBeNull();
    const playerScale = Number(playerMatch![1]);
    const officialScale = Number(officialMatch![1]);
    expect(playerScale).toBeGreaterThanOrEqual(0.95);
    expect(playerScale).toBeLessThanOrEqual(1.1);
    expect(Math.abs(playerScale - officialScale)).toBeLessThanOrEqual(0.08);
  });

  it('uses dense 3D grass tufts blended with stadium turf tint', () => {
    const modelsSrc = fs.readFileSync(path.join(root, 'src/game/models.ts'), 'utf8');
    const tuftMatch = modelsSrc.match(/const\s+tuftCount\s*=\s*(\d+)/);
    expect(tuftMatch).not.toBeNull();
    expect(Number(tuftMatch![1])).toBeGreaterThanOrEqual(7000);
    expect(modelsSrc).toContain('stadiumSpec?.turfTint');
  });

  it('removes hardcoded distNearestMate and gates non-urgent AI decisions by cadence (GB-001/GB-002)', () => {
    const engineSrc = fs.readFileSync(path.join(root, 'src/game/engine.ts'), 'utf8');
    expect(engineSrc).not.toContain('distNearestMate: 10');
    expect(engineSrc).toContain('private findNearestTeammate(');
    expect(engineSrc).toContain('runDecision || urgentDecision');
    expect(engineSrc).toContain('const accelResp =');
    expect(engineSrc).toContain('const turnResp =');
  });

  it('keeps dead-reckoning extrapolation on remote GUEST frames for friend matches', () => {
    const engineSrc = fs.readFileSync(path.join(root, 'src/game/engine.ts'), 'utf8');
    expect(engineSrc).toContain('p.x + p.vx * dt * 0.85');
    expect(engineSrc).toContain('this.ball.x + this.ball.vx * dt * 0.75');
  });

  it('uses import.meta.dirname in vite.config.ts (GB-007)', () => {
    const viteSrc = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
    expect(viteSrc).not.toContain('__dirname');
    expect(viteSrc).toContain('import.meta.dirname');
  });
});
