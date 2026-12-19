import { markTrialCompleted } from '../data/tournament.ts';
import type { CharacterId, ComboRouteDef, MatchSnapshot } from '../engine/types.ts';

export class ComboTrialHud {
  readonly root: HTMLDivElement;
  private active = false;
  private charId: CharacterId = 'kaze';
  private route: ComboRouteDef | null = null;
  private requiredHits = 2;
  private completed = false;
  private onComplete?: () => void;

  constructor(onExit: () => void, onComplete?: () => void) {
    this.onComplete = onComplete;
    this.root = document.createElement('div');
    this.root.className = 'combo-trial-hud hidden';
    this.root.style.cssText =
      'position:fixed;left:50%;top:86px;transform:translateX(-50%);z-index:26;pointer-events:auto;' +
      'background:rgba(20,28,50,0.92);border:1.5px solid #2fb3f7;border-radius:10px;padding:10px 16px;' +
      'color:#f1f5f9;min-width:260px;max-width:92vw;text-align:center;box-shadow:0 8px 28px rgba(0,0,0,0.45);';

    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.id === 'btn-exit-trial') onExit();
    });
  }

  start(charId: CharacterId, route: ComboRouteDef): void {
    this.active = true;
    this.charId = charId;
    this.route = route;
    this.completed = false;
    const m = route.hits.match(/(\d+)/);
    this.requiredHits = m ? Number(m[1]) : 2;
    this.root.classList.remove('hidden');
    this.render(0);
  }

  stop(): void {
    this.active = false;
    this.route = null;
    this.root.classList.add('hidden');
  }

  isActive(): boolean {
    return this.active;
  }

  update(snap: MatchSnapshot): void {
    if (!this.active || !this.route) return;
    const curHits = snap.p2.comboCount;
    if (curHits >= this.requiredHits && !this.completed) {
      this.completed = true;
      markTrialCompleted(this.charId, this.route.name);
      this.onComplete?.();
    }
    this.render(curHits);
  }

  private render(curHits: number): void {
    if (!this.route) return;
    const status = this.completed
      ? '<span style="color:#22d99c;font-weight:800;">★ UKOŃCZONO!</span>'
      : `<span style="color:#eca114;font-weight:700;">TRAFIEŃ: ${curHits} / ${this.requiredHits}</span>`;
    this.root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:4px;">
        <strong style="font-size:12px;letter-spacing:0.06em;">TRIAL: ${this.route.name}</strong>
        <button type="button" id="btn-exit-trial" style="background:transparent;border:1px solid #475569;color:#e2e8f0;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">ZAMKNIJ</button>
      </div>
      <div style="font-size:16px;font-weight:800;color:#2fb3f7;margin:2px 0;"><code>${this.route.input}</code></div>
      <div style="font-size:11px;opacity:0.85;margin-bottom:4px;">${this.route.note}</div>
      <div style="font-size:12px;">${status}</div>
    `;
  }
}
