import { parseEmiTenure } from './legacyAdapter';
import type { FuelLog, IsoMonth, LegacyItem, Obligation, SalaryRecord, Transaction } from './types';

export interface SalaryInsights {
  latestInHand: number;
  latestMonth: IsoMonth | null;
  totalInHand: number;
  totalPFCorpus: number;
  totalEmpPF: number;
  totalEmployerPF: number;
  totalInterestEarned: number;
  totalPensionEPS: number;
  totalTax: number;
  latestGratuity: number;
  monthCount: number;
  series: Array<{
    isoMonth: IsoMonth;
    inHand: number;
    earnings: number;
    deductions: number;
    tax: number;
    pfCorpus: number;
  }>;
}

export function getEpfAnnualRate(isoMonth: IsoMonth): number {
  const [yStr, mStr] = isoMonth.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (!y || !m) return 0.0825;
  const fyStart = m >= 4 ? y : y - 1;
  if (fyStart >= 2023) return 0.0825;
  if (fyStart === 2022) return 0.0815;
  if (fyStart === 2021) return 0.081;
  if (fyStart === 2020) return 0.085;
  return 0.0825;
}

export function calculateSalaryInsights(salaryRecords: SalaryRecord[]): SalaryInsights {
  if (!salaryRecords.length) {
    return {
      latestInHand: 0,
      latestMonth: null,
      totalInHand: 0,
      totalPFCorpus: 0,
      totalEmpPF: 0,
      totalEmployerPF: 0,
      totalInterestEarned: 0,
      totalPensionEPS: 0,
      totalTax: 0,
      latestGratuity: 0,
      monthCount: 0,
      series: [],
    };
  }

  const sorted = [...salaryRecords].sort((a, b) => a.sortKey - b.sortKey);
  let totalInHand = 0;
  let totalEmpPF = 0;
  let totalEmployerPF = 0;
  let totalPensionEPS = 0;
  let runningBalance = 0;
  let accumulatedInterest = 0;
  let totalLifetimeInterest = 0;
  let totalTax = 0;

  const series: SalaryInsights['series'] = [];

  for (const row of sorted) {
    const inHand = row.totalEarnings - row.totalDeductions;
    const empPF = row.employeePF || 0;
    const monthNum = parseInt(row.isoMonth.split('-')[1] ?? '0', 10);

    totalInHand += inHand;
    totalTax += row.taxDeduction || 0;

    // Accrue monthly interest on opening balance
    const rate = getEpfAnnualRate(row.isoMonth);
    accumulatedInterest += runningBalance * (rate / 12);

    if (empPF > 0) {
      // Statutory EPS cap: ₹1,250/month when employee PF >= ₹1,800 (₹15,000 wage ceiling)
      const epsCut = empPF >= 1800 ? 1250 : Math.round(empPF * (8.33 / 12));
      const employerPF = empPF - epsCut;
      totalEmpPF += empPF;
      totalEmployerPF += employerPF;
      totalPensionEPS += epsCut;
      runningBalance += empPF + employerPF;
    }

    if (monthNum === 3) {
      runningBalance += accumulatedInterest;
      totalLifetimeInterest += accumulatedInterest;
      accumulatedInterest = 0;
    }

    series.push({
      isoMonth: row.isoMonth,
      inHand: Math.round(inHand),
      earnings: Math.round(row.totalEarnings),
      deductions: Math.round(row.totalDeductions),
      tax: Math.round(row.taxDeduction),
      pfCorpus: Math.round(runningBalance + accumulatedInterest),
    });
  }

  const latest = sorted[sorted.length - 1];
  return {
    latestInHand: Math.round(latest.totalEarnings - latest.totalDeductions),
    latestMonth: latest.isoMonth,
    totalInHand: Math.round(totalInHand),
    totalPFCorpus: Math.round(runningBalance + accumulatedInterest),
    totalEmpPF: Math.round(totalEmpPF),
    totalEmployerPF: Math.round(totalEmployerPF),
    totalInterestEarned: Math.round(totalLifetimeInterest + accumulatedInterest),
    totalPensionEPS: Math.round(totalPensionEPS),
    totalTax: Math.round(totalTax),
    latestGratuity: Math.round(latest.gratuity || 0),
    monthCount: sorted.length,
    series,
  };
}

export interface FuelSegment {
  id: string;
  isoMonth: IsoMonth;
  isoDate?: string;
  dateLabel: string;
  prevOdo?: number;
  odo: number;
  fTrip: number;
  amount: number;
  rate: number;
  liters: number;
  distance?: number;
  mileage?: number;
  costPerKm?: number;
  isOutlier: boolean;
}

export interface FuelMonthlySummary {
  isoMonth: IsoMonth;
  fillCount: number;
  totalSpend: number;
  totalLiters: number;
  totalDistance: number;
  avgMileage: number;
  avgCostPerKm: number;
}

export interface FuelInsights {
  avgMileage: number;
  bestMileage: number;
  worstMileage: number;
  latestMileage?: number;
  totalFuelSpend: number;
  totalDistance: number;
  totalLiters: number;
  avgCostPerKm: number;
  segments: FuelSegment[];
  monthlySummaries: FuelMonthlySummary[];
}

export function calculateFuelMileage(
  fuelRecords: FuelLog[],
  targetIsoMonth?: IsoMonth
): FuelInsights {
  const sorted = [...fuelRecords].sort((a, b) => a.odo - b.odo);
  let totalDistance = 0;
  let totalLiters = 0;
  let totalFuelSpend = 0;
  const segments: FuelSegment[] = [];
  const monthBuckets = new Map<
    IsoMonth,
    { fillCount: number; spend: number; liters: number; dist: number; validLiters: number }
  >();

  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i];
    const inScope = !targetIsoMonth || curr.isoMonth === targetIsoMonth;
    if (inScope) totalFuelSpend += curr.amount;

    const currLiters = curr.rate > 0 ? Number((curr.amount / curr.rate).toFixed(2)) : curr.liters;
    let prevOdo: number | undefined;
    let distance: number | undefined;
    let mileage: number | undefined;
    let costPerKm: number | undefined;
    let isOutlier = false;

    if (i > 0) {
      const prev = sorted[i - 1];
      prevOdo = prev.odo;
      const currReserve = curr.odo - (curr.fTrip || 0);
      const prevReserve = prev.odo - (prev.fTrip || 0);
      const rawDist = currReserve - prevReserve;
      const prevLiters = prev.rate > 0 ? prev.amount / prev.rate : 0;

      if (rawDist > 0 && rawDist < 500 && prevLiters > 0 && curr.odo > prev.odo) {
        distance = Math.round(rawDist);
        mileage = Number((rawDist / prevLiters).toFixed(1));
        costPerKm = Number((prev.amount / rawDist).toFixed(2));
        if (mileage < 15 || mileage > 85) isOutlier = true;
        if (inScope && !isOutlier) {
          totalDistance += rawDist;
          totalLiters += prevLiters;
        }
      } else if (rawDist >= 500 || rawDist < 0) {
        isOutlier = true;
      }

      if (inScope) {
        let bucket = monthBuckets.get(curr.isoMonth);
        if (!bucket) {
          bucket = { fillCount: 0, spend: 0, liters: 0, dist: 0, validLiters: 0 };
          monthBuckets.set(curr.isoMonth, bucket);
        }
        bucket.fillCount += 1;
        bucket.spend += curr.amount;
        bucket.liters += currLiters;
        if (distance && !isOutlier && prevLiters > 0) {
          bucket.dist += distance;
          bucket.validLiters += prevLiters;
        }
      }
    } else if (inScope) {
      let bucket = monthBuckets.get(curr.isoMonth);
      if (!bucket) {
        bucket = { fillCount: 0, spend: 0, liters: 0, dist: 0, validLiters: 0 };
        monthBuckets.set(curr.isoMonth, bucket);
      }
      bucket.fillCount += 1;
      bucket.spend += curr.amount;
      bucket.liters += currLiters;
    }

    if (inScope) {
      segments.push({
        id: curr.id,
        isoMonth: curr.isoMonth,
        isoDate: curr.isoDate,
        dateLabel: curr.dateRaw || curr.isoDate || curr.isoMonth,
        prevOdo,
        odo: curr.odo,
        fTrip: curr.fTrip || 0,
        amount: curr.amount,
        rate: curr.rate,
        liters: currLiters,
        distance,
        mileage,
        costPerKm,
        isOutlier,
      });
    }
  }

  const validMileages = segments
    .filter((s) => s.mileage !== undefined && !s.isOutlier)
    .map((s) => s.mileage as number);

  const avgMileage = totalLiters > 0 ? Number((totalDistance / totalLiters).toFixed(1)) : 0;
  const bestMileage = validMileages.length ? Math.max(...validMileages) : 0;
  const worstMileage = validMileages.length ? Math.min(...validMileages) : 0;
  const latestMileage = validMileages.length ? validMileages[validMileages.length - 1] : undefined;
  const avgCostPerKm = totalDistance > 0 ? Number((totalFuelSpend / totalDistance).toFixed(2)) : 0;

  const monthlySummaries: FuelMonthlySummary[] = Array.from(monthBuckets.entries())
    .map(([isoMonth, b]) => ({
      isoMonth,
      fillCount: b.fillCount,
      totalSpend: Math.round(b.spend),
      totalLiters: Number(b.liters.toFixed(2)),
      totalDistance: Math.round(b.dist),
      avgMileage: b.validLiters > 0 ? Number((b.dist / b.validLiters).toFixed(1)) : 0,
      avgCostPerKm: b.dist > 0 ? Number((b.spend / b.dist).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.isoMonth.localeCompare(a.isoMonth));

  return {
    avgMileage,
    bestMileage,
    worstMileage,
    latestMileage,
    totalFuelSpend: Math.round(totalFuelSpend),
    totalDistance: Math.round(totalDistance),
    totalLiters: Number(totalLiters.toFixed(2)),
    avgCostPerKm,
    segments,
    monthlySummaries,
  };
}

export function addMonths(isoMonth: IsoMonth, delta: number): IsoMonth {
  const [yStr, mStr] = isoMonth.split('-');
  const total = parseInt(yStr, 10) * 12 + (parseInt(mStr, 10) - 1) + delta;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function formatMonthShort(isoMonth: IsoMonth): string {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [yStr, mStr] = isoMonth.split('-');
  const m = parseInt(mStr, 10);
  if (!m || m < 1 || m > 12) return isoMonth;
  return `${names[m - 1]} ${yStr.slice(-2)}`;
}

export interface EmiCardModel {
  id: string;
  title: string;
  monthlyAmount: number;
  dueDay: number;
  paidInstallments: number;
  totalInstallments?: number;
  remainingInstallments?: number;
  remainingAmount?: number;
  endMonth?: IsoMonth;
  progressPct: number;
  status: 'active' | 'closed';
  origin: 'legacy' | 'v4';
}

export function buildEmiCardModel(obl: Obligation, currentMonth: IsoMonth): EmiCardModel {
  const monthly = obl.monthlyAmount ?? obl.principalAmount;
  const total = obl.totalInstallments;
  const paid = obl.paidInstallments ?? 0;

  if (total && total > 0) {
    const remaining = Math.max(0, total - paid);
    const endMonth = remaining > 0 ? addMonths(currentMonth, remaining - 1) : currentMonth;
    return {
      id: obl.id,
      title: obl.title,
      monthlyAmount: monthly,
      dueDay: obl.dueDay,
      paidInstallments: paid,
      totalInstallments: total,
      remainingInstallments: remaining,
      remainingAmount: remaining * monthly,
      endMonth,
      progressPct: Math.min(100, Math.round((paid / total) * 100)),
      status: remaining === 0 ? 'closed' : obl.status,
      origin: obl.origin,
    };
  }

  return {
    id: obl.id,
    title: obl.title,
    monthlyAmount: monthly,
    dueDay: obl.dueDay,
    paidInstallments: paid,
    progressPct: 0,
    status: obl.status,
    origin: obl.origin,
  };
}

export interface PayoffSimulation {
  monthsToDebtFree: number;
  projectedFreeMonth: IsoMonth;
  baselineMonths: number;
  monthsSaved: number;
  totalRemainingDebt: number;
  monthlyPaymentPool: number;
  timeline: Array<{ month: IsoMonth; balance: number; baselineBalance: number }>;
}

/**
 * Simple zero-interest personal debt payoff simulator (Borrowed friends/loans + optional extra ₹/month).
 */
export function simulateDebtPayoff(
  totalRemainingDebt: number,
  baseMonthlyPayment: number,
  extraMonthlyPayment: number,
  startMonth: IsoMonth
): PayoffSimulation {
  const cleanDebt = Math.max(0, Math.round(totalRemainingDebt));
  const basePay = Math.max(1000, Math.round(baseMonthlyPayment));
  const accelPay = Math.max(basePay, basePay + Math.max(0, Math.round(extraMonthlyPayment)));

  if (cleanDebt === 0) {
    return {
      monthsToDebtFree: 0,
      projectedFreeMonth: startMonth,
      baselineMonths: 0,
      monthsSaved: 0,
      totalRemainingDebt: 0,
      monthlyPaymentPool: accelPay,
      timeline: [{ month: startMonth, balance: 0, baselineBalance: 0 }],
    };
  }

  const baselineMonths = Math.min(120, Math.ceil(cleanDebt / basePay));
  const monthsToDebtFree = Math.min(120, Math.ceil(cleanDebt / accelPay));
  const maxSteps = Math.min(36, Math.max(baselineMonths, monthsToDebtFree));

  const timeline: PayoffSimulation['timeline'] = [];
  for (let i = 0; i <= maxSteps; i++) {
    timeline.push({
      month: addMonths(startMonth, i),
      balance: Math.max(0, cleanDebt - i * accelPay),
      baselineBalance: Math.max(0, cleanDebt - i * basePay),
    });
  }

  return {
    monthsToDebtFree,
    projectedFreeMonth: addMonths(startMonth, monthsToDebtFree),
    baselineMonths,
    monthsSaved: Math.max(0, baselineMonths - monthsToDebtFree),
    totalRemainingDebt: cleanDebt,
    monthlyPaymentPool: accelPay,
    timeline,
  };
}

export function extractLegacyEmiInfo(item: LegacyItem): {
  cleanTitle: string;
  totalInstallments?: number;
  paidInstallments?: number;
} {
  const parsed = parseEmiTenure(item.desc);
  if (parsed.hasTenure && parsed.totalInstallments) {
    return {
      cleanTitle: parsed.cleanBase || item.desc,
      totalInstallments: parsed.totalInstallments,
      paidInstallments: parsed.currentInstallment ?? 0,
    };
  }
  if (parsed.hasTenure && parsed.remaining !== undefined) {
    return {
      cleanTitle: parsed.cleanBase || item.desc,
      totalInstallments: parsed.remaining,
      paidInstallments: 0,
    };
  }
  return { cleanTitle: item.desc };
}

export function formatINR(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}₹${Math.round(Math.abs(amount)).toLocaleString('en-IN')}`;
}

/** Local timezone YYYY-MM-DD (avoids UTC off-by-one bug in IST +05:30) */
export function getLocalTodayIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local timezone YYYY-MM */
export function getLocalCurrentMonth(date: Date = new Date()): IsoMonth {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export interface EmiInstallmentItem {
  month: IsoMonth;
  dueDateLabel: string;
  amount: number;
  isPaid: boolean;
  isCarryOver: boolean;
  paymentTxId?: string;
}

export interface RecurringEmiView {
  id: string;
  title: string;
  monthlyAmount: number;
  dueDay: number;
  startMonth: IsoMonth;
  status: 'active' | 'closed';
  closedMonth?: IsoMonth;
  unpaidCount: number;
  totalDueAmount: number;
  hasCarryOver: boolean;
  /** True when the loan was closed strictly before selectedMonth */
  hiddenForMonth: boolean;
  installments: EmiInstallmentItem[];
}

function monthDiff(fromIso: IsoMonth, toIso: IsoMonth): number {
  const [fy, fm] = fromIso.split('-').map((n) => parseInt(n, 10));
  const [ty, tm] = toIso.split('-').map((n) => parseInt(n, 10));
  return (ty - fy) * 12 + (tm - fm);
}

/**
 * Generates recurring monthly installments from startMonth through selectedMonth
 * (capped at closedMonth if closed). Unpaid prior months carry forward and sum automatically.
 */
export function buildRecurringEmiView(
  obl: Obligation,
  allTransactions: Transaction[],
  selectedMonth: IsoMonth
): RecurringEmiView {
  const monthlyAmount = obl.monthlyAmount ?? obl.principalAmount;
  const closedBefore =
    obl.status === 'closed' && Boolean(obl.closedMonth) && selectedMonth > (obl.closedMonth as IsoMonth);

  const paidByMonth = new Map<IsoMonth, string>();
  for (const tx of allTransactions) {
    if (tx.deletedAt || tx.type !== 'emi_payment') continue;
    if (tx.obligationId !== obl.id) continue;
    const key = tx.emiMonth ?? tx.month;
    paidByMonth.set(key, tx.id);
  }

  const endMonth =
    obl.status === 'closed' && obl.closedMonth && obl.closedMonth < selectedMonth
      ? obl.closedMonth
      : selectedMonth;

  const span = monthDiff(obl.startMonth, endMonth);
  const installments: EmiInstallmentItem[] = [];

  if (span >= 0) {
    // Guard against absurd ranges (> 120 months)
    const clampedSpan = Math.min(span, 120);
    const startOffset = span - clampedSpan;
    for (let i = startOffset; i <= span; i++) {
      const m = addMonths(obl.startMonth, i);
      const txId = paidByMonth.get(m);
      installments.push({
        month: m,
        dueDateLabel: `${formatOrdinalDay(obl.dueDay)} ${formatMonthShort(m)}`,
        amount: monthlyAmount,
        isPaid: Boolean(txId),
        isCarryOver: m < selectedMonth && !txId,
        paymentTxId: txId,
      });
    }
  }

  const unpaid = installments.filter((inst) => !inst.isPaid);
  const totalDueAmount = unpaid.reduce((s, inst) => s + inst.amount, 0);

  return {
    id: obl.id,
    title: obl.title,
    monthlyAmount,
    dueDay: obl.dueDay,
    startMonth: obl.startMonth,
    status: obl.status,
    closedMonth: obl.closedMonth,
    unpaidCount: unpaid.length,
    totalDueAmount,
    hasCarryOver: unpaid.some((inst) => inst.isCarryOver),
    hiddenForMonth: closedBefore || selectedMonth < obl.startMonth,
    // Newest installment first for intuitive display when expanded
    installments: [...installments].reverse(),
  };
}
