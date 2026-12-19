import {
  HITSTOP_HEAVY,
  HITSTOP_LIGHT,
  HITSTOP_MEDIUM,
  HITSTOP_SUPER
} from '../../engine/constants.ts';
import type { CharacterDef, MoveData } from '../../engine/types.ts';

type Spec = Omit<MoveData, 'launches' | 'knockdown' | 'meterGain' | 'exCost' | 'hitstop'> &
  Partial<Pick<MoveData, 'launches' | 'knockdown' | 'meterGain' | 'exCost' | 'hitstop'>>;

const mv = (s: Spec): MoveData => ({
  launches: false,
  knockdown: false,
  meterGain: 8,
  exCost: 0,
  hitstop: HITSTOP_MEDIUM,
  ...s
});

export const MARCUS: CharacterDef = {
  id: 'marcus',
  name: 'MARCUS',
  title: 'Office Brawler',
  archetype: 'Grappler / Bruiser (Tekken)',
  bio: 'Menedżer z piekła rodem. Wolny, ale każdy cios to wypowiedzenie umowy. Chwyty, pancerz i tryb „nadgodziny”.',
  stats: { power: 5, speed: 3, range: 3, difficulty: 2 },
  colors: {
    primary: '#e5e7eb',
    secondary: '#374151',
    accent: '#b91c1c',
    skin: '#e0ac8a',
    glow: '#60a5fa'
  },
  walkSpeed: 0.064,
  backWalkSpeed: 0.049,
  jumpVelocity: 0.33,
  sidestepSpeed: 0.105,
  moves: {
    jab: mv({
      id: 'jab', name: 'Briefcase Check', input: '1', category: 'NORMAL', height: 'HIGH',
      damage: 7, startup: 10, active: 3, recovery: 12, onHit: 6, onBlock: 1, pushback: 0.45,
      hitstop: HITSTOP_LIGHT, meterGain: 7, cancelWindow: [10, 15],
      cancelInto: ['mid_straight', 'combo_mid_b2', 'spinning_high', 'combo_kick_b4', 'overtime_lariat', 'iron_sweep', 'corporate_slam', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 0.88, offsetY: 1.48, width: 1.1, height: 0.48, depth: 0.62 }
    }),
    mid_straight: mv({
      id: 'mid_straight', name: 'Deadline Hook', input: '2', category: 'NORMAL', height: 'MID',
      damage: 13, startup: 13, active: 3, recovery: 16, onHit: 4, onBlock: -4, pushback: 0.55,
      meterGain: 10, cancelWindow: [13, 18],
      cancelInto: ['spinning_high', 'combo_axe_d4', 'combo_kick_b4', 'overtime_lariat', 'corporate_slam', 'df2_launcher', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 0.98, offsetY: 1.0, width: 1.28, height: 0.68, depth: 0.64 }
    }),
    down_poke: mv({
      id: 'down_poke', name: 'Stapler Jab', input: 'D+1', category: 'NORMAL', height: 'MID',
      damage: 7, startup: 11, active: 3, recovery: 15, onHit: 5, onBlock: -4, pushback: 0.45,
      hitstop: HITSTOP_LIGHT, meterGain: 7, crouchProfile: true, cancelWindow: [11, 16],
      cancelInto: ['mid_straight', 'combo_mid_b2', 'df2_launcher', 'overtime_lariat', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 0.9, offsetY: 0.82, width: 1.12, height: 0.54, depth: 0.64 }
    }),
    combo_mid_b2: mv({
      id: 'combo_mid_b2', name: 'Contract Slap', input: 'B+2', category: 'NORMAL', height: 'MID',
      damage: 13, startup: 14, active: 3, recovery: 18, onHit: 7, onBlock: -5, pushback: 0.52,
      meterGain: 10, cancelWindow: [14, 19],
      cancelInto: ['spinning_high', 'combo_axe_d4', 'overtime_lariat', 'corporate_slam', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 1.02, offsetY: 1.12, width: 1.32, height: 0.7, depth: 0.7 }
    }),
    overtime_lariat: mv({
      id: 'overtime_lariat', name: 'Overtime Lariat', input: 'F+2', category: 'SPECIAL', height: 'MID',
      damage: 16, startup: 16, active: 4, recovery: 21, onHit: 6, onBlock: -9, pushback: 0.55,
      hitstop: HITSTOP_HEAVY, meterGain: 13, wallSplat: true, armorFrames: [6, 14],
      hitbox: { offsetX: 1.1, offsetY: 1.2, width: 1.5, height: 0.7, depth: 0.7 }
    }),
    df2_launcher: mv({
      id: 'df2_launcher', name: 'Promotion Uppercut', input: 'D+2', category: 'SPECIAL', height: 'MID',
      damage: 15, startup: 16, active: 3, recovery: 25, onHit: 14, onBlock: -14, pushback: 0.35,
      hitstop: HITSTOP_HEAVY, meterGain: 14, launches: true,
      hitbox: { offsetX: 0.94, offsetY: 1.0, width: 1.22, height: 0.85, depth: 0.66 }
    }),
    low_shin_kick: mv({
      id: 'low_shin_kick', name: 'Under-Desk Kick', input: '3', category: 'NORMAL', height: 'LOW',
      damage: 9, startup: 14, active: 3, recovery: 18, onHit: 1, onBlock: -12, pushback: 0.35,
      hitstop: HITSTOP_LIGHT, crouchProfile: true, cancelWindow: [14, 19],
      cancelInto: ['iron_sweep', 'combo_axe_d4', 'mid_straight', 'ex_boardroom_breaker'],
      hitbox: { offsetX: 0.96, offsetY: 0.36, width: 1.28, height: 0.52, depth: 0.65 }
    }),
    iron_sweep: mv({
      id: 'iron_sweep', name: 'Chair-Leg Sweep', input: 'D+3', category: 'SPECIAL', height: 'LOW',
      damage: 14, startup: 19, active: 3, recovery: 25, onHit: 22, onBlock: -16, pushback: 0.3,
      hitstop: HITSTOP_HEAVY, meterGain: 12, knockdown: true, crouchProfile: true,
      hitbox: { offsetX: 1.12, offsetY: 0.34, width: 1.52, height: 0.54, depth: 1.45 }
    }),
    spinning_high: mv({
      id: 'spinning_high', name: 'Coffee Mug Backfist', input: '4', category: 'NORMAL', height: 'HIGH',
      damage: 15, startup: 12, active: 3, recovery: 17, onHit: 7, onBlock: -3, pushback: 0.55,
      meterGain: 10, launchesOnCounter: true, cancelWindow: [12, 17],
      cancelInto: ['combo_axe_d4', 'overtime_lariat', 'corporate_slam', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 1.0, offsetY: 1.5, width: 1.3, height: 0.5, depth: 0.65 }
    }),
    combo_axe_d4: mv({
      id: 'combo_axe_d4', name: 'Filing Cabinet Smash', input: 'D+4', category: 'SPECIAL', height: 'MID',
      damage: 16, startup: 18, active: 4, recovery: 23, onHit: 20, onBlock: -12, pushback: 0.38,
      hitstop: HITSTOP_HEAVY, meterGain: 12, knockdown: true, wallSplat: true,
      hitbox: { offsetX: 1.06, offsetY: 0.96, width: 1.38, height: 0.92, depth: 0.78 }
    }),
    combo_kick_b4: mv({
      id: 'combo_kick_b4', name: 'Executive Shoulder Check', input: 'B+4', category: 'SPECIAL', height: 'MID',
      damage: 15, startup: 15, active: 3, recovery: 21, onHit: 10, onBlock: -10, pushback: 0.5,
      hitstop: HITSTOP_HEAVY, meterGain: 12, armorFrames: [4, 12], wallSplat: true,
      cancelWindow: [15, 20], cancelInto: ['overtime_lariat', 'ex_boardroom_breaker', 'rage_art'],
      hitbox: { offsetX: 1.04, offsetY: 1.08, width: 1.38, height: 0.78, depth: 0.75 }
    }),
    corporate_slam: mv({
      id: 'corporate_slam', name: 'Performance Review Tackle', input: 'F+4', category: 'SPECIAL', height: 'MID',
      damage: 18, startup: 15, active: 4, recovery: 26, onHit: 16, onBlock: -18, pushback: 0.3,
      hitstop: HITSTOP_HEAVY, meterGain: 14, launches: true, wallSplat: true,
      hitbox: { offsetX: 1.0, offsetY: 1.0, width: 1.4, height: 0.9, depth: 0.8 }
    }),
    ex_boardroom_breaker: mv({
      id: 'ex_boardroom_breaker', name: 'EX Boardroom Breaker', input: 'EX (O)', category: 'EX', height: 'MID',
      damage: 22, startup: 14, active: 4, recovery: 22, onHit: 20, onBlock: -12, pushback: 0.45,
      hitstop: HITSTOP_HEAVY + 2, meterGain: 0, exCost: 100, armorFrames: [3, 12],
      wallSplat: true, knockdown: true,
      hitbox: { offsetX: 1.15, offsetY: 1.02, width: 1.5, height: 0.86, depth: 1.4 }
    }),
    shoulder_throw: mv({
      id: 'shoulder_throw', name: 'HR Powerbomb', input: 'THROW (L / 1+3)', category: 'THROW', height: 'THROW',
      damage: 19, startup: 11, active: 3, recovery: 23, onHit: 22, onBlock: 0, pushback: 0.5,
      hitstop: HITSTOP_HEAVY, meterGain: 14, knockdown: true,
      hitbox: { offsetX: 0.78, offsetY: 1.12, width: 1.25, height: 0.9, depth: 0.75 }
    }),
    rage_art: mv({
      id: 'rage_art', name: 'FATAL BLOW: Hostile Takeover', input: 'RAGE (O ≤30% HP)', category: 'SUPER', height: 'MID',
      damage: 34, startup: 20, active: 5, recovery: 36, onHit: 28, onBlock: -24, pushback: 0.3,
      hitstop: HITSTOP_SUPER, meterGain: 0, knockdown: true, wallSplat: true,
      armorFrames: [8, 19], superFreezeFrames: 38, isRageArt: true,
      hitbox: { offsetX: 1.25, offsetY: 1.02, width: 1.8, height: 0.92, depth: 1.2 }
    }),
    finisher: mv({
      id: 'finisher', name: 'FATALITY: Terminated!', input: 'FINISHER (O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 22, active: 6, recovery: 40, onHit: 60, onBlock: 0, pushback: 0.8,
      hitstop: HITSTOP_SUPER + 4, meterGain: 0, knockdown: true, superFreezeFrames: 45, isFinisher: true,
      finisherType: 'FATALITY',
      hitbox: { offsetX: 1.15, offsetY: 1.05, width: 2.1, height: 1.5, depth: 1.2 }
    }),
    finisher_brutality: mv({
      id: 'finisher_brutality', name: 'BRUTALITY: Red Tape Shredder', input: 'FINISHER (F+O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 19, active: 7, recovery: 34, onHit: 60, onBlock: 0, pushback: 0.85,
      hitstop: HITSTOP_SUPER + 2, meterGain: 0, knockdown: true, superFreezeFrames: 26, isFinisher: true,
      finisherType: 'BRUTALITY',
      hitbox: { offsetX: 1.25, offsetY: 1.05, width: 2.2, height: 1.5, depth: 1.25 }
    }),
    finisher_overdrive: mv({
      id: 'finisher_overdrive', name: 'OVERDRIVE: Golden Parachute Drop', input: 'FINISHER (D+O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 21, active: 6, recovery: 38, onHit: 60, onBlock: 0, pushback: 0.8,
      hitstop: HITSTOP_SUPER + 6, meterGain: 0, launches: true, knockdown: true, superFreezeFrames: 36, isFinisher: true,
      finisherType: 'OVERDRIVE',
      hitbox: { offsetX: 1.2, offsetY: 1.15, width: 2.25, height: 1.65, depth: 1.25 }
    })
  },
  comboRoutes: [
    { name: 'Morning Briefing', input: '1 → 2 → 4', hits: '3 HITS', note: 'Szybkie target combo, konczy wysokim backfistem (CH launcher).', difficulty: 'EASY' },
    { name: 'Low Audit Trap', input: '3 → D+4', hits: '2 HITS', note: 'Podciecie Low cancelowane w mocny Wall Splat slam.', difficulty: 'EASY' },
    { name: 'Overtime Rush', input: 'D+1 → 2 → F+2', hits: '3 HITS', note: 'Bezpieczny check w kucaniu przechodzacy w armored lariat.', difficulty: 'MID' },
    { name: 'Contract Breaker', input: '1 → B+2 → D+4', hits: '3 HITS', note: 'Nacisk Mid/Mid z duzym pushbackiem i knockdownem.', difficulty: 'MID' },
    { name: 'Corner Executive', input: 'B+4 → F+2 → EX (O)', hits: '3 HITS', note: 'Armored bark + Wall Splat + EX Boardroom Breaker.', difficulty: 'PRO' },
    { name: 'Promotion Juggle', input: 'D+2 → 1 → 2 → F+4', hits: '4 HITS', note: 'Pelny juggle z wybicia D+2 (lub zakoncz RAGE O).', difficulty: 'PRO' }
  ]
};
