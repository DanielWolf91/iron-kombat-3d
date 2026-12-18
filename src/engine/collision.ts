import {
  ARENA_HALF_WIDTH,
  ARENA_MAX_Z,
  HURTBOX_CROUCH_HEIGHT,
  HURTBOX_DEPTH,
  HURTBOX_STAND_HEIGHT,
  HURTBOX_STAND_WIDTH,
  PUSHBOX_CROUCH_HEIGHT,
  PUSHBOX_DEPTH,
  PUSHBOX_HEIGHT,
  PUSHBOX_WIDTH
} from './constants.ts';
import type { Box3D, CharacterDef, FighterState, MoveData } from './types.ts';

export interface CollisionFighterView {
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  state: FighterState;
  currentMoveId: string | null;
  moveFrame: number;
  hasHitCurrentMove: boolean;
}

export function boxesIntersect(a: Box3D, b: Box3D): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  );
}

export function isCrouchingState(state: FighterState, move: MoveData | null): boolean {
  if (state === 'CROUCH' || state === 'BLOCK_LOW') return true;
  if (
    move?.crouchProfile &&
    (state === 'ATTACK_STARTUP' || state === 'ATTACK_ACTIVE' || state === 'ATTACK_RECOVERY')
  ) {
    return true;
  }
  return false;
}

export function isFighterInvincible(fighter: CollisionFighterView, charDef: CharacterDef): boolean {
  if (
    fighter.state === 'KNOCKDOWN' ||
    fighter.state === 'WAKEUP' ||
    fighter.state === 'THROWN' ||
    fighter.state === 'VICTORY' ||
    fighter.state === 'DEFEAT'
  ) {
    return true;
  }
  if (!fighter.currentMoveId) return false;
  const move = charDef.moves[fighter.currentMoveId];
  if (!move?.invincibleFrames) return false;
  if (
    fighter.state !== 'ATTACK_STARTUP' &&
    fighter.state !== 'ATTACK_ACTIVE' &&
    fighter.state !== 'THROW_STARTUP'
  ) {
    return false;
  }
  const [start, end] = move.invincibleFrames;
  return fighter.moveFrame >= start && fighter.moveFrame <= end;
}

export function isFighterArmored(fighter: CollisionFighterView, charDef: CharacterDef): boolean {
  if (!fighter.currentMoveId) return false;
  const move = charDef.moves[fighter.currentMoveId];
  if (!move?.armorFrames) return false;
  if (fighter.state !== 'ATTACK_STARTUP' && fighter.state !== 'ATTACK_ACTIVE') {
    return false;
  }
  const [start, end] = move.armorFrames;
  return fighter.moveFrame >= start && fighter.moveFrame <= end;
}

export function getPushbox(fighter: CollisionFighterView, charDef: CharacterDef): Box3D {
  const move = fighter.currentMoveId ? charDef.moves[fighter.currentMoveId] ?? null : null;
  const height = isCrouchingState(fighter.state, move) ? PUSHBOX_CROUCH_HEIGHT : PUSHBOX_HEIGHT;
  return {
    minX: fighter.x - PUSHBOX_WIDTH * 0.5,
    maxX: fighter.x + PUSHBOX_WIDTH * 0.5,
    minY: fighter.y,
    maxY: fighter.y + height,
    minZ: fighter.z - PUSHBOX_DEPTH * 0.5,
    maxZ: fighter.z + PUSHBOX_DEPTH * 0.5
  };
}

export function getHurtbox(fighter: CollisionFighterView, charDef: CharacterDef): Box3D | null {
  if (isFighterInvincible(fighter, charDef)) {
    return null;
  }

  const move = fighter.currentMoveId ? charDef.moves[fighter.currentMoveId] ?? null : null;
  if (fighter.state === 'LAUNCHED' || fighter.state === 'JUMP') {
    return {
      minX: fighter.x - HURTBOX_STAND_WIDTH * 0.5,
      maxX: fighter.x + HURTBOX_STAND_WIDTH * 0.5,
      minY: fighter.y + 0.22,
      maxY: fighter.y + 1.67,
      minZ: fighter.z - HURTBOX_DEPTH * 0.5,
      maxZ: fighter.z + HURTBOX_DEPTH * 0.5
    };
  }

  const height = isCrouchingState(fighter.state, move)
    ? HURTBOX_CROUCH_HEIGHT
    : HURTBOX_STAND_HEIGHT;

  return {
    minX: fighter.x - HURTBOX_STAND_WIDTH * 0.5,
    maxX: fighter.x + HURTBOX_STAND_WIDTH * 0.5,
    minY: fighter.y,
    maxY: fighter.y + height,
    minZ: fighter.z - HURTBOX_DEPTH * 0.5,
    maxZ: fighter.z + HURTBOX_DEPTH * 0.5
  };
}

export function getActiveHitbox(
  fighter: CollisionFighterView,
  charDef: CharacterDef
): Box3D | null {
  if (fighter.state !== 'ATTACK_ACTIVE' || fighter.hasHitCurrentMove || !fighter.currentMoveId) {
    return null;
  }
  const move = charDef.moves[fighter.currentMoveId];
  if (!move || move.isProjectile) return null;

  const centerX = fighter.x + fighter.facing * move.hitbox.offsetX;
  const centerY = fighter.y + move.hitbox.offsetY;
  const halfW = move.hitbox.width * 0.5;
  const halfH = move.hitbox.height * 0.5;
  const halfD = move.hitbox.depth * 0.5;

  return {
    minX: centerX - halfW,
    maxX: centerX + halfW,
    minY: centerY - halfH,
    maxY: centerY + halfH,
    minZ: fighter.z - halfD,
    maxZ: fighter.z + halfD
  };
}

export function clampFighterToArena(fighter: { x: number; z: number }): void {
  if (fighter.x < -ARENA_HALF_WIDTH) fighter.x = -ARENA_HALF_WIDTH;
  if (fighter.x > ARENA_HALF_WIDTH) fighter.x = ARENA_HALF_WIDTH;
  if (fighter.z < -ARENA_MAX_Z) fighter.z = -ARENA_MAX_Z;
  if (fighter.z > ARENA_MAX_Z) fighter.z = ARENA_MAX_Z;
}

export function resolvePushboxes(
  p1: CollisionFighterView & { x: number; z: number },
  c1: CharacterDef,
  p2: CollisionFighterView & { x: number; z: number },
  c2: CharacterDef
): void {
  clampFighterToArena(p1);
  clampFighterToArena(p2);

  if (
    p1.state === 'THROWN' ||
    p2.state === 'THROWN' ||
    p1.state === 'KNOCKDOWN' ||
    p2.state === 'KNOCKDOWN'
  ) {
    return;
  }

  const box1 = getPushbox(p1, c1);
  const box2 = getPushbox(p2, c2);
  if (!boxesIntersect(box1, box2)) {
    return;
  }

  const dx = p2.x - p1.x;
  const minSep = PUSHBOX_WIDTH;
  const overlap = minSep - Math.abs(dx);
  if (overlap <= 0) return;

  const dir = dx === 0 ? (p1.facing >= 0 ? 1 : -1) : Math.sign(dx);
  const half = overlap * 0.5;
  p1.x -= dir * half;
  p2.x += dir * half;

  clampFighterToArena(p1);
  clampFighterToArena(p2);

  const remaining = minSep - Math.abs(p2.x - p1.x);
  if (remaining > 0.001) {
    if (Math.abs(p1.x) >= ARENA_HALF_WIDTH - 0.001) {
      p2.x = p1.x + dir * minSep;
    } else if (Math.abs(p2.x) >= ARENA_HALF_WIDTH - 0.001) {
      p1.x = p2.x - dir * minSep;
    }
    clampFighterToArena(p1);
    clampFighterToArena(p2);
  }
}
