import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AppShell, type NavTab } from './components/AppShell';
import { GlobalSearchSheet } from './components/GlobalSearchSheet';
import { PaymentSheet } from './components/PaymentSheet';
import { PinLockScreen } from './components/PinLockScreen';
import { QuickAddSheet, type QuickAddMode } from './components/QuickAddSheet';
import { SalarySheet } from './components/SalarySheet';
import { UndoToast, type ToastNotice } from './components/UndoToast';
import {
  saveV4Overlay,
  subscribeLegacyReadOnly,
  subscribeV4Overlay,
  type SyncStatus,
} from './data/firebase';
import { DEFAULT_OVERLAY_STATE } from './data/localCache';
import { isPinEnabled } from './data/pinAuth';
import { normalizeCounterpartyName } from './domain/legacyAdapter';
import {
  getLocalCurrentMonth,
  getLocalTodayIso,
  type RecurringEmiView,
} from './domain/financeMath';
import { buildUnifiedViewModel } from './domain/selectors';
import type {
  LegacySnapshot,
  ReconciliationResolution,
  SalaryRecord,
  Transaction,
  V4OverlayState,
} from './domain/types';
import { CommitView } from './views/CommitView';
import { EmisView } from './views/EmisView';
import { PeopleView } from './views/PeopleView';
import { TodayView } from './views/TodayView';

const CashFlowView = lazy(() =>
  import('./views/CashFlowView').then((m) => ({ default: m.CashFlowView }))
);
const FuelView = lazy(() =>
  import('./views/FuelView').then((m) => ({ default: m.FuelView }))
);
const SettingsView = lazy(() =>
  import('./views/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const WealthView = lazy(() =>
  import('./views/WealthView').then((m) => ({ default: m.WealthView }))
);

function ViewFallback() {
  return (
    <div className="py-12 text-center text-xs text-muted">Loading...</div>
  );
}

function getCurrentIsoMonth(): string {
  return getLocalCurrentMonth();
}

export function App() {
  const [unlocked, setUnlocked] = useState(!isPinEnabled());
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('fincenter_v4_theme') !== 'light';
    } catch {
      return true;
    }
  });
  const [currentMonth, setCurrentMonth] = useState(getCurrentIsoMonth);
  const [legacy, setLegacy] = useState<LegacySnapshot>({
    salary: [],
    expenses: [],
    obligations: [],
    fuel: [],
    rawDocCount: 0,
    detectedSchema: 'empty',
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [lastSync, setLastSync] = useState('Initializing...');
  const [overlay, setOverlay] = useState<V4OverlayState>(DEFAULT_OVERLAY_STATE);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<QuickAddMode>('expense');
  const [salarySheetOpen, setSalarySheetOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<SalaryRecord | null>(null);
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    name: string;
    direction: 'repayment_out' | 'repayment_in';
    suggestedAmount: number;
  }>({
    open: false,
    name: '',
    direction: 'repayment_out',
    suggestedAmount: 0,
  });
  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('fincenter_v4_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const unsubLegacy = subscribeLegacyReadOnly((snap, status, ts) => {
      setLegacy(snap);
      setSyncStatus(status);
      setLastSync(ts);
    });
    const unsubOverlay = subscribeV4Overlay(setOverlay);
    return () => {
      unsubLegacy();
      unsubOverlay();
    };
  }, []);

  // Close open bottom sheets with Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setQuickAddOpen(false);
      setSearchOpen(false);
      setSalarySheetOpen(false);
      setPaymentModal((p) => (p.open ? { ...p, open: false } : p));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const vm = useMemo(
    () => buildUnifiedViewModel(legacy, overlay, currentMonth),
    [legacy, overlay, currentMonth]
  );

  const showToast = (message: string, onUndo?: () => void) => {
    const id = Date.now();
    setToast({ id, message, onUndo });
    setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4500);
  };

  const commitOverlay = (
    updater: V4OverlayState | ((curr: V4OverlayState) => V4OverlayState)
  ) => {
    setOverlay((curr) => {
      const next = typeof updater === 'function' ? updater(curr) : updater;
      void saveV4Overlay(next).then((ok) => {
        if (!ok && navigator.onLine) {
          setSyncStatus('offline');
        }
      });
      return next;
    });
  };

  const handleAddExpense = (payload: {
    title: string;
    amount: number;
    category: 'Home' | 'Misc';
    date: string;
    isDone: boolean;
  }) => {
    const tx: Transaction = {
      id: `exp_${Date.now()}`,
      type: 'expense',
      amount: payload.amount,
      date: payload.date,
      month: payload.date.slice(0, 7),
      category: payload.category,
      title: payload.title,
      isDone: payload.isDone,
      origin: 'v4',
      createdAt: new Date().toISOString(),
    };
    const prev = overlay;
    commitOverlay({ ...overlay, transactions: [tx, ...overlay.transactions] });
    showToast(`Added ${payload.title}`, () => commitOverlay(prev));
  };

  const handleEditExpense = (
    txId: string,
    patch: { title: string; amount: number; category: 'Home' | 'Misc' }
  ) => {
    const existing = overlay.transactions.find((t) => t.id === txId);
    const prevFields = existing
      ? { title: existing.title, amount: existing.amount, category: existing.category }
      : null;
    commitOverlay((curr) => ({
      ...curr,
      transactions: curr.transactions.map((t) =>
        t.id === txId ? { ...t, title: patch.title, amount: patch.amount, category: patch.category } : t
      ),
    }));
    showToast(`Updated ${patch.title}`, () => {
      if (!prevFields) return;
      commitOverlay((curr) => ({
        ...curr,
        transactions: curr.transactions.map((t) => {
          if (t.id !== txId) return t;
          // Preserve later deletion state & unrelated fields; skip if edited again since
          if (
            t.title !== patch.title ||
            t.amount !== patch.amount ||
            t.category !== patch.category
          ) {
            return t;
          }
          return { ...t, ...prevFields };
        }),
      }));
    });
  };

  const handleRestoreAllDeleted = async (): Promise<boolean> => {
    let saved = false;
    let nextState: V4OverlayState | null = null;
    setOverlay((curr) => {
      const activeOblIds = new Set(curr.obligations.map((o) => o.id));
      const activeInstallments = new Set<string>();
      for (const t of curr.transactions) {
        if (!t.deletedAt && t.type === 'emi_payment' && t.obligationId) {
          activeInstallments.add(`${t.obligationId}:${t.emiMonth ?? t.month}`);
        }
      }
      const next: V4OverlayState = {
        ...curr,
        deletedSalaryIds: [],
        deletedFuelIds: [],
        transactions: curr.transactions.map((t) => {
          if (!t.deletedAt) return t;
          // Never reactivate orphaned EMI payments or duplicate an already-paid installment
          if (t.type === 'emi_payment') {
            if (!t.obligationId || !activeOblIds.has(t.obligationId)) return t;
            const instKey = `${t.obligationId}:${t.emiMonth ?? t.month}`;
            if (activeInstallments.has(instKey)) return t;
            activeInstallments.add(instKey);
          }
          const { deletedAt: _removed, ...rest } = t;
          return rest;
        }),
      };
      nextState = next;
      return next;
    });
    if (nextState) {
      saved = await saveV4Overlay(nextState);
      if (!saved && navigator.onLine) {
        setSyncStatus('offline');
      }
    }
    return saved;
  };

  const handleDeleteExpense = (txId: string) => {
    const prev = overlay;
    commitOverlay({
      ...overlay,
      transactions: overlay.transactions.map((t) =>
        t.id === txId ? { ...t, deletedAt: new Date().toISOString() } : t
      ),
    });
    showToast('Expense removed', () => commitOverlay(prev));
  };

  const handleAddObligation = (payload: {
    kind: 'emi' | 'borrowed' | 'lent';
    title: string;
    amount: number;
    dueDay: number;
    totalInstallments?: number;
    paidInstallments?: number;
    startMonth: string;
    note?: string;
  }) => {
    const { normalizedName } = normalizeCounterpartyName(payload.title);
    const prev = overlay;
    commitOverlay({
      ...overlay,
      obligations: [
        {
          id: `obl_${Date.now()}`,
          kind: payload.kind,
          title: payload.title,
          normalizedTitle: normalizedName || payload.title.toLowerCase(),
          principalAmount: payload.amount,
          monthlyAmount: payload.kind === 'emi' ? payload.amount : undefined,
          totalInstallments: payload.totalInstallments,
          paidInstallments: payload.paidInstallments ?? 0,
          startMonth: payload.startMonth,
          dueDay: payload.dueDay,
          status: 'active',
          origin: 'v4',
          legacyRefIds: [],
          note: payload.note,
        },
        ...overlay.obligations,
      ],
    });
    showToast(`Added ${payload.title}`, () => commitOverlay(prev));
  };

  const handleEditEmi = (
    emiId: string,
    patch: { title: string; monthlyAmount: number; dueDay: number; startMonth: string }
  ) => {
    const prev = overlay;
    const { normalizedName } = normalizeCounterpartyName(patch.title);
    commitOverlay({
      ...overlay,
      obligations: overlay.obligations.map((o) =>
        o.id === emiId
          ? {
              ...o,
              title: patch.title,
              normalizedTitle: normalizedName || patch.title.toLowerCase(),
              principalAmount: patch.monthlyAmount,
              monthlyAmount: patch.monthlyAmount,
              dueDay: patch.dueDay,
              startMonth: patch.startMonth,
            }
          : o
      ),
    });
    showToast(`Updated ${patch.title}`, () => commitOverlay(prev));
  };

  const handleDeleteEmi = (emiId: string) => {
    const removedObl = overlay.obligations.find((o) => o.id === emiId);
    const affectedTxIds = new Set(
      overlay.transactions
        .filter((t) => !t.deletedAt && t.type === 'emi_payment' && t.obligationId === emiId)
        .map((t) => t.id)
    );
    const deletedAt = new Date().toISOString();
    // Cascade soft-delete linked EMI payments so no orphaned spend remains
    commitOverlay((curr) => ({
      ...curr,
      obligations: curr.obligations.filter((o) => o.id !== emiId),
      transactions: curr.transactions.map((t) =>
        affectedTxIds.has(t.id) ? { ...t, deletedAt } : t
      ),
    }));
    showToast('Loan deleted', () => {
      if (!removedObl) return;
      commitOverlay((curr) => ({
        ...curr,
        obligations: [removedObl, ...curr.obligations.filter((o) => o.id !== emiId)],
        transactions: curr.transactions.map((t) => {
          if (!affectedTxIds.has(t.id)) return t;
          const { deletedAt: _removed, ...rest } = t;
          return rest;
        }),
      }));
    });
  };

  const handleAddFuel = (payload: {
    date: string;
    odo: number;
    fTrip: number;
    amount: number;
    rate: number;
  }) => {
    const exists = vm.fuelAllTime.segments.some((s) => s.odo === payload.odo);
    if (exists) {
      showToast(`Odometer ${payload.odo} km already exists`);
      return;
    }
    const prev = overlay;
    commitOverlay({
      ...overlay,
      fuelLogs: [
        ...overlay.fuelLogs,
        {
          id: `fuel_${Date.now()}`,
          isoMonth: payload.date.slice(0, 7),
          dateRaw: payload.date,
          isoDate: payload.date,
          odo: payload.odo,
          fTrip: payload.fTrip,
          trueReserveOdo: payload.odo - payload.fTrip,
          amount: payload.amount,
          rate: payload.rate,
          liters: Number((payload.amount / payload.rate).toFixed(2)),
          createdAt: new Date().toISOString(),
        },
      ],
    });
    showToast('Fuel entry saved', () => commitOverlay(prev));
  };

  const handleEditFuel = (
    fuelId: string,
    patch: { date: string; odo: number; fTrip: number; amount: number; rate: number }
  ) => {
    const duplicate = vm.fuelAllTime.segments.some(
      (s) => s.id !== fuelId && s.odo === patch.odo
    );
    if (duplicate) {
      showToast(`Odometer ${patch.odo} km already exists`);
      return;
    }
    const existingOverlay = overlay.fuelLogs.find((f) => f.id === fuelId);
    const updatedRecord = {
      id: fuelId,
      isoMonth: patch.date.slice(0, 7),
      dateRaw: patch.date,
      isoDate: patch.date,
      odo: patch.odo,
      fTrip: patch.fTrip,
      trueReserveOdo: patch.odo - patch.fTrip,
      amount: patch.amount,
      rate: patch.rate,
      liters: Number((patch.amount / patch.rate).toFixed(2)),
      createdAt: existingOverlay?.createdAt ?? new Date().toISOString(),
    };
    commitOverlay((curr) => ({
      ...curr,
      fuelLogs: [
        ...curr.fuelLogs.filter((f) => f.id !== fuelId),
        updatedRecord,
      ],
      deletedFuelIds: (curr.deletedFuelIds ?? []).filter((id) => id !== fuelId),
    }));
    showToast('Fuel entry updated', () => {
      commitOverlay((curr) => ({
        ...curr,
        fuelLogs: existingOverlay
          ? [...curr.fuelLogs.filter((f) => f.id !== fuelId), existingOverlay]
          : curr.fuelLogs.filter((f) => f.id !== fuelId),
      }));
    });
  };

  const handleDeleteFuel = (fuelId: string) => {
    // Retain record under deletedFuelIds so Trash Restore can recover user-added fuel logs
    commitOverlay((curr) => ({
      ...curr,
      deletedFuelIds: curr.deletedFuelIds?.includes(fuelId)
        ? curr.deletedFuelIds
        : [...(curr.deletedFuelIds ?? []), fuelId],
    }));
    showToast('Fuel entry deleted', () =>
      commitOverlay((curr) => ({
        ...curr,
        deletedFuelIds: (curr.deletedFuelIds ?? []).filter((id) => id !== fuelId),
      }))
    );
  };

  const handleConfirmPayment = (amount: number, date: string, notes: string) => {
    const prev = overlay;
    const tx: Transaction = {
      id: `pay_${Date.now()}`,
      type: paymentModal.direction,
      amount,
      date,
      month: date.slice(0, 7),
      category: paymentModal.direction === 'repayment_out' ? 'Borrowed' : 'Lent',
      title: `Repaid: ${paymentModal.name}`,
      isDone: true,
      origin: 'v4',
      notes,
      createdAt: new Date().toISOString(),
    };
    commitOverlay({ ...overlay, transactions: [tx, ...overlay.transactions] });
    showToast(`Logged ₹${Math.round(amount).toLocaleString('en-IN')} for ${paymentModal.name}`, () =>
      commitOverlay(prev)
    );
  };

  const handleEditDueEntry = (
    entryId: string,
    _source: 'legacy' | 'v4',
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in',
    patch: { title: string; amount: number }
  ) => {
    const prev = overlay;
    if (kind === 'borrowed' || kind === 'lent') {
      const { normalizedName } = normalizeCounterpartyName(patch.title);
      commitOverlay({
        ...overlay,
        obligations: overlay.obligations.map((o) =>
          o.id === entryId
            ? {
                ...o,
                title: patch.title,
                normalizedTitle: normalizedName || patch.title.toLowerCase(),
                principalAmount: patch.amount,
              }
            : o
        ),
      });
    } else {
      commitOverlay({
        ...overlay,
        transactions: overlay.transactions.map((t) =>
          t.id === entryId ? { ...t, title: patch.title, amount: patch.amount } : t
        ),
      });
    }
    showToast('Entry updated', () => commitOverlay(prev));
  };

  const handleDeleteDueEntry = (
    entryId: string,
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in'
  ) => {
    const prev = overlay;
    if (kind === 'borrowed' || kind === 'lent') {
      commitOverlay({
        ...overlay,
        obligations: overlay.obligations.filter((o) => o.id !== entryId),
      });
    } else {
      commitOverlay({
        ...overlay,
        transactions: overlay.transactions.map((t) =>
          t.id === entryId ? { ...t, deletedAt: new Date().toISOString() } : t
        ),
      });
    }
    showToast('Entry deleted', () => commitOverlay(prev));
  };

  const handleToggleEmiInstallmentPaid = (
    emi: RecurringEmiView,
    month: string,
    isPaid: boolean,
    paymentTxId?: string
  ) => {
    const prev = overlay;
    if (isPaid && paymentTxId) {
      commitOverlay({
        ...overlay,
        transactions: overlay.transactions.map((t) =>
          t.id === paymentTxId ? { ...t, deletedAt: new Date().toISOString() } : t
        ),
      });
      showToast(`Marked ${emi.title} (${month}) unpaid`, () => commitOverlay(prev));
      return;
    }
    const tx: Transaction = {
      id: `emi_pay_${Date.now()}_${month}`,
      type: 'emi_payment',
      amount: emi.monthlyAmount,
      date: getLocalTodayIso(),
      month,
      emiMonth: month,
      category: 'EMI',
      title: `EMI Paid: ${emi.title}`,
      obligationId: emi.id,
      isDone: true,
      origin: 'v4',
      createdAt: new Date().toISOString(),
    };
    commitOverlay({ ...overlay, transactions: [tx, ...overlay.transactions] });
    showToast(`Paid ${emi.title} for ${month}`, () => commitOverlay(prev));
  };

  const handlePayAllEmiDue = (emi: RecurringEmiView) => {
    const prev = overlay;
    const now = new Date().toISOString();
    const todayIso = getLocalTodayIso();
    const unpaid = emi.installments.filter((i) => !i.isPaid);
    if (!unpaid.length) return;
    const newTxs: Transaction[] = unpaid.map((inst, idx) => ({
      id: `emi_pay_${Date.now()}_${idx}_${inst.month}`,
      type: 'emi_payment',
      amount: inst.amount,
      date: todayIso,
      month: inst.month,
      emiMonth: inst.month,
      category: 'EMI',
      title: `EMI Paid: ${emi.title}`,
      obligationId: emi.id,
      isDone: true,
      origin: 'v4',
      createdAt: now,
    }));
    commitOverlay({ ...overlay, transactions: [...newTxs, ...overlay.transactions] });
    showToast(`Cleared ${unpaid.length} EMIs for ${emi.title}`, () => commitOverlay(prev));
  };

  const handlePayEmiFromQueue = (obligationId: string) => {
    const emi = vm.emis.find((e) => e.id === obligationId);
    if (!emi) return;
    handlePayAllEmiDue(emi);
  };

  const handleCloseLoan = (emiId: string, closedMonth: string) => {
    const prev = overlay;
    commitOverlay({
      ...overlay,
      obligations: overlay.obligations.map((o) =>
        o.id === emiId ? { ...o, status: 'closed', closedMonth } : o
      ),
    });
    showToast('Loan closed — stops next month', () => commitOverlay(prev));
  };

  const handleReopenLoan = (emiId: string) => {
    const prev = overlay;
    commitOverlay({
      ...overlay,
      obligations: overlay.obligations.map((o) =>
        o.id === emiId ? { ...o, status: 'active', closedMonth: undefined } : o
      ),
    });
    showToast('Loan reopened', () => commitOverlay(prev));
  };

  const handleSaveSalary = (record: SalaryRecord) => {
    const prev = overlay;
    const existing = overlay.salaryRecords ?? [];
    const filtered = existing.filter((s) => s.isoMonth !== record.isoMonth && s.id !== record.id);
    const undeleted = (overlay.deletedSalaryIds ?? []).filter((id) => id !== record.id);
    commitOverlay({
      ...overlay,
      salaryRecords: [record, ...filtered],
      deletedSalaryIds: undeleted,
    });
    showToast(`Saved salary for ${record.monthYear}`, () => commitOverlay(prev));
  };

  const handleDeleteSalary = (id: string) => {
    // Retain record under deletedSalaryIds so Trash Restore can recover user-added/edited salary slips
    commitOverlay((curr) => ({
      ...curr,
      deletedSalaryIds: curr.deletedSalaryIds?.includes(id)
        ? curr.deletedSalaryIds
        : [...(curr.deletedSalaryIds ?? []), id],
    }));
    showToast('Salary slip removed', () =>
      commitOverlay((curr) => ({
        ...curr,
        deletedSalaryIds: (curr.deletedSalaryIds ?? []).filter((x) => x !== id),
      }))
    );
  };

  const handleResolveReconciliation = (
    itemId: string,
    resolution: ReconciliationResolution
  ) => {
    commitOverlay({
      ...overlay,
      reconciliationDecisions: {
        ...overlay.reconciliationDecisions,
        [itemId]: resolution,
      },
    });
    showToast('Reconciliation decision saved');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '4.1.0',
      legacySnapshot: legacy,
      overlay,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fincenter-backup-${getLocalTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup exported');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { overlay?: V4OverlayState; v4Overlay?: V4OverlayState };
      const restored = parsed.overlay ?? parsed.v4Overlay;
      if (!restored || !Array.isArray(restored.transactions) || !Array.isArray(restored.obligations)) {
        showToast('Invalid backup file format');
        return;
      }
      const prev = overlay;
      commitOverlay({ ...DEFAULT_OVERLAY_STATE, ...restored });
      showToast('Backup restored successfully', () => commitOverlay(prev));
    } catch {
      showToast('Could not read JSON backup');
    }
  };

  if (!unlocked) {
    return <PinLockScreen onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenQuickAdd={() => {
        setQuickAddMode('expense');
        setQuickAddOpen(true);
      }}
      onOpenSearch={() => setSearchOpen(true)}
      darkMode={darkMode}
      onToggleTheme={() => setDarkMode((d) => !d)}
      syncStatus={syncStatus}
      reconciliationBadge={vm.pendingReconciliationCount}
    >
      {activeTab === 'today' && (
        <TodayView
          vm={vm}
          onNavigate={setActiveTab}
          onSettlePerson={(name, direction, amount) =>
            setPaymentModal({ open: true, name, direction, suggestedAmount: amount })
          }
          onPayEmiFromQueue={handlePayEmiFromQueue}
        />
      )}
      {activeTab === 'commit' && (
        <CommitView
          currentMonth={currentMonth}
          onChangeMonth={setCurrentMonth}
          emis={vm.emis}
          closedEmis={vm.closedEmis}
          monthlyEmiTotal={vm.monthlyEmiTotal}
          emiLoadRatioPct={vm.emiLoadRatioPct}
          latestInHand={vm.salary.latestInHand}
          onAddEmi={() => {
            setQuickAddMode('emi');
            setQuickAddOpen(true);
          }}
          onToggleInstallmentPaid={handleToggleEmiInstallmentPaid}
          onPayAllDue={handlePayAllEmiDue}
          onEditEmi={handleEditEmi}
          onDeleteEmi={handleDeleteEmi}
          onCloseLoan={handleCloseLoan}
          onReopenLoan={handleReopenLoan}
          people={vm.people}
          totalBorrowed={vm.totalBorrowedPending}
          totalLent={vm.totalLentPending}
          onLogPayment={(name, direction, suggestedAmount) =>
            setPaymentModal({ open: true, name, direction, suggestedAmount })
          }
          onEditDueEntry={handleEditDueEntry}
          onDeleteDueEntry={handleDeleteDueEntry}
        />
      )}
      {activeTab === 'emis' && (
        <EmisView
          currentMonth={currentMonth}
          onChangeMonth={setCurrentMonth}
          emis={vm.emis}
          closedEmis={vm.closedEmis}
          monthlyEmiTotal={vm.monthlyEmiTotal}
          emiLoadRatioPct={vm.emiLoadRatioPct}
          latestInHand={vm.salary.latestInHand}
          onAddEmi={() => {
            setQuickAddMode('emi');
            setQuickAddOpen(true);
          }}
          onToggleInstallmentPaid={handleToggleEmiInstallmentPaid}
          onPayAllDue={handlePayAllEmiDue}
          onEditEmi={handleEditEmi}
          onDeleteEmi={handleDeleteEmi}
          onCloseLoan={handleCloseLoan}
          onReopenLoan={handleReopenLoan}
        />
      )}
      {activeTab === 'people' && (
        <PeopleView
          people={vm.people}
          totalBorrowed={vm.totalBorrowedPending}
          totalLent={vm.totalLentPending}
          onLogPayment={(name, direction, suggestedAmount) =>
            setPaymentModal({ open: true, name, direction, suggestedAmount })
          }
          onEditEntry={handleEditDueEntry}
          onDeleteEntry={handleDeleteDueEntry}
        />
      )}
      <Suspense fallback={<ViewFallback />}>
        {activeTab === 'fuel' && (
          <FuelView
            fuel={vm.fuelAllTime}
            onAddFuel={() => {
              setQuickAddMode('fuel');
              setQuickAddOpen(true);
            }}
            onEditFuel={handleEditFuel}
            onDeleteFuel={handleDeleteFuel}
          />
        )}
        {activeTab === 'cashflow' && (
          <CashFlowView
            vm={vm}
            onChangeMonth={setCurrentMonth}
            onEditExpense={handleEditExpense}
            onDeleteExpense={handleDeleteExpense}
            onAddFuel={() => {
              setQuickAddMode('fuel');
              setQuickAddOpen(true);
            }}
          />
        )}
        {activeTab === 'wealth' && (
          <WealthView
            vm={vm}
            onAddSalary={() => {
              setEditingSalary(null);
              setSalarySheetOpen(true);
            }}
            onEditSalary={(record) => {
              setEditingSalary(record);
              setSalarySheetOpen(true);
            }}
            onDeleteSalary={handleDeleteSalary}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            vm={vm}
            syncStatus={syncStatus}
            lastSync={lastSync}
            rawDocCount={legacy.rawDocCount}
            deletedSummary={{
              deletedTxCount: overlay.transactions.filter((t) => Boolean(t.deletedAt)).length,
              deletedSalaryCount: (overlay.deletedSalaryIds ?? []).length,
              deletedFuelCount: (overlay.deletedFuelIds ?? []).length,
            }}
            onRestoreAllDeleted={handleRestoreAllDeleted}
            hideArchivedObligations={overlay.hideLegacyObligations ?? true}
            onToggleArchivedObligations={(hideLegacyObligations) =>
              commitOverlay((curr) => ({ ...curr, hideLegacyObligations }))
            }
            onResolveReconciliation={handleResolveReconciliation}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onUpdateBudget={(plannedMonthlyVariableBudget) =>
              commitOverlay((curr) => ({ ...curr, plannedMonthlyVariableBudget }))
            }
            onNotify={(msg) => showToast(msg)}
          />
        )}
      </Suspense>

      <QuickAddSheet
        open={quickAddOpen}
        initialMode={quickAddMode}
        currentMonth={currentMonth}
        onClose={() => setQuickAddOpen(false)}
        onAddExpense={handleAddExpense}
        onAddObligation={handleAddObligation}
        onAddFuel={handleAddFuel}
      />

      <SalarySheet
        open={salarySheetOpen}
        initialRecord={editingSalary}
        latestRecord={vm.allSalaryRecords[0] ?? null}
        onClose={() => setSalarySheetOpen(false)}
        onSave={handleSaveSalary}
      />

      <PaymentSheet
        open={paymentModal.open}
        title={paymentModal.name}
        direction={paymentModal.direction}
        suggestedAmount={paymentModal.suggestedAmount}
        onClose={() => setPaymentModal((p) => ({ ...p, open: false }))}
        onConfirm={handleConfirmPayment}
      />

      <GlobalSearchSheet
        open={searchOpen}
        vm={vm}
        onClose={() => setSearchOpen(false)}
        onJump={setActiveTab}
      />

      <UndoToast toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
