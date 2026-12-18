import { CHARACTER_LIST } from '../src/data/characters/index.ts';
import { DAMAGE_SCALING, MAX_HP } from '../src/engine/constants.ts';
import type { CharacterDef, MoveData } from '../src/engine/types.ts';

export interface BalanceAuditResult {
  characterId: string;
  characterName: string;
  violations: string[];
  warnings: string[];
  standardComboDamage: number;
  rageComboDamage: number;
}

const VALID_HEIGHTS = new Set(['HIGH', 'MID', 'LOW', 'THROW', 'UNBLOCKABLE']);

function computeScaledCombo(moves: MoveData[]): number {
  let total = 0;
  for (let i = 0; i < moves.length; i++) {
    const scale = DAMAGE_SCALING[Math.min(i, DAMAGE_SCALING.length - 1)];
    total += Math.max(1, Math.round(moves[i].damage * scale));
  }
  return total;
}

export function auditCharacterBalance(char: CharacterDef): BalanceAuditResult {
  const violations: string[] = [];
  const warnings: string[] = [];
  const moves = Object.values(char.moves);

  if (moves.length === 0) {
    violations.push(`${char.name}: Brak zdefiniowanych ciosów.`);
  }

  for (const move of moves) {
    if (
      typeof move.startup !== 'number' ||
      move.startup <= 0 ||
      typeof move.active !== 'number' ||
      move.active <= 0 ||
      typeof move.recovery !== 'number' ||
      move.recovery <= 0 ||
      typeof move.damage !== 'number' ||
      move.damage <= 0 ||
      typeof move.onHit !== 'number' ||
      typeof move.onBlock !== 'number' ||
      typeof move.pushback !== 'number' ||
      move.pushback < 0 ||
      !VALID_HEIGHTS.has(move.height)
    ) {
      violations.push(`${char.name} [${move.id}]: Niekompletne lub niepoprawne pola frame data.`);
      continue;
    }

    // Rule 1: No fast (< 13f) MID or LOW with positive onBlock
    if ((move.height === 'MID' || move.height === 'LOW') && move.startup < 13 && move.onBlock > 0) {
      violations.push(
        `${char.name} [${move.id}]: Szybki ${move.height} (${move.startup}f) nie może być dodatni na bloku (onBlock=${move.onBlock}).`
      );
    }

    // Rule 2: Non-HIGH launchers must be punishable on block (<= -12)
    if (move.launches && !move.isFinisher && move.height !== 'HIGH' && move.onBlock > -12) {
      violations.push(
        `${char.name} [${move.id}]: Launcher (${move.height}) musi być karalny na bloku (onBlock <= -12, obecnie ${move.onBlock}).`
      );
    }

    // Rule 3: Low knockdown sweeps must be punishable (<= -13) and cannot push out of punish range
    if (move.height === 'LOW' && move.knockdown) {
      if (move.onBlock > -13) {
        violations.push(
          `${char.name} [${move.id}]: Niskie podcięcie knockdown musi mieć onBlock <= -13 (obecnie ${move.onBlock}).`
        );
      }
      if (move.pushback > 0.45) {
        violations.push(
          `${char.name} [${move.id}]: Niskie podcięcie ma za duży pushback (${move.pushback} > 0.45), co czyni je bezpiecznym.`
        );
      }
    }

    // Rule 4: Invincible reversals must be heavily punishable (<= -20)
    if (move.invincibleFrames && move.onBlock > -20) {
      violations.push(
        `${char.name} [${move.id}]: Cios z nietykalnością musi mieć onBlock <= -20 (obecnie ${move.onBlock}).`
      );
    }

    // Rule 5: Infinite loop check (grounded non-launcher, non-knockdown move cannot link into itself without pushback)
    if (
      !move.launches &&
      !move.knockdown &&
      !move.isFinisher &&
      move.onHit >= move.startup &&
      move.pushback < 0.6
    ) {
      violations.push(
        `${char.name} [${move.id}]: Ryzyko pętli infinite (onHit=${move.onHit} >= startup=${move.startup} przy niskim pushback=${move.pushback}).`
      );
    }

    if (move.onBlock <= -10 && move.pushback > 0.85) {
      warnings.push(
        `${char.name} [${move.id}]: Karalny cios (onBlock=${move.onBlock}) ma duży pushback=${move.pushback}.`
      );
    }
  }

  // Rule 6: Combo scaling sanity checks
  const launcher = char.moves.df2_launcher;
  const jab = char.moves.jab;
  const mid = char.moves.mid_straight;
  const ender =
    char.moves.overtime_lariat ?? char.moves.lunging_elbow ?? char.moves.reaper_overhead ?? char.moves.spinning_high ?? mid;
  const rage = char.moves.rage_art;

  let standardComboDamage = 0;
  let rageComboDamage = 0;

  if (launcher && jab && mid && ender) {
    standardComboDamage = computeScaledCombo([launcher, jab, mid, jab, ender]);
    const pct = (standardComboDamage / MAX_HP) * 100;
    if (pct < 25 || pct > 42) {
      violations.push(
        `${char.name}: Standardowe 5-hit combo zadaje ${pct.toFixed(1)}% HP (dozwolone 25-42%).`
      );
    }
  } else {
    violations.push(`${char.name}: Brakuje podstawowych ciosów do weryfikacji standardowego combo.`);
  }

  if (launcher && jab && mid && rage) {
    rageComboDamage = computeScaledCombo([launcher, jab, mid, jab, rage]);
    const pct = (rageComboDamage / MAX_HP) * 100;
    if (pct < 45 || pct > 62) {
      violations.push(
        `${char.name}: Rage 5-hit combo zadaje ${pct.toFixed(1)}% HP (dozwolone 45-62%).`
      );
    }
  } else {
    violations.push(`${char.name}: Brakuje ciosu rage_art do weryfikacji combo z zasobami.`);
  }

  return {
    characterId: char.id,
    characterName: char.name,
    violations,
    warnings,
    standardComboDamage,
    rageComboDamage
  };
}

function runCli(): void {
  let hasFailures = false;
  console.log('=== IRON KOMBAT 3D — AUDYT BALANSU FRAME DATA ===\n');

  for (const char of CHARACTER_LIST) {
    console.log(`Postać: ${char.name} (${char.archetype})`);
    console.log(
      'Move                     | Input          | Height      | Dmg | Startup | Act | Rec | OnHit | OnBlk | Push'
    );
    console.log(
      '-------------------------+----------------+-------------+-----+---------+-----+-----+-------+-------+-----'
    );
    for (const m of Object.values(char.moves)) {
      console.log(
        `${m.name.slice(0, 24).padEnd(24)} | ${m.input.slice(0, 14).padEnd(14)} | ${m.height.padEnd(11)} | ${String(m.damage).padStart(3)} | ${String(m.startup).padStart(7)} | ${String(m.active).padStart(3)} | ${String(m.recovery).padStart(3)} | ${String(m.onHit).padStart(5)} | ${String(m.onBlock).padStart(5)} | ${m.pushback.toFixed(2)}`
      );
    }

    const result = auditCharacterBalance(char);
    console.log(
      `\n5-hit Standard Combo: ${result.standardComboDamage}% HP | 5-hit Rage Combo: ${result.rageComboDamage}% HP`
    );
    if (result.warnings.length > 0) {
      console.log('Ostrzeżenia:');
      for (const w of result.warnings) console.log(`  [WARN] ${w}`);
    }
    if (result.violations.length > 0) {
      hasFailures = true;
      console.log('Błędy balansu:');
      for (const v of result.violations) console.log(`  [FAIL] ${v}`);
    } else {
      console.log('Status: PASS (0 naruszeń)\n');
    }
  }

  const nodeProc = (
    globalThis as unknown as {
      process?: { argv?: string[]; exit?: (code: number) => void };
    }
  ).process;

  if (hasFailures && nodeProc?.exit) {
    nodeProc.exit(1);
  }
}

const procArgv = (
  globalThis as unknown as { process?: { argv?: string[] } }
).process?.argv;
if (procArgv?.[1] && procArgv[1].includes('audit-balance')) {
  runCli();
}
