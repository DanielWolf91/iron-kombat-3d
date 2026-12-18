import { ARENA_HALF_WIDTH, ARENA_MAX_Z, WALL_SPLAT_MARGIN } from '../../engine/constants.ts';
import type { ArenaDef } from '../../engine/types.ts';

export const CRIMSON_SANCTUM: ArenaDef = {
  id: 'crimson_sanctum',
  name: 'Crimson Sanctum Rooftop',
  subtitle: 'Mroczny dach świątyni żelaznego kultu',
  halfWidth: ARENA_HALF_WIDTH,
  maxZ: ARENA_MAX_Z,
  wallSplatMargin: WALL_SPLAT_MARGIN,
  palette: {
    sky: '#0b0c12',
    fog: '#140f14',
    stoneLight: '#333642',
    stoneDark: '#1b1d26',
    accentCrimson: '#b81d2a',
    emberGold: '#f59e0b'
  }
};
