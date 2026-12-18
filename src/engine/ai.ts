import { createEmptyInput } from './input.ts';
import type { AiDifficulty, FighterSnapshot, InputState, MatchSnapshot } from './types.ts';

interface DelayedObservation {
  p1State: FighterSnapshot['state'];
  p1MoveId: string | null;
  p1X: number;
  p1Z: number;
  p2X: number;
  p2Z: number;
  p2Hp: number;
  p2Meter: number;
  p2Rage: boolean;
  p1Dizzy: boolean;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getReactionDelayFrames(difficulty: AiDifficulty): number {
  switch (difficulty) {
    case 'EASY':
      return 20;
    case 'MEDIUM':
      return 16;
    case 'HARD':
      return 12;
  }
}

export class FightingAI {
  private difficulty: AiDifficulty;
  private rng: () => number;
  private observationQueue: DelayedObservation[] = [];
  private activeActionFrames = 0;
  private currentAction: InputState = createEmptyInput();

  constructor(difficulty: AiDifficulty = 'MEDIUM', seed = 1337) {
    this.difficulty = difficulty;
    this.rng = createMulberry32(seed);
  }

  setDifficulty(difficulty: AiDifficulty): void {
    this.difficulty = difficulty;
    this.observationQueue = [];
  }

  reset(seed = 1337): void {
    this.rng = createMulberry32(seed);
    this.observationQueue = [];
    this.activeActionFrames = 0;
    this.currentAction = createEmptyInput();
  }

  computeInput(snapshot: MatchSnapshot): InputState {
    if (snapshot.phase !== 'FIGHTING' && snapshot.phase !== 'FINISHER_WINDOW') {
      this.observationQueue = [];
      return createEmptyInput();
    }

    const delay = getReactionDelayFrames(this.difficulty);
    this.observationQueue.push({
      p1State: snapshot.p1.state,
      p1MoveId: snapshot.p1.currentMoveId,
      p1X: snapshot.p1.x,
      p1Z: snapshot.p1.z,
      p2X: snapshot.p2.x,
      p2Z: snapshot.p2.z,
      p2Hp: snapshot.p2.hp,
      p2Meter: snapshot.p2.exMeter,
      p2Rage: snapshot.p2.rageActive,
      p1Dizzy: snapshot.p1.state === 'DIZZY_FINISH'
    });

    // Wait until reaction delay buffer has accumulated — AI NEVER reads current-frame inputs!
    if (this.observationQueue.length <= delay) {
      return createEmptyInput();
    }

    const obs = this.observationQueue.shift()!;

    if (this.activeActionFrames > 0) {
      this.activeActionFrames--;
      return { ...this.currentAction };
    }

    const next = createEmptyInput();
    const dx = obs.p1X - obs.p2X;
    const dist = Math.abs(dx);
    const moveTowardLeft = dx < 0;
    const forwardKey = moveTowardLeft ? 'left' : 'right';
    const backKey = moveTowardLeft ? 'right' : 'left';

    const aggression =
      this.difficulty === 'EASY' ? 0.35 : this.difficulty === 'MEDIUM' ? 0.58 : 0.78;
    const blockChance =
      this.difficulty === 'EASY' ? 0.25 : this.difficulty === 'MEDIUM' ? 0.55 : 0.78;

    // Finisher when player is dizzy
    if (obs.p1Dizzy) {
      if (dist > 1.8) {
        next[forwardKey] = true;
        this.activeActionFrames = 6;
      } else {
        next.exBtn = true;
        this.activeActionFrames = 4;
      }
      this.currentAction = next;
      return next;
    }

    // Delayed defensive reaction if opponent was seen attacking `delay` frames ago
    const opponentAttacking =
      obs.p1State === 'ATTACK_STARTUP' || obs.p1State === 'ATTACK_ACTIVE';
    if (opponentAttacking && dist < 2.3 && this.rng() < blockChance) {
      next[backKey] = true;
      if (obs.p1MoveId === 'low_shin_kick' || obs.p1MoveId === 'iron_sweep') {
        next.down = true;
      }
      this.activeActionFrames = 14;
      this.currentAction = next;
      return next;
    }

    const roll = this.rng();

    // Close range (< 1.85)
    if (dist < 1.85) {
      if (obs.p2Rage && roll < 0.22) {
        next.exBtn = true;
        this.activeActionFrames = 4;
      } else if (roll < aggression * 0.35) {
        next.p1 = true;
        this.activeActionFrames = 6;
      } else if (roll < aggression * 0.6) {
        next.down = true;
        next.k1 = true;
        this.activeActionFrames = 8;
      } else if (roll < aggression * 0.8) {
        next.down = true;
        next.p2 = true;
        this.activeActionFrames = 6;
      } else if (roll < aggression) {
        next.throwBtn = true;
        this.activeActionFrames = 5;
      } else if (roll < 0.88) {
        next[backKey] = true;
        this.activeActionFrames = 10;
      } else {
        next.sidestepIn = true;
        this.activeActionFrames = 4;
      }
      this.currentAction = next;
      return next;
    }

    // Mid range (1.85..3.8)
    if (dist < 3.8) {
      if (obs.p2Meter >= 100 && roll < 0.18 * aggression) {
        next.exBtn = true;
        this.activeActionFrames = 4;
      } else if (roll < aggression * 0.45) {
        next[forwardKey] = true;
        next.p2 = true;
        this.activeActionFrames = 6;
      } else if (roll < aggression * 0.72) {
        next[forwardKey] = true;
        this.activeActionFrames = 12;
      } else if (roll < 0.85) {
        next.k2 = true;
        this.activeActionFrames = 6;
      } else {
        next.sidestepOut = true;
        this.activeActionFrames = 4;
      }
      this.currentAction = next;
      return next;
    }

    // Far range (>= 3.8)
    if (snapshot.p2.characterId === 'vex' && roll < 0.35 * aggression) {
      if (this.rng() < 0.55) {
        next.k2 = true; // Hellfire Kunai
      } else {
        next[forwardKey] = true;
        next.k2 = true; // Phantom Teleport
      }
      this.activeActionFrames = 6;
    } else {
      next[forwardKey] = true;
      this.activeActionFrames = 16;
    }
    this.currentAction = next;
    return next;
  }
}
