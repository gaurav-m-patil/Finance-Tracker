import { normalizeCounterpartyName } from './legacyAdapter';
import { analyzeReconciliation } from './reconciliation';
import {
  buildRecurringEmiView,
  calculateFuelMileage,
  calculateSalaryInsights,
  extractLegacyEmiInfo,
  formatINR,
  formatOrdinalDay,
  type FuelInsights,
  type RecurringEmiView,
  type SalaryInsights,
} from './financeMath';
import type {
  LegacySnapshot,
  Obligation,
  ReconciliationItem,
  Transaction,
  V4OverlayState,
} from './types';

export interface PersonTimelineEntry {
  id: string;
  date: string;
  title: string;
  amount: number;
  direction: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in';
  isDone: boolean;
  source: 'legacy' | 'v4';
  legacyId?: string;
}

export interface PersonSummary {
  id: string;
  displayName: string;
  normalizedName: string;
  kind: 'borrowed' | 'lent' | 'mixed';
  originalTotal: number;
  paidTotal: number;
  remainingBorrowed: number;
  remainingLent: number;
  /** Positive = you owe them, Negative = they owe you */
  netYouOwe: number;
  hasAnomaly: boolean;
  lastDate: string;
  entries: PersonTimelineEntry[];
  shareText: string;
}

export interface ActionQueueItem {
  id: string;
  kind: 'emi' | 'borrowed' | 'lent' | 'expense';
  title: string;
  amount: number;
  dueLabel: string;
  urgency: 'overdue' | 'soon' | 'upcoming';
  personName?: string;
  obligationId?: string;
  isLegacy: boolean;
}

export interface UnifiedViewModel {
  currentMonth: string;
  salary: SalaryInsights;
  fuelAllTime: FuelInsights;
  fuelCurrentMonth: FuelInsights;
  reconciliation: ReconciliationItem[];
  pendingReconciliationCount: number;
  people: PersonSummary[];
  emis: RecurringEmiView[];
  closedEmis: RecurringEmiView[];
  totalBorrowedPending: number;
  totalLentPending: number;
  netDebtPosition: number;
  monthlyEmiTotal: number;
  emiLoadRatioPct: number;
  monthlyVariableSpent: number;
  plannedVariableBudget: number;
  safeToSpend: number;
  actionQueue: ActionQueueItem[];
  monthlyExpenses: Transaction[];
  allExpenses: Transaction[];
}

export function buildUnifiedViewModel(
  legacy: LegacySnapshot,
  overlay: V4OverlayState,
  currentMonth: string
): UnifiedViewModel {
  const salary = calculateSalaryInsights(legacy.salary);
  const allFuel = [...legacy.fuel, ...overlay.fuelLogs];
  const fuelAllTime = calculateFuelMileage(allFuel);
  const fuelCurrentMonth = calculateFuelMileage(allFuel, currentMonth);

  const activeLegacyObligations = overlay.hideLegacyObligations
    ? []
    : legacy.obligations;

  const reconciliation = analyzeReconciliation(
    activeLegacyObligations,
    overlay.reconciliationDecisions
  );
  const anomalyNames = new Set(
    reconciliation
      .filter((r) => r.resolution === 'pending')
      .map((r) => r.normalizedName)
  );

  // Build Person Summaries (Borrowed / Lent + Repayments)
  const personMap = new Map<
    string,
    {
      displayName: string;
      borrowedPrincipal: number;
      borrowedRepaid: number;
      lentPrincipal: number;
      lentRepaid: number;
      entries: PersonTimelineEntry[];
      lastDate: string;
    }
  >();

  const ensurePerson = (normalized: string, displayName: string) => {
    let p = personMap.get(normalized);
    if (!p) {
      p = {
        displayName,
        borrowedPrincipal: 0,
        borrowedRepaid: 0,
        lentPrincipal: 0,
        lentRepaid: 0,
        entries: [],
        lastDate: '',
      };
      personMap.set(normalized, p);
    }
    return p;
  };

  for (const item of activeLegacyObligations) {
    if (item.category !== 'Borrowed' && item.category !== 'Lent') continue;
    const { cleanName, normalizedName, isRepaymentReceipt } =
      normalizeCounterpartyName(item.desc);
    if (!normalizedName) continue;

    const p = ensurePerson(normalizedName, cleanName);
    const date = item.isoDate ?? item.isoMonth;
    if (date > p.lastDate) p.lastDate = date;

    const override = overlay.legacySettlementOverrides[item.id];

    if (item.category === 'Borrowed') {
      if (isRepaymentReceipt) {
        p.borrowedRepaid += item.amt;
        p.entries.push({
          id: item.id,
          date,
          title: item.desc,
          amount: item.amt,
          direction: 'repaid_out',
          isDone: true,
          source: 'legacy',
          legacyId: item.id,
        });
      } else {
        p.borrowedPrincipal += item.amt;
        const settledAmt = item.isDone ? item.amt : Math.min(item.amt, override?.paid ?? 0);
        if (item.isDone) {
          p.borrowedRepaid += item.amt;
        } else if (override?.paid) {
          p.borrowedRepaid += Math.min(item.amt, override.paid);
        }
        p.entries.push({
          id: item.id,
          date,
          title: item.desc,
          amount: item.amt,
          direction: 'borrowed',
          isDone: item.isDone || settledAmt >= item.amt,
          source: 'legacy',
          legacyId: item.id,
        });
      }
    } else {
      if (isRepaymentReceipt) {
        p.lentRepaid += item.amt;
        p.entries.push({
          id: item.id,
          date,
          title: item.desc,
          amount: item.amt,
          direction: 'repaid_in',
          isDone: true,
          source: 'legacy',
          legacyId: item.id,
        });
      } else {
        p.lentPrincipal += item.amt;
        const settledAmt = item.isDone ? item.amt : Math.min(item.amt, override?.paid ?? 0);
        if (item.isDone) {
          p.lentRepaid += item.amt;
        } else if (override?.paid) {
          p.lentRepaid += Math.min(item.amt, override.paid);
        }
        p.entries.push({
          id: item.id,
          date,
          title: item.desc,
          amount: item.amt,
          direction: 'lent',
          isDone: item.isDone || settledAmt >= item.amt,
          source: 'legacy',
          legacyId: item.id,
        });
      }
    }
  }

  // Merge v4 shadow obligations & repayments
  for (const obl of overlay.obligations) {
    if (obl.kind !== 'borrowed' && obl.kind !== 'lent') continue;
    const { cleanName, normalizedName } = normalizeCounterpartyName(obl.title);
    if (!normalizedName) continue;
    const p = ensurePerson(normalizedName, cleanName);
    const date = `${obl.startMonth}-${String(obl.dueDay).padStart(2, '0')}`;
    if (date > p.lastDate) p.lastDate = date;
    if (obl.kind === 'borrowed') p.borrowedPrincipal += obl.principalAmount;
    else p.lentPrincipal += obl.principalAmount;
    p.entries.push({
      id: obl.id,
      date,
      title: obl.title,
      amount: obl.principalAmount,
      direction: obl.kind,
      isDone: obl.status === 'closed',
      source: 'v4',
    });
  }

  for (const tx of overlay.transactions) {
    if (tx.deletedAt) continue;
    if (tx.type !== 'repayment_out' && tx.type !== 'repayment_in') continue;
    const { cleanName, normalizedName } = normalizeCounterpartyName(tx.title);
    if (!normalizedName) continue;
    const p = ensurePerson(normalizedName, cleanName);
    if (tx.date > p.lastDate) p.lastDate = tx.date;
    if (tx.type === 'repayment_out') {
      p.borrowedRepaid += tx.amount;
    } else {
      p.lentRepaid += tx.amount;
    }
    p.entries.push({
      id: tx.id,
      date: tx.date,
      title: tx.title,
      amount: tx.amount,
      direction: tx.type === 'repayment_out' ? 'repaid_out' : 'repaid_in',
      isDone: true,
      source: 'v4',
    });
  }

  const people: PersonSummary[] = [];
  let totalBorrowedPending = 0;
  let totalLentPending = 0;

  for (const [normalizedName, p] of personMap.entries()) {
    const remainingBorrowed = Math.max(0, p.borrowedPrincipal - p.borrowedRepaid);
    const remainingLent = Math.max(0, p.lentPrincipal - p.lentRepaid);
    const netYouOwe = remainingBorrowed - remainingLent;
    totalBorrowedPending += remainingBorrowed;
    totalLentPending += remainingLent;

    const kind =
      p.borrowedPrincipal > 0 && p.lentPrincipal > 0
        ? 'mixed'
        : p.borrowedPrincipal > 0
        ? 'borrowed'
        : 'lent';

    const originalTotal = p.borrowedPrincipal + p.lentPrincipal;
    const paidTotal = p.borrowedRepaid + p.lentRepaid;
    const sortedEntries = [...p.entries].sort((a, b) => b.date.localeCompare(a.date));

    const shareText =
      netYouOwe > 0
        ? `Hi ${p.displayName}, quick balance check from my tracker: pending amount on my side is ${formatINR(netYouOwe)}. Let me know if it matches yours!`
        : netYouOwe < 0
        ? `Hi ${p.displayName}, friendly balance note from my tracker: pending amount to receive is ${formatINR(Math.abs(netYouOwe))}. Let me know when works best!`
        : `Hi ${p.displayName}, our balance is all settled (₹0 pending). Thanks!`;

    people.push({
      id: `person_${normalizedName.replace(/\s+/g, '_')}`,
      displayName: p.displayName,
      normalizedName,
      kind,
      originalTotal,
      paidTotal,
      remainingBorrowed,
      remainingLent,
      netYouOwe,
      hasAnomaly: anomalyNames.has(normalizedName),
      lastDate: p.lastDate,
      entries: sortedEntries,
      shareText,
    });
  }

  people.sort((a, b) => Math.abs(b.netYouOwe) - Math.abs(a.netYouOwe));

  // Build EMI Models (deduplicated from legacy + v4)
  const emiMap = new Map<string, Obligation>();
  for (const item of activeLegacyObligations) {
    if (item.category !== 'EMI' || item.amt <= 0) continue;
    const info = extractLegacyEmiInfo(item);
    const key = info.cleanTitle.toLowerCase().trim();
    const dueMatch = item.dateRaw.match(/^(\d{1,2})/);
    const dueDay = dueMatch ? Math.min(31, Math.max(1, parseInt(dueMatch[1], 10))) : 5;
    emiMap.set(key, {
      id: item.id,
      kind: 'emi',
      title: info.cleanTitle,
      normalizedTitle: key,
      principalAmount: item.amt,
      monthlyAmount: item.amt,
      totalInstallments: info.totalInstallments,
      paidInstallments: info.paidInstallments,
      startMonth: item.isoMonth,
      dueDay,
      status: item.isDone ? 'closed' : 'active',
      origin: 'legacy',
      legacyRefIds: [item.id],
    });
  }
  for (const obl of overlay.obligations) {
    if (obl.kind !== 'emi') continue;
    emiMap.set(obl.normalizedTitle, obl);
  }

  const allEmiViews = Array.from(emiMap.values()).map((o) =>
    buildRecurringEmiView(o, overlay.transactions, currentMonth)
  );
  const emis = allEmiViews.filter((e) => !e.hiddenForMonth && e.status === 'active');
  const closedEmis = allEmiViews.filter((e) => e.status === 'closed');
  const monthlyEmiTotal = emis.reduce((sum, e) => sum + e.totalDueAmount, 0);

  // Unified Expenses (Legacy + v4)
  const allExpenses: Transaction[] = [
    ...legacy.expenses.map((e) => ({
      id: e.id,
      type: 'expense' as const,
      amount: e.amt,
      date: e.isoDate ?? `${e.isoMonth}-01`,
      month: e.isoMonth,
      category: e.category,
      title: e.desc,
      isDone: e.isDone,
      origin: 'legacy' as const,
      legacyRefId: e.id,
      createdAt: e.isoDate ?? `${e.isoMonth}-01`,
    })),
    ...overlay.transactions.filter((t) => !t.deletedAt && t.type === 'expense'),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const monthlyExpenses = allExpenses.filter((e) => e.month === currentMonth);
  const monthlyVariableSpent =
    monthlyExpenses.reduce((sum, e) => sum + e.amount, 0) +
    fuelCurrentMonth.totalFuelSpend;

  const emiLoadRatioPct =
    salary.latestInHand > 0
      ? Math.round((monthlyEmiTotal / salary.latestInHand) * 100)
      : 0;

  const plannedBudget = overlay.plannedMonthlyVariableBudget || 25000;
  const committedOutflow = monthlyEmiTotal + Math.max(monthlyVariableSpent, plannedBudget);
  const safeToSpend = Math.round(salary.latestInHand - committedOutflow);

  // Action Queue (Top urgent items across EMIs + Pending People Debts)
  const todayDay = new Date().getDate();
  const actionQueue: ActionQueueItem[] = [];

  for (const emi of emis) {
    if (emi.unpaidCount === 0) continue;
    const diff = emi.dueDay - todayDay;
    const urgency = emi.hasCarryOver || diff < 0 ? 'overdue' : diff <= 7 ? 'soon' : 'upcoming';
    actionQueue.push({
      id: `act_${emi.id}`,
      kind: 'emi',
      title: emi.unpaidCount > 1 ? `${emi.title} (${emi.unpaidCount} EMIs)` : emi.title,
      amount: emi.totalDueAmount,
      dueLabel: emi.hasCarryOver
        ? `${emi.unpaidCount} EMIs due`
        : diff < 0
        ? `Due ${formatOrdinalDay(emi.dueDay)} (check)`
        : diff === 0
        ? 'Due today'
        : `Due in ${diff}d`,
      urgency,
      obligationId: emi.id,
      isLegacy: false,
    });
  }

  for (const p of people) {
    if (p.remainingBorrowed > 0) {
      actionQueue.push({
        id: `act_b_${p.id}`,
        kind: 'borrowed',
        title: `Repay ${p.displayName}`,
        amount: p.remainingBorrowed,
        dueLabel: p.hasAnomaly ? 'Needs review' : 'Pending',
        urgency: p.hasAnomaly ? 'overdue' : 'soon',
        personName: p.displayName,
        isLegacy: true,
      });
    }
    if (p.remainingLent > 0) {
      actionQueue.push({
        id: `act_l_${p.id}`,
        kind: 'lent',
        title: `Collect from ${p.displayName}`,
        amount: p.remainingLent,
        dueLabel: 'Receivable',
        urgency: 'upcoming',
        personName: p.displayName,
        isLegacy: true,
      });
    }
  }

  const urgencyRank = { overdue: 0, soon: 1, upcoming: 2 };
  actionQueue.sort((a, b) => urgencyRank[a.urgency] - urgencyRank[b.urgency] || b.amount - a.amount);

  return {
    currentMonth,
    salary,
    fuelAllTime,
    fuelCurrentMonth,
    reconciliation,
    pendingReconciliationCount: reconciliation.filter((r) => r.resolution === 'pending').length,
    people,
    emis,
    closedEmis,
    totalBorrowedPending,
    totalLentPending,
    netDebtPosition: totalBorrowedPending - totalLentPending,
    monthlyEmiTotal,
    emiLoadRatioPct,
    monthlyVariableSpent: Math.round(monthlyVariableSpent),
    plannedVariableBudget: plannedBudget,
    safeToSpend,
    actionQueue,
    monthlyExpenses,
    allExpenses,
  };
}
