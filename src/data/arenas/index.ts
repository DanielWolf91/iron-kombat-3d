import { CRIMSON_SANCTUM } from './crimsonSanctum.ts';
import { ARENA_HALF_WIDTH, ARENA_MAX_Z, WALL_SPLAT_MARGIN } from '../../engine/constants.ts';
import type { ArenaDef } from '../../engine/types.ts';

export type ArenaId = 'crimson_sanctum' | 'sky_tournament' | 'cyber_dojo' | 'sello_office';

export const SKY_TOURNAMENT: ArenaDef = {
  id: 'sky_tournament',
  name: 'Sky Tournament',
  subtitle: 'Podniebna arena turnieju w palecie Sello NX',
  halfWidth: ARENA_HALF_WIDTH,
  maxZ: ARENA_MAX_Z,
  wallSplatMargin: WALL_SPLAT_MARGIN,
  palette: {
    sky: '#4bbef5',
    fog: '#7ad4ff',
    stoneLight: '#e9eef6',
    stoneDark: '#273252',
    accentCrimson: '#2fb3f7',
    emberGold: '#eca114'
  }
};

export const CYBER_DOJO: ArenaDef = {
  id: 'cyber_dojo',
  name: 'Cyber Overdrive',
  subtitle: 'Neonowy dach metropolii przyszłości',
  halfWidth: ARENA_HALF_WIDTH,
  maxZ: ARENA_MAX_Z,
  wallSplatMargin: WALL_SPLAT_MARGIN,
  palette: {
    sky: '#0c1024',
    fog: '#151838',
    stoneLight: '#283254',
    stoneDark: '#12162a',
    accentCrimson: '#22d3ee',
    emberGold: '#f59e0b'
  }
};

export const SELLO_OFFICE: ArenaDef = {
  id: 'sello_office',
  name: 'Sello Office NX',
  subtitle: 'Serwerownia & biuro turniejowe Sello.pl',
  halfWidth: ARENA_HALF_WIDTH,
  maxZ: ARENA_MAX_Z,
  wallSplatMargin: WALL_SPLAT_MARGIN,
  palette: {
    sky: '#182440',
    fog: '#213154',
    stoneLight: '#dfe7f2',
    stoneDark: '#273252',
    accentCrimson: '#2fb3f7',
    emberGold: '#eca114'
  }
};

export const ARENA_LIST: ArenaDef[] = [CRIMSON_SANCTUM, SKY_TOURNAMENT, CYBER_DOJO, SELLO_OFFICE];

export const ARENAS_BY_ID: Record<ArenaId, ArenaDef> = {
  crimson_sanctum: CRIMSON_SANCTUM,
  sky_tournament: SKY_TOURNAMENT,
  cyber_dojo: CYBER_DOJO,
  sello_office: SELLO_OFFICE
};

export function getArenaDef(id: ArenaId): ArenaDef {
  return ARENAS_BY_ID[id] ?? CRIMSON_SANCTUM;
}
