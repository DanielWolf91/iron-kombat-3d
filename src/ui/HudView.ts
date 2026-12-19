import type { FighterAppearance } from '../engine/types.ts';
import { createDefaultAnimePortrait } from '../render/FaceFilter.ts';
import { getCharacterDef } from '../data/characters/index.ts';
import { MAX_HP, ROUNDS_TO_WIN } from '../engine/constants.ts';
import type { CombatEvent, GameMode, MatchSnapshot } from '../engine/types.ts';

interface CalloutState {
  text: string;
  isCounter: boolean;
  ttlMs: number;
}

export class HudView {
  readonly root: HTMLDivElement;

  private p1NameEl: HTMLElement;
  private p2NameEl: HTMLElement;
  private p1ArchEl: HTMLElement;
  private p2ArchEl: HTMLElement;
  private p1HpFill: HTMLElement;
  private p1HpDelayed: HTMLElement;
  private p1HpText: HTMLElement;
  private p2HpFill: HTMLElement;
  private p2HpDelayed: HTMLElement;
  private p2HpText: HTMLElement;
  private p1RoundsEl: HTMLElement;
  private p2RoundsEl: HTMLElement;
  private timerBox: HTMLElement;
  private roundLabel: HTMLElement;
  private p1ComboBox: HTMLElement;
  private p2ComboBox: HTMLElement;
  private p1CalloutEl: HTMLElement;
  private p2CalloutEl: HTMLElement;
  private p1ExSegs: HTMLElement[];
  private p2ExSegs: HTMLElement[];
  private p1RageBadge: HTMLElement;
  private p2RageBadge: HTMLElement;
  private centerBanner: HTMLElement;
  private controlsHint: HTMLElement;

  private p1Callout: CalloutState | null = null;
  private p2Callout: CalloutState | null = null;
  private p1PortraitEl!: HTMLImageElement;
  private p2PortraitEl!: HTMLImageElement;
  private flashEl!: HTMLElement;
  private speedEl!: HTMLElement;
  private appearances: [FighterAppearance | null, FighterAppearance | null] = [null, null];
  private portraitKeys: [string, string] = ['', ''];
  private bannerText = '';
  private bannerClass = 'center-banner hidden';
  private bannerTtlMs = 0;

  private touchToggleBtn: HTMLElement;

  constructor(onPauseClick: () => void, onToggleTouchClick?: () => boolean) {
    this.root = document.createElement('div');
    this.root.className = 'hud-layer hidden';
    this.root.id = 'hud-layer';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="fighter-hud p1">
          <div class="hud-name-row">
            <img class="hud-portrait" id="hud-p1-portrait" alt="Portret gracza 1" width="46" height="46" />
            <span class="fighter-name" id="hud-p1-name">KAZE</span>
            <span class="fighter-tag" id="hud-p1-arch">P1</span>
          </div>
          <div class="hp-shell">
            <div class="hp-delayed" id="hud-p1-delayed"></div>
            <div class="hp-fill" id="hud-p1-hp"></div>
            <span class="hp-value" id="hud-p1-hp-val">100</span>
          </div>
          <div class="rounds-row" id="hud-p1-rounds"></div>
        </div>

        <div class="hud-center-timer">
          <div class="round-label" id="hud-round-label">ROUND 1</div>
          <div class="timer-box" id="hud-timer">99</div>
          <div class="hud-center-actions">
            <button type="button" class="btn-pause-hud interactive" id="btn-hud-pause">PAUZA</button>
            <button type="button" class="btn-pause-hud btn-touch-toggle interactive" id="btn-hud-touch" title="Pokaż / ukryj sterowanie dotykowe">PAD</button>
          </div>
        </div>

        <div class="fighter-hud p2">
          <div class="hud-name-row">
            <img class="hud-portrait" id="hud-p2-portrait" alt="Portret gracza 2" width="46" height="46" />
            <span class="fighter-name" id="hud-p2-name">VEX</span>
            <span class="fighter-tag" id="hud-p2-arch">P2</span>
          </div>
          <div class="hp-shell">
            <div class="hp-delayed" id="hud-p2-delayed"></div>
            <div class="hp-fill" id="hud-p2-hp"></div>
            <span class="hp-value" id="hud-p2-hp-val">100</span>
          </div>
          <div class="rounds-row" id="hud-p2-rounds"></div>
        </div>
      </div>

      <div class="hud-middle">
        <div class="side-callout-col p1">
          <div class="combo-banner hidden" id="hud-p1-combo"></div>
          <div id="hud-p1-callout"></div>
        </div>
        <div class="side-callout-col p2">
          <div class="combo-banner hidden" id="hud-p2-combo"></div>
          <div id="hud-p2-callout"></div>
        </div>
      </div>

      <div class="center-banner hidden" id="hud-center-banner"></div>
      <div class="impact-flash-overlay" id="hud-impact-flash"></div>
      <div class="speed-lines-overlay" id="hud-speed-lines"></div>

      <div class="hud-bottom">
        <div class="meter-block p1">
          <div class="meter-meta">
            <span>EX METER</span>
            <span class="rage-badge hidden" id="hud-p1-rage">RAGE READY [O]</span>
          </div>
          <div class="ex-segments" id="hud-p1-ex">
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
          </div>
        </div>

        <div class="controls-hint-strip" id="hud-controls-hint">
          P1: A/D Ruch · W Skok · S Kuc · Q/E Sidestep · U/I/J/K Ciosy · L Rzut · O EX/Rage
        </div>

        <div class="meter-block p2">
          <div class="meter-meta">
            <span class="rage-badge hidden" id="hud-p2-rage">RAGE READY</span>
            <span>EX METER</span>
          </div>
          <div class="ex-segments" id="hud-p2-ex">
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
            <div class="ex-seg"><div class="ex-seg-fill"></div></div>
          </div>
        </div>
      </div>
    `;

    this.p1PortraitEl = this.root.querySelector('#hud-p1-portrait')!;
    this.p2PortraitEl = this.root.querySelector('#hud-p2-portrait')!;
    this.flashEl = this.root.querySelector('#hud-impact-flash')!;
    this.speedEl = this.root.querySelector('#hud-speed-lines')!;
    this.p1NameEl = this.root.querySelector('#hud-p1-name')!;
    this.p2NameEl = this.root.querySelector('#hud-p2-name')!;
    this.p1ArchEl = this.root.querySelector('#hud-p1-arch')!;
    this.p2ArchEl = this.root.querySelector('#hud-p2-arch')!;
    this.p1HpFill = this.root.querySelector('#hud-p1-hp')!;
    this.p1HpDelayed = this.root.querySelector('#hud-p1-delayed')!;
    this.p1HpText = this.root.querySelector('#hud-p1-hp-val')!;
    this.p2HpFill = this.root.querySelector('#hud-p2-hp')!;
    this.p2HpDelayed = this.root.querySelector('#hud-p2-delayed')!;
    this.p2HpText = this.root.querySelector('#hud-p2-hp-val')!;
    this.p1RoundsEl = this.root.querySelector('#hud-p1-rounds')!;
    this.p2RoundsEl = this.root.querySelector('#hud-p2-rounds')!;
    this.timerBox = this.root.querySelector('#hud-timer')!;
    this.roundLabel = this.root.querySelector('#hud-round-label')!;
    this.p1ComboBox = this.root.querySelector('#hud-p1-combo')!;
    this.p2ComboBox = this.root.querySelector('#hud-p2-combo')!;
    this.p1CalloutEl = this.root.querySelector('#hud-p1-callout')!;
    this.p2CalloutEl = this.root.querySelector('#hud-p2-callout')!;
    this.p1ExSegs = Array.from(this.root.querySelectorAll('#hud-p1-ex .ex-seg'));
    this.p2ExSegs = Array.from(this.root.querySelectorAll('#hud-p2-ex .ex-seg'));
    this.p1RageBadge = this.root.querySelector('#hud-p1-rage')!;
    this.p2RageBadge = this.root.querySelector('#hud-p2-rage')!;
    this.centerBanner = this.root.querySelector('#hud-center-banner')!;
    this.controlsHint = this.root.querySelector('#hud-controls-hint')!;
    this.touchToggleBtn = this.root.querySelector('#btn-hud-touch')!;

    this.root.querySelector('#btn-hud-pause')?.addEventListener('click', onPauseClick);
    this.touchToggleBtn.addEventListener('click', () => {
      if (!onToggleTouchClick) return;
      const active = onToggleTouchClick();
      this.setTouchToggleActive(active);
    });
  }

  setTouchToggleActive(active: boolean): void {
    this.touchToggleBtn.classList.toggle('active', active);
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  resetBanners(): void {
    this.p1Callout = null;
    this.p2Callout = null;
    this.bannerText = '';
    this.bannerTtlMs = 0;
    this.centerBanner.className = 'center-banner hidden';
  }

  processEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'ROUND_START':
          this.showBanner(ev.isFinalRound ? 'FINAL ROUND' : `ROUND ${ev.round}`, false, 1000);
          break;
        case 'FIGHT':
          this.showBanner('FIGHT!', false, 700);
          break;
        case 'HIT':
          this.pulse(ev.defenderId === 1 ? this.p1PortraitEl : this.p2PortraitEl, 'hit');
          try { navigator.vibrate?.(ev.heavy ? 28 : 12); } catch { /* noop */ }
          break;
        case 'COUNTER_HIT':
          this.pulse(this.flashEl, 'on');
          this.setCallout(ev.attackerId, 'COUNTER HIT', true);
          try { navigator.vibrate?.(45); } catch { /* noop */ }
          break;
        case 'PARRY':
          this.pulse(this.flashEl, 'on');
          this.setCallout(ev.defenderId, 'PARRY!', true);
          try { navigator.vibrate?.([20, 15, 25]); } catch { /* noop */ }
          break;
        case 'COMBO_BREAKER':
          this.pulse(this.speedEl, 'on');
          this.pulse(this.flashEl, 'on');
          this.setCallout(ev.defenderId, 'COMBO BREAKER!', true);
          try { navigator.vibrate?.([35, 20, 50]); } catch { /* noop */ }
          break;
        case 'STAGE_BREAK':
          this.pulse(this.speedEl, 'on');
          this.pulse(this.flashEl, 'on');
          this.showBanner('STAGE BREAK!', true, 1050);
          try { navigator.vibrate?.([50, 25, 65]); } catch { /* noop */ }
          break;
        case 'PUNISH':
          this.setCallout(ev.attackerId, 'PUNISH', false);
          break;
        case 'REVERSAL':
          this.setCallout(ev.attackerId, 'REVERSAL', false);
          break;
        case 'FIRST_ATTACK':
          this.setCallout(ev.attackerId, 'FIRST ATTACK', false);
          break;
        case 'FINISHER_IMPACT':
          this.pulse(this.flashEl, 'on');
          try { navigator.vibrate?.([80, 40, 120]); } catch { /* noop */ }
          break;
        case 'WALL_SPLAT':
          this.pulse(this.flashEl, 'on');
          this.setCallout(ev.defenderId === 1 ? 2 : 1, 'WALL SPLAT!', true);
          try { navigator.vibrate?.(35); } catch { /* noop */ }
          break;
        case 'THROW_CONNECT':
          this.setCallout(ev.attackerId, 'GRAB!', false);
          try { navigator.vibrate?.(18); } catch { /* noop */ }
          break;
        case 'THROW_EXECUTE':
          this.pulse(this.speedEl, 'on');
          this.pulse(this.flashEl, 'on');
          this.setCallout(ev.attackerId, ev.moveName.toUpperCase(), true);
          try { navigator.vibrate?.([35, 20, 55]); } catch { /* noop */ }
          break;
        case 'THROW_TECH':
          this.setCallout(1, 'THROW TECH', false);
          break;
        case 'SUPER_FREEZE':
          this.pulse(this.speedEl, 'on');
          this.pulse(this.flashEl, 'on');
          this.showBanner(ev.moveName, false, 900);
          break;
        case 'FINISHER_PROMPT':
          this.showBanner('FINISH HIM! [O / F+O / D+O]', true, 4000);
          break;
        case 'KO':
          if (ev.doubleKo) this.showBanner('DOUBLE K.O.!', false, 1900);
          else if (ev.perfect) this.showBanner('PERFECT! K.O.!', false, 1900);
          else this.showBanner('K.O.!', false, 1900);
          break;
        case 'TIME_OVER':
          this.showBanner('TIME OVER', false, 1900);
          break;
      }
    }
  }

  private showBanner(text: string, finisher: boolean, ttlMs: number): void {
    this.bannerText = text;
    this.bannerTtlMs = ttlMs;
    this.bannerClass = finisher ? 'center-banner finisher' : 'center-banner';
  }

  setAppearances(a1: FighterAppearance | null, a2: FighterAppearance | null): void {
    this.appearances = [a1, a2];
    this.portraitKeys = ['', ''];
  }

  private pulse(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  private setCallout(playerId: 1 | 2, text: string, isCounter: boolean): void {
    const callout: CalloutState = { text, isCounter, ttlMs: 1100 };
    if (playerId === 1) this.p1Callout = callout;
    else this.p2Callout = callout;
  }

  update(snapshot: MatchSnapshot, mode: GameMode, dtMs: number): void {
    const c1 = getCharacterDef(snapshot.p1.characterId);
    const c2 = getCharacterDef(snapshot.p2.characterId);

    const [a1, a2] = this.appearances;
    this.p1NameEl.textContent = a1?.displayName ?? c1.name;
    this.p2NameEl.textContent = a2?.displayName ?? c2.name;
    const k1 = `${snapshot.p1.characterId}|${a1?.faceDataUrl?.length ?? 0}`;
    const k2 = `${snapshot.p2.characterId}|${a2?.faceDataUrl?.length ?? 0}`;
    if (k1 !== this.portraitKeys[0]) {
      this.portraitKeys[0] = k1;
      this.p1PortraitEl.src = a1?.faceDataUrl ?? createDefaultAnimePortrait(snapshot.p1.characterId);
    }
    if (k2 !== this.portraitKeys[1]) {
      this.portraitKeys[1] = k2;
      this.p2PortraitEl.src = a2?.faceDataUrl ?? createDefaultAnimePortrait(snapshot.p2.characterId);
    }
    this.p1ArchEl.textContent = 'P1';
    this.p2ArchEl.textContent = mode === 'VS_AI' ? 'CPU' : mode === 'TRAINING' ? 'DUMMY' : 'P2';

    const p1Pct = `${Math.max(0, (snapshot.p1.hp / MAX_HP) * 100)}%`;
    const p1DelayPct = `${Math.max(0, (snapshot.p1.delayedHp / MAX_HP) * 100)}%`;
    this.p1HpFill.style.width = p1Pct;
    this.p1HpDelayed.style.width = p1DelayPct;
    this.p1HpText.textContent = String(snapshot.p1.hp);

    const p2Pct = `${Math.max(0, (snapshot.p2.hp / MAX_HP) * 100)}%`;
    const p2DelayPct = `${Math.max(0, (snapshot.p2.delayedHp / MAX_HP) * 100)}%`;
    this.p2HpFill.style.width = p2Pct;
    this.p2HpDelayed.style.width = p2DelayPct;
    this.p2HpText.textContent = String(snapshot.p2.hp);

    this.renderRoundPips(this.p1RoundsEl, snapshot.p1.roundsWon, snapshot.training.enabled);
    this.renderRoundPips(this.p2RoundsEl, snapshot.p2.roundsWon, snapshot.training.enabled);

    if (snapshot.training.enabled) {
      this.roundLabel.textContent = 'TRAINING';
      this.timerBox.textContent = '∞';
      this.timerBox.classList.remove('low');
      this.controlsHint.textContent =
        'F1: Hitboxy · F2: Reset pozycji · Esc: Pauza / Movelist';
    } else {
      this.roundLabel.textContent = `ROUND ${snapshot.round}`;
      this.timerBox.textContent = String(snapshot.timerSeconds).padStart(2, '0');
      this.timerBox.classList.toggle('low', snapshot.timerSeconds <= 15);
      this.controlsHint.textContent =
        'P1: A/D Ruch · W Skok · S Kuc · Q/E Sidestep · U/I/J/K Ciosy · L Rzut · O EX/Rage';
    }

    // Attacker combo counters: P1 combo counter is shown when P2 has comboCount >= 2
    this.renderCombo(this.p1ComboBox, snapshot.p2.comboCount, snapshot.p2.comboDamage);
    this.renderCombo(this.p2ComboBox, snapshot.p1.comboCount, snapshot.p1.comboDamage);

    this.renderExSegments(this.p1ExSegs, snapshot.p1.exMeter);
    this.renderExSegments(this.p2ExSegs, snapshot.p2.exMeter);
    this.p1RageBadge.classList.toggle('hidden', !snapshot.p1.rageActive);
    this.p2RageBadge.classList.toggle('hidden', !snapshot.p2.rageActive);

    this.p1Callout = this.tickCallout(this.p1Callout, this.p1CalloutEl, dtMs);
    this.p2Callout = this.tickCallout(this.p2Callout, this.p2CalloutEl, dtMs);

    if (this.bannerTtlMs > 0) {
      this.bannerTtlMs -= dtMs;
      this.centerBanner.textContent = this.bannerText;
      this.centerBanner.className = this.bannerClass;
      if (this.bannerTtlMs <= 0) {
        this.centerBanner.className = 'center-banner hidden';
      }
    }
  }

  private renderRoundPips(el: HTMLElement, won: number, isTraining: boolean): void {
    if (isTraining) {
      el.innerHTML = '';
      return;
    }
    let html = '';
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      html += `<span class="round-pip ${i < won ? 'won' : ''}"></span>`;
    }
    el.innerHTML = html;
  }

  private renderCombo(el: HTMLElement, hits: number, dmg: number): void {
    if (hits < 2) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML = `<div class="combo-hits">${hits} HITS</div><div class="combo-dmg">${dmg}% DMG</div>`;
  }

  private renderExSegments(segs: HTMLElement[], meter: number): void {
    for (let i = 0; i < 3; i++) {
      const segFill = segs[i].firstElementChild as HTMLElement;
      const fillAmt = Math.max(0, Math.min(100, meter - i * 100));
      segFill.style.width = `${fillAmt}%`;
      segs[i].classList.toggle('full', fillAmt >= 100);
    }
  }

  private tickCallout(
    state: CalloutState | null,
    el: HTMLElement,
    dtMs: number
  ): CalloutState | null {
    if (!state) {
      el.innerHTML = '';
      return null;
    }
    state.ttlMs -= dtMs;
    if (state.ttlMs <= 0) {
      el.innerHTML = '';
      return null;
    }
    el.innerHTML = `<span class="tactical-tag ${state.isCounter ? 'counter' : ''}">${state.text}</span>`;
    return state;
  }
}
