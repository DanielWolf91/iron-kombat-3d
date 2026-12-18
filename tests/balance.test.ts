import { describe, expect, it } from 'vitest';
import { auditCharacterBalance } from '../scripts/audit-balance.ts';
import { CHARACTER_LIST } from '../src/data/characters/index.ts';

describe('Character Frame Data & Balance Audit', () => {
  it('passes all fighting-game-balancer rules with zero violations for every character', () => {
    expect(CHARACTER_LIST.length).toBeGreaterThanOrEqual(2);
    for (const char of CHARACTER_LIST) {
      const result = auditCharacterBalance(char);
      expect(result.violations, `Violations for ${char.name}`).toEqual([]);
      expect(result.standardComboDamage).toBeGreaterThanOrEqual(25);
      expect(result.standardComboDamage).toBeLessThanOrEqual(42);
      expect(result.rageComboDamage).toBeGreaterThanOrEqual(45);
      expect(result.rageComboDamage).toBeLessThanOrEqual(62);
    }
  });
});
