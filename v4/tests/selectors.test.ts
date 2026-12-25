import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLocalTodayIso } from '../src/domain/financeMath';
import { buildUnifiedViewModel } from '../src/domain/selectors';
import type { LegacySnapshot, V4OverlayState } from '../src/domain/types';

const emptyLegacy: LegacySnapshot = {
  salary: [
    {
      id: 'sal_2026_12',
      monthYear: 'DEC 2026',
      isoMonth: '2026-12',
      sortKey: 202612,
      totalEarnings: 100000,
      totalDeductions: 10000,
      employeePF: 1800,
      taxDeduction: 0,
      gratuity: 0,
    },
  ],
  expenses: [],
  obligations: [],
  fuel: [],
  rawDocCount: 1,
  detectedSchema: 'flat',
};

const baseOverlay: V4OverlayState = {
  transactions: [],
  obligations: [],
  fuelLogs: [],
  salaryRecords: [],
  deletedSalaryIds: [],
  deletedFuelIds: [],
  reconciliationDecisions: {},
  legacySettlementOverrides: {},
  hideLegacyObligations: true,
  plannedMonthlyVariableBudget: 20000,
};

describe('selectors critical reliability fixes', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps two loans with the same normalized title (C1: no map collision)', () => {
    const vm = buildUnifiedViewModel(
      emptyLegacy,
      {
        ...baseOverlay,
        obligations: [
          {
            id: 'loan_1',
            kind: 'emi',
            title: 'HDFC Loan',
            normalizedTitle: 'hdfc loan',
            principalAmount: 10000,
            monthlyAmount: 10000,
            startMonth: '2026-12',
            dueDay: 5,
            status: 'active',
            origin: 'v4',
            legacyRefIds: [],
          },
          {
            id: 'loan_2',
            kind: 'emi',
            title: 'HDFC Loan',
            normalizedTitle: 'hdfc loan',
            principalAmount: 8000,
            monthlyAmount: 8000,
            startMonth: '2026-12',
            dueDay: 15,
            status: 'active',
            origin: 'v4',
            legacyRefIds: [],
          },
        ],
      },
      '2026-12'
    );

    expect(vm.emis).toHaveLength(2);
    expect(vm.monthlyEmiCommitment).toBe(18000);
    expect(vm.emiLoadRatioPct).toBe(20); // 18000 / 90000
    expect(vm.actionQueue[0].dueDay).toBe(5);
    expect(vm.actionQueue[1].dueDay).toBe(15);
  });

  it('keeps EMI Load % accurate even after paying EMIs and marks future months Upcoming (C3)', () => {
    const paidOverlay: V4OverlayState = {
      ...baseOverlay,
      obligations: [
        {
          id: 'loan_paid',
          kind: 'emi',
          title: 'Bike EMI',
          normalizedTitle: 'bike emi',
          principalAmount: 9000,
          monthlyAmount: 9000,
          startMonth: '2026-12',
          dueDay: 5,
          status: 'active',
          origin: 'v4',
          legacyRefIds: [],
        },
      ],
      transactions: [
        {
          id: 'tx_1',
          type: 'emi_payment',
          amount: 9000,
          date: '2026-12-05',
          month: '2026-12',
          emiMonth: '2026-12',
          category: 'EMI',
          title: 'EMI Paid: Bike EMI',
          obligationId: 'loan_paid',
          isDone: true,
          origin: 'v4',
          createdAt: '2026-12-05T00:00:00Z',
        },
      ],
    };

    const decVm = buildUnifiedViewModel(emptyLegacy, paidOverlay, '2026-12');
    expect(decVm.monthlyEmiTotal).toBe(0); // unpaid due is 0
    expect(decVm.monthlyEmiPaid).toBe(9000);
    expect(decVm.emiLoadRatioPct).toBe(10); // true commitment 9000 / 90000
    expect(decVm.monthlyNetLeft).toBe(81000);

    // Clearing a prior month's installment in Dec counts as Dec cash outflow
    const multiPaidOverlay: V4OverlayState = {
      ...paidOverlay,
      transactions: [
        ...paidOverlay.transactions,
        {
          id: 'tx_nov_paid_in_dec',
          type: 'emi_payment',
          amount: 9000,
          date: '2026-12-06',
          month: '2026-11',
          emiMonth: '2026-11',
          category: 'EMI',
          title: 'EMI Paid: Bike EMI',
          obligationId: 'loan_paid',
          isDone: true,
          origin: 'v4',
          createdAt: '2026-12-06T00:00:00Z',
        },
      ],
    };
    const decMultiVm = buildUnifiedViewModel(emptyLegacy, multiPaidOverlay, '2026-12');
    expect(decMultiVm.monthlyEmiPaid).toBe(18000);
    expect(decMultiVm.monthlyNetLeft).toBe(72000);
  });

  it('marks a loan starting in a future month as Upcoming (never Overdue)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 25, 10, 0, 0)); // Dec 25, 2026 local

    const futureOverlay: V4OverlayState = {
      ...baseOverlay,
      obligations: [
        {
          id: 'loan_future',
          kind: 'emi',
          title: 'Future Loan',
          normalizedTitle: 'future loan',
          principalAmount: 5000,
          monthlyAmount: 5000,
          startMonth: '2027-01',
          dueDay: 5,
          status: 'active',
          origin: 'v4',
          legacyRefIds: [],
        },
      ],
    };

    const janVm = buildUnifiedViewModel(emptyLegacy, futureOverlay, '2027-01');
    const item = janVm.actionQueue.find((a) => a.obligationId === 'loan_future');
    expect(item).toBeDefined();
    expect(item?.urgency).toBe('upcoming');
    expect(item?.dueLabel).toBe('5th');
  });

  it('formats local date as YYYY-MM-DD (C2)', () => {
    const d = new Date(2026, 11, 25, 0, 30, 0); // 12:30 AM local time
    expect(getLocalTodayIso(d)).toBe('2026-12-25');
  });
});
