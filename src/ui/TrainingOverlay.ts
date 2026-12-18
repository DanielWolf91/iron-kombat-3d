import type { AutoBlockMode, MatchSnapshot, TrainingConfig } from '../engine/types.ts';

export class TrainingOverlay {
  readonly root: HTMLDivElement;

  private historyListEl: HTMLElement;
  private hitboxBtn: HTMLButtonElement;
  private autoHealBtn: HTMLButtonElement;
  private autoBlockSelect: HTMLSelectElement;
  private fdNameEl: HTMLElement;
  private fdAdvEl: HTMLElement;
  private fdTimelineEl: HTMLElement;
  private fdMetricsEl: HTMLElement;

  constructor(private onUpdateConfig: (patch: Partial<TrainingConfig>) => void) {
    this.root = document.createElement('div');
    this.root.className = 'training-overlay hidden';
    this.root.id = 'training-overlay';

    this.root.innerHTML = `
      <aside class="input-history-panel" id="training-input-history">
        <div class="panel-mini-title">INPUT HISTORY (P1)</div>
        <div class="input-history-list" id="training-history-list"></div>
      </aside>

      <aside class="training-controls-panel interactive">
        <div class="panel-mini-title">TRAINING LAB</div>
        <button type="button" class="training-btn" id="btn-toggle-hitboxes">
          <span>Hitbox Viewer [F1]</span>
          <span id="lbl-hitbox-state">OFF</span>
        </button>
        <button type="button" class="training-btn" id="btn-training-reset">
          <span>Reset Pozycji [F2]</span>
          <span>↺</span>
        </button>
        <label class="training-field">
          <span>Auto-Blok Manekina</span>
          <select class="training-select" id="select-auto-block">
            <option value="NEVER">Brak (Never)</option>
            <option value="ALWAYS">Zawsze (Always)</option>
            <option value="AFTER_FIRST_HIT">Po 1. trafieniu</option>
          </select>
        </label>
        <button type="button" class="training-btn active" id="btn-toggle-auto-heal">
          <span>Regeneracja HP</span>
          <span id="lbl-auto-heal">ON</span>
        </button>
      </aside>

      <section class="framedata-bar-panel" id="training-framedata-bar">
        <div class="framedata-header">
          <span id="fd-move-name">Ostatni cios: —</span>
          <span class="framedata-adv" id="fd-advantage">0F</span>
        </div>
        <div class="framedata-timeline" id="fd-timeline"></div>
        <div class="framedata-metrics" id="fd-metrics">
          <span>Startup: —</span>
          <span>Active: —</span>
          <span>Recovery: —</span>
          <span>Phase: IDLE</span>
        </div>
      </section>
    `;

    this.historyListEl = this.root.querySelector('#training-history-list')!;
    this.hitboxBtn = this.root.querySelector('#btn-toggle-hitboxes')!;
    this.autoHealBtn = this.root.querySelector('#btn-toggle-auto-heal')!;
    this.autoBlockSelect = this.root.querySelector('#select-auto-block')!;
    this.fdNameEl = this.root.querySelector('#fd-move-name')!;
    this.fdAdvEl = this.root.querySelector('#fd-advantage')!;
    this.fdTimelineEl = this.root.querySelector('#fd-timeline')!;
    this.fdMetricsEl = this.root.querySelector('#fd-metrics')!;

    this.hitboxBtn.addEventListener('click', () => {
      const next = this.hitboxBtn.dataset.active !== 'true';
      this.onUpdateConfig({ showHitboxes: next });
    });

    this.root.querySelector('#btn-training-reset')?.addEventListener('click', () => {
      this.onUpdateConfig({ resetRequested: true });
    });

    this.autoBlockSelect.addEventListener('change', () => {
      this.onUpdateConfig({ autoBlock: this.autoBlockSelect.value as AutoBlockMode });
    });

    this.autoHealBtn.addEventListener('click', () => {
      const next = this.autoHealBtn.dataset.active !== 'true';
      this.onUpdateConfig({ autoHeal: next });
    });
  }

  update(snapshot: MatchSnapshot): void {
    const visible = snapshot.training.enabled;
    this.root.classList.toggle('hidden', !visible);
    if (!visible) return;

    // Sync controls state
    this.hitboxBtn.dataset.active = String(snapshot.training.showHitboxes);
    this.hitboxBtn.classList.toggle('active', snapshot.training.showHitboxes);
    const hitboxLabel = this.hitboxBtn.querySelector('#lbl-hitbox-state');
    if (hitboxLabel) hitboxLabel.textContent = snapshot.training.showHitboxes ? 'ON' : 'OFF';

    this.autoHealBtn.dataset.active = String(snapshot.training.autoHeal);
    this.autoHealBtn.classList.toggle('active', snapshot.training.autoHeal);
    const healLabel = this.autoHealBtn.querySelector('#lbl-auto-heal');
    if (healLabel) healLabel.textContent = snapshot.training.autoHeal ? 'ON' : 'OFF';

    if (this.autoBlockSelect.value !== snapshot.training.autoBlock) {
      this.autoBlockSelect.value = snapshot.training.autoBlock;
    }

    // Input history rows
    const rows = snapshot.p1.inputHistory.slice(0, 12);
    this.historyListEl.innerHTML =
      rows.length === 0
        ? '<div class="input-row"><span class="input-hold">Czekam na ruch...</span></div>'
        : rows
            .map(
              (entry) => `
          <div class="input-row">
            <span class="input-row-left">
              <span class="input-dir">${entry.dir}</span>
              <span class="input-btns">${entry.buttons.join('+') || '·'}</span>
            </span>
            <span class="input-hold">${entry.holdFrames}f</span>
          </div>`
            )
            .join('');

    // Live Frame Data Bar
    const t = snapshot.telemetry;
    this.fdNameEl.textContent = `P${t.attackerId}: ${t.lastMoveName}`;
    const advPrefix = t.advantage > 0 ? '+' : '';
    this.fdAdvEl.textContent = `${advPrefix}${t.advantage}F`;
    this.fdAdvEl.className = `framedata-adv ${t.advantage > 0 ? 'plus' : t.advantage < 0 ? 'minus' : ''}`;

    const total = Math.max(1, t.startup + t.active + t.recovery);
    const sPct = (t.startup / total) * 100;
    const aPct = (t.active / total) * 100;
    const rPct = (t.recovery / total) * 100;
    this.fdTimelineEl.innerHTML =
      t.totalFrames > 0
        ? `<div class="fd-phase-startup" style="width:${sPct}%"></div><div class="fd-phase-active" style="width:${aPct}%"></div><div class="fd-phase-recovery" style="width:${rPct}%"></div>`
        : '';

    this.fdMetricsEl.innerHTML = `
      <span>Startup: ${t.startup}f</span>
      <span>Active: ${t.active}f</span>
      <span>Recovery: ${t.recovery}f</span>
      <span>Faza: ${t.phase}</span>
    `;
  }
}
