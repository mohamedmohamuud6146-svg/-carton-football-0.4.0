import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { captureOffsideSnapshot } from '../../src/game/rules';
import { PITCH_PRESETS } from '../../src/types/game';
import { GameplayContext, SimulationCoordinator, createDefaultSimulationSystems } from '../../src/game/simulation';

describe('Integration — Decoupling & Existing Rules Compatibility', () => {
  it('keeps src/game/simulation completely decoupled from Three.js and FootballEngine', () => {
    const simDir = path.resolve(process.cwd(), 'src/game/simulation');
    const files = fs.readdirSync(simDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThanOrEqual(6);

    for (const file of files) {
      const content = fs.readFileSync(path.join(simDir, file), 'utf8');
      const codeOnly = content
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(codeOnly).not.toMatch(/from\s+['"]three['"]/);
      expect(codeOnly).not.toMatch(/FootballEngine/);
      expect(codeOnly).not.toMatch(/Math\.random\s*\(/);
    }
  });

  it('feeds GameplayContext players cleanly into existing Law 11 offside evaluator', () => {
    const ctx = new GameplayContext({ pitch: PITCH_PRESETS['11v11'] });
    const actors = [
      { id: 'home_passer', team: 'home' as const, x: 10, z: 0, isGK: false },
      { id: 'home_striker', team: 'home' as const, x: 46, z: 2, isGK: false },
      { id: 'away_cb', team: 'away' as const, x: 40, z: 0, isGK: false },
      { id: 'away_gk', team: 'away' as const, x: 60, z: 0, isGK: true },
    ];

    const snap = captureOffsideSnapshot('home', 'home_passer', actors[0].x, 'OPEN_PLAY', actors);
    expect(snap.flaggedPlayerIds.has('home_striker')).toBe(true);
    expect(snap.offsideLineX).toBe(40);

    // Ensure coordinator instantiates with full 11v11 pitch preset
    const coord = new SimulationCoordinator({ pitch: ctx.pitch }, createDefaultSimulationSystems());
    expect(coord.context.pitch.length).toBe(124);
    expect(coord.context.pitch.width).toBe(80);
  });
});
