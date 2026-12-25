import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { disablePin, isPinEnabled, setPin } from '../data/pinAuth';
import type { SyncStatus } from '../data/firebase';
import { formatINR } from '../domain/financeMath';
import type { ReconciliationResolution } from '../domain/types';
import type { UnifiedViewModel } from '../domain/selectors';

export interface DeletedSummary {
  deletedTxCount: number;
  deletedSalaryCount: number;
  deletedFuelCount: number;
}

interface Props {
  vm: UnifiedViewModel;
  syncStatus: SyncStatus;
  lastSync: string;
  rawDocCount: number;
  deletedSummary: DeletedSummary;
  onRestoreAllDeleted: () => Promise<boolean>;
  hideArchivedObligations: boolean;
  onToggleArchivedObligations: (hide: boolean) => void;
  onResolveReconciliation: (itemId: string, resolution: ReconciliationResolution) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onUpdateBudget: (amount: number) => void;
  onNotify: (msg: string) => void;
}

export function SettingsView({
  vm,
  syncStatus,
  lastSync,
  rawDocCount,
  deletedSummary,
  onRestoreAllDeleted,
  hideArchivedObligations,
  onToggleArchivedObligations,
  onResolveReconciliation,
  onExportBackup,
  onImportBackup,
  onUpdateBudget,
  onNotify,
}: Props) {
  const [pinActive, setPinActive] = useState(isPinEnabled());
  const [newPin, setNewPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [budgetInput, setBudgetInput] = useState(String(vm.plannedVariableBudget));

  const handleSavePin = async () => {
    setPinError('');
    try {
      await setPin(newPin);
      setPinActive(true);
      setNewPin('');
      onNotify('Local PIN lock enabled');
    } catch (e) {
      setPinError(e instanceof Error ? e.message : 'Invalid PIN');
    }
  };

  const handleDisablePin = () => {
    disablePin();
    setPinActive(false);
    onNotify('Local PIN lock disabled');
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          Safety, Reconciliation &amp; Controls
        </p>
        <h1 className="text-2xl font-bold tracking-tight mt-0.5">Settings</h1>
      </div>

      {/* Recently Deleted / Trash Restore */}
      {(deletedSummary.deletedTxCount > 0 ||
        deletedSummary.deletedSalaryCount > 0 ||
        deletedSummary.deletedFuelCount > 0) && (
        <section className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Trash2 className="h-4 w-4 text-muted" />
                Recently Deleted
              </h2>
              <p className="text-xs text-muted mt-0.5 tabular">
                {deletedSummary.deletedTxCount} payments/expenses ·{' '}
                {deletedSummary.deletedSalaryCount} salary ·{' '}
                {deletedSummary.deletedFuelCount} fuel
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await onRestoreAllDeleted();
                onNotify(
                  ok
                    ? 'All deleted items restored & synced'
                    : 'Restored locally — cloud sync failed'
                );
              }}
              className="surface-muted inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore All
            </button>
          </div>
        </section>
      )}

      {/* Clean Start: Archived EMI & People Toggle */}
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Archive className="h-4 w-4 text-muted" />
              EMI &amp; People Records
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {hideArchivedObligations
                ? 'Old EMI and People data is hidden for a clean start. Your cloud backup is untouched.'
                : 'Showing previously archived EMI and People records.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !hideArchivedObligations;
              onToggleArchivedObligations(next);
              onNotify(next ? 'Old EMI & People data hidden' : 'Archived EMI & People data restored');
            }}
            className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition"
            style={{
              background: hideArchivedObligations ? 'var(--surface-muted)' : 'var(--accent-soft)',
              color: hideArchivedObligations ? 'var(--text)' : 'var(--accent)',
            }}
          >
            {hideArchivedObligations ? 'Restore' : 'Hide Old'}
          </button>
        </div>
      </section>

      {/* Reconciliation Review */}
      {!hideArchivedObligations && (
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" style={{ color: 'var(--warn)' }} />
              Reconciliation Review
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Split repayment rows and mismatches flagged for your review. Nothing is auto-merged or deleted.
            </p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0"
            style={{
              background:
                vm.pendingReconciliationCount > 0 ? 'var(--warn-soft)' : 'var(--ok-soft)',
              color: vm.pendingReconciliationCount > 0 ? 'var(--warn)' : 'var(--ok)',
            }}
          >
            {vm.pendingReconciliationCount} pending
          </span>
        </div>

        {vm.reconciliation.length === 0 ? (
          <div className="py-4 text-xs text-muted flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            All obligations look clean and consistent.
          </div>
        ) : (
          <div className="space-y-3">
            {vm.reconciliation.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl p-4"
                style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">{item.personName}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
                        style={{
                          background:
                            item.severity === 'high' ? 'var(--danger-soft)' : 'var(--warn-soft)',
                          color: item.severity === 'high' ? 'var(--danger)' : 'var(--warn)',
                        }}
                      >
                        {item.issueType.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">{item.summary}</p>
                    <div className="mt-2 flex gap-4 text-[11px] tabular text-muted">
                      <span>Debt: {formatINR(item.debtTotal)}</span>
                      <span>Repaid: {formatINR(item.repaymentTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['merged', 'Confirm One Relationship'],
                      ['kept_separate', 'Keep Separate'],
                      ['confirmed_as_is', 'Mark Reviewed'],
                    ] as const
                  ).map(([res, label]) => {
                    const selected = item.resolution === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() => onResolveReconciliation(item.id, res)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium transition"
                        style={{
                          background: selected ? 'var(--accent)' : 'var(--surface)',
                          color: selected ? '#fff' : 'var(--text)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Planned Monthly Budget */}
      <section className="card p-5">
        <h2 className="text-sm font-semibold mb-1">Monthly Variable Spend Target</h2>
        <p className="text-xs text-muted mb-3">
          Used in the Safe-to-Spend hero calculation for Home + Misc spending.
        </p>
        <div className="flex gap-2">
          <input
            type="number"
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            className="surface-muted flex-1 rounded-xl px-3.5 py-2 text-sm font-semibold tabular outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const val = parseFloat(budgetInput);
              if (Number.isFinite(val) && val >= 0) {
                onUpdateBudget(val);
                onNotify('Monthly target updated');
              }
            }}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
            style={{ background: 'var(--accent)' }}
          >
            Save
          </button>
        </div>
      </section>

      {/* Local PIN Lock */}
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              {pinActive ? (
                <Lock className="h-4 w-4 text-emerald-500" />
              ) : (
                <Unlock className="h-4 w-4 text-muted" />
              )}
              Local PIN Lock
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Protects this UI on your device with a salted SHA-256 PIN hash.
            </p>
          </div>
          {pinActive && (
            <button
              type="button"
              onClick={handleDisablePin}
              className="rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              Disable
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={newPin}
            onChange={(e) => {
              setNewPin(e.target.value.replace(/\D/g, ''));
              setPinError('');
            }}
            placeholder={pinActive ? 'Enter new 4–6 digit PIN' : 'Set 4–6 digit PIN'}
            className="surface-muted flex-1 rounded-xl px-3.5 py-2 text-sm tabular outline-none"
          />
          <button
            type="button"
            onClick={handleSavePin}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
            style={{ background: 'var(--accent)' }}
          >
            {pinActive ? 'Change' : 'Enable'}
          </button>
        </div>
        {pinError && (
          <p className="mt-2 text-xs" style={{ color: 'var(--danger)' }}>
            {pinError}
          </p>
        )}
      </section>

      {/* Data Safety & Export */}
      <section className="card p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          Data Safety &amp; Sync Status
        </h2>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="surface-muted rounded-xl p-3">
            <div className="text-muted">Sync Status</div>
            <div className="font-semibold mt-0.5 capitalize">{syncStatus}</div>
          </div>
          <div className="surface-muted rounded-xl p-3">
            <div className="text-muted">Records Loaded</div>
            <div className="font-semibold mt-0.5 tabular">{rawDocCount} docs</div>
          </div>
          <div className="surface-muted rounded-xl p-3 col-span-2">
            <div className="text-muted">Last Refresh</div>
            <div className="font-semibold mt-0.5">{lastSync}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="surface-muted flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold hover:opacity-80 transition"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          <label className="surface-muted flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold hover:opacity-80 transition cursor-pointer">
            <Upload className="h-4 w-4" />
            Import JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>
    </div>
  );
}
