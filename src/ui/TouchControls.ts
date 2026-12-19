import { createEmptyInput } from '../engine/input.ts';
import type { InputState } from '../engine/types.ts';

type ActionKey = 'p1' | 'p2' | 'k1' | 'k2' | 'throwBtn' | 'exBtn' | 'sidestepIn' | 'sidestepOut';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(pointer: coarse)').matches) return true;
  if (window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) return true;
  return navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
}

export class TouchControls {
  readonly root: HTMLDivElement;

  private dpadZone: HTMLElement;
  private dpadKnob: HTMLElement;
  private dirArrows: Record<'up' | 'down' | 'left' | 'right', HTMLElement>;
  private exBtnEl: HTMLElement;
  private rotateBanner: HTMLElement;

  private dpadPointerId: number | null = null;
  private buttonPointers = new Map<number, { key: ActionKey; el: HTMLElement }>();
  private state: InputState = createEmptyInput();

  private inMatch = false;
  private forceVisible: boolean | null = null;
  private rotateDismissed = false;

  constructor(
    private onInputChange: (state: InputState) => void,
    private onFirstInteraction: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'touch-controls hidden';
    this.root.id = 'touch-controls';
    this.root.setAttribute('aria-label', 'Sterowanie dotykowe');

    this.root.innerHTML = `
      <div class="rotate-hint-banner" id="rotate-hint-banner">
        <span>Obróć telefon poziomo, aby grać wygodniej</span>
        <button type="button" class="rotate-hint-close" id="btn-dismiss-rotate" aria-label="Zamknij wskazówkę">✕</button>
      </div>

      <div class="touch-left-cluster">
        <div class="touch-sidestep-row">
          <button type="button" class="touch-btn touch-ss" data-action="sidestepIn" aria-label="Unik w głąb (Sidestep In)">SS↑</button>
          <button type="button" class="touch-btn touch-ss" data-action="sidestepOut" aria-label="Unik do kamery (Sidestep Out)">SS↓</button>
        </div>
        <div class="touch-dpad" id="touch-dpad" role="application" aria-label="Krzyżak kierunku">
          <span class="dpad-dir up" id="dpad-up">▲</span>
          <span class="dpad-dir down" id="dpad-down">▼</span>
          <span class="dpad-dir left" id="dpad-left">◀</span>
          <span class="dpad-dir right" id="dpad-right">▶</span>
          <div class="touch-dpad-knob" id="touch-dpad-knob"></div>
        </div>
      </div>

      <div class="touch-right-cluster">
        <div class="touch-special-row">
          <button type="button" class="touch-btn touch-special touch-throw" data-action="throwBtn" aria-label="Rzut">
            <span class="tb-main">RZUT</span>
            <span class="tb-sub">THROW</span>
          </button>
          <button type="button" class="touch-btn touch-special touch-ex" id="touch-btn-ex" data-action="exBtn" aria-label="Atak EX lub Rage Art">
            <span class="tb-main">EX</span>
            <span class="tb-sub" id="touch-ex-sub">RAGE</span>
          </button>
        </div>
        <div class="touch-diamond">
          <button type="button" class="touch-btn touch-atk lp" data-action="p1" aria-label="Lewy cios (1)">
            <span class="tb-main">1</span>
            <span class="tb-sub">LP</span>
          </button>
          <button type="button" class="touch-btn touch-atk rp" data-action="p2" aria-label="Prawy cios (2)">
            <span class="tb-main">2</span>
            <span class="tb-sub">RP</span>
          </button>
          <button type="button" class="touch-btn touch-atk lk" data-action="k1" aria-label="Lewe kopnięcie (3)">
            <span class="tb-main">3</span>
            <span class="tb-sub">LK</span>
          </button>
          <button type="button" class="touch-btn touch-atk rk" data-action="k2" aria-label="Prawe kopnięcie (4)">
            <span class="tb-main">4</span>
            <span class="tb-sub">RK</span>
          </button>
        </div>
      </div>
    `;

    this.dpadZone = this.root.querySelector('#touch-dpad')!;
    this.dpadKnob = this.root.querySelector('#touch-dpad-knob')!;
    this.dirArrows = {
      up: this.root.querySelector('#dpad-up')!,
      down: this.root.querySelector('#dpad-down')!,
      left: this.root.querySelector('#dpad-left')!,
      right: this.root.querySelector('#dpad-right')!
    };
    this.exBtnEl = this.root.querySelector('#touch-btn-ex')!;
    this.rotateBanner = this.root.querySelector('#rotate-hint-banner')!;

    this.root.querySelector('#btn-dismiss-rotate')?.addEventListener('click', () => {
      this.rotateDismissed = true;
      this.rotateBanner.classList.add('dismissed');
    });

    this.bindDpad();
    this.bindButtons();

    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', this.releaseAll);
  }

  private bindDpad(): void {
    const updateFromEvent = (e: PointerEvent) => {
      const rect = this.dpadZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = Math.max(24, rect.width * 0.34);

      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : 0;

      this.dpadKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;

      // Deadzone + generous diagonal sectors for fighting-game inputs (D+2, D+3, F+2, jump attacks)
      const normX = dx / maxR;
      const normY = dy / maxR;
      const dead = 0.24;

      this.state.left = normX < -dead;
      this.state.right = normX > dead;
      this.state.up = normY < -0.45;
      this.state.down = normY > dead;

      this.syncDirVisuals();
      this.emit();
    };

    this.dpadZone.addEventListener('pointerdown', (e) => {
      if (this.dpadPointerId !== null) return;
      e.preventDefault();
      this.onFirstInteraction();
      this.dpadPointerId = e.pointerId;
      try {
        this.dpadZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture isn't supported
      }
      this.dpadZone.classList.add('active');
      updateFromEvent(e);
    });

    this.dpadZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      updateFromEvent(e);
    });

    const endDpad = (e: PointerEvent) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      this.resetDpad();
      this.emit();
    };

    this.dpadZone.addEventListener('pointerup', endDpad);
    this.dpadZone.addEventListener('pointercancel', endDpad);
  }

  private bindButtons(): void {
    const buttons = this.root.querySelectorAll<HTMLElement>('[data-action]');
    buttons.forEach((btn) => {
      const action = btn.dataset.action as ActionKey;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onFirstInteraction();
        this.buttonPointers.set(e.pointerId, { key: action, el: btn });
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if unsupported
        }
        btn.classList.add('pressed');
        this.recomputeButtons();
        this.emit();
      });

      const release = (e: PointerEvent) => {
        if (!this.buttonPointers.has(e.pointerId)) return;
        e.preventDefault();
        this.buttonPointers.delete(e.pointerId);
        btn.classList.remove('pressed');
        this.recomputeButtons();
        this.emit();
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    });
  }

  private recomputeButtons(): void {
    this.state.p1 = false;
    this.state.p2 = false;
    this.state.k1 = false;
    this.state.k2 = false;
    this.state.throwBtn = false;
    this.state.exBtn = false;
    this.state.sidestepIn = false;
    this.state.sidestepOut = false;

    for (const entry of this.buttonPointers.values()) {
      this.state[entry.key] = true;
    }
  }

  private syncDirVisuals(): void {
    this.dirArrows.up.classList.toggle('active', this.state.up);
    this.dirArrows.down.classList.toggle('active', this.state.down);
    this.dirArrows.left.classList.toggle('active', this.state.left);
    this.dirArrows.right.classList.toggle('active', this.state.right);
  }

  private resetDpad(): void {
    this.dpadPointerId = null;
    this.dpadKnob.style.transform = 'translate(0px, 0px)';
    this.dpadZone.classList.remove('active');
    this.state.left = false;
    this.state.right = false;
    this.state.up = false;
    this.state.down = false;
    this.syncDirVisuals();
  }

  private releaseAll = (): void => {
    this.resetDpad();
    for (const entry of this.buttonPointers.values()) {
      entry.el.classList.remove('pressed');
    }
    this.buttonPointers.clear();
    this.recomputeButtons();
    this.emit();
  };

  private emit(): void {
    this.onInputChange({ ...this.state });
  }

  shouldShow(): boolean {
    if (!this.inMatch) return false;
    return this.forceVisible ?? detectTouchDevice();
  }

  setInMatch(active: boolean): void {
    this.inMatch = active;
    if (!active) this.releaseAll();
    this.syncVisibility();
  }

  toggleManual(): boolean {
    const next = !this.shouldShow();
    this.forceVisible = next;
    if (!next) this.releaseAll();
    this.syncVisibility();
    return next;
  }

  private syncVisibility(): void {
    const visible = this.shouldShow();
    this.root.classList.toggle('hidden', !visible);
    document.body.classList.toggle('touch-controls-active', visible);
    if (this.rotateDismissed) {
      this.rotateBanner.classList.add('dismissed');
    }
  }

  setMeterState(exMeter: number, rageActive: boolean, finisherActive = false): void {
    const exReady = exMeter >= 100;
    this.exBtnEl.classList.toggle('ex-ready', (exReady || finisherActive) && !rageActive);
    this.exBtnEl.classList.toggle('rage-ready', rageActive || finisherActive);
    const sub = this.exBtnEl.querySelector('#touch-ex-sub');
    if (sub) sub.textContent = finisherActive ? 'FINISH!' : rageActive ? 'RAGE!' : exReady ? 'READY' : 'EX/O';
  }

  dispose(): void {
    this.releaseAll();
    window.removeEventListener('blur', this.releaseAll);
    document.removeEventListener('visibilitychange', this.releaseAll);
  }
}
