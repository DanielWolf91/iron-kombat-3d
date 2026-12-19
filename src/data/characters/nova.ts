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

export const NOVA: CharacterDef = {
  id: 'nova',
  name: 'NOVA',
  title: 'Cyber Kickboxer',
  archetype: 'Rushdown Striker (Speed)',
  bio: 'Specjalistka od błyskawicznych kopnięć i cyber-mobilności. Długi zasięg nóg, szybkie target combo i zabójczy Orbital Drop.',
  stats: { power: 3, speed: 5, range: 5, difficulty: 3 },
  colors: {
    primary: '#0ea5e9',
    secondary: '#1e1b4b',
    accent: '#c084fc',
    skin: '#e8c4a6',
    glow: '#38bdf8'
  },
  walkSpeed: 0.075,
  backWalkSpeed: 0.058,
  jumpVelocity: 0.36,
  sidestepSpeed: 0.125,
  moves: {
    jab: mv({
      id: 'jab', name: 'Pulse Jab', input: '1', category: 'NORMAL', height: 'HIGH',
      damage: 6, startup: 10, active: 3, recovery: 11, onHit: 6, onBlock: 1, pushback: 0.45,
      hitstop: HITSTOP_LIGHT, meterGain: 7, cancelWindow: [10, 15],
      cancelInto: ['mid_straight', 'combo_mid_b2', 'spinning_high', 'combo_kick_b4', 'lunging_elbow', 'iron_sweep', 'rising_dragon', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 0.9, offsetY: 1.48, width: 1.12, height: 0.48, depth: 0.62 }
    }),
    mid_straight: mv({
      id: 'mid_straight', name: 'Volt Snap Knee', input: '2', category: 'NORMAL', height: 'MID',
      damage: 12, startup: 12, active: 3, recovery: 15, onHit: 5, onBlock: -4, pushback: 0.52,
      meterGain: 10, cancelWindow: [12, 17],
      cancelInto: ['spinning_high', 'combo_axe_d4', 'combo_kick_b4', 'lunging_elbow', 'rising_dragon', 'df2_launcher', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 1.0, offsetY: 1.0, width: 1.3, height: 0.68, depth: 0.64 }
    }),
    down_poke: mv({
      id: 'down_poke', name: 'Low Thruster Tap', input: 'D+1', category: 'NORMAL', height: 'LOW',
      damage: 6, startup: 12, active: 3, recovery: 14, onHit: 4, onBlock: -5, pushback: 0.44,
      hitstop: HITSTOP_LIGHT, meterGain: 7, crouchProfile: true, cancelWindow: [12, 17],
      cancelInto: ['mid_straight', 'combo_mid_b2', 'df2_launcher', 'lunging_elbow', 'iron_sweep', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 0.94, offsetY: 0.42, width: 1.18, height: 0.52, depth: 0.64 }
    }),
    combo_mid_b2: mv({
      id: 'combo_mid_b2', name: 'Aero Twin Kick', input: 'B+2', category: 'NORMAL', height: 'MID',
      damage: 12, startup: 13, active: 3, recovery: 17, onHit: 6, onBlock: -5, pushback: 0.52,
      meterGain: 10, cancelWindow: [13, 18],
      cancelInto: ['spinning_high', 'combo_axe_d4', 'lunging_elbow', 'rising_dragon', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 1.08, offsetY: 1.12, width: 1.4, height: 0.68, depth: 0.68 }
    }),
    lunging_elbow: mv({
      id: 'lunging_elbow', name: 'Hyper Thrust Kick', input: 'F+2', category: 'SPECIAL', height: 'MID',
      damage: 15, startup: 15, active: 3, recovery: 20, onHit: 6, onBlock: -8, pushback: 0.56,
      hitstop: HITSTOP_HEAVY, meterGain: 13, wallSplat: true,
      hitbox: { offsetX: 1.22, offsetY: 1.04, width: 1.54, height: 0.72, depth: 0.68 }
    }),
    df2_launcher: mv({
      id: 'df2_launcher', name: 'Skyline Flip Kick', input: 'D+2', category: 'SPECIAL', height: 'MID',
      damage: 15, startup: 15, active: 3, recovery: 24, onHit: 14, onBlock: -13, pushback: 0.35,
      hitstop: HITSTOP_HEAVY, meterGain: 14, launches: true,
      hitbox: { offsetX: 0.98, offsetY: 1.05, width: 1.28, height: 0.88, depth: 0.68 }
    }),
    low_shin_kick: mv({
      id: 'low_shin_kick', name: 'Neon Calf Kick', input: '3', category: 'NORMAL', height: 'LOW',
      damage: 8, startup: 13, active: 3, recovery: 17, onHit: 2, onBlock: -11, pushback: 0.36,
      hitstop: HITSTOP_LIGHT, crouchProfile: true, cancelWindow: [13, 18],
      cancelInto: ['iron_sweep', 'combo_axe_d4', 'mid_straight', 'ex_nova_surge'],
      hitbox: { offsetX: 1.02, offsetY: 0.36, width: 1.34, height: 0.52, depth: 0.65 }
    }),
    iron_sweep: mv({
      id: 'iron_sweep', name: 'Ion Slide Sweep', input: 'D+3', category: 'SPECIAL', height: 'LOW',
      damage: 13, startup: 18, active: 4, recovery: 24, onHit: 20, onBlock: -16, pushback: 0.3,
      hitstop: HITSTOP_HEAVY, meterGain: 12, knockdown: true, crouchProfile: true,
      hitbox: { offsetX: 1.16, offsetY: 0.34, width: 1.56, height: 0.54, depth: 1.4 }
    }),
    spinning_high: mv({
      id: 'spinning_high', name: 'Comet Crescent', input: '4', category: 'NORMAL', height: 'HIGH',
      damage: 14, startup: 12, active: 3, recovery: 16, onHit: 7, onBlock: -2, pushback: 0.56,
      meterGain: 11, launchesOnCounter: true, cancelWindow: [12, 17],
      cancelInto: ['combo_axe_d4', 'lunging_elbow', 'rising_dragon', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 1.08, offsetY: 1.5, width: 1.42, height: 0.52, depth: 1.45 }
    }),
    combo_axe_d4: mv({
      id: 'combo_axe_d4', name: 'Gravity Heel Drop', input: 'D+4', category: 'SPECIAL', height: 'MID',
      damage: 15, startup: 17, active: 4, recovery: 22, onHit: 18, onBlock: -11, pushback: 0.4,
      hitstop: HITSTOP_HEAVY, meterGain: 12, knockdown: true, wallSplat: true,
      hitbox: { offsetX: 1.1, offsetY: 1.0, width: 1.42, height: 0.94, depth: 0.74 }
    }),
    combo_kick_b4: mv({
      id: 'combo_kick_b4', name: 'Orbit Wheel Kick', input: 'B+4', category: 'SPECIAL', height: 'HIGH',
      damage: 13, startup: 13, active: 3, recovery: 18, onHit: 9, onBlock: -3, pushback: 0.52,
      meterGain: 12, wallSplat: true, cancelWindow: [13, 18],
      cancelInto: ['lunging_elbow', 'rising_dragon', 'ex_nova_surge', 'rage_art'],
      hitbox: { offsetX: 1.12, offsetY: 1.42, width: 1.44, height: 0.62, depth: 1.15 }
    }),
    rising_dragon: mv({
      id: 'rising_dragon', name: 'Jet Flash Knee', input: 'F+4', category: 'SPECIAL', height: 'MID',
      damage: 17, startup: 12, active: 4, recovery: 29, onHit: 16, onBlock: -23, pushback: 0.3,
      hitstop: HITSTOP_HEAVY, meterGain: 15, launches: true, invincibleFrames: [1, 10],
      hitbox: { offsetX: 0.92, offsetY: 1.1, width: 1.2, height: 1.08, depth: 0.7 }
    }),
    ex_nova_surge: mv({
      id: 'ex_nova_surge', name: 'EX Supernova Kick', input: 'EX (O)', category: 'EX', height: 'MID',
      damage: 21, startup: 13, active: 4, recovery: 21, onHit: 18, onBlock: -12, pushback: 0.44,
      hitstop: HITSTOP_HEAVY + 2, meterGain: 0, exCost: 100, launches: true, wallSplat: true,
      hitbox: { offsetX: 1.2, offsetY: 1.04, width: 1.6, height: 0.88, depth: 1.4 }
    }),
    shoulder_throw: mv({
      id: 'shoulder_throw', name: 'Cyber Hurricanrana', input: 'THROW (L / 1+3)', category: 'THROW', height: 'THROW',
      damage: 15, startup: 11, active: 3, recovery: 21, onHit: 20, onBlock: 0, pushback: 0.5,
      hitstop: HITSTOP_HEAVY, meterGain: 14, knockdown: true,
      hitbox: { offsetX: 0.82, offsetY: 1.12, width: 1.28, height: 0.9, depth: 0.75 }
    }),
    rage_art: mv({
      id: 'rage_art', name: 'RAGE ART: Starlight Barrage', input: 'RAGE (O ≤30% HP)', category: 'SUPER', height: 'MID',
      damage: 34, startup: 20, active: 5, recovery: 36, onHit: 28, onBlock: -24, pushback: 0.3,
      hitstop: HITSTOP_SUPER, meterGain: 0, knockdown: true, wallSplat: true,
      armorFrames: [8, 19], superFreezeFrames: 38, isRageArt: true,
      hitbox: { offsetX: 1.28, offsetY: 1.04, width: 1.85, height: 0.95, depth: 1.2 }
    }),
    finisher: mv({
      id: 'finisher', name: 'FATALITY: Plasma Guillotine', input: 'FINISHER (O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 21, active: 6, recovery: 38, onHit: 60, onBlock: 0, pushback: 0.8,
      hitstop: HITSTOP_SUPER + 4, meterGain: 0, knockdown: true, superFreezeFrames: 42, isFinisher: true,
      finisherType: 'FATALITY',
      hitbox: { offsetX: 1.2, offsetY: 1.08, width: 2.2, height: 1.55, depth: 1.25 }
    }),
    finisher_brutality: mv({
      id: 'finisher_brutality', name: 'BRUTALITY: Hyper-Kick Blitz', input: 'FINISHER (F+O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 17, active: 7, recovery: 32, onHit: 60, onBlock: 0, pushback: 0.85,
      hitstop: HITSTOP_SUPER + 2, meterGain: 0, knockdown: true, superFreezeFrames: 24, isFinisher: true,
      finisherType: 'BRUTALITY',
      hitbox: { offsetX: 1.28, offsetY: 1.06, width: 2.25, height: 1.5, depth: 1.25 }
    }),
    finisher_overdrive: mv({
      id: 'finisher_overdrive', name: 'OVERDRIVE: Orbital Drop', input: 'FINISHER (D+O)', category: 'FINISHER', height: 'UNBLOCKABLE',
      damage: 100, startup: 19, active: 6, recovery: 36, onHit: 60, onBlock: 0, pushback: 0.8,
      hitstop: HITSTOP_SUPER + 6, meterGain: 0, launches: true, knockdown: true, superFreezeFrames: 34, isFinisher: true,
      finisherType: 'OVERDRIVE',
      hitbox: { offsetX: 1.24, offsetY: 1.15, width: 2.3, height: 1.65, depth: 1.25 }
    })
  },
  comboRoutes: [
    { name: 'Velocity Snap', input: '1 → 2 → 4 → D+4', hits: '4 HITS', note: 'Błyskawiczna kombinacja kopnięć z knockdownem i Wall Splat.', difficulty: 'EASY' },
    { name: 'Ion Low Check', input: '3 → D+3', hits: '2 HITS', note: 'Szybki niski kop cancelowany w Ion Slide Sweep.', difficulty: 'EASY' },
    { name: 'Aero Rush', input: '1 → B+2 → F+2', hits: '3 HITS', note: 'Długi zasięg Mid kończony Hyper Thrust Kick.', difficulty: 'MID' },
    { name: 'Thruster Mixup', input: 'D+1 → 2 → F+4', hits: '3 HITS', note: 'Niski poke w Jet Flash Knee z klatkami nietykalności.', difficulty: 'MID' },
    { name: 'Orbit Wall Break', input: 'B+4 → F+2 → EX (O)', hits: '3 HITS', note: 'Rozbija ścianę areny i przechodzi w juggle.', difficulty: 'PRO' },
    { name: 'Skyline Juggle', input: 'D+2 → 1 → 2 → EX (O)', hits: '4 HITS', note: 'Pełne wybicie w powietrze z EX Supernova Kick.', difficulty: 'PRO' }
  ]
};
