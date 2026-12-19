export type FighterState =
  | 'IDLE'
  | 'WALK_FORWARD'
  | 'WALK_BACKWARD'
  | 'CROUCH'
  | 'JUMP'
  | 'DASH'
  | 'BACKDASH'
  | 'SIDESTEP'
  | 'ATTACK_STARTUP'
  | 'ATTACK_ACTIVE'
  | 'ATTACK_RECOVERY'
  | 'BLOCK_HIGH'
  | 'BLOCK_LOW'
  | 'BLOCKSTUN'
  | 'HITSTUN'
  | 'LAUNCHED'
  | 'KNOCKDOWN'
  | 'WAKEUP'
  | 'THROW_STARTUP'
  | 'THROWN'
  | 'SUPER_FREEZE'
  | 'WALL_SPLAT'
  | 'DIZZY_FINISH'
  | 'VICTORY'
  | 'DEFEAT';

export type HitHeight = 'HIGH' | 'MID' | 'LOW' | 'THROW' | 'UNBLOCKABLE';

export type MoveCategory = 'NORMAL' | 'SPECIAL' | 'EX' | 'THROW' | 'SUPER' | 'FINISHER';

export type CharacterId = 'kaze' | 'vex' | 'marcus' | 'nova';

export type HairStyle = 'SPIKY' | 'SLICK' | 'PONYTAIL' | 'BALD' | 'MASKED';

export type AuraColorId = 'crimson' | 'gold' | 'cyan' | 'emerald';

export interface FighterAppearance {
  displayName?: string;
  jobTitle?: string;
  suitColor?: string;
  faceDataUrl?: string;
  hairStyle?: HairStyle;
  headband?: boolean;
  glasses?: boolean;
  beard?: boolean;
  auraColor?: AuraColorId;
  customModelUrl?: string;
}

export type GameMode = 'VS_AI' | 'LOCAL_2P' | 'TRAINING';

export type AiDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type AutoBlockMode = 'NEVER' | 'ALWAYS' | 'AFTER_FIRST_HIT';

export interface Box3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface HitboxSpec {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  depth: number;
}

export type FinisherType = 'FATALITY' | 'BRUTALITY' | 'OVERDRIVE';

export interface ComboRouteDef {
  name: string;
  input: string;
  hits: string;
  note: string;
  difficulty: 'EASY' | 'MID' | 'PRO';
}

export interface MoveData {
  id: string;
  name: string;
  input: string;
  category: MoveCategory;
  height: HitHeight;
  damage: number;
  startup: number;
  active: number;
  recovery: number;
  onHit: number;
  onBlock: number;
  pushback: number;
  hitstop: number;
  meterGain: number;
  exCost: number;
  launches: boolean;
  launchesOnCounter?: boolean;
  knockdown: boolean;
  wallSplat?: boolean;
  isProjectile?: boolean;
  projectileSpeed?: number;
  isTeleport?: boolean;
  teleportFrame?: number;
  armorFrames?: [number, number];
  invincibleFrames?: [number, number];
  cancelWindow?: [number, number];
  cancelInto?: string[];
  superFreezeFrames?: number;
  isRageArt?: boolean;
  isFinisher?: boolean;
  finisherType?: FinisherType;
  crouchProfile?: boolean;
  hitbox: HitboxSpec;
}

export interface CharacterPalette {
  primary: string;
  secondary: string;
  accent: string;
  skin: string;
  glow: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  archetype: string;
  bio: string;
  stats: {
    power: number;
    speed: number;
    range: number;
    difficulty: number;
  };
  colors: CharacterPalette;
  walkSpeed: number;
  backWalkSpeed: number;
  jumpVelocity: number;
  sidestepSpeed: number;
  moves: Record<string, MoveData>;
  comboRoutes?: ComboRouteDef[];
}

export interface ArenaDef {
  id: string;
  name: string;
  subtitle: string;
  halfWidth: number;
  maxZ: number;
  wallSplatMargin: number;
  palette: {
    sky: string;
    fog: string;
    stoneLight: string;
    stoneDark: string;
    accentCrimson: string;
    emberGold: string;
  };
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  sidestepIn: boolean;
  sidestepOut: boolean;
  p1: boolean;
  p2: boolean;
  k1: boolean;
  k2: boolean;
  throwBtn: boolean;
  exBtn: boolean;
}

export interface InputHistoryEntry {
  dir: string;
  buttons: string[];
  holdFrames: number;
}

export interface FighterSnapshot {
  playerId: 1 | 2;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  hp: number;
  delayedHp: number;
  exMeter: number;
  rageActive: boolean;
  rageUsed: boolean;
  roundsWon: number;
  state: FighterState;
  stateFrame: number;
  stateDuration: number;
  currentMoveId: string | null;
  moveFrame: number;
  hasHitCurrentMove: boolean;
  comboCount: number;
  comboDamage: number;
  juggleHits: number;
  throwTechTimer: number;
  sidestepDir: -1 | 1;
  inputHistory: InputHistoryEntry[];
  pushbox: Box3D;
  hurtbox: Box3D | null;
  activeHitbox: Box3D | null;
}

export interface ProjectileSnapshot {
  id: number;
  ownerId: 1 | 2;
  x: number;
  y: number;
  z: number;
  vx: number;
  damage: number;
  height: HitHeight;
  hitstop: number;
  onHit: number;
  onBlock: number;
  pushback: number;
  box: Box3D;
  color: string;
}

export interface TrainingConfig {
  enabled: boolean;
  showHitboxes: boolean;
  autoBlock: AutoBlockMode;
  autoHeal: boolean;
  resetRequested: boolean;
}

export interface FrameDataTelemetry {
  lastMoveName: string;
  attackerId: 1 | 2;
  startup: number;
  active: number;
  recovery: number;
  advantage: number;
  phase: 'IDLE' | 'STARTUP' | 'ACTIVE' | 'RECOVERY';
  totalFrames: number;
  currentFrame: number;
}

export type MatchPhase = 'INTRO' | 'FIGHTING' | 'FINISHER_WINDOW' | 'ROUND_OVER' | 'MATCH_OVER';

export type CombatEvent =
  | { type: 'ROUND_START'; round: number; isFinalRound: boolean }
  | { type: 'FIGHT'; round: number }
  | { type: 'WHIFF'; attackerId: 1 | 2; moveId: string; x: number; y: number; z: number; heavy: boolean }
  | {
      type: 'HIT';
      attackerId: 1 | 2;
      defenderId: 1 | 2;
      moveId: string;
      damage: number;
      hitstop: number;
      x: number;
      y: number;
      z: number;
      heavy: boolean;
      launches: boolean;
    }
  | {
      type: 'BLOCK';
      attackerId: 1 | 2;
      defenderId: 1 | 2;
      moveId: string;
      hitstop: number;
      x: number;
      y: number;
      z: number;
    }
  | { type: 'COUNTER_HIT'; attackerId: 1 | 2; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'PUNISH'; attackerId: 1 | 2; defenderId: 1 | 2 }
  | { type: 'REVERSAL'; attackerId: 1 | 2 }
  | { type: 'FIRST_ATTACK'; attackerId: 1 | 2 }
  | { type: 'THROW_START'; attackerId: 1 | 2; x: number; y: number; z: number }
  | { type: 'THROW_CONNECT'; attackerId: 1 | 2; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'THROW_EXECUTE'; attackerId: 1 | 2; defenderId: 1 | 2; x: number; y: number; z: number; moveName: string }
  | { type: 'THROW_TECH'; x: number; y: number; z: number }
  | { type: 'WALL_SPLAT'; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'STAGE_BREAK'; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'PARRY'; defenderId: 1 | 2; attackerId: 1 | 2; x: number; y: number; z: number }
  | { type: 'COMBO_BREAKER'; defenderId: 1 | 2; attackerId: 1 | 2; x: number; y: number; z: number }
  | { type: 'KNOCKDOWN'; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'SUPER_FREEZE'; attackerId: 1 | 2; duration: number; moveName: string }
  | { type: 'PROJECTILE_SPAWN'; ownerId: 1 | 2; x: number; y: number; z: number }
  | { type: 'FINISHER_PROMPT'; winnerId: 1 | 2; loserId: 1 | 2 }
  | { type: 'FINISHER_START'; attackerId: 1 | 2; moveName: string }
  | { type: 'FINISHER_IMPACT'; attackerId: 1 | 2; defenderId: 1 | 2; x: number; y: number; z: number }
  | { type: 'KO'; winnerId: 1 | 2 | 0; perfect: boolean; doubleKo: boolean }
  | { type: 'TIME_OVER'; winnerId: 1 | 2 | 0 }
  | { type: 'MATCH_END'; winnerId: 1 | 2 | 0; finisherExecuted: boolean };

export interface MatchSnapshot {
  frame: number;
  round: number;
  phase: MatchPhase;
  phaseFrame: number;
  timerSeconds: number;
  timerSubframes: number;
  hitstopFrames: number;
  superFreezeFrames: number;
  superFreezeAttacker: 1 | 2 | null;
  finisherWindowFrames: number;
  winnerId: 1 | 2 | 0 | null;
  firstAttackAwarded: boolean;
  p1: FighterSnapshot;
  p2: FighterSnapshot;
  projectiles: ProjectileSnapshot[];
  training: TrainingConfig;
  telemetry: FrameDataTelemetry;
}
