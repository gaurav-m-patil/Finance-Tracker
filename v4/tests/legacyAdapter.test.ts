import { describe, expect, it } from 'vitest';
import { adaptLegacyFirestoreDocs } from '../src/domain/legacyAdapter';

describe('legacyAdapter dual-read compatibility', () => {
  it('reads both flat docs and grouped ledger array docs simultaneously', () => {
    const snap = adaptLegacyFirestoreDocs([
      {
        id: 'exp_2026-09_1',
        data: {
          entityType: 'Expenses',
          monthYear: '2026-9',
          isoMonth: '2026-09',
          desc: 'Home Cash',
          amt: 15000,
          date: '20-Sep',
          isDone: false,
          category: 'Home',
        },
      },
      {
        id: 'exp_ledger_2026_11',
        data: {
          entityType: 'Expenses',
          year: 2026,
          month: 11,
          items: [
            { desc: 'Groceries', amt: 2400, date: '10-Nov', isDone: true, category: 'Home' },
          ],
        },
      },
      {
        id: 'obl_ledger_2026_11',
        data: {
          entityType: 'Obligations',
          year: 2026,
          month: 11,
          items: [
            { desc: 'HDFC Loan (2/12)', amt: 8000, date: '05-Nov', isDone: false, category: 'EMI' },
          ],
        },
      },
    ]);

    expect(snap.detectedSchema).toBe('hybrid');
    expect(snap.expenses).toHaveLength(2);
    expect(snap.expenses[0].isoMonth).toBe('2026-09');
    expect(snap.expenses[1].isoMonth).toBe('2026-11');
    expect(snap.obligations).toHaveLength(1);
    expect(snap.obligations[0].desc).toBe('HDFC Loan (2/12)');
  });
});
