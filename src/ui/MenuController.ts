import type { AudioManager, AudioVolumes } from '../audio/AudioManager.ts';
import { ARENA_LIST } from '../data/arenas/index.ts';
import type { ArenaId } from '../data/arenas/index.ts';
import { CHARACTER_LIST, getCharacterDef } from '../data/characters/index.ts';
import type { AiDifficulty, CharacterId, FighterAppearance, GameMode } from '../engine/types.ts';
import { loadCustomFighters, profileToAppearance } from '../data/customRoster.ts';
import type { CustomFighterProfile } from '../data/customRoster.ts';

export type ScreenName = 'MAIN_MENU' | 'CHAR_SELECT' | 'IN_GAME' | 'PAUSE' | 'POST_MATCH';

export interface MenuCallbacks {
  onStartMatch: (
    p1: CharacterId,
    p2: CharacterId,
    mode: GameMode,
    diff: AiDifficulty,
    a1: FighterAppearance | null,
    a2: FighterAppearance | null
  ) => void;
  onSelectArena: (arenaId: ArenaId) => void;
  onOpenFaceStudio: () => void;
  onOpenModes: (tab: 'ARCADE' | 'TRIALS' | 'CATALOG' | 'TOURNAMENT' | 'ONLINE') => void;
  onSelectPreviewChars: (
    p1: CharacterId,
    p2: CharacterId,
    a1: FighterAppearance | null,
    a2: FighterAppearance | null
  ) => void;
  onResume: () => void;
  onRematch: () => void;
  onReturnMainMenu: () => void;
  onGoCharSelect: () => void;
}

export class MenuController {
  readonly root: HTMLDivElement;

  private mainMenuEl: HTMLElement;
  private charSelectEl: HTMLElement;
  private pauseModalEl: HTMLElement;
  private postMatchEl: HTMLElement;

  private selectedMode: GameMode = 'VS_AI';
  private selectedP1: CharacterId = 'kaze';
  private selectedP2: CharacterId = 'vex';
  private selectedArena: ArenaId = 'sky_tournament';
  private selectedDiff: AiDifficulty = 'MEDIUM';
  private customP1: CustomFighterProfile | null = null;
  private customP2: CustomFighterProfile | null = null;
  private pauseTab: 'MOVELIST' | 'AUDIO' = 'MOVELIST';
  private movelistPlayer: 1 | 2 = 1;
  private returnScreenAfterPause: ScreenName = 'MAIN_MENU';

  constructor(
    private audio: AudioManager,
    private callbacks: MenuCallbacks
  ) {
    this.root = document.createElement('div');
    this.root.id = 'menu-overlay-root';

    this.mainMenuEl = document.createElement('section');
    this.mainMenuEl.className = 'menu-screen';
    this.mainMenuEl.id = 'screen-main-menu';

    this.charSelectEl = document.createElement('section');
    this.charSelectEl.className = 'menu-screen hidden';
    this.charSelectEl.id = 'screen-char-select';

    this.pauseModalEl = document.createElement('section');
    this.pauseModalEl.className = 'menu-screen hidden';
    this.pauseModalEl.id = 'screen-pause-modal';

    this.postMatchEl = document.createElement('section');
    this.postMatchEl.className = 'menu-screen hidden';
    this.postMatchEl.id = 'screen-post-match';

    this.root.append(this.mainMenuEl, this.charSelectEl, this.pauseModalEl, this.postMatchEl);

    this.renderMainMenu();
    this.renderCharSelect();
    this.renderPauseModal(false);
    this.renderPostMatch(1);
  }

  showScreen(screen: ScreenName, opts?: { winnerId?: 1 | 2 | 0; fromMenu?: boolean }): void {
    this.mainMenuEl.classList.toggle('hidden', screen !== 'MAIN_MENU');
    this.charSelectEl.classList.toggle('hidden', screen !== 'CHAR_SELECT');
    this.pauseModalEl.classList.toggle('hidden', screen !== 'PAUSE');
    this.postMatchEl.classList.toggle('hidden', screen !== 'POST_MATCH');

    if (screen === 'CHAR_SELECT') {
      this.renderCharSelect();
    } else if (screen === 'PAUSE') {
      const fromMenu = opts?.fromMenu ?? false;
      this.returnScreenAfterPause = fromMenu ? 'MAIN_MENU' : 'IN_GAME';
      this.pauseTab = fromMenu ? 'AUDIO' : this.pauseTab;
      this.renderPauseModal(!fromMenu);
    } else if (screen === 'POST_MATCH') {
      this.renderPostMatch(opts?.winnerId ?? 1);
    }
  }

  /** Select a saved custom fighter (face + look) for a player slot. */
  applyCustom(player: 1 | 2, profile: CustomFighterProfile): void {
    if (player === 1) {
      this.selectedP1 = profile.baseCharacterId;
      this.customP1 = profile;
    } else {
      this.selectedP2 = profile.baseCharacterId;
      this.customP2 = profile;
    }
    this.callbacks.onSelectPreviewChars(
      this.selectedP1,
      this.selectedP2,
      this.customP1 ? profileToAppearance(this.customP1) : null,
      this.customP2 ? profileToAppearance(this.customP2) : null
    );
    this.renderCharSelect();
  }

  /** Called when the saved roster changes (drops selections that were deleted). */
  refreshRoster(): void {
    const ids = new Set(loadCustomFighters().map((f) => f.id));
    if (this.customP1 && !ids.has(this.customP1.id)) this.customP1 = null;
    if (this.customP2 && !ids.has(this.customP2.id)) this.customP2 = null;
    this.callbacks.onSelectPreviewChars(
      this.selectedP1,
      this.selectedP2,
      this.customP1 ? profileToAppearance(this.customP1) : null,
      this.customP2 ? profileToAppearance(this.customP2) : null
    );
    this.renderCharSelect();
  }

  private renderMainMenu(): void {
    this.mainMenuEl.innerHTML = `
      <div class="main-menu-layout">
        <div class="hero-brand">
          <div class="hero-kicker">SELLOKEN NX · 60 FPS COMBAT ENGINE</div>
          <h1 class="hero-title">SELLOKEN <span>NX</span></h1>
          <p class="hero-subtitle">
            Połączenie precyzji 3D w stylu Tekken 3 (sidestep, parry, launchery, juggling, stage break)
            z brutalnością Mortal Kombat (pociski, EX, Combo Breaker, Rage Art i 12 Finisherów).
          </p>
        </div>
        <nav class="menu-nav" aria-label="Menu główne">
          <button type="button" class="action-btn" id="btn-mode-vs-ai">
            <span>VS AI</span>
            <span class="btn-sub">BO3 · 3 POZIOMY</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-arcade">
            <span>ARCADE LADDER</span>
            <span class="btn-sub">4 WALKI + BOSS</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-tournament">
            <span>TURNIEJ FIRMOWY</span>
            <span class="btn-sub">DRABINKA 4 / 8 / 16</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-trials">
            <span>COMBO TRIALS</span>
            <span class="btn-sub">WYZWANIA · GWIAZDKI</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-catalog">
            <span>BAZA 100 CIOSÓW</span>
            <span class="btn-sub">100 ANIMACJI · PODGLĄD 3D</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-online">
            <span>ONLINE P2P</span>
            <span class="btn-sub">WebRTC · BEZ SERWERA</span>
          </button>
          <button type="button" class="action-btn" id="btn-mode-local-2p">
            <span>LOCAL 2P VERSUS</span>
            <span class="btn-sub">KLAWIATURA / PADY</span>
          </button>
          <button type="button" class="action-btn" id="btn-mode-training">
            <span>TRAINING MODE</span>
            <span class="btn-sub">HITBOXY · FRAME DATA</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-face-studio-main">
            <span>FACE STUDIO</span>
            <span class="btn-sub">TWARZE ZESPOŁU · CEL-SHADING</span>
          </button>
          <button type="button" class="action-btn" id="btn-open-settings">
            <span>STEROWANIE & AUDIO</span>
            <span class="btn-sub">MOVELIST · MIKSER</span>
          </button>
        </nav>
      </div>
    `;

    this.mainMenuEl.querySelector('#btn-mode-vs-ai')?.addEventListener('click', () => {
      this.audio.unlock();
      this.selectedMode = 'VS_AI';
      this.showScreen('CHAR_SELECT');
    });
    this.mainMenuEl.querySelector('#btn-open-arcade')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenModes('ARCADE');
    });
    this.mainMenuEl.querySelector('#btn-open-tournament')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenModes('TOURNAMENT');
    });
    this.mainMenuEl.querySelector('#btn-open-trials')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenModes('TRIALS');
    });
    this.mainMenuEl.querySelector('#btn-open-catalog')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenModes('CATALOG');
    });
    this.mainMenuEl.querySelector('#btn-open-online')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenModes('ONLINE');
    });
    this.mainMenuEl.querySelector('#btn-mode-local-2p')?.addEventListener('click', () => {
      this.audio.unlock();
      this.selectedMode = 'LOCAL_2P';
      this.showScreen('CHAR_SELECT');
    });
    this.mainMenuEl.querySelector('#btn-mode-training')?.addEventListener('click', () => {
      this.audio.unlock();
      this.selectedMode = 'TRAINING';
      this.showScreen('CHAR_SELECT');
    });
    this.mainMenuEl.querySelector('#btn-open-face-studio-main')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onOpenFaceStudio();
    });
    this.mainMenuEl.querySelector('#btn-open-settings')?.addEventListener('click', () => {
      this.audio.unlock();
      this.showScreen('PAUSE', { fromMenu: true });
    });
  }

  private renderCharSelect(): void {
    const c1 = getCharacterDef(this.selectedP1);
    const c2 = getCharacterDef(this.selectedP2);
    const modeTitle =
      this.selectedMode === 'VS_AI'
        ? 'ARCADE VS AI'
        : this.selectedMode === 'LOCAL_2P'
          ? 'LOCAL 2P VERSUS'
          : 'TRAINING MODE';

    const renderStats = (stats: typeof c1.stats) => {
      const rows: [string, number][] = [
        ['SIŁA', stats.power],
        ['SZYBKOŚĆ', stats.speed],
        ['ZASIĘG', stats.range],
        ['TRUDNOŚĆ', stats.difficulty]
      ];
      return rows
        .map(
          ([label, val]) => `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-pips">
            ${[1, 2, 3, 4, 5].map((i) => `<span class="stat-pip ${i <= val ? 'filled' : ''}"></span>`).join('')}
          </div>
        </div>`
        )
        .join('');
    };

    const escHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const customs = loadCustomFighters();
    const renderCards = (player: 1 | 2, selected: CharacterId) => {
      const sel = player === 1 ? this.customP1 : this.customP2;
      return (
        CHARACTER_LIST.map(
          (c) => `
      <button type="button" class="char-card ${c.id === selected && !sel ? 'selected' : ''}" id="btn-p${player}-${c.id}">
        <span class="char-card-name">${c.name}</span>
        <span class="char-card-arch">${c.archetype}</span>
      </button>`
        ).join('') +
        customs
          .map(
            (f) => `
      <button type="button" class="char-card custom ${sel?.id === f.id ? 'selected' : ''}" id="btn-p${player}-custom-${f.id}">
        <span class="char-card-name"><img src="${f.faceDataUrl}" alt="" width="22" height="22" style="border-radius:50%;vertical-align:middle;margin-right:6px" />${escHtml(f.displayName)}</span>
        <span class="char-card-arch">${getCharacterDef(f.baseCharacterId).name} · własny</span>
      </button>`
          )
          .join('')
      );
    };

    this.charSelectEl.innerHTML = `
      <div class="char-select-panel">
        <div class="panel-header-row">
          <h2 class="panel-title">WYBÓR POSTACI — ${modeTitle}</h2>
          <div class="fs-row">
            <button type="button" class="compact-btn" id="btn-open-face-studio">FACE STUDIO</button>
            <button type="button" class="compact-btn" id="btn-charselect-back">WRÓĆ</button>
          </div>
        </div>

        <div class="char-select-grid">
          <div class="player-pick-col">
            <div class="pick-label">GRACZ 1 (P1)</div>
            <div class="char-card-row">${renderCards(1, this.selectedP1)}</div>
            <div class="char-detail-box">
              <strong>${c1.name} — ${c1.title}</strong>
              <p class="char-bio">${c1.bio}</p>
              ${renderStats(c1.stats)}
            </div>
          </div>

          <div class="player-pick-col">
            <div class="pick-label">${
              this.selectedMode === 'VS_AI'
                ? 'PRZECIWNIK (CPU)'
                : this.selectedMode === 'TRAINING'
                  ? 'MANEKIN TRENINGOWY'
                  : 'GRACZ 2 (P2)'
            }</div>
            <div class="char-card-row">${renderCards(2, this.selectedP2)}</div>
            <div class="char-detail-box">
              <strong>${c2.name} — ${c2.title}</strong>
              <p class="char-bio">${c2.bio}</p>
              ${renderStats(c2.stats)}
            </div>
          </div>
        </div>

        <div class="arena-select-bar" role="group" aria-label="Wybór areny">
          <span class="pick-label">ARENA</span>
          <div class="arena-chip-row">
            ${ARENA_LIST.map(
              (a) => `
              <button type="button" class="arena-chip ${a.id === this.selectedArena ? 'selected' : ''}" id="btn-arena-${a.id}" data-arena="${a.id}">
                <span class="arena-swatch" style="background:linear-gradient(135deg, ${a.palette.sky} 0%, ${a.palette.accentCrimson} 55%, ${a.palette.emberGold} 100%)"></span>
                <span>
                  <strong>${a.name}</strong>
                  <small>${a.subtitle}</small>
                </span>
              </button>`
            ).join('')}
          </div>
        </div>

        <div class="char-select-footer">
          <div class="difficulty-wrap ${this.selectedMode === 'VS_AI' ? '' : 'hidden'}">
            <label for="select-ai-difficulty">Poziom AI:</label>
            <select id="select-ai-difficulty" class="select-control">
              <option value="EASY" ${this.selectedDiff === 'EASY' ? 'selected' : ''}>EASY (20f reakcja)</option>
              <option value="MEDIUM" ${this.selectedDiff === 'MEDIUM' ? 'selected' : ''}>MEDIUM (16f reakcja)</option>
              <option value="HARD" ${this.selectedDiff === 'HARD' ? 'selected' : ''}>HARD (12f reakcja)</option>
            </select>
          </div>
          <button type="button" class="action-btn primary" id="btn-start-fight">ROZPOCZNIJ WALKĘ</button>
        </div>
      </div>
    `;

    const preview = () =>
      this.callbacks.onSelectPreviewChars(
        this.selectedP1,
        this.selectedP2,
        this.customP1 ? profileToAppearance(this.customP1) : null,
        this.customP2 ? profileToAppearance(this.customP2) : null
      );
    for (const a of ARENA_LIST) {
      this.charSelectEl.querySelector(`#btn-arena-${a.id}`)?.addEventListener('click', () => {
        this.selectedArena = a.id as ArenaId;
        this.callbacks.onSelectArena(this.selectedArena);
        this.renderCharSelect();
      });
    }
    for (const c of CHARACTER_LIST) {
      for (const pl of [1, 2] as const) {
        this.charSelectEl.querySelector(`#btn-p${pl}-${c.id}`)?.addEventListener('click', () => {
          if (pl === 1) { this.selectedP1 = c.id; this.customP1 = null; }
          else { this.selectedP2 = c.id; this.customP2 = null; }
          preview();
          this.renderCharSelect();
        });
      }
    }
    for (const f of customs) {
      for (const pl of [1, 2] as const) {
        this.charSelectEl.querySelector(`#btn-p${pl}-custom-${f.id}`)?.addEventListener('click', () => {
          this.applyCustom(pl, f);
        });
      }
    }
    this.charSelectEl.querySelector('#btn-open-face-studio')?.addEventListener('click', () => {
      this.callbacks.onOpenFaceStudio();
    });

    const diffSelect = this.charSelectEl.querySelector('#select-ai-difficulty') as HTMLSelectElement | null;
    diffSelect?.addEventListener('change', () => {
      this.selectedDiff = diffSelect.value as AiDifficulty;
    });

    this.charSelectEl.querySelector('#btn-charselect-back')?.addEventListener('click', () => {
      this.showScreen('MAIN_MENU');
    });

    this.charSelectEl.querySelector('#btn-start-fight')?.addEventListener('click', () => {
      this.audio.unlock();
      this.callbacks.onStartMatch(
        this.selectedP1,
        this.selectedP2,
        this.selectedMode,
        this.selectedDiff,
        this.customP1 ? profileToAppearance(this.customP1) : null,
        this.customP2 ? profileToAppearance(this.customP2) : null
      );
    });
  }

  private renderPauseModal(inMatch: boolean): void {
    const activeCharId = this.movelistPlayer === 1 ? this.selectedP1 : this.selectedP2;
    const charDef = getCharacterDef(activeCharId);
    const vols = this.audio.getVolumes();

    const routes = charDef.comboRoutes ?? [];
    const routesHtml =
      routes.length > 0
        ? `
      <div class="panel-mini-title" style="margin:6px 0 8px;">COMBO ROUTES (${charDef.name})</div>
      <div class="combo-routes-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-bottom:14px;">
        ${routes
          .map(
            (r) => `
          <div style="background:rgba(39,50,82,0.55);border:1px solid rgba(47,179,247,0.35);border-radius:8px;padding:8px 10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:12px;">${r.name}</strong>
              <span class="height-badge ${r.difficulty === 'EASY' ? 'LOW' : r.difficulty === 'MID' ? 'MID' : 'UNBLOCKABLE'}" style="font-size:10px;">${r.difficulty} · ${r.hits}</span>
            </div>
            <div style="margin:4px 0;"><code style="color:#eca114;font-weight:700;">${r.input}</code></div>
            <div style="font-size:11px;opacity:0.85;">${r.note}</div>
          </div>`
          )
          .join('')}
      </div>`
        : '';

    const movelistHtml = `
      <div class="modal-tabs" style="margin-bottom:10px;">
        <button type="button" class="tab-btn ${this.movelistPlayer === 1 ? 'active' : ''}" id="btn-movelist-p1">P1: ${getCharacterDef(this.selectedP1).name}</button>
        <button type="button" class="tab-btn ${this.movelistPlayer === 2 ? 'active' : ''}" id="btn-movelist-p2">P2: ${getCharacterDef(this.selectedP2).name}</button>
      </div>
      ${routesHtml}
      <div class="panel-mini-title" style="margin:4px 0 6px;">WSZYSTKIE CIOSY & FINISZERY</div>
      <table class="movelist-table">
        <thead>
          <tr>
            <th>Nazwa ciosu</th>
            <th>Input</th>
            <th>Wysokość</th>
            <th>DMG</th>
            <th>Startup</th>
            <th>On Hit</th>
            <th>On Block</th>
          </tr>
        </thead>
        <tbody>
          ${Object.values(charDef.moves)
            .map(
              (m) => `
            <tr${m.isFinisher ? ' style="background:rgba(236,161,20,0.12);"' : ''}>
              <td><strong>${m.name}</strong></td>
              <td><code>${m.input}</code></td>
              <td><span class="height-badge ${m.height}">${m.height}</span></td>
              <td>${m.damage}</td>
              <td>${m.startup}f</td>
              <td>${m.onHit > 0 ? `+${m.onHit}` : m.onHit}f</td>
              <td>${m.onBlock > 0 ? `+${m.onBlock}` : m.onBlock}f</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    const audioControlsHtml = `
      <div class="settings-grid">
        <div class="slider-group">
          <div class="panel-mini-title">MIKSER AUDIO</div>
          ${(['master', 'music', 'sfx', 'voice'] as (keyof AudioVolumes)[])
            .map(
              (ch) => `
            <label class="slider-row">
              <span>${ch.toUpperCase()}</span>
              <input type="range" min="0" max="100" value="${Math.round(vols[ch] * 100)}" id="slider-vol-${ch}" />
              <span id="val-vol-${ch}">${Math.round(vols[ch] * 100)}%</span>
            </label>`
            )
            .join('')}
        </div>
        <div>
          <div class="panel-mini-title">STEROWANIE</div>
          <table class="controls-table">
            <thead><tr><th>Akcja</th><th>Gracz 1</th><th>Gracz 2</th></tr></thead>
            <tbody>
              <tr><td>Ruch / Blok</td><td>A / D</td><td>← / →</td></tr>
              <tr><td>Skok / Kuc</td><td>W / S</td><td>↑ / ↓</td></tr>
              <tr><td>Sidestep 3D</td><td>Q / E</td><td>[ / ]</td></tr>
              <tr><td>Cios 1 (High) / 2 (Mid)</td><td>U / I</td><td>M / , (Num 4/5)</td></tr>
              <tr><td>Kop 3 (Low) / 4 (Spec)</td><td>J / K</td><td>. / / (Num 1/2)</td></tr>
              <tr><td>Rzut / EX · Rage · Finisher</td><td>L / O</td><td>; / ' (Num 3/6)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    this.pauseModalEl.innerHTML = `
      <div class="modal-card">
        <div class="panel-header-row">
          <h2 class="panel-title">${inMatch ? 'PAUZA & LISTA CIOSÓW' : 'USTAWIENIA & MOVELIST'}</h2>
          <div class="modal-tabs">
            <button type="button" class="tab-btn ${this.pauseTab === 'MOVELIST' ? 'active' : ''}" id="btn-tab-movelist">MOVELIST</button>
            <button type="button" class="tab-btn ${this.pauseTab === 'AUDIO' ? 'active' : ''}" id="btn-tab-controls-audio">AUDIO & STEROWANIE</button>
          </div>
        </div>

        <div class="modal-scroll-body">
          ${this.pauseTab === 'MOVELIST' ? movelistHtml : audioControlsHtml}
        </div>

        <div class="modal-actions-row">
          <button type="button" class="compact-btn primary" id="btn-pause-resume">${inMatch ? 'WZNÓW [ESC]' : 'WRÓĆ'}</button>
          ${inMatch ? '<button type="button" class="compact-btn" id="btn-pause-rematch">NATYCHMIASTOWY REMATCH</button>' : ''}
          ${inMatch ? '<button type="button" class="compact-btn" id="btn-pause-charselect">WYBÓR POSTACI</button>' : ''}
          ${inMatch ? '<button type="button" class="compact-btn" id="btn-pause-mainmenu">MENU GŁÓWNE</button>' : ''}
        </div>
      </div>
    `;

    this.pauseModalEl.querySelector('#btn-tab-movelist')?.addEventListener('click', () => {
      this.pauseTab = 'MOVELIST';
      this.renderPauseModal(inMatch);
    });
    this.pauseModalEl.querySelector('#btn-tab-controls-audio')?.addEventListener('click', () => {
      this.pauseTab = 'AUDIO';
      this.renderPauseModal(inMatch);
    });
    this.pauseModalEl.querySelector('#btn-movelist-p1')?.addEventListener('click', () => {
      this.movelistPlayer = 1;
      this.renderPauseModal(inMatch);
    });
    this.pauseModalEl.querySelector('#btn-movelist-p2')?.addEventListener('click', () => {
      this.movelistPlayer = 2;
      this.renderPauseModal(inMatch);
    });

    for (const ch of ['master', 'music', 'sfx', 'voice'] as (keyof AudioVolumes)[]) {
      const slider = this.pauseModalEl.querySelector(`#slider-vol-${ch}`) as HTMLInputElement | null;
      const valEl = this.pauseModalEl.querySelector(`#val-vol-${ch}`);
      slider?.addEventListener('input', () => {
        const pct = Number(slider.value);
        this.audio.setVolume(ch, pct / 100);
        if (valEl) valEl.textContent = `${pct}%`;
      });
    }

    this.pauseModalEl.querySelector('#btn-pause-resume')?.addEventListener('click', () => {
      if (this.returnScreenAfterPause === 'MAIN_MENU') {
        this.showScreen('MAIN_MENU');
      } else {
        this.callbacks.onResume();
      }
    });
    this.pauseModalEl.querySelector('#btn-pause-rematch')?.addEventListener('click', () => {
      this.callbacks.onRematch();
    });
    this.pauseModalEl.querySelector('#btn-pause-charselect')?.addEventListener('click', () => {
      this.callbacks.onGoCharSelect();
    });
    this.pauseModalEl.querySelector('#btn-pause-mainmenu')?.addEventListener('click', () => {
      this.callbacks.onReturnMainMenu();
    });
  }

  private renderPostMatch(winnerId: 1 | 2 | 0): void {
    const winTitle =
      winnerId === 0
        ? 'REMIS'
        : `${getCharacterDef(winnerId === 1 ? this.selectedP1 : this.selectedP2).name} WYGRYWA!`;

    this.postMatchEl.innerHTML = `
      <div class="postmatch-box">
        <div class="hero-kicker">KONIEC WALKI</div>
        <h2 class="postmatch-winner">${winTitle}</h2>
        <button type="button" class="action-btn primary" id="btn-post-rematch">REMATCH (NATYCHMIASTOWY)</button>
        <button type="button" class="compact-btn" id="btn-post-charselect">WYBÓR POSTACI</button>
        <button type="button" class="compact-btn" id="btn-post-mainmenu">MENU GŁÓWNE</button>
      </div>
    `;

    this.postMatchEl.querySelector('#btn-post-rematch')?.addEventListener('click', () => {
      this.callbacks.onRematch();
    });
    this.postMatchEl.querySelector('#btn-post-charselect')?.addEventListener('click', () => {
      this.callbacks.onGoCharSelect();
    });
    this.postMatchEl.querySelector('#btn-post-mainmenu')?.addEventListener('click', () => {
      this.callbacks.onReturnMainMenu();
    });
  }
}
