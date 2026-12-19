import type { AuraColorId, CharacterId, FighterAppearance, HairStyle } from '../engine/types.ts';

/** Custom fighters live ONLY in the browser's localStorage (privacy: never committed). */
export const CUSTOM_ROSTER_KEY = 'selloken_nx_custom_fighters_v1';
const LEGACY_CUSTOM_ROSTER_KEY = 'iron_kombat_3d_custom_fighters_v1';

export interface CustomFighterProfile {
  id: string;
  displayName: string;
  baseCharacterId: CharacterId;
  faceDataUrl: string;
  toonStrength: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
  hairStyle: HairStyle;
  headband: boolean;
  glasses: boolean;
  beard: boolean;
  auraColor: AuraColorId;
  jobTitle?: string;
  suitColor?: string;
}

const HAIR: HairStyle[] = ['SPIKY', 'SLICK', 'PONYTAIL', 'BALD', 'MASKED'];
const AURA: AuraColorId[] = ['crimson', 'gold', 'cyan', 'emerald'];
const BASE: CharacterId[] = ['kaze', 'vex', 'marcus', 'nova'];

function isProfile(p: unknown): p is CustomFighterProfile {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.displayName === 'string' &&
    BASE.includes(o.baseCharacterId as CharacterId) &&
    typeof o.faceDataUrl === 'string' &&
    o.faceDataUrl.startsWith('data:image/') &&
    HAIR.includes(o.hairStyle as HairStyle) &&
    AURA.includes(o.auraColor as AuraColorId)
  );
}

function sanitize(p: CustomFighterProfile): CustomFighterProfile {
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
  return {
    id: p.id.slice(0, 64),
    displayName: p.displayName.slice(0, 14).toUpperCase(),
    baseCharacterId: p.baseCharacterId,
    faceDataUrl: p.faceDataUrl,
    toonStrength: num(p.toonStrength, 85),
    zoom: num(p.zoom, 1),
    offsetX: num(p.offsetX, 0),
    offsetY: num(p.offsetY, 0),
    hairStyle: p.hairStyle,
    headband: !!p.headband,
    glasses: !!p.glasses,
    beard: !!p.beard,
    auraColor: p.auraColor
  };
}

export function loadCustomFighters(): CustomFighterProfile[] {
  try {
    const raw =
      localStorage.getItem(CUSTOM_ROSTER_KEY) ?? localStorage.getItem(LEGACY_CUSTOM_ROSTER_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(isProfile).map(sanitize) : [];
  } catch {
    return [];
  }
}

function persist(list: CustomFighterProfile[]): boolean {
  try {
    localStorage.setItem(CUSTOM_ROSTER_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // quota exceeded
  }
}

export function saveCustomFighter(profile: CustomFighterProfile): boolean {
  const list = loadCustomFighters().filter((f) => f.id !== profile.id);
  list.push(sanitize(profile));
  return persist(list);
}

const sessionModelUrls = new Map<string, string>();

export function setCustomModelUrl(id: string, url: string | null): void {
  const prev = sessionModelUrls.get(id);
  if (prev && prev !== url && prev.startsWith('blob:')) {
    URL.revokeObjectURL(prev);
  }
  if (url) {
    sessionModelUrls.set(id, url);
  } else {
    sessionModelUrls.delete(id);
  }
}

export function getCustomModelUrl(id: string): string | undefined {
  return sessionModelUrls.get(id);
}

export function deleteCustomFighter(id: string): void {
  setCustomModelUrl(id, null);
  persist(loadCustomFighters().filter((f) => f.id !== id));
}

export function exportRosterJson(): string {
  return JSON.stringify({ game: 'selloken-nx', version: 1, fighters: loadCustomFighters() }, null, 2);
}

/** Returns number of imported fighters, or -1 for invalid file. */
export function importRosterJson(json: string): number {
  try {
    const data = JSON.parse(json);
    const arr: unknown[] = Array.isArray(data) ? data : data?.fighters;
    if (!Array.isArray(arr)) return -1;
    const valid = arr.filter(isProfile).map(sanitize);
    if (valid.length === 0) return -1;
    const merged = new Map(loadCustomFighters().map((f) => [f.id, f]));
    for (const f of valid) merged.set(f.id, f);
    return persist([...merged.values()]) ? valid.length : -1;
  } catch {
    return -1;
  }
}

export function profileToAppearance(p: CustomFighterProfile): FighterAppearance {
  return {
    displayName: p.displayName,
    jobTitle: p.jobTitle,
    suitColor: p.suitColor,
    faceDataUrl: p.faceDataUrl,
    hairStyle: p.hairStyle,
    headband: p.headband,
    glasses: p.glasses,
    beard: p.beard,
    auraColor: p.auraColor,
    customModelUrl: sessionModelUrls.get(p.id)
  };
}
