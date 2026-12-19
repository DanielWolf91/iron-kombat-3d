import { MOVES_100 } from '../data/moves100.ts';
import type { CatalogMoveDef } from '../data/moves100.ts';

export interface AnimPose {
  pelvisY: number;
  torsoLeanZ: number;
  torsoTwistY: number;
  headNodZ: number;
  lShoulderZ: number;
  lShoulderX: number;
  lElbowZ: number;
  rShoulderZ: number;
  rShoulderX: number;
  rElbowZ: number;
  lHipZ: number;
  lKneeZ: number;
  rHipZ: number;
  rKneeZ: number;
}

export interface MoveAnimDef {
  id: string;
  moveId: string;
  startup: AnimPose;
  active: AnimPose;
  spinZ: number;
  smearScale: number;
  bodyBobY: number;
  durationFrames: number;
}

const BASE: AnimPose = {
  pelvisY: 0.94,
  torsoLeanZ: -0.1,
  torsoTwistY: -0.24,
  headNodZ: 0.06,
  lShoulderZ: 0.72,
  lShoulderX: 0.16,
  lElbowZ: 1.05,
  rShoulderZ: 0.52,
  rShoulderX: -0.16,
  rElbowZ: 1.25,
  lHipZ: 0.24,
  lKneeZ: -0.34,
  rHipZ: -0.26,
  rKneeZ: -0.18
};

/** Deterministic pseudo-random offset in [-1, 1] keyed by move index so every animation is unique. */
function hashOffset(index: number, salt: number): number {
  const s = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

function buildAnimForMove(m: CatalogMoveDef): MoveAnimDef {
  const i = m.index;
  const v = (salt: number, amp: number) => hashOffset(i, salt) * amp;
  const isLeft = i % 2 === 0;
  const isSpin = m.tags.includes('spin');
  const isAir = m.category === 'AIR' || m.tags.includes('air');
  const isLow = m.height === 'LOW' || m.category === 'LOW';
  const isKick = m.category === 'KICK' || m.name.toLowerCase().includes('kick') || m.name.toLowerCase().includes('heel');
  const isThrow = m.category === 'THROW';
  const isSuper = m.category === 'SUPER' || m.category === 'FINISHER';

  let startup: AnimPose = { ...BASE };
  let active: AnimPose = { ...BASE };
  let spinZ = 0;
  let smearScale = 1.0;
  let bodyBobY = 0;

  if (isSuper) {
    startup = {
      ...BASE,
      pelvisY: 0.7 + v(1, 0.08),
      torsoLeanZ: -0.36 + v(2, 0.1),
      torsoTwistY: -0.82 + v(3, 0.2),
      lShoulderZ: -0.7 + v(4, 0.3),
      rShoulderZ: -0.65 + v(5, 0.3),
      lElbowZ: 1.35,
      rElbowZ: 1.35,
      lHipZ: 0.62,
      lKneeZ: -0.95,
      rHipZ: -0.42
    };
    active = {
      ...BASE,
      pelvisY: m.tags.includes('overdrive') ? 1.28 : 1.0 + v(6, 0.14),
      torsoLeanZ: 0.26 + v(7, 0.22),
      torsoTwistY: 0.85 + v(8, 0.35),
      lShoulderZ: 1.9 + v(9, 0.45),
      rShoulderZ: 2.2 + v(10, 0.35),
      lElbowZ: 0.08,
      rElbowZ: 0.06,
      lHipZ: 0.45 + v(11, 0.25),
      rHipZ: -0.45
    };
    spinZ = m.tags.includes('overdrive') ? -0.35 : isSpin ? 1.2 : 0;
    smearScale = 1.9;
    bodyBobY = m.tags.includes('overdrive') ? 0.65 : 0.18;
  } else if (isThrow) {
    startup = {
      ...BASE,
      pelvisY: 0.82 + v(1, 0.06),
      torsoLeanZ: -0.35,
      lShoulderZ: 1.65 + v(2, 0.2),
      rShoulderZ: 1.7 + v(3, 0.2),
      lElbowZ: 0.35,
      rElbowZ: 0.35,
      lHipZ: 0.56,
      rHipZ: -0.42
    };
    active = {
      ...BASE,
      pelvisY: 0.88 + v(4, 0.08),
      torsoLeanZ: 0.34 + v(5, 0.28),
      torsoTwistY: (isLeft ? -1 : 1) * (0.88 + v(6, 0.2)),
      lShoulderZ: 2.3 + v(7, 0.2),
      rShoulderZ: 2.25 + v(8, 0.2),
      lElbowZ: 0.2,
      rElbowZ: 0.2
    };
    spinZ = isSpin ? 1.8 : 0.25;
    smearScale = 1.4;
    bodyBobY = 0.2;
  } else if (isLow) {
    startup = {
      ...BASE,
      pelvisY: 0.56 + v(1, 0.06),
      torsoLeanZ: -0.25 + v(2, 0.15),
      torsoTwistY: (isLeft ? -1 : 1) * 0.55,
      lHipZ: 0.92,
      lKneeZ: -1.45,
      rHipZ: -0.55,
      rKneeZ: -1.1
    };
    active = {
      ...BASE,
      pelvisY: 0.44 + v(3, 0.08),
      torsoLeanZ: 0.4 + v(4, 0.12),
      torsoTwistY: (isLeft ? 1 : -1) * (0.85 + v(5, 0.2)),
      rHipZ: 1.38 + v(6, 0.18),
      rKneeZ: -0.06,
      lHipZ: -0.82,
      lKneeZ: -1.18,
      lShoulderZ: -0.45,
      rShoulderZ: 0.35 + v(7, 0.35)
    };
    spinZ = isSpin ? 0.45 : 0;
    smearScale = 1.25;
  } else if (isAir) {
    startup = {
      ...BASE,
      pelvisY: 1.04,
      torsoLeanZ: 0.2 + v(1, 0.12),
      torsoTwistY: (isLeft ? -1 : 1) * 0.45,
      lHipZ: 0.9,
      lKneeZ: -1.4,
      rHipZ: 0.6,
      rKneeZ: -1.15
    };
    active = {
      ...BASE,
      pelvisY: 1.18 + v(2, 0.12),
      torsoLeanZ: -0.35 + v(3, 0.28),
      torsoTwistY: (isLeft ? 1 : -1) * 0.72,
      lShoulderZ: isKick ? 0.3 : 1.85 + v(4, 0.25),
      rShoulderZ: isKick ? -0.35 : 1.65 + v(5, 0.25),
      lElbowZ: 0.18,
      rElbowZ: 0.15,
      rHipZ: isKick ? 1.55 + v(6, 0.22) : 0.7,
      rKneeZ: isKick ? -0.08 : -1.05,
      lHipZ: isKick ? -0.35 : 0.85
    };
    spinZ = isSpin ? 2.4 : 0.22;
    smearScale = 1.45;
    bodyBobY = 0.72;
  } else if (isKick) {
    startup = {
      ...BASE,
      pelvisY: 0.86 + v(1, 0.08),
      torsoLeanZ: 0.22 + v(2, 0.14),
      torsoTwistY: (isLeft ? -1 : 1) * (0.52 + v(3, 0.18)),
      rHipZ: 0.95 + v(4, 0.25),
      rKneeZ: -1.55
    };
    active = {
      ...BASE,
      pelvisY: 0.9 + v(5, 0.08),
      torsoLeanZ: 0.42 + v(6, 0.22),
      torsoTwistY: (isLeft ? 1 : -1) * (0.85 + v(7, 0.25)),
      rHipZ: (m.height === 'HIGH' ? 1.82 : 1.38) + v(8, 0.22),
      rKneeZ: -0.06,
      lHipZ: -0.32,
      lKneeZ: -0.25,
      lShoulderZ: 0.55,
      rShoulderZ: -0.45
    };
    spinZ = isSpin ? 1.65 : 0;
    smearScale = 1.38;
  } else {
    // Punch / Moving / Heavy / Special strike variations with distinct arm/hip arcs
    const lead = isLeft ? 'l' : 'r';
    const trail = isLeft ? 'r' : 'l';
    startup = {
      ...BASE,
      pelvisY: 0.86 + v(1, 0.06),
      torsoLeanZ: 0.14 + v(2, 0.16),
      torsoTwistY: (isLeft ? 1 : -1) * (0.58 + v(3, 0.24)),
      [`${lead}ShoulderZ`]: -0.45 + v(4, 0.32),
      [`${lead}ElbowZ`]: 1.25,
      [`${trail}ShoulderZ`]: 0.62,
      [`${trail}ElbowZ`]: 1.4
    } as AnimPose;
    active = {
      ...BASE,
      pelvisY: 0.88 + v(5, 0.08),
      torsoLeanZ: -0.32 + v(6, 0.24),
      torsoTwistY: (isLeft ? -1 : 1) * (0.78 + v(7, 0.3)),
      [`${lead}ShoulderZ`]: (m.height === 'HIGH' ? 1.88 : 1.56) + v(8, 0.28),
      [`${lead}ShoulderX`]: v(9, 0.42),
      [`${lead}ElbowZ`]: m.tags.includes('hook') || m.tags.includes('elbow') ? 0.68 : 0.06,
      [`${trail}ShoulderZ`]: 0.28 + v(10, 0.24),
      [`${trail}ElbowZ`]: 1.48,
      lHipZ: 0.42 + v(11, 0.16),
      rHipZ: -0.42 + v(12, 0.16)
    } as AnimPose;
    spinZ = isSpin ? 1.0 : 0;
    smearScale = m.category === 'HEAVY' ? 1.65 : m.category === 'SPECIAL' ? 1.5 : 1.15;
    bodyBobY = m.tags.includes('launcher') ? 0.24 : 0;
  }

  return {
    id: m.animationId,
    moveId: m.id,
    startup,
    active,
    spinZ,
    smearScale,
    bodyBobY,
    durationFrames: m.startup + m.active + m.recovery
  };
}

export const MOVE_ANIMATIONS_100: Record<string, MoveAnimDef> = Object.fromEntries(
  MOVES_100.map((m) => [m.animationId, buildAnimForMove(m)])
);

export const MOVE_ANIMATION_LIST: MoveAnimDef[] = MOVES_100.map((m) => MOVE_ANIMATIONS_100[m.animationId]);
