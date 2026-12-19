import type { CharacterDef, CharacterId } from '../../engine/types.ts';
import { KAZE } from './kaze.ts';
import { VEX } from './vex.ts';
import { MARCUS } from './marcus.ts';
import { NOVA } from './nova.ts';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  kaze: KAZE,
  vex: VEX,
  marcus: MARCUS,
  nova: NOVA
};

export const CHARACTER_LIST: CharacterDef[] = [KAZE, VEX, MARCUS, NOVA];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS[id];
}
