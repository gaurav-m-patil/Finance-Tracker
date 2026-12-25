import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Fuel,
  Info,
  Wallet,
} from 'lucide-react';
import { formatINR, formatMonthShort } from '../domain/financeMath';
import type { UnifiedViewModel } from '../domain/selectors';
import type { NavTab } from '../components/AppShell';

interface Props {
  vm: UnifiedViewModel;
  onNavigate: (tab: NavTab) => void;
  onSettlePerson: (name: string, direction: 'repayment_out' | 'repayment_in', amount: number) => void;
  onPayEmiFromQueue: (obligationId: string) => void;
}

export function TodayView({ vm, onNavigate, onSettlePerson, onPayEmiFromQueue }: Props) {
  const [showAllQueue, setShowAllQueue] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const safePositive = vm.safeToSpend >= 0;
  const visibleQueue = showAllQueue ? vm.actionQueue : vm.actionQueue.slice(0, 6);

  return (
    <div className="space-y-3.5">
      {/* Compact Hero: Safe to Spend */}
      <section
        className="rounded-3xl p-4.5 text-white shadow-lg"
        style={{
          background: safePositive
            ? 'linear-gradient(135deg, #312e81 0%, #4f46e5 58%, #6366f1 100%)'
            : 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 65%, #dc2626 100%)',
        }}
      >
        <div className="flex items-center justify-between text-[11px] text-white/80">
          <button
            type="button"
            onClick={() => setShowFormula((f) => !f)}
            className="inline-flex items-center gap-1 hover:text-white transition"
          >
            <span>Safe to Spend · {formatMonthShort(vm.currentMonth)}</span>
            <Info className="h-3.5 w-3.5 opacity-85" />
          </button>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tabular">
            {vm.emiLoadRatioPct}% EMI load
          </span>
        </div>
        {showFormula && (
          <div className="mt-2 rounded-xl bg-black/20 px-3 py-2 text-[11px] text-white/90 tabular leading-relaxed">
            In-Hand <strong>{formatINR(vm.salary.latestInHand)}</strong> − EMIs Due{' '}
            <strong>{formatINR(vm.monthlyEmiTotal)}</strong> − Spend/Budget{' '}
            <strong>{formatINR(Math.max(vm.monthlyVariableSpent, vm.plannedVariableBudget))}</strong>{' '}
            = <strong>{formatINR(vm.safeToSpend)}</strong>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight tabular">
            {formatINR(vm.safeToSpend)}
          </span>
          <span className="text-[11px] text-white/75 tabular">
            In: {formatINR(vm.salary.latestInHand)}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
          <button type="button" onClick={() => onNavigate('emis')} className="text-left">
            <div className="text-[10px] text-white/70">EMIs Due</div>
            <div className="text-sm font-semibold tabular">{formatINR(vm.monthlyEmiTotal)}</div>
          </button>
          <button type="button" onClick={() => onNavigate('people')} className="text-left">
            <div className="text-[10px] text-white/70">You Owe</div>
            <div className="text-sm font-semibold tabular">{formatINR(vm.totalBorrowedPending)}</div>
          </button>
          <button type="button" onClick={() => onNavigate('people')} className="text-left">
            <div className="text-[10px] text-white/70">Owed to You</div>
            <div className="text-sm font-semibold tabular">{formatINR(vm.totalLentPending)}</div>
          </button>
        </div>
      </section>

      {/* Reconciliation Banner */}
      {vm.pendingReconciliationCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="w-full card flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left"
          style={{ borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--warn)' }} />
            <span className="text-xs font-semibold truncate">
              {vm.pendingReconciliationCount} debt entries need review
            </span>
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
        </button>
      )}

      {/* Unified Monthly Statement Strip */}
      <section className="card p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold">
            Monthly Statement · {formatMonthShort(vm.currentMonth)}
          </span>
          <span
            className="text-xs font-bold tabular"
            style={{ color: vm.monthlyNetLeft >= 0 ? 'var(--ok)' : 'var(--danger)' }}
          >
            Net {formatINR(vm.monthlyNetLeft)}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] tabular">
          <div className="surface-muted rounded-lg py-1.5 px-1">
            <div className="text-muted">EMIs Paid</div>
            <div className="font-semibold mt-0.5">{formatINR(vm.monthlyEmiPaid)}</div>
          </div>
          <div className="surface-muted rounded-lg py-1.5 px-1">
            <div className="text-muted">Dues Paid</div>
            <div className="font-semibold mt-0.5">{formatINR(vm.monthlyDuesPaid)}</div>
          </div>
          <div className="surface-muted rounded-lg py-1.5 px-1">
            <div className="text-muted">Fuel</div>
            <div className="font-semibold mt-0.5">{formatINR(vm.monthlyFuelSpend)}</div>
          </div>
          <div className="surface-muted rounded-lg py-1.5 px-1">
            <div className="text-muted">Collected</div>
            <div className="font-semibold mt-0.5" style={{ color: 'var(--ok)' }}>
              {formatINR(vm.monthlyDuesCollected)}
            </div>
          </div>
        </div>
      </section>

      {/* Compact 2-Col Quick Modules (Zero bloat, zero scrolling!) */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('cashflow')}
          className="card p-3 text-left flex items-center justify-between gap-2 active:scale-[0.98] transition"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-muted">
              <Wallet className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
              Month Spend
            </div>
            <div className="text-sm font-bold tabular mt-0.5 truncate">
              {formatINR(vm.monthlyVariableSpent)}
            </div>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('fuel')}
          className="card p-3 text-left flex items-center justify-between gap-2 active:scale-[0.98] transition"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-muted">
              <Fuel className="h-3 w-3 shrink-0" style={{ color: 'var(--ok)' }} />
              Mileage
            </div>
            <div className="text-sm font-bold tabular mt-0.5 truncate">
              {vm.fuelAllTime.avgMileage > 0 ? `${vm.fuelAllTime.avgMileage} km/l` : 'Log fuel'}
            </div>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
        </button>
      </div>

      {/* Clean, Fixed-Alignment Action Queue */}
      <section className="card p-4">
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <h2 className="text-sm font-semibold">Action Queue</h2>
            <p className="text-[11px] text-muted">Sorted by overdue, then due date</p>
          </div>
          {vm.actionQueue.length > 0 && (
            <span className="surface-muted rounded-full px-2 py-0.5 text-[10px] font-semibold tabular text-muted">
              {vm.actionQueue.length} due
            </span>
          )}
        </div>

        {vm.actionQueue.length === 0 ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="h-7 w-7 mx-auto mb-1.5 text-emerald-500" />
            <p className="text-xs font-medium">All clear! Nothing pending.</p>
          </div>
        ) : (
          <>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {visibleQueue.map((item) => {
                const dotColor =
                  item.urgency === 'overdue'
                    ? 'var(--danger)'
                    : item.urgency === 'soon'
                    ? 'var(--warn)'
                    : 'var(--accent)';

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2.5 py-2.5 first:pt-1 last:pb-1"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {/* Fixed Left Column: Dot + Title + Clean Subtitle */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ background: dotColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate leading-tight">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted mt-0.5">
                          <span className="truncate">{item.subtitle}</span>
                        </div>
                      </div>
                    </div>

                    {/* Fixed Right Column: Aligned Amount + Status/Pay */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-bold tabular">{formatINR(item.amount)}</div>
                        <div
                          className="text-[10px] font-semibold leading-tight"
                          style={{ color: dotColor }}
                        >
                          {item.dueLabel}
                        </div>
                      </div>
                      {item.kind === 'emi' && item.obligationId && (
                        <button
                          type="button"
                          onClick={() => onPayEmiFromQueue(item.obligationId!)}
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95"
                          style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}
                        >
                          Pay
                        </button>
                      )}
                      {item.personName && (item.kind === 'borrowed' || item.kind === 'lent') && (
                        <button
                          type="button"
                          onClick={() =>
                            onSettlePerson(
                              item.personName!,
                              item.kind === 'borrowed' ? 'repayment_out' : 'repayment_in',
                              item.amount
                            )
                          }
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95"
                          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          {item.kind === 'borrowed' ? 'Pay' : 'Got'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {vm.actionQueue.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllQueue((s) => !s)}
                className="mt-2.5 w-full surface-muted rounded-xl py-1.5 text-[11px] font-semibold text-muted"
              >
                {showAllQueue ? 'Show less' : `Show all (${vm.actionQueue.length})`}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
