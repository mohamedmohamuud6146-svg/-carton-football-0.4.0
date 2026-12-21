import { useEffect, useRef, useState } from 'react';
import type { FootballEngine } from '../game/engine';
import {
  calibrateStickAxis,
  detectControllerBrand,
  type ControllerBrand,
} from '../platform/pcConfig';
import { DEFAULT_PC_SETTINGS, type PcPlatformSettings } from '../types/game';

export interface GamepadStatus {
  connected: boolean;
  name: string;
  brand: ControllerBrand;
}

/**
 * Full HTML5 Gamepad API bridge for Xbox, PlayStation DualShock/DualSense, Nintendo & generic controllers.
 * Supports PC deadzone/sensitivity calibration and custom button remapping from PcPlatformSettings.
 */
export function useGamepad(
  engine: FootballEngine | null,
  active: boolean,
  pcSettings?: PcPlatformSettings,
): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>({
    connected: false,
    name: '',
    brand: 'GENERIC',
  });

  const pcRef = useRef(pcSettings ?? DEFAULT_PC_SETTINGS);
  pcRef.current = pcSettings ?? DEFAULT_PC_SETTINGS;

  useEffect(() => {
    const refresh = () => {
      try {
        const pads = navigator.getGamepads?.() ?? [];
        const pad = Array.from(pads).find((p) => p && p.connected) ?? null;
        setStatus(
          pad
            ? {
                connected: true,
                name: pad.id.slice(0, 36),
                brand: detectControllerBrand(pad.id),
              }
            : { connected: false, name: '', brand: 'GENERIC' },
        );
      } catch {
        setStatus({ connected: false, name: '', brand: 'GENERIC' });
      }
    };

    refresh();
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    return () => {
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
    };
  }, []);

  useEffect(() => {
    if (!engine || !active) return;

    let rafId = 0;
    let prevActive = false;
    const prevBtn = new Array<boolean>(20).fill(false);
    let lastSkillAt = 0;

    const poll = () => {
      let pads: (Gamepad | null)[] = [];
      try {
        pads = Array.from(navigator.getGamepads?.() ?? []);
      } catch {
        pads = [];
      }
      const pad = pads.find((p) => p && p.connected) ?? null;

      if (pad) {
        prevActive = true;
        const cfg = pcRef.current;
        const binds = cfg.gamepadBindings ?? DEFAULT_PC_SETTINGS.gamepadBindings;
        const dz = cfg.gamepadDeadzone ?? 0.16;
        const sens = cfg.gamepadSensitivity ?? 1.0;

        const pressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const justPressed = (idx: number) => pressed(idx) && !prevBtn[idx];
        const triggerHeld = (idx: number) =>
          (pad.buttons[idx]?.value ?? 0) > 0.35 || Boolean(pad.buttons[idx]?.pressed);
        const axis = (idx: number) => calibrateStickAxis(pad.axes[idx] ?? 0, dz, sens);

        // Movement: Left Stick OR D-Pad (with custom D-pad binding indices)
        let mx = axis(0);
        let mz = axis(1);
        if (pressed(binds.moveLeft)) mx = -1;
        if (pressed(binds.moveRight)) mx = 1;
        if (pressed(binds.moveUp)) mz = -1;
        if (pressed(binds.moveDown)) mz = 1;
        const mag = Math.hypot(mx, mz);
        if (mag > 1) {
          mx /= mag;
          mz /= mag;
        }

        // Right stick flick triggers Skill Moves
        const rx = axis(2);
        const ry = axis(3);
        const now = performance.now();
        if (Math.hypot(rx, ry) > 0.72 && now - lastSkillAt > 360) {
          lastSkillAt = now;
          engine.triggerSkill();
        }

        const btnPass = pressed(binds.pass);
        const btnShoot = pressed(binds.shoot);
        const btnCross = pressed(binds.cross);
        const btnThrough = pressed(binds.through);
        const btnSwitch = pressed(binds.switchPlayer);
        const btnSprint = pressed(binds.sprint);
        const btnClose = triggerHeld(binds.closeControl);
        const btnFinesse = triggerHeld(binds.finesse);

        if (justPressed(binds.pause)) {
          engine.togglePause();
        }
        if (justPressed(8)) {
          engine.cycleCamera();
        }
        if (justPressed(binds.switchPlayer)) {
          engine.triggerSwitch();
        }
        if (justPressed(binds.skill) || justPressed(6)) {
          engine.triggerSkill();
        }
        if (justPressed(11)) {
          engine.triggerAcrobaticShot();
        }
        // Blitz Curler combo: Finesse Trigger + Shoot
        if (btnFinesse && btnShoot) {
          engine.setShotModifiers(0.45, Math.abs(mz) > 0.15 ? Math.sign(mz) * 0.95 : -0.92, 'FINESSE');
          engine.triggerBlitzCurl();
        }
        if (justPressed(binds.shoot)) {
          engine.triggerSlideIfDefending();
        }

        engine.setVirtualInput({
          moveX: mx,
          moveZ: mz,
          sprint: btnSprint,
          passHeld: btnPass,
          pressHeld: btnPass,
          shootHeld: btnShoot,
          finesseShot: btnFinesse,
          crossHeld: btnCross,
          throughHeld: btnThrough,
          switchQueued: btnSwitch && justPressed(binds.switchPlayer),
          shotCurve: btnFinesse ? (Math.abs(mz) > 0.15 ? Math.sign(mz) * 0.95 : 0.85) : 0,
          shotElevation: btnClose ? 0.85 : 0,
          chipHeld: btnClose && btnShoot,
        });

        for (let i = 0; i < Math.min(20, pad.buttons.length); i++) {
          prevBtn[i] = Boolean(pad.buttons[i]?.pressed);
        }
      } else if (prevActive) {
        prevActive = false;
        engine.setVirtualInput({
          moveX: 0,
          moveZ: 0,
          sprint: false,
          passHeld: false,
          pressHeld: false,
          shootHeld: false,
          finesseShot: false,
          crossHeld: false,
          throughHeld: false,
          chipHeld: false,
        });
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [engine, active]);

  return status;
}
