import { describe, expect, it } from 'vitest';
import seedData from '../../data/seed-data.json';
import { adaptSeedJson } from '../src/domain/legacyAdapter';
import { analyzeReconciliation } from '../src/domain/reconciliation';

describe('reconciliation against real seed-data.json', () => {
  const snapshot = adaptSeedJson(seedData);

  it('preserves exact record counts without dropping any legacy item', () => {
    expect(snapshot.salary).toHaveLength(66);
    expect(snapshot.expenses).toHaveLength(9);
    expect(snapshot.obligations).toHaveLength(11);
    expect(snapshot.fuel).toHaveLength(3);
  });

  it('flags Vinay V overpayment and Vivek S / Shivani M split-brain receipts', () => {
    const issues = analyzeReconciliation(snapshot.obligations);

    const vinay = issues.find((i) => i.normalizedName === 'vinay v');
    expect(vinay).toBeDefined();
    expect(vinay?.issueType).toBe('overpayment');
    expect(vinay?.debtTotal).toBe(30000);
    expect(vinay?.repaymentTotal).toBe(40000);
    expect(vinay?.difference).toBe(10000);

    const vivek = issues.find((i) => i.normalizedName === 'vivek s');
    expect(vivek).toBeDefined();
    expect(vivek?.issueType).toBe('ambiguous_match');
    expect(vivek?.debtTotal).toBe(35000);
    expect(vivek?.repaymentTotal).toBe(5000);

    const shivani = issues.find((i) => i.normalizedName === 'shivani m');
    expect(shivani).toBeDefined();
    expect(shivani?.issueType).toBe('ambiguous_match');
    expect(shivani?.debtTotal).toBe(25000);
    expect(shivani?.repaymentTotal).toBe(5000);
  });
});
