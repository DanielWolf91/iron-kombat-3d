import {
  deleteCustomFighter,
  exportRosterJson,
  importRosterJson,
  loadCustomFighters,
  saveCustomFighter,
  setCustomModelUrl
} from '../data/customRoster.ts';
import type { CustomFighterProfile } from '../data/customRoster.ts';
import { CHARACTER_LIST } from '../data/characters/index.ts';
import type { AuraColorId, CharacterId, HairStyle } from '../engine/types.ts';
import {
  createDefaultAnimePortrait,
  loadImage,
  renderToonFaceCanvas
} from '../render/FaceFilter.ts';

export interface FaceStudioCallbacks {
  onApply: (player: 1 | 2, profile: CustomFighterProfile) => void;
  onRosterChanged: () => void;
}

const AURAS: Record<AuraColorId, string> = {
  crimson: '#ef4444',
  gold: '#fbbf24',
  cyan: '#22d3ee',
  emerald: '#34d399'
};

const HAIRS: [HairStyle, string][] = [
  ['SPIKY', 'Kolce'],
  ['SLICK', 'Zaczesane'],
  ['PONYTAIL', 'Kucyk'],
  ['BALD', 'Łysy'],
  ['MASKED', 'Maska']
];

export class FaceStudioModal {
  readonly root: HTMLDivElement;
  private img: HTMLImageElement | null = null;
  private base: CharacterId = 'marcus';
  private aura: AuraColorId = 'gold';
  private hair: HairStyle = 'SLICK';
  private headband = false;
  private glasses = false;
  private beard = false;
  private editingId: string | null = null;
  private pendingModelUrl: string | null = null;

  constructor(private cb: FaceStudioCallbacks) {
    this.root = document.createElement('div');
    this.root.id = 'face-studio-modal';
    this.root.className = 'face-studio-modal hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'face-studio-title');
    this.render();
  }

  open(): void {
    this.root.classList.remove('hidden');
    this.refreshSaved();
    this.updatePreview();
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  private $<T extends HTMLElement>(sel: string): T {
    return this.root.querySelector(sel) as T;
  }

  private render(): void {
    this.root.innerHTML = `
      <div class="fs-panel">
        <div class="panel-header-row">
          <h2 class="panel-title" id="face-studio-title">FACE STUDIO — TWARZE ZESPOŁU</h2>
          <button type="button" class="compact-btn" id="btn-face-studio-close">ZAMKNIJ</button>
        </div>
        <div class="fs-privacy" id="face-privacy-note">
          🔒 Zdjęcia zostają <strong>wyłącznie w Twojej przeglądarce</strong> (localStorage) — nie są wysyłane na serwer
          ani commitowane do repozytorium. Aby przekazać paczkę zespołu, użyj eksportu JSON.
        </div>
        <div class="fs-grid">
          <div class="fs-preview-col">
            <canvas id="face-crop-preview" width="256" height="256" aria-label="Podgląd twarzy w stylu cel-shading"></canvas>
            <input type="file" id="input-face-upload" accept="image/*" />
            <button type="button" class="compact-btn" id="btn-face-sample">PRZYKŁADOWA TWARZ (TEST)</button>
          </div>
          <div class="fs-controls">
            <div class="fs-row">
              <label for="input-fighter-name">Imię</label>
              <input type="text" id="input-fighter-name" maxlength="14" placeholder="np. MAREK" value="" />
            </div>
            <div class="fs-row">
              <label for="input-fighter-job">Stanowisko</label>
              <input type="text" id="input-fighter-job" maxlength="20" placeholder="np. Tech Lead / Dev" value="" />
            </div>
            <div class="fs-row">
              <label for="slider-toon-strength">Toon</label>
              <input type="range" id="slider-toon-strength" min="0" max="100" value="85" />
            </div>
            <div class="fs-row">
              <label for="slider-face-zoom">Zoom</label>
              <input type="range" id="slider-face-zoom" min="100" max="300" value="100" />
            </div>
            <div class="fs-row">
              <label for="slider-face-x">Przesuń X</label>
              <input type="range" id="slider-face-x" min="-100" max="100" value="0" />
            </div>
            <div class="fs-row">
              <label for="slider-face-y">Przesuń Y</label>
              <input type="range" id="slider-face-y" min="-100" max="100" value="0" />
            </div>
            <div class="fs-row" id="fs-base-row">
              <label>Archetyp</label>
              ${CHARACTER_LIST.map((c) => `<button type="button" class="fs-chip" data-base="${c.id}" id="btn-fs-base-${c.id}">${c.name}</button>`).join('')}
            </div>
            <div class="fs-row" id="fs-aura-row">
              <label>Aura Ki</label>
              ${(Object.keys(AURAS) as AuraColorId[]).map((a) => `<button type="button" class="fs-aura" data-aura="${a}" id="btn-fs-aura-${a}" aria-label="Aura ${a}" style="background:${AURAS[a]}"></button>`).join('')}
            </div>
            <div class="fs-row">
              <label for="select-fs-hair">Fryzura</label>
              <select id="select-fs-hair">${HAIRS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
              <button type="button" class="fs-chip" id="btn-fs-headband">Opaska</button>
              <button type="button" class="fs-chip" id="btn-fs-glasses">Okulary</button>
              <button type="button" class="fs-chip" id="btn-fs-beard">Broda</button>
            </div>
            <div class="fs-row">
              <label>Model 3D</label>
              <label class="compact-btn" for="input-custom-model" style="cursor:pointer">Wgraj .glb / .vrm (opcj.)</label>
              <input type="file" id="input-custom-model" accept=".glb,.vrm,model/gltf-binary" style="display:none" />
              <button type="button" class="compact-btn" id="btn-clear-custom-model" style="display:none">Domyślny anime</button>
            </div>
            <div class="fs-row">
              <button type="button" class="compact-btn primary" id="btn-save-custom-fighter">ZAPISZ WOJOWNIKA</button>
              <button type="button" class="compact-btn" id="btn-fs-apply-p1">ZAPISZ + UŻYJ JAKO P1</button>
              <button type="button" class="compact-btn" id="btn-fs-apply-p2">ZAPISZ + UŻYJ JAKO P2/CPU</button>
            </div>
            <div class="fs-status" id="fs-status" role="status"></div>
          </div>
        </div>
        <div>
          <div class="panel-mini-title">ZAPISANI WOJOWNICY</div>
          <div class="fs-saved" id="fs-saved-list"></div>
        </div>
        <div class="fs-row">
          <button type="button" class="compact-btn" id="btn-fs-export">EKSPORT PACZKI (.json)</button>
          <label class="compact-btn" for="input-fs-import" id="label-fs-import" style="cursor:pointer">IMPORT PACZKI</label>
          <input type="file" id="input-fs-import" accept="application/json,.json" style="display:none" />
        </div>
      </div>`;

    const on = (sel: string, ev: string, fn: (e: Event) => void) =>
      this.root.querySelector(sel)?.addEventListener(ev, fn);

    on('#btn-face-studio-close', 'click', () => this.close());
    on('#input-face-upload', 'change', (e) => void this.onUpload(e));
    on('#btn-face-sample', 'click', () => void this.useSample());
    for (const id of ['#slider-toon-strength', '#slider-face-zoom', '#slider-face-x', '#slider-face-y']) {
      on(id, 'input', () => this.updatePreview());
    }
    this.root.querySelectorAll<HTMLElement>('[data-base]').forEach((b) =>
      b.addEventListener('click', () => {
        this.base = b.dataset.base as CharacterId;
        this.syncChips();
        this.updatePreview();
      })
    );
    this.root.querySelectorAll<HTMLElement>('[data-aura]').forEach((b) =>
      b.addEventListener('click', () => {
        this.aura = b.dataset.aura as AuraColorId;
        this.syncChips();
      })
    );
    on('#select-fs-hair', 'change', () => {
      this.hair = this.$<HTMLSelectElement>('#select-fs-hair').value as HairStyle;
    });
    on('#btn-fs-headband', 'click', () => { this.headband = !this.headband; this.syncChips(); });
    on('#btn-fs-glasses', 'click', () => { this.glasses = !this.glasses; this.syncChips(); });
    on('#btn-fs-beard', 'click', () => { this.beard = !this.beard; this.syncChips(); });
    on('#input-custom-model', 'change', (e) => this.onModelUpload(e));
    on('#btn-clear-custom-model', 'click', () => this.clearPendingModel());
    on('#btn-save-custom-fighter', 'click', () => this.save(null));
    on('#btn-fs-apply-p1', 'click', () => this.save(1));
    on('#btn-fs-apply-p2', 'click', () => this.save(2));
    on('#btn-fs-export', 'click', () => this.exportJson());
    on('#input-fs-import', 'change', (e) => void this.importJson(e));
    this.syncChips();
  }

  private syncChips(): void {
    this.root.querySelectorAll<HTMLElement>('[data-base]').forEach((b) =>
      b.classList.toggle('active', b.dataset.base === this.base));
    this.root.querySelectorAll<HTMLElement>('[data-aura]').forEach((b) =>
      b.classList.toggle('active', b.dataset.aura === this.aura));
    this.$('#btn-fs-headband').classList.toggle('active', this.headband);
    this.$('#btn-fs-glasses').classList.toggle('active', this.glasses);
    this.$('#btn-fs-beard').classList.toggle('active', this.beard);
    this.$<HTMLSelectElement>('#select-fs-hair').value = this.hair;
  }

  private status(msg: string, err = false): void {
    const el = this.$('#fs-status');
    el.textContent = msg;
    el.classList.toggle('err', err);
  }

  private opts() {
    return {
      toonStrength: Number(this.$<HTMLInputElement>('#slider-toon-strength').value),
      zoom: Number(this.$<HTMLInputElement>('#slider-face-zoom').value) / 100,
      offsetX: Number(this.$<HTMLInputElement>('#slider-face-x').value) / 100,
      offsetY: Number(this.$<HTMLInputElement>('#slider-face-y').value) / 100
    };
  }

  private updatePreview(): void {
    const canvas = this.$<HTMLCanvasElement>('#face-crop-preview');
    const src = this.img;
    if (!src) {
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 256);
      const fallback = new Image();
      fallback.onload = () => ctx.drawImage(fallback, 0, 0, 256, 256);
      fallback.src = createDefaultAnimePortrait(this.base);
      return;
    }
    renderToonFaceCanvas(src, { ...this.opts(), size: 256 }, canvas);
  }

  private async onUpload(e: Event): Promise<void> {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.status('To nie jest plik graficzny.', true);
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      this.img = await loadImage(url);
      this.status('Zdjęcie wczytane lokalnie. Dopasuj kadr i filtr toon.');
      this.updatePreview();
    } catch {
      this.status('Nie udało się wczytać zdjęcia.', true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private async useSample(): Promise<void> {
    this.img = await loadImage(createDefaultAnimePortrait(this.base));
    this.status('Wczytano przykładową twarz (do testów).');
    this.updatePreview();
  }

  private onModelUpload(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const low = file.name.toLowerCase();
    if (!low.endsWith('.glb') && !low.endsWith('.vrm')) {
      this.status('Obsługiwane formaty modelu 3D to .glb i .vrm.', true);
      input.value = '';
      return;
    }
    if (this.pendingModelUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(this.pendingModelUrl);
    }
    this.pendingModelUrl = URL.createObjectURL(file);
    this.$<HTMLElement>('#btn-clear-custom-model').style.display = 'inline-flex';
    this.status(`Wczytano model 3D (${file.name}) dla tej sesji.`);
    input.value = '';
  }

  private clearPendingModel(): void {
    if (this.pendingModelUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(this.pendingModelUrl);
    }
    this.pendingModelUrl = null;
    this.$<HTMLElement>('#btn-clear-custom-model').style.display = 'none';
    this.status('Przywrócono domyślny model anime.');
  }

  private save(applyTo: 1 | 2 | null): void {
    const name = this.$<HTMLInputElement>('#input-fighter-name').value.trim();
    if (!name) {
      this.status('Podaj imię wojownika.', true);
      return;
    }
    const o = this.opts();
    const out = document.createElement('canvas');
    if (this.img) renderToonFaceCanvas(this.img, { ...o, size: 192 }, out);
    else {
      const c = this.$<HTMLCanvasElement>('#face-crop-preview');
      out.width = 192; out.height = 192;
      out.getContext('2d')!.drawImage(c, 0, 0, 192, 192);
    }
    const jobTitle = (this.$<HTMLInputElement>('#input-fighter-job')?.value ?? '').trim();
    const profile: CustomFighterProfile = {
      id: this.editingId ?? `cf_${Date.now().toString(36)}`,
      displayName: name.toUpperCase(),
      jobTitle: jobTitle || undefined,
      baseCharacterId: this.base,
      faceDataUrl: out.toDataURL('image/png'),
      toonStrength: o.toonStrength,
      zoom: o.zoom,
      offsetX: o.offsetX,
      offsetY: o.offsetY,
      hairStyle: this.hair,
      headband: this.headband,
      glasses: this.glasses,
      beard: this.beard,
      auraColor: this.aura
    };
    if (!saveCustomFighter(profile)) {
      this.status('Brak miejsca w localStorage — usuń kogoś lub zmniejsz zdjęcie.', true);
      return;
    }
    if (this.pendingModelUrl) {
      setCustomModelUrl(profile.id, this.pendingModelUrl);
      this.pendingModelUrl = null;
      this.$<HTMLElement>('#btn-clear-custom-model').style.display = 'none';
    }
    this.editingId = null;
    this.status(`Zapisano: ${profile.displayName}`);
    this.refreshSaved();
    this.cb.onRosterChanged();
    if (applyTo) {
      this.cb.onApply(applyTo, profile);
      this.close();
    }
  }

  private refreshSaved(): void {
    const escHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const list = this.$('#fs-saved-list');
    const fighters = loadCustomFighters();
    list.innerHTML = fighters.length
      ? fighters.map((f) => {
        const safeName = escHtml(f.displayName);
        return `
        <div class="fs-saved-item" data-id="${f.id}">
          <img src="${f.faceDataUrl}" alt="" />
          <strong>${safeName}</strong>
          <button type="button" class="compact-btn" id="btn-fs-use-p1-${f.id}" data-act="p1" data-id="${f.id}">P1</button>
          <button type="button" class="compact-btn" id="btn-fs-use-p2-${f.id}" data-act="p2" data-id="${f.id}">P2</button>
          <button type="button" class="compact-btn" id="btn-fs-del-${f.id}" data-act="del" data-id="${f.id}" aria-label="Usuń ${safeName}">✕</button>
        </div>`;
      }).join('')
      : '<span class="fighter-tag">Brak zapisanych wojowników.</span>';
    list.querySelectorAll<HTMLElement>('[data-act]').forEach((b) =>
      b.addEventListener('click', () => {
        const f = loadCustomFighters().find((x) => x.id === b.dataset.id);
        if (!f) return;
        if (b.dataset.act === 'del') {
          deleteCustomFighter(f.id);
          this.refreshSaved();
          this.cb.onRosterChanged();
        } else {
          this.cb.onApply(b.dataset.act === 'p1' ? 1 : 2, f);
          this.close();
        }
      })
    );
  }

  private exportJson(): void {
    const blob = new Blob([exportRosterJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'selloken-nx-team-pack.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.status('Wyeksportowano paczkę zespołu.');
  }

  private async importJson(e: Event): Promise<void> {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const n = importRosterJson(await file.text());
    if (n < 0) this.status('Nieprawidłowy plik paczki.', true);
    else {
      this.status(`Zaimportowano wojowników: ${n}`);
      this.refreshSaved();
      this.cb.onRosterChanged();
    }
    (e.target as HTMLInputElement).value = '';
  }
}
