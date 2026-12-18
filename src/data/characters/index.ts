import type { CharacterDef, CharacterId } from '../../engine/types.ts';
import { KAZE } from './kaze.ts';
import { VEX } from './vex.ts';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  kaze: KAZE,
  vex: VEX
};

export const CHARACTER_LIST: CharacterDef[] = [KAZE, VEX];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS[id];
}
