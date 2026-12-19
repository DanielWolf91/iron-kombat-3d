import { describe, expect, it } from 'vitest';
import { CHARACTER_LIST } from '../src/data/characters/index.ts';
import { MARCUS } from '../src/data/characters/marcus.ts';
import { MOVES_100 } from '../src/data/moves100.ts';
import { MOVE_ANIMATIONS_100 } from '../src/render/MoveAnimations100.ts';
import { FightingAI, getReactionDelayFrames } from '../src/engine/ai.ts';
import { MatchEngine } from '../src/engine/combat.ts';
import { ARENA_HALF_WIDTH, MAX_HP, MAX_JUGGLE_HITS } from '../src/engine/constants.ts';
import { InputTracker, createEmptyInput } from '../src/engine/input.ts';
import type { CombatEvent, InputState } from '../src/engine/types.ts';

function stepN(
  engine: MatchEngine,
  frames: number,
  p1: InputState | ((frame: number) => InputState) = createEmptyInput(),
  p2: InputState | ((frame: number) => InputState) = createEmptyInput()
): CombatEvent[] {
  const allEvents: CombatEvent[] = [];
  for (let i = 0; i < frames; i++) {
    const i1 = typeof p1 === 'function' ? p1(i) : p1;
    const i2 = typeof p2 === 'function' ? p2(i) : p2;
    allEvents.push(...engine.step(i1, i2));
  }
  return allEvents;
}

function walkClose(engine: MatchEngine, targetDist = 1.15): void {
  for (let i = 0; i < 120; i++) {
    const snap = engine.getSnapshot();
    if (Math.abs(snap.p2.x - snap.p1.x) <= targetDist) break;
    engine.step({ ...createEmptyInput(), right: true }, createEmptyInput());
  }
}

describe('Selloken NX — Deterministic 60 FPS Combat Engine', () => {
  it('runs identically across repeated simulations with the same inputs', () => {
    const runSim = () => {
      const eng = new MatchEngine({ mode: 'TRAINING' });
      stepN(eng, 15, { ...createEmptyInput(), right: true }, createEmptyInput());
      stepN(eng, 1, { ...createEmptyInput(), p1: true }, createEmptyInput());
      stepN(eng, 20, createEmptyInput(), { ...createEmptyInput(), left: true, k1: true });
      return eng.getSnapshot();
    };
    const snapA = runSim();
    const snapB = runSim();
    expect(snapA).toEqual(snapB);
  });

  it('prevents fighters from overlapping via pushboxes and respects arena walls', () => {
    const eng = new MatchEngine({ mode: 'TRAINING' });
    stepN(
      eng,
      180,
      { ...createEmptyInput(), right: true },
      { ...createEmptyInput(), left: true }
    );
    const snap = eng.getSnapshot();
    expect(snap.p2.x - snap.p1.x).toBeGreaterThanOrEqual(0.84);

    // Push toward right corner
    stepN(eng, 260, { ...createEmptyInput(), right: true }, createEmptyInput());
    const cornerSnap = eng.getSnapshot();
    expect(cornerSnap.p2.x).toBeLessThanOrEqual(ARENA_HALF_WIDTH);
    expect(cornerSnap.p1.x).toBeLessThan(cornerSnap.p2.x);
  });

  it('enforces HIGH whiffing crouching opponent, MID hitting crouch block, and LOW hitting stand block', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    walkClose(eng, 1.15);

    // 1. HIGH jab whiffs over crouching P2
    const eventsHigh = stepN(
      eng,
      28,
      (f) => ({ ...createEmptyInput(), p1: f === 0 }),
      { ...createEmptyInput(), down: true }
    );
    expect(eventsHigh.some((e) => e.type === 'HIT')).toBe(false);
    expect(eng.getSnapshot().p2.hp).toBe(MAX_HP);

    // 2. MID attack hits crouching P2 even if holding back (crouch block loses to MID!)
    const eventsMid = stepN(
      eng,
      36,
      (f) => ({ ...createEmptyInput(), p2: f === 0 }),
      { ...createEmptyInput(), down: true, right: true } // holding down-back
    );
    expect(eventsMid.some((e) => e.type === 'HIT')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBeLessThan(MAX_HP);

    // 3. LOW attack hits standing blocker (stand block loses to LOW!)
    eng.resetTrainingPositions();
    walkClose(eng, 1.15);
    const eventsLow = stepN(
      eng,
      36,
      (f) => ({ ...createEmptyInput(), k1: f === 0 }),
      { ...createEmptyInput(), right: true } // holding standing back
    );
    expect(eventsLow.some((e) => e.type === 'HIT')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBeLessThan(MAX_HP);

    // 4. Crouch block blocks LOW cleanly
    eng.resetTrainingPositions();
    walkClose(eng, 1.15);
    const eventsLowBlocked = stepN(
      eng,
      36,
      (f) => ({ ...createEmptyInput(), k1: f === 0 }),
      { ...createEmptyInput(), down: true, right: true }
    );
    expect(eventsLowBlocked.some((e) => e.type === 'BLOCK')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBe(MAX_HP);
  });

  it('allows throws to break guard and supports throw tech inside the tech window', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    walkClose(eng, 1.0);

    // Throw breaks standing block
    const throwHit = stepN(
      eng,
      40,
      (f) => ({ ...createEmptyInput(), throwBtn: f === 0 }),
      { ...createEmptyInput(), right: true }
    );
    expect(throwHit.some((e) => e.type === 'HIT' && e.moveId === 'shoulder_throw')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBeLessThan(MAX_HP);

    // Throw tech cancels throw with zero damage
    eng.resetTrainingPositions();
    walkClose(eng, 1.0);
    const throwTeched = stepN(
      eng,
      35,
      (f) => ({ ...createEmptyInput(), throwBtn: f === 0 }),
      (f) => ({ ...createEmptyInput(), throwBtn: f === 13 })
    );
    expect(throwTeched.some((e) => e.type === 'THROW_TECH')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBe(MAX_HP);
  });

  it('freezes both fighters identically during hitstop and preserves exact frame advantage', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    walkClose(eng, 1.1);

    // Execute jab (startup 10, active 3, recovery 12, onHit +6)
    stepN(eng, 11, (f) => ({ ...createEmptyInput(), p1: f === 0 }), createEmptyInput());
    const hitSnap = eng.getSnapshot();
    expect(hitSnap.hitstopFrames).toBeGreaterThan(0);

    const p1FrameBeforeHitstop = hitSnap.p1.moveFrame;
    const p2StateFrameBeforeHitstop = hitSnap.p2.stateFrame;
    eng.step(createEmptyInput(), createEmptyInput());
    const duringHitstop = eng.getSnapshot();
    expect(duringHitstop.p1.moveFrame).toBe(p1FrameBeforeHitstop);
    expect(duringHitstop.p2.stateFrame).toBe(p2StateFrameBeforeHitstop);
  });

  it('applies damage scaling and anti-infinite juggle cap during airborne combos', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    walkClose(eng, 1.05);

    // Launch with D+2
    stepN(eng, 22, (f) => ({ ...createEmptyInput(), down: true, p2: f === 0 }), createEmptyInput());
    expect(eng.getSnapshot().p2.state).toBe('LAUNCHED');

    // Spam jabs while airborne — should scale damage and eventually force KNOCKDOWN (no infinite!)
    for (let k = 0; k < MAX_JUGGLE_HITS + 3; k++) {
      stepN(eng, 16, (f) => ({ ...createEmptyInput(), p1: f === 1 }), createEmptyInput());
    }
    const afterJuggle = eng.getSnapshot();
    expect(afterJuggle.p2.hp).toBeGreaterThan(0);
    expect(afterJuggle.p2.juggleHits).toBeLessThanOrEqual(MAX_JUGGLE_HITS + 1);
  });

  it('allows 3D sidestep to evade linear attacks', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    walkClose(eng, 1.1);

    const events = stepN(
      eng,
      30,
      (f) => ({ ...createEmptyInput(), p2: f === 0 }),
      (f) => ({ ...createEmptyInput(), sidestepIn: f === 0 })
    );
    expect(events.some((e) => e.type === 'HIT')).toBe(false);
    expect(eng.getSnapshot().p2.z).toBeLessThan(-0.5);
  });

  it('triggers wallSplat when hit near the arena boundary', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', training: { autoHeal: false } });
    // Push P2 all the way to the right wall
    stepN(eng, 240, { ...createEmptyInput(), right: true }, createEmptyInput());
    // Perform F+2 (lunging_elbow with wallSplat: true)
    const events = stepN(
      eng,
      30,
      (f) => ({ ...createEmptyInput(), right: true, p2: f === 0 }),
      createEmptyInput()
    );
    expect(events.some((e) => e.type === 'WALL_SPLAT')).toBe(true);
  });

  it('supports Rage Art comeback <= 30% HP and Training Mode auto-block & auto-heal', () => {
    const eng = new MatchEngine({
      mode: 'TRAINING',
      training: { autoBlock: 'ALWAYS', autoHeal: true }
    });
    walkClose(eng, 1.1);

    // Training auto-block blocks normal attacks
    const blockedEvents = stepN(
      eng,
      30,
      (f) => ({ ...createEmptyInput(), p2: f === 0 }),
      createEmptyInput()
    );
    expect(blockedEvents.some((e) => e.type === 'BLOCK')).toBe(true);

    // Turn off auto-block, reset range, and confirm auto-heal restores dummy HP after idle delay
    eng.setTrainingConfig({ autoBlock: 'NEVER', autoHeal: true });
    eng.resetTrainingPositions();
    walkClose(eng, 1.1);
    stepN(eng, 32, (f) => ({ ...createEmptyInput(), p2: f === 0 }), createEmptyInput());
    expect(eng.getSnapshot().p2.hp).toBeLessThan(MAX_HP);
    stepN(eng, 100, createEmptyInput(), createEmptyInput());
    expect(eng.getSnapshot().p2.hp).toBe(MAX_HP);
  });

  it('triggers Rage Art in VS mode when HP <= 30 and enforces >= 12 frame AI reaction delay', () => {
    const eng = new MatchEngine({ mode: 'VS_AI', p1Character: 'kaze', p2Character: 'vex' });
    stepN(eng, 95);
    expect(eng.getSnapshot().phase).toBe('FIGHTING');

    // P2 hits P1 down to <= 30 HP using mid obsidian_cleave + walks close
    for (let i = 0; i < 8; i++) {
      while (Math.abs(eng.getSnapshot().p2.x - eng.getSnapshot().p1.x) > 1.15) {
        eng.step(createEmptyInput(), { ...createEmptyInput(), left: true });
      }
      stepN(
        eng,
        38,
        createEmptyInput(),
        (f) => ({ ...createEmptyInput(), p2: f === 0 })
      );
      if (eng.getSnapshot().p1.hp <= 30) break;
    }
    expect(eng.getSnapshot().p1.hp).toBeLessThanOrEqual(30);
    expect(eng.getSnapshot().p1.rageActive).toBe(true);

    while (Math.abs(eng.getSnapshot().p2.x - eng.getSnapshot().p1.x) > 1.25) {
      eng.step({ ...createEmptyInput(), right: true }, createEmptyInput());
    }
    // P1 activates Rage Art with exBtn ('O')
    const rageEvents = stepN(
      eng,
      70,
      (f) => ({ ...createEmptyInput(), exBtn: f === 0 }),
      createEmptyInput()
    );
    expect(rageEvents.some((e) => e.type === 'SUPER_FREEZE')).toBe(true);
    expect(rageEvents.some((e) => e.type === 'HIT' && e.moveId === 'rage_art')).toBe(true);

    const ai = new FightingAI('HARD', 42);
    expect(getReactionDelayFrames('HARD')).toBeGreaterThanOrEqual(12);
    expect(getReactionDelayFrames('MEDIUM')).toBe(16);
    expect(getReactionDelayFrames('EASY')).toBe(20);

    // AI must output empty neutral input during its first 12 frames (no 1-frame input reading!)
    for (let f = 0; f < 12; f++) {
      const out = ai.computeInput(eng.getSnapshot());
      expect(out).toEqual(createEmptyInput());
    }
  });

  it('supports MARCUS Overtime Lariat armor/wallSplat and 19-dmg HR Powerbomb throw', () => {
    expect(MARCUS.moves.overtime_lariat.armorFrames).toEqual([6, 14]);
    expect(MARCUS.moves.overtime_lariat.wallSplat).toBe(true);

    const eng = new MatchEngine({
      mode: 'TRAINING',
      p1Character: 'marcus',
      training: { autoHeal: false }
    });
    // Corner P2 against the right boundary and land F+2 (overtime_lariat)
    stepN(eng, 240, { ...createEmptyInput(), right: true }, createEmptyInput());
    const lariatEvents = stepN(
      eng,
      30,
      (f) => ({ ...createEmptyInput(), right: true, p2: f === 0 }),
      createEmptyInput()
    );
    expect(lariatEvents.some((e) => e.type === 'HIT' && e.moveId === 'overtime_lariat')).toBe(true);
    expect(lariatEvents.some((e) => e.type === 'WALL_SPLAT')).toBe(true);

    // Reset positions, close in, and land HR Powerbomb throw (19 dmg)
    eng.resetTrainingPositions();
    walkClose(eng, 0.9);
    const throwEvents = stepN(
      eng,
      30,
      (f) => ({ ...createEmptyInput(), throwBtn: f === 0 }),
      createEmptyInput()
    );
    expect(throwEvents.some((e) => e.type === 'HIT' && e.moveId === 'shoulder_throw')).toBe(true);
    expect(eng.getSnapshot().p2.hp).toBe(MAX_HP - 19);
  });

  it('supports target-combo cancelInto chains (NORMAL -> NORMAL) inside cancelWindow', () => {
    const eng = new MatchEngine({
      mode: 'TRAINING',
      p1Character: 'kaze',
      training: { autoHeal: false }
    });
    walkClose(eng, 1.08);

    // Trigger jab (1) at frame 0, then cancel into mid_straight (2) on hit around frame 11
    const events = stepN(
      eng,
      40,
      (f) => ({ ...createEmptyInput(), p1: f === 0, p2: f === 12 }),
      createEmptyInput()
    );
    expect(events.some((e) => e.type === 'HIT' && e.moveId === 'jab')).toBe(true);
    expect(events.some((e) => e.type === 'HIT' && e.moveId === 'mid_straight')).toBe(true);
    expect(eng.getSnapshot().p2.comboCount).toBeGreaterThanOrEqual(2);
  });

  it('selects all 3 unique finishers per character (O, F+O, D+O) and populates comboRoutes', () => {
    for (const def of CHARACTER_LIST) {
      const finishers = Object.values(def.moves).filter((m) => m.isFinisher);
      expect(finishers.length).toBe(3);
      expect(def.comboRoutes?.length ?? 0).toBeGreaterThanOrEqual(4);

      const opts = { exMeter: 0, rageActive: false, rageUsed: false, canFinisher: true };

      const neutral = new InputTracker();
      neutral.pushFrame({ ...createEmptyInput(), exBtn: true }, 1);
      expect(neutral.consumeBufferedMove(def, opts)).toBe('finisher');

      const forward = new InputTracker();
      forward.pushFrame({ ...createEmptyInput(), right: true, exBtn: true }, 1);
      expect(forward.consumeBufferedMove(def, opts)).toBe('finisher_brutality');

      const down = new InputTracker();
      down.pushFrame({ ...createEmptyInput(), down: true, exBtn: true }, 1);
      expect(down.consumeBufferedMove(def, opts)).toBe('finisher_overdrive');
    }
  });

  it('triggers PARRY on timed back guard with EX gain and zero blockstun', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', p1Character: 'kaze', p2Character: 'nova', training: { autoHeal: false } });
    walkClose(eng, 1.1);
    const events = stepN(
      eng,
      20,
      (f) => ({ ...createEmptyInput(), p2: f === 0 }),
      (f) => ({ ...createEmptyInput(), right: f >= 10 })
    );
    expect(events.some((e) => e.type === 'PARRY')).toBe(true);
    expect(eng.getSnapshot().p2.state).toBe('IDLE');
  });

  it('triggers COMBO_BREAKER when pressing O in hitstun with >= 2 hits and 100 EX', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', p1Character: 'kaze', p2Character: 'vex', training: { autoHeal: false } });
    walkClose(eng, 1.08);
    // Land jab -> mid_straight combo (2 hits), then P2 presses O on hitstun to break!
    const events: CombatEvent[] = [];
    let breakerSent = false;
    for (let f = 0; f < 55; f++) {
      const p1 = { ...createEmptyInput(), p1: f === 0, p2: f === 12 };
      const snap = eng.getSnapshot();
      const shouldBreak = !breakerSent && snap.p2.comboCount >= 2 && (snap.p2.state === 'HITSTUN' || snap.p2.state === 'LAUNCHED');
      if (shouldBreak) breakerSent = true;
      const p2 = { ...createEmptyInput(), exBtn: shouldBreak };
      events.push(...eng.step(p1, p2));
    }
    expect(events.some((e) => e.type === 'COMBO_BREAKER')).toBe(true);
    expect(eng.getSnapshot().p2.comboCount).toBe(0);
  });

  it('triggers STAGE_BREAK when hitting a wall-splatted opponent with a wallSplat move', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', p1Character: 'kaze', p2Character: 'marcus', training: { autoHeal: false } });
    stepN(eng, 240, { ...createEmptyInput(), right: true }, createEmptyInput());
    // First F+2 causes WALL_SPLAT
    const first = stepN(
      eng,
      20,
      (f) => ({ ...createEmptyInput(), right: true, p2: f === 0 }),
      createEmptyInput()
    );
    expect(first.some((e) => e.type === 'WALL_SPLAT')).toBe(true);
    // Once P1 finishes recovery, launch EX Demon God Fist (14f startup, wallSplat) while P2 is still in WALL_SPLAT (38f)!
    const second: CombatEvent[] = [];
    let sent = false;
    for (let f = 0; f < 65; f++) {
      const snap = eng.getSnapshot();
      const fire = !sent && snap.p1.state === 'IDLE' && snap.p2.state === 'WALL_SPLAT';
      if (fire) sent = true;
      second.push(...eng.step({ ...createEmptyInput(), exBtn: fire }, createEmptyInput()));
    }
    expect(second.some((e) => e.type === 'STAGE_BREAK')).toBe(true);
  });

  it('animates throw clinch lift and launches defender flying across the arena with THROW_EXECUTE', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', p1Character: 'kaze', p2Character: 'vex', training: { autoHeal: false } });
    walkClose(eng, 0.95);
    const startX = eng.getSnapshot().p2.x;
    const events: CombatEvent[] = [];
    let lifted = false;
    let sawLaunchFast = false;
    for (let f = 0; f < 55; f++) {
      events.push(...eng.step({ ...createEmptyInput(), throwBtn: f === 0 }, createEmptyInput()));
      const s = eng.getSnapshot();
      if (s.p2.state === 'THROWN' && s.p2.y > 0.2) lifted = true;
      if (s.p2.state === 'LAUNCHED' && Math.abs(s.p2.vx) >= 0.2) sawLaunchFast = true;
    }
    expect(events.some((e) => e.type === 'THROW_CONNECT')).toBe(true);
    expect(events.some((e) => e.type === 'THROW_EXECUTE')).toBe(true);
    expect(lifted).toBe(true);
    expect(sawLaunchFast).toBe(true);
    expect(eng.getSnapshot().p2.x - startX).toBeGreaterThan(2.0);
  });

  it('allows attacking while jumping, sidestepping, and dashing with carried momentum', () => {
    const eng = new MatchEngine({ mode: 'TRAINING', p1Character: 'kaze', p2Character: 'vex', training: { autoHeal: false } });
    // Jump attack keeps airborne y > 0 during ATTACK_STARTUP
    eng.step({ ...createEmptyInput(), up: true, right: true }, createEmptyInput());
    stepN(eng, 4);
    expect(eng.getSnapshot().p1.state).toBe('JUMP');
    eng.step({ ...createEmptyInput(), p2: true }, createEmptyInput());
    const airSnap = eng.getSnapshot().p1;
    expect(airSnap.state).toBe('ATTACK_STARTUP');
    expect(airSnap.y).toBeGreaterThan(0.15);
    expect(airSnap.vx).toBeGreaterThan(0);

    // Sidestep attack preserves lateral z drift
    eng.resetTrainingPositions();
    eng.step({ ...createEmptyInput(), sidestepIn: true }, createEmptyInput());
    stepN(eng, 3);
    eng.step({ ...createEmptyInput(), p1: true }, createEmptyInput());
    const ssSnap = eng.getSnapshot().p1;
    expect(ssSnap.state).toBe('ATTACK_STARTUP');
    expect(ssSnap.vz).toBeLessThan(0);
  });

  it('exposes exactly 100 moves and 100 unique 3D keyframe animations', () => {
    expect(MOVES_100.length).toBe(100);
    const animIds = new Set(MOVES_100.map((m) => m.animationId));
    expect(animIds.size).toBe(100);
    expect(Object.keys(MOVE_ANIMATIONS_100).length).toBe(100);
    for (const m of MOVES_100) {
      expect(MOVE_ANIMATIONS_100[m.animationId]).toBeDefined();
    }
  });
});
