export const FIXED_FPS = 60;
export const FIXED_DT = 1 / FIXED_FPS;

export const ARENA_HALF_WIDTH = 6.5;
export const WALL_SPLAT_MARGIN = 0.75;
export const ARENA_MAX_Z = 1.4;

export const MAX_HP = 100;
export const MAX_EX_METER = 300;
export const EX_SEGMENT_COST = 100;
export const RAGE_THRESHOLD = 30;

export const ROUND_TIME_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;

export const INPUT_BUFFER_FRAMES = 8;
export const INPUT_HISTORY_MAX = 14;

export const DAMAGE_SCALING = [1.0, 0.85, 0.70, 0.55, 0.45, 0.35, 0.30] as const;

export const MAX_JUGGLE_HITS = 6;
export const BASE_GRAVITY = -0.024;
export const JUGGLE_GRAVITY_STEP = 0.28;
export const JUGGLE_VY_DECAY = 0.78;
export const LAUNCH_INITIAL_VY = 0.34;
export const JUGGLE_RELAUNCH_VY = 0.26;

export const PUSHBOX_WIDTH = 0.85;
export const PUSHBOX_HEIGHT = 1.8;
export const PUSHBOX_CROUCH_HEIGHT = 1.05;
export const PUSHBOX_DEPTH = 0.75;

export const HURTBOX_STAND_WIDTH = 0.82;
export const HURTBOX_STAND_HEIGHT = 1.85;
export const HURTBOX_CROUCH_HEIGHT = 1.1;
export const HURTBOX_DEPTH = 0.72;

export const THROW_TECH_WINDOW = 10;
export const FINISHER_WINDOW_FRAMES = 240;
export const INTRO_DURATION_FRAMES = 90;
export const ROUND_OVER_DURATION_FRAMES = 120;
export const WALL_SPLAT_STUN_FRAMES = 26;
export const KNOCKDOWN_FRAMES = 28;
export const WAKEUP_FRAMES = 16;
export const DASH_DURATION_FRAMES = 14;
export const BACKDASH_DURATION_FRAMES = 13;
export const SIDESTEP_DURATION_FRAMES = 16;
export const REVERSAL_WINDOW_FRAMES = 3;

export const HITSTOP_LIGHT = 3;
export const HITSTOP_MEDIUM = 5;
export const HITSTOP_HEAVY = 7;
export const HITSTOP_COUNTER = 11;
export const HITSTOP_SUPER = 14;

export const TRAINING_AUTO_HEAL_DELAY = 60;
export const DELAYED_HP_DECAY_PER_FRAME = 0.85;
