import { INPUT_BUFFER_FRAMES, INPUT_HISTORY_MAX } from './constants.ts';
import type { CharacterDef, InputHistoryEntry, InputState } from './types.ts';

export type RelativeDirection = 'N' | 'F' | 'B' | 'D' | 'U' | 'DF' | 'DB' | 'UF' | 'UB';

export interface ButtonPressFlags {
  p1: boolean;
  p2: boolean;
  k1: boolean;
  k2: boolean;
  throwBtn: boolean;
  exBtn: boolean;
  sidestepIn: boolean;
  sidestepOut: boolean;
}

interface BufferedFrame {
  relDir: RelativeDirection;
  downHeld: boolean;
  forwardTapped: boolean;
  backTapped: boolean;
  pressed: ButtonPressFlags;
  consumed: Partial<Record<keyof ButtonPressFlags, boolean>>;
}

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    sidestepIn: false,
    sidestepOut: false,
    p1: false,
    p2: false,
    k1: false,
    k2: false,
    throwBtn: false,
    exBtn: false
  };
}

export function getRelativeDirection(input: InputState, facing: 1 | -1): RelativeDirection {
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const relX = dx * facing;
  const dy = (input.up ? 1 : 0) - (input.down ? 1 : 0);

  if (dy < 0) {
    if (relX > 0) return 'DF';
    if (relX < 0) return 'DB';
    return 'D';
  }
  if (dy > 0) {
    if (relX > 0) return 'UF';
    if (relX < 0) return 'UB';
    return 'U';
  }
  if (relX > 0) return 'F';
  if (relX < 0) return 'B';
  return 'N';
}

export function isHoldingBack(input: InputState, facing: 1 | -1): boolean {
  const rel = getRelativeDirection(input, facing);
  return rel === 'B' || rel === 'DB' || rel === 'UB';
}

export function isHoldingDown(input: InputState): boolean {
  return input.down && !input.up;
}

function getScreenDirArrow(input: InputState): string {
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  if (dy > 0) {
    if (dx < 0) return '↖';
    if (dx > 0) return '↗';
    return '↑';
  }
  if (dy < 0) {
    if (dx < 0) return '↙';
    if (dx > 0) return '↘';
    return '↓';
  }
  if (dx < 0) return '←';
  if (dx > 0) return '→';
  return '•';
}

export class InputTracker {
  private prevInput: InputState = createEmptyInput();
  private buffer: BufferedFrame[] = [];
  private history: InputHistoryEntry[] = [];
  private forwardTapWindow = 0;
  private backTapWindow = 0;
  private prevRelDir: RelativeDirection = 'N';

  reset(): void {
    this.prevInput = createEmptyInput();
    this.buffer = [];
    this.history = [];
    this.forwardTapWindow = 0;
    this.backTapWindow = 0;
    this.prevRelDir = 'N';
  }

  pushFrame(input: InputState, facing: 1 | -1): void {
    const relDir = getRelativeDirection(input, facing);
    const pressed: ButtonPressFlags = {
      p1: input.p1 && !this.prevInput.p1,
      p2: input.p2 && !this.prevInput.p2,
      k1: input.k1 && !this.prevInput.k1,
      k2: input.k2 && !this.prevInput.k2,
      throwBtn: input.throwBtn && !this.prevInput.throwBtn,
      exBtn: input.exBtn && !this.prevInput.exBtn,
      sidestepIn: input.sidestepIn && !this.prevInput.sidestepIn,
      sidestepOut: input.sidestepOut && !this.prevInput.sidestepOut
    };

    const forwardHeld = relDir === 'F';
    const prevForward = this.prevRelDir === 'F';
    const backHeld = relDir === 'B';
    const prevBack = this.prevRelDir === 'B';

    const forwardTapped = forwardHeld && !prevForward;
    const backTapped = backHeld && !prevBack;

    if (this.forwardTapWindow > 0) this.forwardTapWindow--;
    if (this.backTapWindow > 0) this.backTapWindow--;

    const doubleForward = forwardTapped && this.forwardTapWindow > 0;
    const doubleBack = backTapped && this.backTapWindow > 0;

    if (forwardTapped) this.forwardTapWindow = 13;
    if (backTapped) this.backTapWindow = 13;

    this.buffer.unshift({
      relDir,
      downHeld: isHoldingDown(input),
      forwardTapped: doubleForward,
      backTapped: doubleBack,
      pressed,
      consumed: {}
    });

    if (this.buffer.length > INPUT_BUFFER_FRAMES) {
      this.buffer.length = INPUT_BUFFER_FRAMES;
    }

    this.recordHistory(input);
    this.prevInput = { ...input };
    this.prevRelDir = relDir;
  }

  private recordHistory(input: InputState): void {
    const dir = getScreenDirArrow(input);
    const buttons: string[] = [];
    if (input.p1) buttons.push('1');
    if (input.p2) buttons.push('2');
    if (input.k1) buttons.push('3');
    if (input.k2) buttons.push('4');
    if (input.throwBtn) buttons.push('THR');
    if (input.exBtn) buttons.push('EX');
    if (input.sidestepIn) buttons.push('SS+');
    if (input.sidestepOut) buttons.push('SS-');

    if (dir === '•' && buttons.length === 0) {
      return;
    }

    const latest = this.history[0];
    if (latest && latest.dir === dir && latest.buttons.join('+') === buttons.join('+')) {
      latest.holdFrames = Math.min(999, latest.holdFrames + 1);
      return;
    }

    this.history.unshift({
      dir,
      buttons,
      holdFrames: 1
    });
    if (this.history.length > INPUT_HISTORY_MAX) {
      this.history.length = INPUT_HISTORY_MAX;
    }
  }

  getHistory(): InputHistoryEntry[] {
    return this.history.map((item) => ({
      dir: item.dir,
      buttons: [...item.buttons],
      holdFrames: item.holdFrames
    }));
  }

  hasThrowTechPress(): boolean {
    for (const frame of this.buffer.slice(0, 3)) {
      if (
        (!frame.consumed.throwBtn && frame.pressed.throwBtn) ||
        (!frame.consumed.p1 && !frame.consumed.k1 && frame.pressed.p1 && frame.pressed.k1)
      ) {
        return true;
      }
    }
    return false;
  }

  consumeThrowTech(): void {
    for (const frame of this.buffer.slice(0, 3)) {
      frame.consumed.throwBtn = true;
      frame.consumed.p1 = true;
      frame.consumed.k1 = true;
    }
  }

  justPressedBack(windowFrames = 6): boolean {
    const slice = this.buffer.slice(0, windowFrames);
    for (let i = 0; i < slice.length - 1; i++) {
      const f = slice[i];
      const isBack = f.relDir === 'B' || f.relDir === 'DB';
      const next = slice[i + 1];
      const wasBack = next.relDir === 'B' || next.relDir === 'DB';
      if (isBack && !wasBack) return true;
    }
    return false;
  }

  consumeComboBreaker(): boolean {
    for (const frame of this.buffer) {
      if (frame.pressed.exBtn && !frame.consumed.exBtn) {
        frame.consumed.exBtn = true;
        return true;
      }
    }
    return false;
  }

  consumeDash(): 'DASH' | 'BACKDASH' | null {
    const newest = this.buffer[0];
    if (!newest) return null;
    if (newest.forwardTapped) {
      newest.forwardTapped = false;
      this.forwardTapWindow = 0;
      return 'DASH';
    }
    if (newest.backTapped) {
      newest.backTapped = false;
      this.backTapWindow = 0;
      return 'BACKDASH';
    }
    return null;
  }

  consumeSidestep(): -1 | 1 | 0 {
    for (const frame of this.buffer.slice(0, 4)) {
      if (frame.pressed.sidestepIn && !frame.consumed.sidestepIn) {
        frame.consumed.sidestepIn = true;
        return -1;
      }
      if (frame.pressed.sidestepOut && !frame.consumed.sidestepOut) {
        frame.consumed.sidestepOut = true;
        return 1;
      }
    }
    return 0;
  }

  consumeBufferedMove(
    charDef: CharacterDef,
    opts: {
      exMeter: number;
      rageActive: boolean;
      rageUsed: boolean;
      canFinisher: boolean;
    }
  ): string | null {
    for (let i = 0; i < this.buffer.length; i++) {
      const frame = this.buffer[i];

      if (frame.pressed.exBtn && !frame.consumed.exBtn) {
        if (opts.canFinisher) {
          if (frame.downHeld && charDef.moves.finisher_overdrive) {
            frame.consumed.exBtn = true;
            return 'finisher_overdrive';
          }
          if ((frame.relDir === 'F' || frame.relDir === 'UF') && charDef.moves.finisher_brutality) {
            frame.consumed.exBtn = true;
            return 'finisher_brutality';
          }
          if (charDef.moves.finisher) {
            frame.consumed.exBtn = true;
            return 'finisher';
          }
        }
        if (opts.rageActive && !opts.rageUsed && charDef.moves.rage_art) {
          frame.consumed.exBtn = true;
          return 'rage_art';
        }
        const exMove = Object.values(charDef.moves).find((m) => m.category === 'EX');
        if (exMove && opts.exMeter >= exMove.exCost) {
          frame.consumed.exBtn = true;
          return exMove.id;
        }
      }

      const throwChord =
        frame.pressed.p1 && !frame.consumed.p1 && frame.pressed.k1 && !frame.consumed.k1;
      if ((frame.pressed.throwBtn && !frame.consumed.throwBtn) || throwChord) {
        frame.consumed.throwBtn = true;
        frame.consumed.p1 = true;
        frame.consumed.k1 = true;
        return 'shoulder_throw';
      }

      if (frame.pressed.p2 && !frame.consumed.p2) {
        frame.consumed.p2 = true;
        if (frame.downHeld) return 'df2_launcher';
        if (frame.relDir === 'F' || frame.relDir === 'UF') {
          if (charDef.moves.overtime_lariat) return 'overtime_lariat';
          if (charDef.moves.lunging_elbow) return 'lunging_elbow';
          if (charDef.moves.reaper_overhead) return 'reaper_overhead';
        }
        if ((frame.relDir === 'B' || frame.relDir === 'UB') && charDef.moves.combo_mid_b2) {
          return 'combo_mid_b2';
        }
        return 'mid_straight';
      }

      if (frame.pressed.k1 && !frame.consumed.k1) {
        frame.consumed.k1 = true;
        if (frame.downHeld) return 'iron_sweep';
        return 'low_shin_kick';
      }

      if (frame.pressed.k2 && !frame.consumed.k2) {
        frame.consumed.k2 = true;
        if (frame.downHeld && charDef.moves.combo_axe_d4) {
          return 'combo_axe_d4';
        }
        if (frame.relDir === 'F' || frame.relDir === 'UF') {
          if (charDef.moves.corporate_slam) return 'corporate_slam';
          if (charDef.moves.rising_dragon) return 'rising_dragon';
          if (charDef.moves.phantom_teleport) return 'phantom_teleport';
        }
        if ((frame.relDir === 'B' || frame.relDir === 'UB') && charDef.moves.combo_kick_b4) {
          return 'combo_kick_b4';
        }
        if (charDef.moves.spinning_high) return 'spinning_high';
        if (charDef.moves.hellfire_kunai) return 'hellfire_kunai';
      }

      if (frame.pressed.p1 && !frame.consumed.p1) {
        frame.consumed.p1 = true;
        if (frame.downHeld && charDef.moves.down_poke) return 'down_poke';
        return 'jab';
      }
    }

    return null;
  }
}
