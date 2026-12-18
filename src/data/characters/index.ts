import type { CharacterDef, CharacterId } from '../../engine/types.ts';
import { KAZE } from './kaze.ts';
import { VEX } from './vex.ts';
import { MARCUS } from './marcus.ts';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  kaze: KAZE,
  vex: VEX,
  marcus: MARCUS
};

export const CHARACTER_LIST: CharacterDef[] = [KAZE, VEX, MARCUS];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS[id];
}
