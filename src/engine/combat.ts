import { getCharacterDef } from '../data/characters/index.ts';
import {
  ARENA_HALF_WIDTH,
  DAMAGE_SCALING,
  DELAYED_HP_DECAY_PER_FRAME,
  FINISHER_WINDOW_FRAMES,
  FIXED_FPS,
  HITSTOP_COUNTER,
  INTRO_DURATION_FRAMES,
  JUGGLE_RELAUNCH_VY,
  JUGGLE_VY_DECAY,
  KNOCKDOWN_FRAMES,
  LAUNCH_INITIAL_VY,
  MAX_EX_METER,
  MAX_HP,
  MAX_JUGGLE_HITS,
  RAGE_THRESHOLD,
  ROUND_OVER_DURATION_FRAMES,
  ROUND_TIME_SECONDS,
  ROUNDS_TO_WIN,
  THROW_TECH_WINDOW,
  TRAINING_AUTO_HEAL_DELAY,
  WALL_SPLAT_MARGIN,
  WALL_SPLAT_STUN_FRAMES
} from './constants.ts';
import {
  boxesIntersect,
  clampFighterToArena,
  getActiveHitbox,
  getHurtbox,
  getPushbox,
  isFighterArmored,
  resolvePushboxes
} from './collision.ts';
import { InputTracker, isHoldingBack, isHoldingDown } from './input.ts';
import { canBlockState, stepFighterState } from './stateMachine.ts';
import type { FighterInternal } from './stateMachine.ts';
import type {
  CharacterId,
  CombatEvent,
  FighterSnapshot,
  FrameDataTelemetry,
  GameMode,
  InputState,
  MatchPhase,
  MatchSnapshot,
  MoveData,
  ProjectileSnapshot,
  TrainingConfig
} from './types.ts';

interface ProjectileInternal extends ProjectileSnapshot {
  attackerMoveId: string;
}

export interface MatchEngineOptions {
  p1Character?: CharacterId;
  p2Character?: CharacterId;
  mode?: GameMode;
  training?: Partial<TrainingConfig>;
}

export class MatchEngine {
  private p1!: FighterInternal;
  private p2!: FighterInternal;
  private tracker1 = new InputTracker();
  private tracker2 = new InputTracker();

  private mode: GameMode;
  private training: TrainingConfig;

  private frame = 0;
  private round = 1;
  private phase: MatchPhase = 'INTRO';
  private phaseFrame = 0;
  private timerSeconds = ROUND_TIME_SECONDS;
  private timerSubframes = 0;
  private hitstopFrames = 0;
  private superFreezeFrames = 0;
  private superFreezeAttacker: 1 | 2 | null = null;
  private finisherWindowFrames = 0;
  private winnerId: 1 | 2 | 0 | null = null;
  private finisherExecuted = false;
  private firstAttackAwarded = false;
  private wallBreakCooldown = 0;
  private projectiles: ProjectileInternal[] = [];
  private nextProjectileId = 1;
  private telemetry: FrameDataTelemetry = {
    lastMoveName: '—',
    attackerId: 1,
    startup: 0,
    active: 0,
    recovery: 0,
    advantage: 0,
    phase: 'IDLE',
    totalFrames: 0,
    currentFrame: 0
  };

  private pendingRoundEvents: CombatEvent[] = [];

  constructor(options: MatchEngineOptions = {}) {
    this.mode = options.mode ?? 'VS_AI';
    this.training = {
      enabled: this.mode === 'TRAINING' || (options.training?.enabled ?? false),
      showHitboxes: options.training?.showHitboxes ?? false,
      autoBlock: options.training?.autoBlock ?? 'NEVER',
      autoHeal: options.training?.autoHeal ?? true,
      resetRequested: false
    };
    this.initMatch(options.p1Character ?? 'kaze', options.p2Character ?? 'vex');
  }

  private createFighter(playerId: 1 | 2, characterId: CharacterId, roundsWon = 0): FighterInternal {
    return {
      playerId,
      characterId,
      x: playerId === 1 ? -2.2 : 2.2,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: playerId === 1 ? 1 : -1,
      hp: MAX_HP,
      delayedHp: MAX_HP,
      exMeter: this.training.enabled ? MAX_EX_METER : 0,
      rageUsed: false,
      roundsWon,
      state: 'IDLE',
      stateFrame: 0,
      stateDuration: 0,
      currentMoveId: null,
      moveFrame: 0,
      hasHitCurrentMove: false,
      projectileSpawned: false,
      comboCount: 0,
      comboDamage: 0,
      juggleHits: 0,
      throwTechTimer: 0,
      throwAttackerId: null,
      pendingThrowDamage: 0,
      sidestepDir: 1,
      justRecoveredFrames: 0,
      idleFrames: 0,
      lastCancelHit: false
    };
  }

  initMatch(p1Character: CharacterId, p2Character: CharacterId, mode?: GameMode): void {
    if (mode) {
      this.mode = mode;
      this.training.enabled = mode === 'TRAINING';
    }
    this.round = 1;
    this.p1 = this.createFighter(1, p1Character, 0);
    this.p2 = this.createFighter(2, p2Character, 0);
    this.resetRoundState(false);
  }

  private resetRoundState(emitRoundStart = true): void {
    const p1Char = this.p1.characterId;
    const p2Char = this.p2.characterId;
    const p1Rounds = this.p1.roundsWon;
    const p2Rounds = this.p2.roundsWon;
    const p1Meter = this.training.enabled ? MAX_EX_METER : Math.min(MAX_EX_METER, this.p1?.exMeter ?? 0);
    const p2Meter = this.training.enabled ? MAX_EX_METER : Math.min(MAX_EX_METER, this.p2?.exMeter ?? 0);

    this.p1 = this.createFighter(1, p1Char, p1Rounds);
    this.p2 = this.createFighter(2, p2Char, p2Rounds);
    this.p1.exMeter = p1Meter;
    this.p2.exMeter = p2Meter;

    this.tracker1.reset();
    this.tracker2.reset();
    this.projectiles = [];
    this.hitstopFrames = 0;
    this.superFreezeFrames = 0;
    this.superFreezeAttacker = null;
    this.finisherWindowFrames = 0;
    this.winnerId = null;
    this.finisherExecuted = false;
    this.firstAttackAwarded = false;
    this.wallBreakCooldown = 0;
    this.timerSeconds = ROUND_TIME_SECONDS;
    this.timerSubframes = 0;
    this.phaseFrame = 0;

    if (this.training.enabled) {
      this.phase = 'FIGHTING';
      this.pendingRoundEvents = emitRoundStart ? [{ type: 'FIGHT', round: this.round }] : [];
    } else {
      this.phase = 'INTRO';
      const isFinalRound =
        this.p1.roundsWon === ROUNDS_TO_WIN - 1 && this.p2.roundsWon === ROUNDS_TO_WIN - 1;
      this.pendingRoundEvents = [{ type: 'ROUND_START', round: this.round, isFinalRound }];
    }
  }

  resetMatch(): void {
    this.initMatch(this.p1.characterId, this.p2.characterId, this.mode);
  }

  resetTrainingPositions(): void {
    this.p1.x = -2.2;
    this.p1.y = 0;
    this.p1.z = 0;
    this.p1.vx = 0;
    this.p1.vy = 0;
    this.p1.vz = 0;
    this.p1.facing = 1;
    this.p1.hp = MAX_HP;
    this.p1.delayedHp = MAX_HP;
    this.p1.exMeter = MAX_EX_METER;
    this.p1.rageUsed = false;
    this.p1.state = 'IDLE';
    this.p1.stateFrame = 0;
    this.p1.idleFrames = 0;
    this.p1.currentMoveId = null;
    this.p1.hasHitCurrentMove = false;
    this.p1.comboCount = 0;
    this.p1.comboDamage = 0;
    this.p1.juggleHits = 0;

    this.p2.x = 2.2;
    this.p2.y = 0;
    this.p2.z = 0;
    this.p2.vx = 0;
    this.p2.vy = 0;
    this.p2.vz = 0;
    this.p2.facing = -1;
    this.p2.hp = MAX_HP;
    this.p2.delayedHp = MAX_HP;
    this.p2.exMeter = MAX_EX_METER;
    this.p2.rageUsed = false;
    this.p2.state = 'IDLE';
    this.p2.stateFrame = 0;
    this.p2.idleFrames = 0;
    this.p2.currentMoveId = null;
    this.p2.hasHitCurrentMove = false;
    this.p2.comboCount = 0;
    this.p2.comboDamage = 0;
    this.p2.juggleHits = 0;

    this.tracker1.reset();
    this.tracker2.reset();
    this.projectiles = [];
    this.hitstopFrames = 0;
    this.superFreezeFrames = 0;
  }

  setTrainingConfig(patch: Partial<TrainingConfig>): void {
    Object.assign(this.training, patch);
    if (patch.resetRequested) {
      this.training.resetRequested = false;
      this.resetTrainingPositions();
    }
  }

  getMode(): GameMode {
    return this.mode;
  }

  getTrainingConfig(): TrainingConfig {
    return { ...this.training };
  }

  step(p1Input: InputState, p2Input: InputState): CombatEvent[] {
    const events: CombatEvent[] = [...this.pendingRoundEvents];
    this.pendingRoundEvents = [];
    this.frame++;

    // Record inputs into buffers
    this.tracker1.pushFrame(p1Input, this.p1.facing);
    this.tracker2.pushFrame(p2Input, this.p2.facing);

    // Delayed damage bar decay when defender is not in active stun
    this.updateDelayedHp(this.p1);
    this.updateDelayedHp(this.p2);

    // Training auto-heal & full meter (only when fighter is genuinely IDLE)
    if (this.training.enabled) {
      this.p1.exMeter = MAX_EX_METER;
      this.p2.exMeter = MAX_EX_METER;
      if (this.training.autoHeal) {
        if (this.p2.state === 'IDLE' && this.p2.idleFrames >= TRAINING_AUTO_HEAL_DELAY && this.p2.hp < MAX_HP) {
          this.p2.hp = Math.min(MAX_HP, this.p2.hp + 4);
          this.p2.delayedHp = Math.max(this.p2.hp, this.p2.delayedHp);
          if (this.p2.hp === MAX_HP) this.p2.rageUsed = false;
        }
        if (this.p1.state === 'IDLE' && this.p1.idleFrames >= TRAINING_AUTO_HEAL_DELAY && this.p1.hp < MAX_HP) {
          this.p1.hp = Math.min(MAX_HP, this.p1.hp + 4);
          this.p1.delayedHp = Math.max(this.p1.hp, this.p1.delayedHp);
          if (this.p1.hp === MAX_HP) this.p1.rageUsed = false;
        }
      }
    }

    // Super freeze pauses simulation except countdown
    if (this.superFreezeFrames > 0) {
      this.superFreezeFrames--;
      if (this.superFreezeFrames === 0) {
        this.superFreezeAttacker = null;
      }
      return events;
    }

    // Hitstop pauses simulation identically for both fighters & projectiles
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return events;
    }

    this.phaseFrame++;

    if (this.phase === 'INTRO') {
      if (this.phaseFrame === INTRO_DURATION_FRAMES - 30) {
        events.push({ type: 'FIGHT', round: this.round });
      }
      if (this.phaseFrame >= INTRO_DURATION_FRAMES) {
        this.phase = 'FIGHTING';
        this.phaseFrame = 0;
      }
      return events;
    }

    if (this.phase === 'ROUND_OVER') {
      this.stepFighterNoControl(this.p1, this.p2, p1Input, this.tracker1, events);
      this.stepFighterNoControl(this.p2, this.p1, p2Input, this.tracker2, events);
      if (this.phaseFrame >= ROUND_OVER_DURATION_FRAMES) {
        if (this.p1.roundsWon >= ROUNDS_TO_WIN || this.p2.roundsWon >= ROUNDS_TO_WIN) {
          this.phase = 'MATCH_OVER';
          this.phaseFrame = 0;
          events.push({
            type: 'MATCH_END',
            winnerId: this.p1.roundsWon > this.p2.roundsWon ? 1 : 2,
            finisherExecuted: this.finisherExecuted
          });
        } else {
          this.round++;
          this.resetRoundState(true);
          events.push(...this.pendingRoundEvents);
          this.pendingRoundEvents = [];
        }
      }
      return events;
    }

    if (this.phase === 'MATCH_OVER') {
      return events;
    }

    // Check throw tech before advancing thrown state
    if (this.wallBreakCooldown > 0) this.wallBreakCooldown--;
    this.handleThrowTech(events);
    if (this.phase === 'FIGHTING') {
      this.handleComboBreaker(events);
    }

    const p1CanFinisher = this.phase === 'FINISHER_WINDOW' && this.p2.state === 'DIZZY_FINISH';
    const p2CanFinisher = this.phase === 'FINISHER_WINDOW' && this.p1.state === 'DIZZY_FINISH';

    const c1 = getCharacterDef(this.p1.characterId);
    const c2 = getCharacterDef(this.p2.characterId);

    // Step fighter state machines
    const prevMoveEventsStart = events.length;
    stepFighterState(
      this.p1,
      this.p2,
      c1,
      p1Input,
      this.tracker1,
      {
        allowControl: this.phase === 'FIGHTING' || p1CanFinisher,
        canFinisher: p1CanFinisher
      },
      events
    );
    stepFighterState(
      this.p2,
      this.p1,
      c2,
      p2Input,
      this.tracker2,
      {
        allowControl: this.phase === 'FIGHTING' || p2CanFinisher,
        canFinisher: p2CanFinisher
      },
      events
    );

    // Check if any Super Freeze was triggered this frame
    for (let i = prevMoveEventsStart; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'SUPER_FREEZE') {
        this.superFreezeFrames = ev.duration;
        this.superFreezeAttacker = ev.attackerId;
      }
    }

    // Spawn projectiles when projectile move enters active frame 1
    this.maybeSpawnProjectile(this.p1, c1, events);
    this.maybeSpawnProjectile(this.p2, c2, events);

    // Update projectile positions
    this.stepProjectiles();

    // Resolve pushbox overlap & arena bounds
    resolvePushboxes(this.p1, c1, this.p2, c2);

    // Resolve melee & projectile collisions
    this.resolveMeleeHit(this.p1, this.p2, c1, c2, p2Input, events);
    this.resolveMeleeHit(this.p2, this.p1, c2, c1, p1Input, events);
    this.resolveProjectileHits(p1Input, p2Input, events);

    // Update telemetry for Training Mode Live Frame Data Bar
    this.updateTelemetry();

    // Finisher window countdown
    if (this.phase === 'FINISHER_WINDOW') {
      this.finisherWindowFrames--;
      if (this.finisherWindowFrames <= 0) {
        const winner = this.p1.state === 'DIZZY_FINISH' ? 2 : 1;
        const loser = winner === 1 ? this.p2 : this.p1;
        loser.hp = 0;
        loser.state = 'DEFEAT';
        const winFighter = winner === 1 ? this.p1 : this.p2;
        winFighter.state = 'VICTORY';
        this.winnerId = winner;
        this.phase = 'ROUND_OVER';
        this.phaseFrame = 0;
        events.push({ type: 'KO', winnerId: winner, perfect: winFighter.hp === MAX_HP, doubleKo: false });
      }
      return events;
    }

    // Timer countdown in FIGHTING (not in Training Mode)
    if (this.phase === 'FIGHTING' && !this.training.enabled) {
      this.timerSubframes++;
      if (this.timerSubframes >= FIXED_FPS) {
        this.timerSubframes = 0;
        if (this.timerSeconds > 0) {
          this.timerSeconds--;
        }
        if (this.timerSeconds === 0) {
          this.resolveTimeOver(events);
        }
      }
    }

    // Training Mode never ends round on KO; clamp HP >= 1 if needed or auto-recover
    if (this.training.enabled) {
      if (this.p1.hp <= 0) this.p1.hp = 1;
      if (this.p2.hp <= 0) this.p2.hp = 1;
    } else if (this.phase === 'FIGHTING') {
      this.checkRoundKO(events);
    }

    return events;
  }

  private stepFighterNoControl(
    fighter: FighterInternal,
    opponent: FighterInternal,
    input: InputState,
    tracker: InputTracker,
    events: CombatEvent[]
  ): void {
    const charDef = getCharacterDef(fighter.characterId);
    stepFighterState(
      fighter,
      opponent,
      charDef,
      input,
      tracker,
      { allowControl: false, canFinisher: false },
      events
    );
    clampFighterToArena(fighter);
  }

  private updateDelayedHp(fighter: FighterInternal): void {
    const inStun =
      fighter.state === 'HITSTUN' ||
      fighter.state === 'LAUNCHED' ||
      fighter.state === 'WALL_SPLAT' ||
      fighter.state === 'THROWN';
    if (!inStun && fighter.delayedHp > fighter.hp) {
      fighter.delayedHp = Math.max(fighter.hp, fighter.delayedHp - DELAYED_HP_DECAY_PER_FRAME);
    }
  }

  private handleThrowTech(events: CombatEvent[]): void {
    const pairs: [FighterInternal, FighterInternal, InputTracker][] = [
      [this.p1, this.p2, this.tracker1],
      [this.p2, this.p1, this.tracker2]
    ];

    for (const [defender, attacker, defTracker] of pairs) {
      if (defender.state !== 'THROWN') continue;

      if (defender.throwTechTimer > 0 && defTracker.hasThrowTechPress()) {
        defTracker.consumeThrowTech();
        defender.state = 'IDLE';
        defender.stateFrame = 0;
        defender.y = 0;
        defender.vy = 0;
        defender.vx = 0;
        defender.throwTechTimer = 0;
        defender.throwAttackerId = null;
        attacker.state = 'IDLE';
        attacker.stateFrame = 0;
        attacker.currentMoveId = null;
        const pushDir = defender.x >= attacker.x ? 1 : -1;
        defender.x += pushDir * 0.45;
        attacker.x -= pushDir * 0.45;
        clampFighterToArena(defender);
        clampFighterToArena(attacker);
        events.push({
          type: 'THROW_TECH',
          x: (attacker.x + defender.x) * 0.5,
          y: 1.2,
          z: defender.z
        });
      } else if (defender.throwTechTimer > 0) {
        // Animated clinch hoist: hold defender close and lift them off the floor before the toss
        const liftT = 1 - defender.throwTechTimer / Math.max(1, THROW_TECH_WINDOW);
        const holdOffset = 0.88 - liftT * 0.25;
        defender.x = attacker.x + attacker.facing * holdOffset;
        defender.z = attacker.z;
        defender.y = Math.max(0, Math.sin(liftT * Math.PI * 0.5) * 0.68);
        clampFighterToArena(defender);
      } else if (defender.throwTechTimer === 0) {
        // Throw completes -> hurl defender high & far across the arena!
        const dmg = defender.pendingThrowDamage;
        const attDef = getCharacterDef(attacker.characterId);
        const throwName = attDef.moves.shoulder_throw?.name ?? 'THROW';
        defender.pendingThrowDamage = 0;
        defender.throwAttackerId = null;
        defender.hp = Math.max(0, defender.hp - dmg);
        defender.state = 'LAUNCHED';
        defender.stateFrame = 0;
        defender.stateDuration = 42;
        defender.juggleHits = MAX_JUGGLE_HITS;
        defender.y = 0.72;
        defender.vy = 0.26;
        defender.vx = attacker.facing * 0.25;
        defender.comboCount = 1;
        defender.comboDamage = dmg;
        attacker.exMeter = Math.min(MAX_EX_METER, attacker.exMeter + 14);
        events.push({
          type: 'THROW_EXECUTE',
          attackerId: attacker.playerId,
          defenderId: defender.playerId,
          x: (attacker.x + defender.x) * 0.5,
          y: 1.25,
          z: defender.z,
          moveName: throwName
        });
        events.push({
          type: 'HIT',
          attackerId: attacker.playerId,
          defenderId: defender.playerId,
          moveId: 'shoulder_throw',
          damage: dmg,
          hitstop: 9,
          x: defender.x,
          y: 1.2,
          z: defender.z,
          heavy: true,
          launches: true
        });
        this.hitstopFrames = Math.max(this.hitstopFrames, 9);
      }
    }
  }

  private handleComboBreaker(events: CombatEvent[]): void {
    const pairs: [FighterInternal, FighterInternal, InputTracker][] = [
      [this.p1, this.p2, this.tracker1],
      [this.p2, this.p1, this.tracker2]
    ];
    for (const [defender, attacker, defTracker] of pairs) {
      const inComboStun =
        defender.state === 'HITSTUN' ||
        defender.state === 'LAUNCHED' ||
        defender.state === 'WALL_SPLAT';
      if (!inComboStun) continue;
      if (defender.comboCount < 2 || defender.exMeter < MAX_EX_METER) continue;
      if (!defTracker.consumeComboBreaker()) continue;

      defender.exMeter = 0;
      defender.comboCount = 0;
      defender.comboDamage = 0;
      defender.juggleHits = 0;
      defender.state = 'IDLE';
      defender.stateFrame = 0;
      defender.y = 0;
      defender.vy = 0;
      defender.vx = 0;

      const pushDir = attacker.x >= defender.x ? 1 : -1;
      attacker.x += pushDir * 1.45;
      attacker.vx = pushDir * 0.14;
      attacker.state = 'IDLE';
      attacker.stateFrame = 0;
      attacker.currentMoveId = null;
      clampFighterToArena(attacker);

      this.hitstopFrames = Math.max(this.hitstopFrames, 8);
      events.push({
        type: 'COMBO_BREAKER',
        defenderId: defender.playerId,
        attackerId: attacker.playerId,
        x: (attacker.x + defender.x) * 0.5,
        y: 1.15,
        z: defender.z
      });
    }
  }

  private maybeSpawnProjectile(
    fighter: FighterInternal,
    charDef: ReturnType<typeof getCharacterDef>,
    events: CombatEvent[]
  ): void {
    if (fighter.state !== 'ATTACK_ACTIVE' || fighter.projectileSpawned || !fighter.currentMoveId) {
      return;
    }
    const move = charDef.moves[fighter.currentMoveId];
    if (!move?.isProjectile || !move.projectileSpeed) return;

    fighter.projectileSpawned = true;
    fighter.hasHitCurrentMove = true;
    const x = fighter.x + fighter.facing * move.hitbox.offsetX;
    const y = fighter.y + move.hitbox.offsetY;
    const z = fighter.z;
    const halfW = move.hitbox.width * 0.5;
    const halfH = move.hitbox.height * 0.5;
    const halfD = move.hitbox.depth * 0.5;

    this.projectiles.push({
      id: this.nextProjectileId++,
      ownerId: fighter.playerId,
      attackerMoveId: move.id,
      x,
      y,
      z,
      vx: fighter.facing * move.projectileSpeed,
      damage: move.damage,
      height: move.height,
      hitstop: move.hitstop,
      onHit: move.onHit,
      onBlock: move.onBlock,
      pushback: move.pushback,
      color: charDef.colors.glow,
      box: {
        minX: x - halfW,
        maxX: x + halfW,
        minY: y - halfH,
        maxY: y + halfH,
        minZ: z - halfD,
        maxZ: z + halfD
      }
    });

    events.push({ type: 'PROJECTILE_SPAWN', ownerId: fighter.playerId, x, y, z });
  }

  private stepProjectiles(): void {
    for (const proj of this.projectiles) {
      proj.x += proj.vx;
      const halfW = (proj.box.maxX - proj.box.minX) * 0.5;
      const halfH = (proj.box.maxY - proj.box.minY) * 0.5;
      const halfD = (proj.box.maxZ - proj.box.minZ) * 0.5;
      proj.box = {
        minX: proj.x - halfW,
        maxX: proj.x + halfW,
        minY: proj.y - halfH,
        maxY: proj.y + halfH,
        minZ: proj.z - halfD,
        maxZ: proj.z + halfD
      };
    }
    this.projectiles = this.projectiles.filter((p) => Math.abs(p.x) <= ARENA_HALF_WIDTH + 1.5);
  }

  private isDefenderBlocking(
    defender: FighterInternal,
    defenderInput: InputState,
    attackHeight: MoveData['height']
  ): boolean {
    if (attackHeight === 'THROW' || attackHeight === 'UNBLOCKABLE') return false;
    if (defender.state === 'DIZZY_FINISH') return false;
    if (!canBlockState(defender)) return false;

    let holdingBlock = isHoldingBack(defenderInput, defender.facing);
    let crouching = isHoldingDown(defenderInput);

    if (this.training.enabled && defender.playerId === 2) {
      if (this.training.autoBlock === 'ALWAYS') {
        holdingBlock = true;
        crouching = attackHeight === 'LOW';
      } else if (this.training.autoBlock === 'AFTER_FIRST_HIT' && defender.comboCount > 0) {
        holdingBlock = true;
        crouching = attackHeight === 'LOW';
      }
    }

    if (!holdingBlock) return false;
    if (attackHeight === 'LOW') return crouching;
    if (attackHeight === 'MID') return !crouching;
    if (attackHeight === 'HIGH') return !crouching;
    return false;
  }

  private resolveMeleeHit(
    attacker: FighterInternal,
    defender: FighterInternal,
    cAtt: ReturnType<typeof getCharacterDef>,
    cDef: ReturnType<typeof getCharacterDef>,
    defenderInput: InputState,
    events: CombatEvent[]
  ): void {
    const hitbox = getActiveHitbox(attacker, cAtt);
    if (!hitbox || !attacker.currentMoveId) return;
    const hurtbox = getHurtbox(defender, cDef);
    if (!hurtbox) return;
    if (!boxesIntersect(hitbox, hurtbox)) return;

    const move = cAtt.moves[attacker.currentMoveId];
    if (!move) return;

    attacker.hasHitCurrentMove = true;

    // Throw resolution
    if (move.category === 'THROW') {
      if (defender.state === 'LAUNCHED' || defender.state === 'JUMP') {
        return;
      }
      defender.state = 'THROWN';
      defender.stateFrame = 0;
      defender.stateDuration = THROW_TECH_WINDOW + 16;
      defender.throwTechTimer = THROW_TECH_WINDOW;
      defender.throwAttackerId = attacker.playerId;
      defender.pendingThrowDamage = move.damage;
      defender.currentMoveId = null;
      defender.x = attacker.x + attacker.facing * 0.88;
      defender.z = attacker.z;
      defender.y = 0;
      defender.vx = 0;
      defender.vy = 0;
      clampFighterToArena(defender);
      attacker.state = 'ATTACK_RECOVERY';
      attacker.stateFrame = 0;
      attacker.stateDuration = THROW_TECH_WINDOW + 18;
      attacker.moveFrame = move.startup + move.active;
      events.push({
        type: 'THROW_CONNECT',
        attackerId: attacker.playerId,
        defenderId: defender.playerId,
        x: (attacker.x + defender.x) * 0.5,
        y: 1.15,
        z: defender.z
      });
      return;
    }

    const activeFrameOffset = Math.max(1, attacker.moveFrame - move.startup + 1);
    const remainingAttackerFrames = Math.max(
      0,
      move.active - activeFrameOffset + move.recovery
    );

    const hitX = (attacker.x + defender.x) * 0.5;
    const hitY = attacker.y + move.hitbox.offsetY;
    const hitZ = defender.z;

    // Check Finisher impact
    if (move.isFinisher && defender.state === 'DIZZY_FINISH') {
      this.finisherExecuted = true;
      defender.hp = 0;
      defender.state = 'DEFEAT';
      attacker.state = 'VICTORY';
      this.winnerId = attacker.playerId;
      this.phase = 'ROUND_OVER';
      this.phaseFrame = 0;
      this.hitstopFrames = move.hitstop;
      events.push({
        type: 'FINISHER_IMPACT',
        attackerId: attacker.playerId,
        defenderId: defender.playerId,
        x: hitX,
        y: hitY,
        z: hitZ
      });
      events.push({
        type: 'KO',
        winnerId: attacker.playerId,
        perfect: attacker.hp === MAX_HP,
        doubleKo: false
      });
      return;
    }

    const blocked = this.isDefenderBlocking(defender, defenderInput, move.height);

    if (blocked) {
      const defTracker = defender.playerId === 1 ? this.tracker1 : this.tracker2;
      const isParry = defender.state !== 'BLOCKSTUN' && defTracker.justPressedBack(6);
      if (isParry) {
        defender.exMeter = Math.min(MAX_EX_METER, defender.exMeter + 12);
        defender.state = 'IDLE';
        defender.stateFrame = 0;
        attacker.stateDuration += 6;
        this.hitstopFrames = Math.max(this.hitstopFrames, 6);
        events.push({
          type: 'PARRY',
          defenderId: defender.playerId,
          attackerId: attacker.playerId,
          x: hitX,
          y: hitY,
          z: hitZ
        });
        return;
      }

      attacker.lastCancelHit = true;
      attacker.exMeter = Math.min(MAX_EX_METER, attacker.exMeter + Math.floor(move.meterGain * 0.5));
      defender.exMeter = Math.min(MAX_EX_METER, defender.exMeter + 4);
      defender.state = 'BLOCKSTUN';
      defender.stateFrame = 0;
      defender.stateDuration = Math.max(2, remainingAttackerFrames + move.onBlock);
      defender.vx = attacker.facing * move.pushback * 0.14;
      this.applyCornerPushback(attacker, defender, move.pushback);
      this.hitstopFrames = Math.max(this.hitstopFrames, Math.max(2, move.hitstop - 1));
      events.push({
        type: 'BLOCK',
        attackerId: attacker.playerId,
        defenderId: defender.playerId,
        moveId: move.id,
        hitstop: this.hitstopFrames,
        x: hitX,
        y: hitY,
        z: hitZ
      });
      return;
    }

    // Check Armor (super armor absorbs non-throw, non-unblockable hits)
    if (isFighterArmored(defender, cDef) && move.height !== 'UNBLOCKABLE') {
      const armorDmg = Math.max(1, Math.round(move.damage * 0.5));
      defender.hp = Math.max(0, defender.hp - armorDmg);
      this.hitstopFrames = Math.max(this.hitstopFrames, move.hitstop);
      events.push({
        type: 'HIT',
        attackerId: attacker.playerId,
        defenderId: defender.playerId,
        moveId: move.id,
        damage: armorDmg,
        hitstop: move.hitstop,
        x: hitX,
        y: hitY,
        z: hitZ,
        heavy: true,
        launches: false
      });
      return;
    }

    this.applyCleanHit(attacker, defender, move, remainingAttackerFrames, hitX, hitY, hitZ, events);
  }

  private resolveProjectileHits(
    p1Input: InputState,
    p2Input: InputState,
    events: CombatEvent[]
  ): void {
    const remaining: ProjectileInternal[] = [];
    for (const proj of this.projectiles) {
      const attacker = proj.ownerId === 1 ? this.p1 : this.p2;
      const defender = proj.ownerId === 1 ? this.p2 : this.p1;
      const defInput = proj.ownerId === 1 ? p2Input : p1Input;
      const cDef = getCharacterDef(defender.characterId);
      const hurtbox = getHurtbox(defender, cDef);

      if (hurtbox && boxesIntersect(proj.box, hurtbox)) {
        const blocked = this.isDefenderBlocking(defender, defInput, proj.height);
        if (blocked) {
          defender.state = 'BLOCKSTUN';
          defender.stateFrame = 0;
          defender.stateDuration = Math.max(6, 16 + proj.onBlock);
          defender.vx = Math.sign(proj.vx) * proj.pushback * 0.25;
          this.hitstopFrames = Math.max(this.hitstopFrames, 4);
          events.push({
            type: 'BLOCK',
            attackerId: attacker.playerId,
            defenderId: defender.playerId,
            moveId: proj.attackerMoveId,
            hitstop: 4,
            x: proj.x,
            y: proj.y,
            z: proj.z
          });
        } else {
          const fakeMove: MoveData = {
            id: proj.attackerMoveId,
            name: 'Projectile',
            input: '4',
            category: 'SPECIAL',
            height: proj.height,
            damage: proj.damage,
            startup: 16,
            active: 4,
            recovery: 26,
            onHit: proj.onHit,
            onBlock: proj.onBlock,
            pushback: proj.pushback,
            hitstop: proj.hitstop,
            meterGain: 8,
            exCost: 0,
            launches: false,
            knockdown: false,
            hitbox: { offsetX: 0, offsetY: 0, width: 0.7, height: 0.4, depth: 0.5 }
          };
          this.applyCleanHit(attacker, defender, fakeMove, 14, proj.x, proj.y, proj.z, events);
        }
        continue;
      }

      remaining.push(proj);
    }
    this.projectiles = remaining;
  }

  private applyCleanHit(
    attacker: FighterInternal,
    defender: FighterInternal,
    move: MoveData,
    remainingAttackerFrames: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    events: CombatEvent[]
  ): void {
    const isCounter =
      defender.state === 'ATTACK_STARTUP' || defender.state === 'THROW_STARTUP';
    const isPunish = defender.state === 'ATTACK_RECOVERY';

    if (!this.firstAttackAwarded) {
      this.firstAttackAwarded = true;
      events.push({ type: 'FIRST_ATTACK', attackerId: attacker.playerId });
    }
    if (isCounter) {
      events.push({
        type: 'COUNTER_HIT',
        attackerId: attacker.playerId,
        defenderId: defender.playerId,
        x: hitX,
        y: hitY,
        z: hitZ
      });
    } else if (isPunish) {
      events.push({
        type: 'PUNISH',
        attackerId: attacker.playerId,
        defenderId: defender.playerId
      });
    }

    const scaleIndex = Math.min(defender.comboCount, DAMAGE_SCALING.length - 1);
    const scale = DAMAGE_SCALING[scaleIndex];
    const counterBonus = isCounter ? 1.15 : 1.0;
    const rawDamage = move.damage * scale * counterBonus;
    const damage = Math.max(1, Math.round(rawDamage));

    defender.hp = Math.max(0, defender.hp - damage);
    defender.idleFrames = 0;
    defender.comboCount += 1;
    defender.comboDamage += damage;
    defender.currentMoveId = null;
    defender.moveFrame = 0;

    attacker.lastCancelHit = true;
    attacker.exMeter = Math.min(MAX_EX_METER, attacker.exMeter + move.meterGain);

    const hitstop = isCounter ? Math.max(move.hitstop, HITSTOP_COUNTER) : move.hitstop;
    this.hitstopFrames = Math.max(this.hitstopFrames, hitstop);

    const shouldLaunch =
      move.launches || (Boolean(move.launchesOnCounter) && isCounter) || defender.state === 'LAUNCHED';

    // Check wallSplat / stageBreak before normal knockdown/hitstun
    const nearWall = Math.abs(defender.x) >= ARENA_HALF_WIDTH - WALL_SPLAT_MARGIN;
    if (move.wallSplat && defender.state === 'WALL_SPLAT' && this.wallBreakCooldown === 0) {
      this.wallBreakCooldown = 360;
      defender.hp = Math.max(this.training.enabled ? 1 : 0, defender.hp - 8);
      defender.state = 'KNOCKDOWN';
      defender.stateFrame = 0;
      defender.stateDuration = KNOCKDOWN_FRAMES;
      defender.vx = -Math.sign(defender.x || 1) * 0.16;
      events.push({
        type: 'STAGE_BREAK',
        defenderId: defender.playerId,
        x: defender.x,
        y: 1.2,
        z: defender.z
      });
    } else if (move.wallSplat && nearWall && defender.state !== 'WALL_SPLAT') {
      defender.state = 'WALL_SPLAT';
      defender.stateFrame = 0;
      defender.stateDuration = WALL_SPLAT_STUN_FRAMES;
      defender.vx = -Math.sign(defender.x || 1) * 0.015;
      events.push({
        type: 'WALL_SPLAT',
        defenderId: defender.playerId,
        x: defender.x,
        y: 1.1,
        z: defender.z
      });
    } else if (shouldLaunch) {
      if (defender.state !== 'LAUNCHED') {
        defender.state = 'LAUNCHED';
        defender.stateFrame = 0;
        defender.juggleHits = 1;
        defender.vy = LAUNCH_INITIAL_VY;
        defender.vx = attacker.facing * 0.045;
      } else {
        defender.juggleHits += 1;
        if (defender.juggleHits > MAX_JUGGLE_HITS) {
          defender.state = 'KNOCKDOWN';
          defender.stateFrame = 0;
          defender.stateDuration = KNOCKDOWN_FRAMES;
          defender.y = 0;
          defender.vy = 0;
          defender.vx = attacker.facing * 0.1;
          events.push({
            type: 'KNOCKDOWN',
            defenderId: defender.playerId,
            x: defender.x,
            y: 0,
            z: defender.z
          });
        } else {
          defender.vy = JUGGLE_RELAUNCH_VY * Math.pow(JUGGLE_VY_DECAY, defender.juggleHits - 1);
          defender.vx = attacker.facing * 0.04;
        }
      }
    } else if (move.knockdown) {
      defender.state = 'KNOCKDOWN';
      defender.stateFrame = 0;
      defender.stateDuration = KNOCKDOWN_FRAMES;
      defender.vx = attacker.facing * 0.095;
      events.push({
        type: 'KNOCKDOWN',
        defenderId: defender.playerId,
        x: defender.x,
        y: 0,
        z: defender.z
      });
    } else {
      defender.state = 'HITSTUN';
      defender.stateFrame = 0;
      defender.stateDuration = Math.max(
        2,
        remainingAttackerFrames + move.onHit + (isCounter ? 2 : 0)
      );
      defender.vx = attacker.facing * move.pushback * 0.14;
      this.applyCornerPushback(attacker, defender, move.pushback);
    }

    events.push({
      type: 'HIT',
      attackerId: attacker.playerId,
      defenderId: defender.playerId,
      moveId: move.id,
      damage,
      hitstop,
      x: hitX,
      y: hitY,
      z: hitZ,
      heavy: move.damage >= 14 || isCounter,
      launches: shouldLaunch
    });

    if (this.phase === 'FINISHER_WINDOW' && defender.hp <= 0) {
      defender.state = 'DEFEAT';
      attacker.state = 'VICTORY';
      this.winnerId = attacker.playerId;
      this.phase = 'ROUND_OVER';
      this.phaseFrame = 0;
      events.push({
        type: 'KO',
        winnerId: attacker.playerId,
        perfect: attacker.hp === MAX_HP,
        doubleKo: false
      });
    }
  }

  private applyCornerPushback(
    attacker: FighterInternal,
    defender: FighterInternal,
    pushback: number
  ): void {
    const dir = attacker.facing;
    defender.x += dir * pushback * 0.28;
    clampFighterToArena(defender);
    // If defender is pinned to wall, push attacker back slightly
    if (Math.abs(defender.x) >= ARENA_HALF_WIDTH - 0.02) {
      attacker.x -= dir * pushback * 0.35;
      clampFighterToArena(attacker);
    }
  }

  private checkRoundKO(events: CombatEvent[]): void {
    const p1Dead = this.p1.hp <= 0;
    const p2Dead = this.p2.hp <= 0;
    if (!p1Dead && !p2Dead) return;

    if (p1Dead && p2Dead) {
      this.p1.state = 'DEFEAT';
      this.p2.state = 'DEFEAT';
      this.winnerId = 0;
      this.phase = 'ROUND_OVER';
      this.phaseFrame = 0;
      events.push({ type: 'KO', winnerId: 0, perfect: false, doubleKo: true });
      return;
    }

    const winner = p2Dead ? this.p1 : this.p2;
    const loser = p2Dead ? this.p2 : this.p1;
    winner.roundsWon += 1;
    this.winnerId = winner.playerId;

    // Deciding round -> Mortal Kombat style FINISHER WINDOW!
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      loser.hp = 1;
      loser.state = 'DIZZY_FINISH';
      loser.stateFrame = 0;
      loser.vx = 0;
      loser.vz = 0;
      winner.state = 'IDLE';
      winner.stateFrame = 0;
      this.phase = 'FINISHER_WINDOW';
      this.phaseFrame = 0;
      this.finisherWindowFrames = FINISHER_WINDOW_FRAMES;
      events.push({
        type: 'FINISHER_PROMPT',
        winnerId: winner.playerId,
        loserId: loser.playerId
      });
      return;
    }

    loser.state = 'DEFEAT';
    winner.state = 'VICTORY';
    this.phase = 'ROUND_OVER';
    this.phaseFrame = 0;
    events.push({
      type: 'KO',
      winnerId: winner.playerId,
      perfect: winner.hp === MAX_HP,
      doubleKo: false
    });
  }

  private resolveTimeOver(events: CombatEvent[]): void {
    if (this.p1.hp > this.p2.hp) {
      this.p1.roundsWon += 1;
      this.p1.state = 'VICTORY';
      this.p2.state = 'DEFEAT';
      this.winnerId = 1;
    } else if (this.p2.hp > this.p1.hp) {
      this.p2.roundsWon += 1;
      this.p2.state = 'VICTORY';
      this.p1.state = 'DEFEAT';
      this.winnerId = 2;
    } else {
      this.winnerId = 0;
    }
    this.phase = 'ROUND_OVER';
    this.phaseFrame = 0;
    events.push({ type: 'TIME_OVER', winnerId: this.winnerId });
  }

  private updateTelemetry(): void {
    const activeAttacker =
      this.p1.currentMoveId !== null
        ? this.p1
        : this.p2.currentMoveId !== null
          ? this.p2
          : null;

    if (activeAttacker && activeAttacker.currentMoveId) {
      const def = getCharacterDef(activeAttacker.characterId);
      const move = def.moves[activeAttacker.currentMoveId];
      if (move) {
        let phase: FrameDataTelemetry['phase'] = 'IDLE';
        if (activeAttacker.state === 'ATTACK_STARTUP' || activeAttacker.state === 'THROW_STARTUP') {
          phase = 'STARTUP';
        } else if (activeAttacker.state === 'ATTACK_ACTIVE') {
          phase = 'ACTIVE';
        } else if (activeAttacker.state === 'ATTACK_RECOVERY') {
          phase = 'RECOVERY';
        }
        const defender = activeAttacker.playerId === 1 ? this.p2 : this.p1;
        const adv =
          defender.state === 'BLOCKSTUN'
            ? move.onBlock
            : defender.state === 'HITSTUN' || defender.state === 'LAUNCHED'
              ? move.onHit
              : move.onBlock;
        this.telemetry = {
          lastMoveName: move.name,
          attackerId: activeAttacker.playerId,
          startup: move.startup,
          active: move.active,
          recovery: move.recovery,
          advantage: adv,
          phase,
          totalFrames: move.startup + move.active + move.recovery,
          currentFrame: activeAttacker.moveFrame
        };
        return;
      }
    }

    if (this.telemetry.phase !== 'IDLE') {
      this.telemetry = {
        ...this.telemetry,
        phase: 'IDLE',
        currentFrame: this.telemetry.totalFrames
      };
    }
  }

  private buildFighterSnapshot(f: FighterInternal, tracker: InputTracker): FighterSnapshot {
    const charDef = getCharacterDef(f.characterId);
    return {
      playerId: f.playerId,
      characterId: f.characterId,
      x: f.x,
      y: f.y,
      z: f.z,
      vx: f.vx,
      vy: f.vy,
      vz: f.vz,
      facing: f.facing,
      hp: f.hp,
      delayedHp: f.delayedHp,
      exMeter: f.exMeter,
      rageActive: f.hp > 0 && f.hp <= RAGE_THRESHOLD && !f.rageUsed,
      rageUsed: f.rageUsed,
      roundsWon: f.roundsWon,
      state: f.state,
      stateFrame: f.stateFrame,
      stateDuration: f.stateDuration,
      currentMoveId: f.currentMoveId,
      moveFrame: f.moveFrame,
      hasHitCurrentMove: f.hasHitCurrentMove,
      comboCount: f.comboCount,
      comboDamage: f.comboDamage,
      juggleHits: f.juggleHits,
      throwTechTimer: f.throwTechTimer,
      sidestepDir: f.sidestepDir,
      inputHistory: tracker.getHistory(),
      pushbox: getPushbox(f, charDef),
      hurtbox: getHurtbox(f, charDef),
      activeHitbox: getActiveHitbox(f, charDef)
    };
  }

  getSnapshot(): MatchSnapshot {
    return {
      frame: this.frame,
      round: this.round,
      phase: this.phase,
      phaseFrame: this.phaseFrame,
      timerSeconds: this.timerSeconds,
      timerSubframes: this.timerSubframes,
      hitstopFrames: this.hitstopFrames,
      superFreezeFrames: this.superFreezeFrames,
      superFreezeAttacker: this.superFreezeAttacker,
      finisherWindowFrames: this.finisherWindowFrames,
      winnerId: this.winnerId,
      firstAttackAwarded: this.firstAttackAwarded,
      p1: this.buildFighterSnapshot(this.p1, this.tracker1),
      p2: this.buildFighterSnapshot(this.p2, this.tracker2),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        ownerId: p.ownerId,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.vx,
        damage: p.damage,
        height: p.height,
        hitstop: p.hitstop,
        onHit: p.onHit,
        onBlock: p.onBlock,
        pushback: p.pushback,
        box: { ...p.box },
        color: p.color
      })),
      training: { ...this.training },
      telemetry: { ...this.telemetry }
    };
  }
}
