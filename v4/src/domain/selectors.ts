import { normalizeCounterpartyName } from './legacyAdapter';
import { analyzeReconciliation } from './reconciliation';
import {
  buildRecurringEmiView,
  calculateFuelMileage,
  calculateSalaryInsights,
  extractLegacyEmiInfo,
  formatINR,
  formatOrdinalDay,
  getLocalCurrentMonth,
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
  subtitle: string;
  amount: number;
  dueDay: number;
  dueLabel: string;
  urgency: 'overdue' | 'soon' | 'upcoming';
  personName?: string;
  obligationId?: string;
  isLegacy: boolean;
}

export interface UnifiedViewModel {
  currentMonth: string;
  salary: SalaryInsights;
  allSalaryRecords: Array<{
    id: string;
    monthYear: string;
    isoMonth: string;
    sortKey: number;
    empNumber?: string;
    uan?: string;
    bankName?: string;
    bankAccount?: string;
    grade?: string;
    taxRegime?: string;
    totalEarnings: number;
    totalDeductions: number;
    employeePF: number;
    taxDeduction: number;
    gratuity: number;
  }>;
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
  monthlyEmiCommitment: number;
  monthlyEmiPaid: number;
  monthlyDuesPaid: number;
  monthlyDuesCollected: number;
  monthlyFuelSpend: number;
  monthlyNetLeft: number;
  budgetUsedPct: number;
  dailySafePace: number;
  savingsRatePct: number;
  emiLoadRatioPct: number;
  monthlyVariableSpent: number;
  plannedVariableBudget: number;
  safeToSpend: number;
  allMonthlyFlow: Array<{
    id: string;
    kind: 'expense' | 'fuel' | 'emi_payment' | 'repayment_out' | 'repayment_in';
    title: string;
    date: string;
    amount: number;
    category: string;
  }>;
  actionQueue: ActionQueueItem[];
  monthlyExpenses: Transaction[];
  allExpenses: Transaction[];
}

export function buildUnifiedViewModel(
  legacy: LegacySnapshot,
  overlay: V4OverlayState,
  currentMonth: string
): UnifiedViewModel {
  // Merge legacy salary + user-added/edited salary slips (by isoMonth so edits override)
  const deletedSalarySet = new Set(overlay.deletedSalaryIds ?? []);
  const salaryByMonth = new Map<string, (typeof legacy.salary)[number]>();
  for (const s of legacy.salary) {
    if (!deletedSalarySet.has(s.id)) salaryByMonth.set(s.isoMonth, s);
  }
  for (const s of overlay.salaryRecords ?? []) {
    if (!deletedSalarySet.has(s.id)) salaryByMonth.set(s.isoMonth, s);
  }
  const allSalaryRecords = Array.from(salaryByMonth.values()).sort(
    (a, b) => b.sortKey - a.sortKey
  );
  const salary = calculateSalaryInsights(allSalaryRecords);

  // Merge fuel logs excluding soft-deleted IDs (overlay edits override by id)
  const deletedFuelSet = new Set(overlay.deletedFuelIds ?? []);
  const fuelMap = new Map<string, (typeof legacy.fuel)[number]>();
  for (const f of legacy.fuel) {
    if (!deletedFuelSet.has(f.id)) fuelMap.set(f.id, f);
  }
  for (const f of overlay.fuelLogs) {
    if (!deletedFuelSet.has(f.id)) fuelMap.set(f.id, f);
  }
  const allFuel = Array.from(fuelMap.values());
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

  // Build EMI Models:
  // - Legacy archived EMIs deduplicate by normalizedTitle (legacy copied rows across months)
  // - User-created v4 EMIs key strictly by unique obl.id (allows multiple same-name loans)
  const emiMap = new Map<string, Obligation>();
  for (const item of activeLegacyObligations) {
    if (item.category !== 'EMI' || item.amt <= 0) continue;
    const info = extractLegacyEmiInfo(item);
    const key = info.cleanTitle.toLowerCase().trim();
    const dueMatch = item.dateRaw.match(/^(\d{1,2})/);
    const dueDay = dueMatch ? Math.min(31, Math.max(1, parseInt(dueMatch[1], 10))) : 5;
    emiMap.set(`legacy:${key}`, {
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
    emiMap.set(obl.id, obl);
  }

  const allEmiViews = Array.from(emiMap.values()).map((o) =>
    buildRecurringEmiView(o, overlay.transactions, currentMonth)
  );
  const emis = allEmiViews.filter((e) => !e.hiddenForMonth && e.status === 'active');
  const closedEmis = allEmiViews.filter((e) => e.status === 'closed');
  const monthlyEmiTotal = emis.reduce((sum, e) => sum + e.totalDueAmount, 0);
  // True monthly commitment never drops to 0% after you pay bills
  const monthlyEmiCommitment = emis.reduce((sum, e) => sum + e.monthlyAmount, 0);
  // Statement EMI outflow counts actual cash paid during currentMonth (keep emiMonth for settlement)
  const monthlyEmiPaid = overlay.transactions
    .filter((t) => !t.deletedAt && t.type === 'emi_payment' && t.date.slice(0, 7) === currentMonth)
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyDuesPaid = overlay.transactions
    .filter((t) => !t.deletedAt && t.type === 'repayment_out' && t.month === currentMonth)
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyDuesCollected = overlay.transactions
    .filter((t) => !t.deletedAt && t.type === 'repayment_in' && t.month === currentMonth)
    .reduce((sum, t) => sum + t.amount, 0);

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
      ? Math.round((monthlyEmiCommitment / salary.latestInHand) * 100)
      : 0;

  const plannedBudget = overlay.plannedMonthlyVariableBudget || 25000;
  const committedOutflow = monthlyEmiTotal + Math.max(monthlyVariableSpent, plannedBudget);
  const safeToSpend = Math.round(salary.latestInHand - committedOutflow);
  const monthlyNetLeft = Math.round(
    salary.latestInHand +
      monthlyDuesCollected -
      monthlyEmiPaid -
      monthlyDuesPaid -
      monthlyVariableSpent
  );
  const budgetUsedPct =
    plannedBudget > 0 ? Math.min(999, Math.round((monthlyVariableSpent / plannedBudget) * 100)) : 0;
  const nowDate = new Date();
  const daysInMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, daysInMonth - nowDate.getDate() + 1);
  const dailySafePace = Math.round(Math.max(0, plannedBudget - monthlyVariableSpent) / daysRemaining);
  const savingsRatePct =
    salary.latestInHand > 0 ? Math.round((monthlyNetLeft / salary.latestInHand) * 100) : 0;

  // Unified chronological flow for selected month (Expenses + Fuel + EMIs Paid + Dues)
  const allMonthlyFlow: UnifiedViewModel['allMonthlyFlow'] = [
    ...monthlyExpenses.map((e) => ({
      id: e.id,
      kind: 'expense' as const,
      title: e.title,
      date: e.date,
      amount: e.amount,
      category: e.category,
    })),
    ...fuelCurrentMonth.segments.map((f) => ({
      id: f.id,
      kind: 'fuel' as const,
      title: `Fuel · ${f.odo.toLocaleString('en-IN')} km`,
      date: f.dateLabel,
      amount: f.amount,
      category: f.mileage ? `${f.mileage} km/l` : 'Fuel',
    })),
    ...overlay.transactions
      .filter(
        (t) =>
          !t.deletedAt &&
          (t.type === 'emi_payment' || t.type === 'repayment_out' || t.type === 'repayment_in') &&
          t.date.slice(0, 7) === currentMonth
      )
      .map((t) => ({
        id: t.id,
        kind: t.type as 'emi_payment' | 'repayment_out' | 'repayment_in',
        title: t.title,
        date: t.date,
        amount: t.amount,
        category: t.category,
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  // Action Queue — month-aware urgency (never marks future months overdue!)
  const actualCurrentMonth = getLocalCurrentMonth();
  const isFutureMonth = currentMonth > actualCurrentMonth;
  const isPastMonth = currentMonth < actualCurrentMonth;
  const todayDay = new Date().getDate();
  const actionQueue: ActionQueueItem[] = [];

  for (const emi of emis) {
    if (emi.unpaidCount === 0) continue;
    const diff = emi.dueDay - todayDay;
    const urgency: 'overdue' | 'soon' | 'upcoming' = emi.hasCarryOver || isPastMonth
      ? 'overdue'
      : isFutureMonth
      ? 'upcoming'
      : diff < 0
      ? 'overdue'
      : diff <= 7
      ? 'soon'
      : 'upcoming';
    const dueLabel = emi.hasCarryOver
      ? `${emi.unpaidCount} due`
      : isPastMonth
      ? 'Missed'
      : isFutureMonth
      ? formatOrdinalDay(emi.dueDay)
      : diff < 0
      ? 'Overdue'
      : diff === 0
      ? 'Today'
      : `${diff}d left`;

    actionQueue.push({
      id: `act_${emi.id}`,
      kind: 'emi',
      title: emi.title,
      subtitle:
        emi.unpaidCount > 1
          ? `EMI · ${emi.unpaidCount} due (${formatOrdinalDay(emi.dueDay)})`
          : `EMI · Due ${formatOrdinalDay(emi.dueDay)}`,
      amount: emi.totalDueAmount,
      dueDay: emi.hasCarryOver ? 0 : emi.dueDay,
      dueLabel,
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
        title: p.displayName,
        subtitle: p.hasAnomaly ? 'You owe · Needs review' : 'You owe',
        amount: p.remainingBorrowed,
        dueDay: 32,
        dueLabel: p.hasAnomaly ? 'Review' : 'Pending',
        urgency: p.hasAnomaly ? 'overdue' : 'soon',
        personName: p.displayName,
        isLegacy: false,
      });
    }
    if (p.remainingLent > 0) {
      actionQueue.push({
        id: `act_l_${p.id}`,
        kind: 'lent',
        title: p.displayName,
        subtitle: 'Owed to you',
        amount: p.remainingLent,
        dueDay: 33,
        dueLabel: 'Collect',
        urgency: 'upcoming',
        personName: p.displayName,
        isLegacy: false,
      });
    }
  }

  const urgencyRank = { overdue: 0, soon: 1, upcoming: 2 };
  actionQueue.sort(
    (a, b) =>
      urgencyRank[a.urgency] - urgencyRank[b.urgency] ||
      a.dueDay - b.dueDay ||
      b.amount - a.amount
  );

  return {
    currentMonth,
    salary,
    allSalaryRecords,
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
    monthlyEmiCommitment,
    monthlyEmiPaid,
    monthlyDuesPaid,
    monthlyDuesCollected,
    monthlyFuelSpend: Math.round(fuelCurrentMonth.totalFuelSpend),
    monthlyNetLeft,
    budgetUsedPct,
    dailySafePace,
    savingsRatePct,
    emiLoadRatioPct,
    monthlyVariableSpent: Math.round(monthlyVariableSpent),
    plannedVariableBudget: plannedBudget,
    safeToSpend,
    allMonthlyFlow,
    actionQueue,
    monthlyExpenses,
    allExpenses,
  };
}
