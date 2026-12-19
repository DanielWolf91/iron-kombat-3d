import { CHARACTER_LIST, getCharacterDef } from '../data/characters/index.ts';
import { loadCustomFighters } from '../data/customRoster.ts';
import {
  buildArcadeLadder,
  createTournamentBracket,
  loadArcadeBestMs,
  loadCompletedTrials
} from '../data/tournament.ts';
import type { ArcadeLadderState, TournamentPlayer, TournamentState } from '../data/tournament.ts';
import { CATALOG_CATEGORIES, MOVES_100 } from '../data/moves100.ts';
import type { CatalogCategory } from '../data/moves100.ts';
import type { CharacterId, ComboRouteDef } from '../engine/types.ts';
import type { P2PManager, P2PStatus } from '../net/P2PManager.ts';

export type ModesTab = 'ARCADE' | 'TRIALS' | 'CATALOG' | 'TOURNAMENT' | 'ONLINE';

export interface ModesModalCallbacks {
  onStartArcade: (ladder: ArcadeLadderState) => void;
  onStartTrial: (charId: CharacterId, route: ComboRouteDef) => void;
  onStartTournamentMatch: (state: TournamentState) => void;
  onStartOnlineMatch: (role: 'HOST' | 'GUEST') => void;
  onPreviewAnim: (animId: string) => void;
}

export class ModesModal {
  readonly root: HTMLDivElement;
  private tab: ModesTab = 'ARCADE';
  private arcadeChar: CharacterId = 'kaze';
  private trialChar: CharacterId = 'kaze';
  private catalogFilter: CatalogCategory | 'ALL' = 'ALL';
  private catalogQuery = '';
  private tournamentSize: 4 | 8 | 16 = 4;
  private tournamentNames = 'Kamil\nAnia\nTomek\nKasia';
  private tournamentState: TournamentState | null = null;
  private p2p: P2PManager;
  private callbacks: ModesModalCallbacks;
  private hostCode = '';
  private answerCode = '';
  private p2pMessage = '';
  private p2pStatus: P2PStatus = 'DISCONNECTED';

  constructor(p2p: P2PManager, callbacks: ModesModalCallbacks) {
    this.p2p = p2p;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'modal-overlay hidden';
    this.root.id = 'modes-modal';
  }

  setP2PStatus(s: P2PStatus, detail?: string): void {
    this.p2pStatus = s;
    if (detail) this.p2pMessage = detail;
    if (!this.root.classList.contains('hidden') && this.tab === 'ONLINE') {
      this.render();
    }
  }

  open(tab: ModesTab = 'ARCADE'): void {
    this.tab = tab;
    this.root.classList.remove('hidden');
    this.render();
  }

  openTournamentBracket(state: TournamentState): void {
    this.tournamentState = state;
    this.tab = 'TOURNAMENT';
    this.root.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  private render(): void {
    let body = '';
    if (this.tab === 'ARCADE') {
      const best = loadArcadeBestMs();
      body = `
        <div class="panel-mini-title">ARCADE LADDER (4 WALKI + BOSS)</div>
        <p style="font-size:12px;opacity:0.85;margin:4px 0 12px;">
          Pokonaj kolejnych wojowników w trybie BO3 przez wszystkie 4 areny (Sky Tournament → Sello Office NX → Cyber Overdrive → Crimson Sanctum).
          ${best ? `<br/><strong style="color:#eca114;">Rekord ukończenia: ${(best / 1000).toFixed(1)}s</strong>` : ''}
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          ${CHARACTER_LIST.map((c) => `
            <button type="button" class="tab-btn ${this.arcadeChar === c.id ? 'active' : ''}" data-arcade-char="${c.id}">
              ${c.name} <small style="opacity:0.7;">(${c.archetype.split(' ')[0]})</small>
            </button>`).join('')}
        </div>
        <button type="button" class="action-btn primary" id="btn-launch-arcade" style="width:100%;">
          <span>ROZPOCZNIJ DRABINKĘ</span>
          <span class="btn-sub">4 ETAPY · BO3</span>
        </button>
      `;
    } else if (this.tab === 'TRIALS') {
      const done = loadCompletedTrials();
      const def = getCharacterDef(this.trialChar);
      const routes = def.comboRoutes ?? [];
      body = `
        <div class="panel-mini-title">COMBO TRIALS — WYZWANIA</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px;">
          ${CHARACTER_LIST.map((c) => `
            <button type="button" class="tab-btn ${this.trialChar === c.id ? 'active' : ''}" data-trial-char="${c.id}">${c.name}</button>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
          ${routes.map((r, idx) => {
            const ok = !!done[`${this.trialChar}::${r.name}`];
            return `
              <div style="background:rgba(39,50,82,0.6);border:1px solid ${ok ? '#22d99c' : 'rgba(47,179,247,0.35)'};border-radius:8px;padding:10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="font-size:12px;">${ok ? '★ ' : ''}${r.name}</strong>
                  <span style="font-size:10px;color:#eca114;">${r.difficulty}</span>
                </div>
                <div style="margin:4px 0;"><code style="color:#2fb3f7;font-weight:700;">${r.input}</code></div>
                <div style="font-size:11px;opacity:0.8;margin-bottom:8px;">${r.note}</div>
                <button type="button" class="btn-small" data-start-trial="${idx}" style="width:100%;">ĆWICZ (${r.hits})</button>
              </div>`;
          }).join('')}
        </div>
      `;
    } else if (this.tab === 'CATALOG') {
      const q = this.catalogQuery.trim().toLowerCase();
      const filtered = MOVES_100.filter((m) => {
        if (this.catalogFilter !== 'ALL' && m.category !== this.catalogFilter) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.input.toLowerCase().includes(q) ||
          m.tags.some((t) => t.toLowerCase().includes(q)) ||
          m.animationId.includes(q)
        );
      });
      body = `
        <div class="panel-mini-title">BAZA ${MOVES_100.length} CIOSÓW & ${MOVES_100.length} ANIMACJI 3D (${filtered.length} widocznych)</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center;">
          <input type="text" id="input-catalog-search" placeholder="Szukaj (np. kick, spin, air, anim_042)..." value="${this.catalogQuery.replace(/"/g, '&quot;')}" style="flex:1;min-width:180px;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:6px 8px;font-size:12px;" />
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;">
          <button type="button" class="tab-btn ${this.catalogFilter === 'ALL' ? 'active' : ''}" data-cat-filter="ALL" style="font-size:10px;padding:4px 8px;">ALL (100)</button>
          ${CATALOG_CATEGORIES.map((c) => `
            <button type="button" class="tab-btn ${this.catalogFilter === c ? 'active' : ''}" data-cat-filter="${c}" style="font-size:10px;padding:4px 8px;">${c}</button>`).join('')}
        </div>
        <div style="max-height:300px;overflow:auto;display:grid;gap:6px;">
          ${filtered.map((m) => `
            <div style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;background:rgba(30,41,59,0.65);border:1px solid rgba(47,179,247,0.28);border-radius:8px;padding:7px 10px;font-size:11px;">
              <div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  <strong style="color:#f8fafc;">#${String(m.index).padStart(3, '0')} ${m.name}</strong>
                  <code style="color:#eca114;">${m.input}</code>
                  <span style="color:#2fb3f7;font-size:10px;">${m.category}</span>
                  <span style="opacity:0.65;font-size:10px;">${m.animationId}</span>
                </div>
                <div style="opacity:0.82;margin-top:2px;">
                  ${m.height} · DMG ${m.damage} · ${m.startup}/${m.active}/${m.recovery}f · OnHit ${m.onHit > 0 ? `+${m.onHit}` : m.onHit} · OnBlk ${m.onBlock > 0 ? `+${m.onBlock}` : m.onBlock}
                </div>
                <div style="opacity:0.7;font-size:10px;">${m.description}</div>
              </div>
              <button type="button" class="btn-small" data-preview-anim="${m.animationId}" style="white-space:nowrap;">PODGLĄD 3D</button>
            </div>`).join('')}
        </div>
      `;
    } else if (this.tab === 'TOURNAMENT') {
      if (this.tournamentState) {
        const st = this.tournamentState;
        const nextMatch = st.matches[st.currentMatchIdx];
        body = `
          <div class="panel-mini-title">TURNIEJ FIRMOWY (${st.size} GRACZY)</div>
          ${st.champion ? `<div style="padding:12px;border:2px solid #eca114;border-radius:10px;background:rgba(236,161,20,0.14);text-align:center;margin:10px 0;">
            <strong style="font-size:18px;color:#eca114;">🏆 MISTRZ FIRMY: ${st.champion.name} (${st.champion.charId.toUpperCase()})</strong>
          </div>` : ''}
          <div style="display:grid;gap:6px;margin:10px 0;max-height:240px;overflow:auto;">
            ${st.matches.map((m, i) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:6px;background:${i === st.currentMatchIdx ? 'rgba(47,179,247,0.22)' : 'rgba(30,41,59,0.55)'};border:1px solid ${i === st.currentMatchIdx ? '#2fb3f7' : 'transparent'};font-size:12px;">
                <span>R${m.round} · #${m.index + 1}</span>
                <strong>${m.p1?.name ?? 'TBD'} vs ${m.p2?.name ?? 'TBD'}</strong>
                <span style="color:#22d99c;">${m.winner ? `✔ ${m.winner.name}` : i === st.currentMatchIdx ? 'NASTĘPNY' : '—'}</span>
              </div>`).join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${nextMatch ? `<button type="button" class="action-btn primary" id="btn-play-bracket-match" style="flex:1;"><span>GRAJ: ${nextMatch.p1?.name} vs ${nextMatch.p2?.name}</span></button>` : ''}
            <button type="button" class="btn-small" id="btn-reset-bracket">NOWY TURNIEJ</button>
          </div>
        `;
      } else {
        const customs = loadCustomFighters();
        body = `
          <div class="panel-mini-title">NOWY TURNIEJ FIRMOWY (LOKALNA DRABINKA)</div>
          <div style="display:flex;gap:8px;margin:8px 0;">
            ${([4, 8, 16] as const).map((sz) => `
              <button type="button" class="tab-btn ${this.tournamentSize === sz ? 'active' : ''}" data-t-size="${sz}">${sz} OSÓB</button>`).join('')}
            ${customs.length > 0 ? `<button type="button" class="btn-small" id="btn-import-face-names">IMPORT Z FACE STUDIO (${customs.length})</button>` : ''}
          </div>
          <label style="display:block;font-size:11px;opacity:0.8;margin-bottom:4px;">Imiona graczy (po jednym w linii; puste miejsca uzupełni CPU):</label>
          <textarea id="textarea-t-names" rows="5" style="width:100%;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;font-family:inherit;margin-bottom:10px;">${this.tournamentNames}</textarea>
          <button type="button" class="action-btn primary" id="btn-create-bracket" style="width:100%;">
            <span>LOSUJ DRABINKĘ I START</span>
            <span class="btn-sub">LOCAL 2P / HOT-SEAT</span>
          </button>
        `;
      }
    } else {
      body = `
        <div class="panel-mini-title">ONLINE P2P (WebRTC — BEZ SERWERA)</div>
        <p style="font-size:12px;opacity:0.85;margin:4px 0 10px;">
          Status: <strong style="color:${this.p2pStatus === 'CONNECTED' ? '#22d99c' : '#eca114'};">${this.p2pStatus}</strong> ${this.p2pMessage ? `· ${this.p2pMessage}` : ''}
        </p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
          <div style="background:rgba(30,41,59,0.65);border:1px solid #334155;border-radius:8px;padding:10px;">
            <strong style="font-size:12px;">1. HOST (UTWÓRZ POKÓJ)</strong>
            <button type="button" class="btn-small" id="btn-p2p-host" style="width:100%;margin:6px 0;">GENERUJ KOD ZAPROSZENIA</button>
            <textarea readonly id="p2p-host-offer" rows="2" placeholder="Tutaj pojawi się kod..." style="width:100%;background:#0f172a;color:#2fb3f7;border:1px solid #334155;border-radius:6px;padding:4px;font-size:10px;">${this.hostCode}</textarea>
            <input type="text" id="p2p-host-accept-input" placeholder="Wklej kod odpowiedzi gościa..." style="width:100%;margin:6px 0;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:6px;font-size:11px;" />
            <button type="button" class="btn-small" id="btn-p2p-accept" style="width:100%;">POŁĄCZ Z GOŚCIEM</button>
          </div>
          <div style="background:rgba(30,41,59,0.65);border:1px solid #334155;border-radius:8px;padding:10px;">
            <strong style="font-size:12px;">2. GUEST (DOŁĄCZ)</strong>
            <input type="text" id="p2p-guest-offer-input" placeholder="Wklej kod zaproszenia hosta..." style="width:100%;margin:6px 0;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:6px;font-size:11px;" />
            <button type="button" class="btn-small" id="btn-p2p-join" style="width:100%;margin-bottom:6px;">GENERUJ KOD ODPOWIEDZI</button>
            <textarea readonly id="p2p-guest-answer" rows="2" placeholder="Odeślij ten kod do hosta..." style="width:100%;background:#0f172a;color:#22d99c;border:1px solid #334155;border-radius:6px;padding:4px;font-size:10px;">${this.answerCode}</textarea>
          </div>
        </div>
        ${this.p2pStatus === 'CONNECTED' ? `<button type="button" class="action-btn primary" id="btn-p2p-start" style="width:100%;margin-top:10px;"><span>START WALKI P2P!</span></button>` : ''}
      `;
    }

    this.root.innerHTML = `
      <div class="modal-card" style="max-width:820px;width:94vw;">
        <div class="panel-header-row">
          <h2 class="panel-title">TRYBY & SPOŁECZNOŚĆ</h2>
          <div class="modal-tabs" style="flex-wrap:wrap;">
            <button type="button" class="tab-btn ${this.tab === 'ARCADE' ? 'active' : ''}" data-mtab="ARCADE">ARCADE</button>
            <button type="button" class="tab-btn ${this.tab === 'TRIALS' ? 'active' : ''}" data-mtab="TRIALS">TRIALS</button>
            <button type="button" class="tab-btn ${this.tab === 'CATALOG' ? 'active' : ''}" data-mtab="CATALOG">100 CIOSÓW</button>
            <button type="button" class="tab-btn ${this.tab === 'TOURNAMENT' ? 'active' : ''}" data-mtab="TOURNAMENT">TURNIEJ</button>
            <button type="button" class="tab-btn ${this.tab === 'ONLINE' ? 'active' : ''}" data-mtab="ONLINE">ONLINE P2P</button>
          </div>
        </div>
        <div class="modal-scroll-body">${body}</div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px;">
          <button type="button" class="btn-small" id="btn-close-modes">ZAMKNIJ</button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelector('#btn-close-modes')?.addEventListener('click', () => this.close());
    this.root.querySelectorAll<HTMLElement>('[data-mtab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.tab = el.dataset.mtab as ModesTab;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-arcade-char]').forEach((el) => {
      el.addEventListener('click', () => {
        this.arcadeChar = el.dataset.arcadeChar as CharacterId;
        this.render();
      });
    });
    this.root.querySelector('#btn-launch-arcade')?.addEventListener('click', () => {
      const ladder = buildArcadeLadder(this.arcadeChar);
      this.close();
      this.callbacks.onStartArcade(ladder);
    });

    this.root.querySelectorAll<HTMLElement>('[data-trial-char]').forEach((el) => {
      el.addEventListener('click', () => {
        this.trialChar = el.dataset.trialChar as CharacterId;
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLElement>('[data-start-trial]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.startTrial);
        const route = getCharacterDef(this.trialChar).comboRoutes?.[idx];
        if (!route) return;
        this.close();
        this.callbacks.onStartTrial(this.trialChar, route);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-cat-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        this.catalogFilter = el.dataset.catFilter as CatalogCategory | 'ALL';
        this.render();
      });
    });
    const searchEl = this.root.querySelector<HTMLInputElement>('#input-catalog-search');
    searchEl?.addEventListener('input', () => {
      this.catalogQuery = searchEl.value;
      const pos = searchEl.selectionStart ?? this.catalogQuery.length;
      this.render();
      const refocused = this.root.querySelector<HTMLInputElement>('#input-catalog-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(pos, pos);
      }
    });
    this.root.querySelectorAll<HTMLElement>('[data-preview-anim]').forEach((el) => {
      el.addEventListener('click', () => {
        const animId = el.dataset.previewAnim;
        if (animId) this.callbacks.onPreviewAnim(animId);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-t-size]').forEach((el) => {
      el.addEventListener('click', () => {
        this.tournamentSize = Number(el.dataset.tSize) as 4 | 8 | 16;
        this.render();
      });
    });
    this.root.querySelector('#btn-import-face-names')?.addEventListener('click', () => {
      const customs = loadCustomFighters();
      this.tournamentNames = customs.map((f) => f.displayName).join('\n');
      this.render();
    });
    const ta = this.root.querySelector<HTMLTextAreaElement>('#textarea-t-names');
    ta?.addEventListener('input', () => { this.tournamentNames = ta.value; });

    this.root.querySelector('#btn-create-bracket')?.addEventListener('click', () => {
      const lines = this.tournamentNames.split('\n').map((s) => s.trim()).filter(Boolean);
      const customs = loadCustomFighters();
      const chars: CharacterId[] = ['kaze', 'vex', 'marcus', 'nova'];
      const players: TournamentPlayer[] = lines.map((name, i) => {
        const cf = customs.find((c) => c.displayName.toUpperCase() === name.toUpperCase());
        return {
          id: `p_${i}_${Date.now()}`,
          name,
          charId: cf ? cf.baseCharacterId : chars[i % chars.length]
        };
      });
      this.tournamentState = createTournamentBracket(players, this.tournamentSize);
      this.render();
    });
    this.root.querySelector('#btn-reset-bracket')?.addEventListener('click', () => {
      this.tournamentState = null;
      this.render();
    });
    this.root.querySelector('#btn-play-bracket-match')?.addEventListener('click', () => {
      if (!this.tournamentState) return;
      this.close();
      this.callbacks.onStartTournamentMatch(this.tournamentState);
    });

    this.root.querySelector('#btn-p2p-host')?.addEventListener('click', async () => {
      try {
        this.hostCode = await this.p2p.createHostOffer();
        try { await navigator.clipboard?.writeText(this.hostCode); this.p2pMessage = 'Kod skopiowany do schowka!'; } catch { /* noop */ }
        this.render();
      } catch (e) {
        this.p2pMessage = String(e);
        this.render();
      }
    });
    this.root.querySelector('#btn-p2p-accept')?.addEventListener('click', async () => {
      const val = this.root.querySelector<HTMLInputElement>('#p2p-host-accept-input')?.value ?? '';
      try {
        await this.p2p.acceptGuestAnswer(val);
        this.p2pMessage = 'Łączenie...';
        this.render();
      } catch (e) {
        this.p2pMessage = 'Błędny kod odpowiedzi';
        this.render();
      }
    });
    this.root.querySelector('#btn-p2p-join')?.addEventListener('click', async () => {
      const val = this.root.querySelector<HTMLInputElement>('#p2p-guest-offer-input')?.value ?? '';
      try {
        this.answerCode = await this.p2p.joinHostOffer(val);
        try { await navigator.clipboard?.writeText(this.answerCode); this.p2pMessage = 'Kod odpowiedzi skopiowany!'; } catch { /* noop */ }
        this.render();
      } catch (e) {
        this.p2pMessage = 'Błędny kod zaproszenia';
        this.render();
      }
    });
    this.root.querySelector('#btn-p2p-start')?.addEventListener('click', () => {
      const role = this.p2p.getRole() ?? 'HOST';
      this.close();
      this.callbacks.onStartOnlineMatch(role);
    });
  }
}
