import { describe, expect, it } from 'vitest';
import {
  buildEmiCardModel,
  buildRecurringEmiView,
  calculateFuelMileage,
  calculateSalaryInsights,
  simulateDebtPayoff,
} from '../src/domain/financeMath';
import { parseEmiTenure } from '../src/domain/legacyAdapter';

describe('financeMath', () => {
  it('applies statutory ₹1,250 EPS cap and compounds interest at March close', () => {
    const res = calculateSalaryInsights([
      {
        id: 'salary_2025-02',
        monthYear: 'FEB 2025',
        isoMonth: '2025-02',
        sortKey: 202502,
        totalEarnings: 100000,
        totalDeductions: 10000,
        employeePF: 1800,
        taxDeduction: 5000,
        gratuity: 50000,
      },
      {
        id: 'salary_2025-03',
        monthYear: 'MAR 2025',
        isoMonth: '2025-03',
        sortKey: 202503,
        totalEarnings: 100000,
        totalDeductions: 10000,
        employeePF: 1800,
        taxDeduction: 5000,
        gratuity: 52000,
      },
    ]);

    expect(res.totalInHand).toBe(180000);
    expect(res.totalTax).toBe(10000);
    expect(res.totalEmpPF).toBe(3600);
    expect(res.totalPensionEPS).toBe(2500); // 1250 x 2
    expect(res.totalEmployerPF).toBe(1100); // (1800 - 1250) x 2
    expect(res.totalInterestEarned).toBeGreaterThan(0);
    expect(res.latestGratuity).toBe(52000);
  });

  it('guards fuel mileage against zero rate and calculates true reserve distance', () => {
    const res = calculateFuelMileage([
      {
        id: 'fuel_1',
        isoMonth: '2026-10',
        dateRaw: '01-OCT-2026',
        odo: 6859,
        fTrip: 26,
        trueReserveOdo: 6833,
        amount: 630,
        rate: 121,
        liters: 5.21,
      },
      {
        id: 'fuel_2',
        isoMonth: '2026-10',
        dateRaw: '23-OCT-2026',
        odo: 7004,
        fTrip: 10,
        trueReserveOdo: 6994,
        amount: 120,
        rate: 116,
        liters: 1.03,
      },
    ]);

    expect(res.totalDistance).toBe(161); // 6994 - 6833
    expect(res.avgMileage).toBeGreaterThan(25);
    expect(res.avgMileage).toBeLessThan(35);
    expect(res.totalFuelSpend).toBe(750);
    expect(res.bestMileage).toBe(res.avgMileage);
    expect(res.segments[1].prevOdo).toBe(6859);
    expect(res.monthlySummaries).toHaveLength(1);
    expect(res.monthlySummaries[0].isoMonth).toBe('2026-10');
    expect(res.monthlySummaries[0].fillCount).toBe(2);
  });

  it('does not confuse product numbers like "iPhone 16 EMI" with tenure', () => {
    expect(parseEmiTenure('iPhone 16 EMI').hasTenure).toBe(false);
    expect(parseEmiTenure('2 Wheeler Loan').hasTenure).toBe(false);
    expect(parseEmiTenure('Moneyview (3/12)')).toMatchObject({
      hasTenure: true,
      currentInstallment: 3,
      totalInstallments: 12,
      remaining: 9,
      cleanBase: 'Moneyview',
    });
    expect(parseEmiTenure('Moneyview Rutika 9m')).toMatchObject({
      hasTenure: true,
      remaining: 9,
      cleanBase: 'Moneyview Rutika',
    });
  });

  it('computes EMI payoff date and debt-free simulator savings', () => {
    const emi = buildEmiCardModel(
      {
        id: 'emi_1',
        kind: 'emi',
        title: 'HDFC Loan',
        normalizedTitle: 'hdfc loan',
        principalAmount: 10000,
        monthlyAmount: 10000,
        totalInstallments: 12,
        paidInstallments: 3,
        startMonth: '2026-09',
        dueDay: 5,
        status: 'active',
        origin: 'v4',
        legacyRefIds: [],
      },
      '2026-12'
    );
    expect(emi.remainingInstallments).toBe(9);
    expect(emi.remainingAmount).toBe(90000);
    expect(emi.progressPct).toBe(25);
    expect(emi.endMonth).toBe('2027-08');

    const sim = simulateDebtPayoff(120000, 10000, 10000, '2026-12');
    expect(sim.baselineMonths).toBe(12);
    expect(sim.monthsToDebtFree).toBe(6);
    expect(sim.monthsSaved).toBe(6);
  });

  it('carries unpaid recurring EMIs forward, sums them, and hides closed loans next month', () => {
    const loan = {
      id: 'emi_rec_1',
      kind: 'emi' as const,
      title: 'Car EMI',
      normalizedTitle: 'car emi',
      principalAmount: 5000,
      monthlyAmount: 5000,
      startMonth: '2026-10',
      dueDay: 5,
      status: 'active' as const,
      origin: 'v4' as const,
      legacyRefIds: [],
    };

    // Oct paid, Nov unpaid -> viewing Dec shows 2 EMIs = ₹10,000
    const octPaid = [
      {
        id: 'tx_oct',
        type: 'emi_payment' as const,
        amount: 5000,
        date: '2026-10-05',
        month: '2026-10',
        emiMonth: '2026-10',
        category: 'EMI',
        title: 'EMI Paid: Car EMI',
        obligationId: 'emi_rec_1',
        isDone: true,
        origin: 'v4' as const,
        createdAt: '2026-10-05T00:00:00Z',
      },
    ];

    const decView = buildRecurringEmiView(loan, octPaid, '2026-12');
    expect(decView.unpaidCount).toBe(2);
    expect(decView.totalDueAmount).toBe(10000);
    expect(decView.hasCarryOver).toBe(true);
    expect(decView.hiddenForMonth).toBe(false);

    // Paying Nov reduces Dec to 1 EMI = ₹5,000
    const decAfterNovPaid = buildRecurringEmiView(
      loan,
      [
        ...octPaid,
        {
          ...octPaid[0],
          id: 'tx_nov',
          month: '2026-11',
          emiMonth: '2026-11',
        },
      ],
      '2026-12'
    );
    expect(decAfterNovPaid.unpaidCount).toBe(1);
    expect(decAfterNovPaid.totalDueAmount).toBe(5000);
    expect(decAfterNovPaid.hasCarryOver).toBe(false);

    // Closing loan in Dec hides it from Jan 27 onward
    const closedLoan = { ...loan, status: 'closed' as const, closedMonth: '2026-12' };
    expect(buildRecurringEmiView(closedLoan, octPaid, '2026-12').hiddenForMonth).toBe(false);
    expect(buildRecurringEmiView(closedLoan, octPaid, '2027-01').hiddenForMonth).toBe(true);
  });
});
