import {
  ARENA_HALF_WIDTH,
  BACKDASH_DURATION_FRAMES,
  BASE_GRAVITY,
  DASH_DURATION_FRAMES,
  JUGGLE_GRAVITY_STEP,
  KNOCKDOWN_FRAMES,
  REVERSAL_WINDOW_FRAMES,
  SIDESTEP_DURATION_FRAMES,
  WAKEUP_FRAMES,
  WALL_SPLAT_STUN_FRAMES
} from './constants.ts';
import { getRelativeDirection, isHoldingBack, isHoldingDown } from './input.ts';
import type { InputTracker } from './input.ts';
import type {
  CharacterDef,
  CharacterId,
  CombatEvent,
  FighterState,
  InputState,
  MoveData
} from './types.ts';

export interface FighterInternal {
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
  rageUsed: boolean;
  roundsWon: number;
  state: FighterState;
  stateFrame: number;
  stateDuration: number;
  currentMoveId: string | null;
  moveFrame: number;
  hasHitCurrentMove: boolean;
  projectileSpawned: boolean;
  comboCount: number;
  comboDamage: number;
  juggleHits: number;
  throwTechTimer: number;
  throwAttackerId: 1 | 2 | null;
  pendingThrowDamage: number;
  sidestepDir: -1 | 1;
  justRecoveredFrames: number;
  idleFrames: number;
  lastCancelHit: boolean;
}

export function canAcceptAction(fighter: FighterInternal): boolean {
  return (
    fighter.state === 'IDLE' ||
    fighter.state === 'WALK_FORWARD' ||
    fighter.state === 'WALK_BACKWARD' ||
    fighter.state === 'CROUCH' ||
    fighter.state === 'BLOCK_HIGH' ||
    fighter.state === 'BLOCK_LOW'
  );
}

export function canBlockState(fighter: FighterInternal): boolean {
  return (
    fighter.state === 'IDLE' ||
    fighter.state === 'WALK_FORWARD' ||
    fighter.state === 'WALK_BACKWARD' ||
    fighter.state === 'CROUCH' ||
    fighter.state === 'BLOCK_HIGH' ||
    fighter.state === 'BLOCK_LOW' ||
    fighter.state === 'BLOCKSTUN'
  );
}

export function canCancelCurrentMove(fighter: FighterInternal, charDef: CharacterDef, nextMove: MoveData): boolean {
  if (!fighter.currentMoveId) return false;
  const current = charDef.moves[fighter.currentMoveId];
  if (!current?.cancelWindow) return false;
  if (!fighter.lastCancelHit) return false;
  if (fighter.state !== 'ATTACK_ACTIVE' && fighter.state !== 'ATTACK_RECOVERY') return false;
  if (nextMove.id === current.id) return false;
  const [start, end] = current.cancelWindow;
  if (fighter.moveFrame < start || fighter.moveFrame > end) return false;
  if (current.cancelInto?.includes(nextMove.id)) return true;
  return (
    nextMove.category === 'SPECIAL' ||
    nextMove.category === 'EX' ||
    nextMove.category === 'SUPER'
  );
}

export function startMove(
  fighter: FighterInternal,
  move: MoveData,
  charDef: CharacterDef,
  events: CombatEvent[]
): void {
  const isReversal = fighter.justRecoveredFrames > 0 && fighter.justRecoveredFrames <= REVERSAL_WINDOW_FRAMES;

  if (move.exCost > 0) {
    fighter.exMeter = Math.max(0, fighter.exMeter - move.exCost);
  }
  if (move.isRageArt) {
    fighter.rageUsed = true;
  }

  const movingStates = new Set([
    'WALK_FORWARD',
    'WALK_BACKWARD',
    'DASH',
    'BACKDASH',
    'SIDESTEP',
    'JUMP'
  ]);
  const carryMomentum = movingStates.has(fighter.state);

  fighter.currentMoveId = move.id;
  fighter.moveFrame = 0;
  fighter.stateFrame = 0;
  fighter.hasHitCurrentMove = false;
  fighter.projectileSpawned = false;
  fighter.lastCancelHit = false;
  fighter.vx = carryMomentum ? fighter.vx * 0.55 : 0;
  fighter.vz = carryMomentum ? fighter.vz * 0.45 : 0;

  if (move.category === 'THROW') {
    fighter.state = 'THROW_STARTUP';
    fighter.stateDuration = move.startup;
    events.push({
      type: 'THROW_START',
      attackerId: fighter.playerId,
      x: fighter.x,
      y: fighter.y + 1.1,
      z: fighter.z
    });
  } else {
    fighter.state = 'ATTACK_STARTUP';
    fighter.stateDuration = move.startup;
  }

  if (isReversal) {
    events.push({ type: 'REVERSAL', attackerId: fighter.playerId });
  }

  if (move.superFreezeFrames && move.superFreezeFrames > 0) {
    events.push({
      type: 'SUPER_FREEZE',
      attackerId: fighter.playerId,
      duration: move.superFreezeFrames,
      moveName: move.name
    });
  }

  if (move.isFinisher) {
    events.push({
      type: 'FINISHER_START',
      attackerId: fighter.playerId,
      moveName: move.name
    });
  }

  void charDef;
}

export function stepFighterState(
  fighter: FighterInternal,
  opponent: FighterInternal,
  charDef: CharacterDef,
  input: InputState,
  tracker: InputTracker,
  opts: {
    allowControl: boolean;
    canFinisher: boolean;
  },
  events: CombatEvent[]
): void {
  if (fighter.justRecoveredFrames > 0) {
    fighter.justRecoveredFrames++;
    if (fighter.justRecoveredFrames > REVERSAL_WINDOW_FRAMES + 2) {
      fighter.justRecoveredFrames = 0;
    }
  }

  if (fighter.state === 'IDLE') {
    fighter.idleFrames++;
  } else {
    fighter.idleFrames = 0;
  }

  if (fighter.state === 'VICTORY' || fighter.state === 'DEFEAT' || fighter.state === 'DIZZY_FINISH') {
    fighter.stateFrame++;
    fighter.vx = 0;
    fighter.vz = 0;
    return;
  }

  if (fighter.state === 'THROWN') {
    fighter.stateFrame++;
    if (fighter.throwTechTimer > 0) {
      fighter.throwTechTimer--;
    }
    return;
  }

  // Handle attack progression
  if (
    fighter.state === 'THROW_STARTUP' ||
    fighter.state === 'ATTACK_STARTUP' ||
    fighter.state === 'ATTACK_ACTIVE' ||
    fighter.state === 'ATTACK_RECOVERY'
  ) {
    const move = fighter.currentMoveId ? charDef.moves[fighter.currentMoveId] : null;
    if (!move) {
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      return;
    }

    // Allow special/EX cancel during cancelWindow on hit/block
    if (opts.allowControl && move.cancelWindow && fighter.lastCancelHit) {
      const rageActive = fighter.hp <= 30 && fighter.hp > 0;
      const bufferedMoveId = tracker.consumeBufferedMove(charDef, {
        exMeter: fighter.exMeter,
        rageActive,
        rageUsed: fighter.rageUsed,
        canFinisher: opts.canFinisher
      });
      if (bufferedMoveId) {
        const nextMove = charDef.moves[bufferedMoveId];
        if (nextMove && canCancelCurrentMove(fighter, charDef, nextMove)) {
          startMove(fighter, nextMove, charDef, events);
          return;
        }
      }
    }

    fighter.moveFrame++;
    fighter.stateFrame++;

    // Lunging forward momentum during specific startups
    if (move.id === 'overtime_lariat' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 6) {
      fighter.vx = fighter.facing * 0.085;
    } else if (move.id === 'corporate_slam' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 5) {
      fighter.vx = fighter.facing * 0.1;
    } else if (move.id === 'lunging_elbow' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 5) {
      fighter.vx = fighter.facing * 0.095;
    } else if (move.id === 'ex_demon_fist' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 4) {
      fighter.vx = fighter.facing * 0.11;
    } else if (move.id === 'combo_axe_d4' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 6) {
      fighter.vx = fighter.facing * 0.07;
    } else if (move.id === 'combo_kick_b4' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 5) {
      fighter.vx = fighter.facing * 0.075;
    } else if (move.id === 'finisher_brutality' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 4) {
      fighter.vx = fighter.facing * 0.11;
    } else if (move.id === 'finisher_overdrive' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 5) {
      fighter.vx = fighter.facing * 0.085;
    } else if (move.id === 'iron_sweep' && fighter.state === 'ATTACK_STARTUP' && fighter.moveFrame >= 6) {
      fighter.vx = fighter.facing * 0.075;
    } else if (move.id === 'phantom_teleport' && move.isTeleport && fighter.moveFrame === move.teleportFrame) {
      const behindX = opponent.x - opponent.facing * 1.25;
      const clampedX = Math.abs(behindX) <= 5.8 ? behindX : opponent.x + opponent.facing * 1.25;
      fighter.x = clampedX;
      fighter.z = opponent.z * 0.5;
      fighter.facing = opponent.x >= fighter.x ? 1 : -1;
      fighter.vx = 0;
    } else {
      fighter.vx *= 0.8;
    }

    if (fighter.state === 'ATTACK_STARTUP' || fighter.state === 'THROW_STARTUP') {
      if (fighter.moveFrame >= move.startup) {
        fighter.state = 'ATTACK_ACTIVE';
        fighter.stateFrame = 0;
        fighter.stateDuration = move.active;
      }
    } else if (fighter.state === 'ATTACK_ACTIVE') {
      if (fighter.moveFrame >= move.startup + move.active) {
        if (!fighter.hasHitCurrentMove && !move.isProjectile) {
          events.push({
            type: 'WHIFF',
            attackerId: fighter.playerId,
            moveId: move.id,
            x: fighter.x + fighter.facing * move.hitbox.offsetX,
            y: fighter.y + move.hitbox.offsetY,
            z: fighter.z,
            heavy: move.damage >= 14
          });
        }
        fighter.state = 'ATTACK_RECOVERY';
        fighter.stateFrame = 0;
        fighter.stateDuration = move.recovery;
      }
    } else if (fighter.state === 'ATTACK_RECOVERY') {
      if (fighter.moveFrame >= move.startup + move.active + move.recovery) {
        fighter.state = 'IDLE';
        fighter.stateFrame = 0;
        fighter.stateDuration = 0;
        fighter.currentMoveId = null;
        fighter.moveFrame = 0;
        fighter.vx = 0;
        fighter.lastCancelHit = false;
      }
    }

    fighter.x += fighter.vx;
    fighter.z += fighter.vz;
    fighter.vz *= 0.85;
    if (fighter.y > 0 || fighter.vy > 0) {
      fighter.y += fighter.vy;
      fighter.vy += BASE_GRAVITY;
      if (fighter.y <= 0) {
        fighter.y = 0;
        fighter.vy = 0;
      }
    }
    if (opts.allowControl && fighter.state === 'ATTACK_STARTUP' && move.category === 'NORMAL') {
      const dir = getRelativeDirection(input, fighter.facing);
      if (dir === 'F') fighter.vx = Math.max(fighter.vx, fighter.facing * 0.042);
      else if (dir === 'B') fighter.vx = Math.min(fighter.vx, -fighter.facing * 0.028);
    }
    return;
  }

  // Hitstun / Blockstun / WallSplat / Knockdown / Wakeup
  if (fighter.state === 'HITSTUN' || fighter.state === 'BLOCKSTUN' || fighter.state === 'WALL_SPLAT') {
    fighter.stateFrame++;
    fighter.x += fighter.vx;
    fighter.vx *= 0.78;
    if (fighter.stateFrame >= fighter.stateDuration) {
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      fighter.stateDuration = 0;
      fighter.vx = 0;
      fighter.justRecoveredFrames = 1;
      if (fighter.state === 'IDLE') {
        fighter.comboCount = 0;
        fighter.comboDamage = 0;
        fighter.juggleHits = 0;
      }
    }
    return;
  }

  if (fighter.state === 'LAUNCHED') {
    fighter.stateFrame++;
    fighter.x += fighter.vx;
    fighter.y += fighter.vy;
    const gravity = BASE_GRAVITY - fighter.juggleHits * JUGGLE_GRAVITY_STEP * Math.abs(BASE_GRAVITY);
    fighter.vy += gravity;
    if (Math.abs(fighter.vx) >= 0.16 && Math.abs(fighter.x) >= ARENA_HALF_WIDTH - 0.16) {
      const sign = Math.sign(fighter.x || 1);
      fighter.x = sign * (ARENA_HALF_WIDTH - 0.16);
      fighter.vx = -sign * 0.08;
      fighter.vy = Math.max(0.08, fighter.vy * 0.4);
      fighter.state = 'WALL_SPLAT';
      fighter.stateFrame = 0;
      fighter.stateDuration = WALL_SPLAT_STUN_FRAMES;
      events.push({
        type: 'WALL_SPLAT',
        defenderId: fighter.playerId,
        x: fighter.x,
        y: Math.max(0.9, fighter.y),
        z: fighter.z
      });
      return;
    }
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.vx = 0;
      fighter.state = 'KNOCKDOWN';
      fighter.stateFrame = 0;
      fighter.stateDuration = KNOCKDOWN_FRAMES;
      events.push({
        type: 'KNOCKDOWN',
        defenderId: fighter.playerId,
        x: fighter.x,
        y: 0,
        z: fighter.z
      });
    }
    return;
  }

  if (fighter.state === 'KNOCKDOWN') {
    fighter.stateFrame++;
    fighter.x += fighter.vx;
    fighter.vx *= 0.75;
    if (fighter.stateFrame >= fighter.stateDuration) {
      fighter.state = 'WAKEUP';
      fighter.stateFrame = 0;
      fighter.stateDuration = WAKEUP_FRAMES;
      fighter.comboCount = 0;
      fighter.comboDamage = 0;
      fighter.juggleHits = 0;
    }
    return;
  }

  if (fighter.state === 'WAKEUP') {
    fighter.stateFrame++;
    if (fighter.stateFrame >= fighter.stateDuration) {
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      fighter.stateDuration = 0;
      fighter.justRecoveredFrames = 1;
    }
    return;
  }

  if (fighter.state === 'JUMP') {
    fighter.stateFrame++;
    fighter.x += fighter.vx;
    fighter.y += fighter.vy;
    fighter.vy += BASE_GRAVITY;
    if (opts.allowControl && fighter.stateFrame >= 2 && fighter.y > 0.15) {
      const rageActive = fighter.hp <= 30 && fighter.hp > 0;
      const moveId = tracker.consumeBufferedMove(charDef, {
        exMeter: fighter.exMeter,
        rageActive,
        rageUsed: fighter.rageUsed,
        canFinisher: opts.canFinisher
      });
      if (moveId && charDef.moves[moveId] && charDef.moves[moveId].category !== 'THROW') {
        startMove(fighter, charDef.moves[moveId], charDef, events);
        return;
      }
    }
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.vx = 0;
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      fighter.stateDuration = 0;
    }
    return;
  }

  if (fighter.state === 'DASH' || fighter.state === 'BACKDASH') {
    fighter.stateFrame++;
    fighter.x += fighter.vx;
    if (opts.allowControl && fighter.stateFrame >= 2) {
      const rageActive = fighter.hp <= 30 && fighter.hp > 0;
      const moveId = tracker.consumeBufferedMove(charDef, {
        exMeter: fighter.exMeter,
        rageActive,
        rageUsed: fighter.rageUsed,
        canFinisher: opts.canFinisher
      });
      if (moveId && charDef.moves[moveId]) {
        startMove(fighter, charDef.moves[moveId], charDef, events);
        return;
      }
    }
    if (fighter.stateFrame >= fighter.stateDuration) {
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      fighter.vx = 0;
    }
    return;
  }

  if (fighter.state === 'SIDESTEP') {
    fighter.stateFrame++;
    fighter.z += fighter.vz;
    if (opts.allowControl && fighter.stateFrame >= 2) {
      const rageActive = fighter.hp <= 30 && fighter.hp > 0;
      const moveId = tracker.consumeBufferedMove(charDef, {
        exMeter: fighter.exMeter,
        rageActive,
        rageUsed: fighter.rageUsed,
        canFinisher: opts.canFinisher
      });
      if (moveId && charDef.moves[moveId]) {
        startMove(fighter, charDef.moves[moveId], charDef, events);
        return;
      }
    }
    if (fighter.stateFrame >= fighter.stateDuration) {
      fighter.state = 'IDLE';
      fighter.stateFrame = 0;
      fighter.vz = 0;
    }
    return;
  }

  // Neutral / controllable states
  if (!opts.allowControl) {
    fighter.state = 'IDLE';
    fighter.vx = 0;
    fighter.vz = 0;
    return;
  }

  // Update facing toward opponent in neutral
  if (Math.abs(opponent.x - fighter.x) > 0.08) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }

  // Reset combo trackers once neutral
  fighter.comboCount = 0;
  fighter.comboDamage = 0;
  fighter.juggleHits = 0;

  // Check buffered attack first
  const rageActive = fighter.hp <= 30 && fighter.hp > 0;
  const moveId = tracker.consumeBufferedMove(charDef, {
    exMeter: fighter.exMeter,
    rageActive,
    rageUsed: fighter.rageUsed,
    canFinisher: opts.canFinisher
  });
  if (moveId && charDef.moves[moveId]) {
    startMove(fighter, charDef.moves[moveId], charDef, events);
    return;
  }

  // Check dash / backdash
  const dash = tracker.consumeDash();
  if (dash === 'DASH') {
    fighter.state = 'DASH';
    fighter.stateFrame = 0;
    fighter.stateDuration = DASH_DURATION_FRAMES;
    fighter.vx = fighter.facing * 0.145;
    return;
  }
  if (dash === 'BACKDASH') {
    fighter.state = 'BACKDASH';
    fighter.stateFrame = 0;
    fighter.stateDuration = BACKDASH_DURATION_FRAMES;
    fighter.vx = -fighter.facing * 0.135;
    return;
  }

  // Check sidestep (Tekken 3 signature 3D dodge!)
  const sidestep = tracker.consumeSidestep();
  if (sidestep !== 0) {
    fighter.state = 'SIDESTEP';
    fighter.stateFrame = 0;
    fighter.stateDuration = SIDESTEP_DURATION_FRAMES;
    fighter.sidestepDir = sidestep;
    fighter.vz = sidestep * charDef.sidestepSpeed;
    fighter.vx = 0;
    return;
  }

  const relDir = getRelativeDirection(input, fighter.facing);

  if (input.up && !input.down) {
    fighter.state = 'JUMP';
    fighter.stateFrame = 0;
    fighter.vy = charDef.jumpVelocity;
    if (relDir === 'UF') fighter.vx = fighter.facing * 0.085;
    else if (relDir === 'UB') fighter.vx = -fighter.facing * 0.075;
    else fighter.vx = 0;
    return;
  }

  if (isHoldingDown(input)) {
    fighter.state = isHoldingBack(input, fighter.facing) ? 'BLOCK_LOW' : 'CROUCH';
    fighter.vx = 0;
    return;
  }

  if (relDir === 'F') {
    fighter.state = 'WALK_FORWARD';
    fighter.vx = fighter.facing * charDef.walkSpeed;
    fighter.x += fighter.vx;
    return;
  }

  if (relDir === 'B') {
    fighter.state = 'WALK_BACKWARD';
    fighter.vx = -fighter.facing * charDef.backWalkSpeed;
    fighter.x += fighter.vx;
    return;
  }

  fighter.state = 'IDLE';
  fighter.vx = 0;
  fighter.vz = 0;
}
