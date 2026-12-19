import { createEmptyInput } from '../engine/input.ts';
import type { InputState } from '../engine/types.ts';

export class InputController {
  private keys = new Set<string>();
  private virtualP1: InputState = createEmptyInput();

  constructor(
    private onTogglePause: () => void,
    private onToggleHitboxes: () => void,
    private onTrainingReset: () => void,
    private onAnyInteraction: () => void
  ) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  setVirtualInput(state: InputState): void {
    this.virtualP1 = { ...state };
  }

  clearVirtualInput(): void {
    this.virtualP1 = createEmptyInput();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.onAnyInteraction();
    const code = e.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' && !e.repeat) {
      this.onTogglePause();
      return;
    }
    if (code === 'F1' && !e.repeat) {
      e.preventDefault();
      this.onToggleHitboxes();
      return;
    }
    if (code === 'F2' && !e.repeat) {
      e.preventDefault();
      this.onTrainingReset();
      return;
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.clearVirtualInput();
  };

  private readGamepad(padIndex: number, target: InputState): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads?.[padIndex];
    if (!pad) return;

    const ax0 = pad.axes[0] ?? 0;
    const ax1 = pad.axes[1] ?? 0;

    if (ax0 < -0.4 || pad.buttons[14]?.pressed) target.left = true;
    if (ax0 > 0.4 || pad.buttons[15]?.pressed) target.right = true;
    if (ax1 < -0.5 || pad.buttons[12]?.pressed) target.up = true;
    if (ax1 > 0.45 || pad.buttons[13]?.pressed) target.down = true;

    if (pad.buttons[2]?.pressed) target.p1 = true; // Square / X
    if (pad.buttons[3]?.pressed) target.p2 = true; // Triangle / Y
    if (pad.buttons[0]?.pressed) target.k1 = true; // Cross / A
    if (pad.buttons[1]?.pressed) target.k2 = true; // Circle / B
    if (pad.buttons[4]?.pressed) target.sidestepIn = true; // L1
    if (pad.buttons[5]?.pressed) target.sidestepOut = true; // R1
    if (pad.buttons[6]?.pressed) target.throwBtn = true; // L2
    if (pad.buttons[7]?.pressed) target.exBtn = true; // R2
  }

  pollPlayer1(): InputState {
    const input = createEmptyInput();
    if (this.keys.has('KeyA') || this.virtualP1.left) input.left = true;
    if (this.keys.has('KeyD') || this.virtualP1.right) input.right = true;
    if (this.keys.has('KeyW') || this.keys.has('Space') || this.virtualP1.up) input.up = true;
    if (this.keys.has('KeyS') || this.virtualP1.down) input.down = true;
    if (this.keys.has('KeyQ') || this.virtualP1.sidestepIn) input.sidestepIn = true;
    if (this.keys.has('KeyE') || this.virtualP1.sidestepOut) input.sidestepOut = true;
    if (this.keys.has('KeyU') || this.virtualP1.p1) input.p1 = true;
    if (this.keys.has('KeyI') || this.virtualP1.p2) input.p2 = true;
    if (this.keys.has('KeyJ') || this.virtualP1.k1) input.k1 = true;
    if (this.keys.has('KeyK') || this.virtualP1.k2) input.k2 = true;
    if (this.keys.has('KeyL') || this.virtualP1.throwBtn) input.throwBtn = true;
    if (this.keys.has('KeyO') || this.virtualP1.exBtn) input.exBtn = true;

    this.readGamepad(0, input);
    return input;
  }

  pollPlayer2(): InputState {
    const input = createEmptyInput();
    if (this.keys.has('ArrowLeft')) input.left = true;
    if (this.keys.has('ArrowRight')) input.right = true;
    if (this.keys.has('ArrowUp')) input.up = true;
    if (this.keys.has('ArrowDown')) input.down = true;
    if (this.keys.has('BracketLeft') || this.keys.has('Numpad7')) input.sidestepIn = true;
    if (this.keys.has('BracketRight') || this.keys.has('Numpad9')) input.sidestepOut = true;
    if (this.keys.has('KeyM') || this.keys.has('Numpad4')) input.p1 = true;
    if (this.keys.has('Comma') || this.keys.has('Numpad5')) input.p2 = true;
    if (this.keys.has('Period') || this.keys.has('Numpad1')) input.k1 = true;
    if (this.keys.has('Slash') || this.keys.has('Numpad2')) input.k2 = true;
    if (this.keys.has('Semicolon') || this.keys.has('Numpad3')) input.throwBtn = true;
    if (this.keys.has('Quote') || this.keys.has('Numpad6')) input.exBtn = true;

    this.readGamepad(1, input);
    return input;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
