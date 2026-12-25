import { describe, expect, it } from 'vitest';
import { stripUndefined } from '../src/data/firebase';
import { computeCooldownSeconds } from '../src/data/pinAuth';

describe('hardening & security helpers', () => {
  it('recursively strips undefined keys so Firestore never rejects payloads', () => {
    const cleaned = stripUndefined({
      id: 'root',
      note: undefined,
      nested: { a: 1, b: undefined },
      list: [{ x: 1, deletedAt: undefined }, { x: 2 }],
    });

    expect('note' in cleaned).toBe(false);
    expect('b' in cleaned.nested).toBe(false);
    expect('deletedAt' in cleaned.list[0]).toBe(false);
    expect(cleaned.list[0].x).toBe(1);
    expect(cleaned.list[1].x).toBe(2);
  });

  it('applies exponential PIN lockout cooldown after 5 wrong attempts', () => {
    expect(computeCooldownSeconds(1)).toBe(0);
    expect(computeCooldownSeconds(4)).toBe(0);
    expect(computeCooldownSeconds(5)).toBe(15);
    expect(computeCooldownSeconds(6)).toBe(30);
    expect(computeCooldownSeconds(7)).toBe(60);
    expect(computeCooldownSeconds(15)).toBe(300); // capped at 5 min
  });
});
