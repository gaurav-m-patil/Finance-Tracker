import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Fuel,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatINR, formatMonthShort } from '../domain/financeMath';
import type { UnifiedViewModel } from '../domain/selectors';
import type { NavTab } from '../components/AppShell';

interface Props {
  vm: UnifiedViewModel;
  onNavigate: (tab: NavTab) => void;
  onSettlePerson: (name: string, direction: 'repayment_out' | 'repayment_in', amount: number) => void;
}

export function TodayView({ vm, onNavigate, onSettlePerson }: Props) {
  const safePositive = vm.safeToSpend >= 0;
  const pressureOverdue = vm.actionQueue.filter((a) => a.urgency === 'overdue').length;
  const pressureSoon = vm.actionQueue.filter((a) => a.urgency === 'soon').length;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            {formatMonthShort(vm.currentMonth)} Overview
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Today</h1>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-muted">Latest Salary In-Hand</div>
          <div className="text-sm font-semibold tabular">{formatINR(vm.salary.latestInHand)}</div>
        </div>
      </div>

      {/* Hero Card: Safe to Spend */}
      <section
        className="rounded-3xl p-6 text-white shadow-lg"
        style={{
          background: safePositive
            ? 'linear-gradient(135deg, #312e81 0%, #4f46e5 58%, #6366f1 100%)'
            : 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 65%, #dc2626 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-white/80">
            Estimated Safe-to-Spend This Month
          </span>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
            {vm.emiLoadRatioPct}% EMI load
          </span>
        </div>
        <div className="mt-2 text-4xl font-bold tracking-tight tabular">
          {formatINR(vm.safeToSpend)}
        </div>
        <p className="mt-1.5 text-xs text-white/75">
          In-Hand ({formatINR(vm.salary.latestInHand)}) − EMIs ({formatINR(vm.monthlyEmiTotal)}) −
          Spend/Budget ({formatINR(Math.max(vm.monthlyVariableSpent, vm.plannedVariableBudget))})
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
          <button
            type="button"
            onClick={() => onNavigate('people')}
            className="text-left hover:opacity-90 transition"
          >
            <div className="text-[11px] text-white/70">You Owe</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {formatINR(vm.totalBorrowedPending)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('people')}
            className="text-left hover:opacity-90 transition"
          >
            <div className="text-[11px] text-white/70">Owed to You</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {formatINR(vm.totalLentPending)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('emis')}
            className="text-left hover:opacity-90 transition"
          >
            <div className="text-[11px] text-white/70">Monthly EMIs</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {formatINR(vm.monthlyEmiTotal)}
            </div>
          </button>
        </div>
      </section>

      {/* Reconciliation Banner */}
      {vm.pendingReconciliationCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="w-full card flex items-center justify-between gap-3 p-4 text-left transition hover:opacity-95"
          style={{ borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'var(--warn)' }} />
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                {vm.pendingReconciliationCount} debt{' '}
                {vm.pendingReconciliationCount === 1 ? 'entry needs' : 'entries need'} review
              </div>
              <div className="text-xs text-muted mt-0.5">
                Confirm split repayment rows without losing history.
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
        </button>
      )}

      {/* Pressure Strip (mobile-first horizontal scroll, zero cramping) */}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onNavigate('people')}
          className="card p-3.5 text-left min-w-[112px] flex-1 active:scale-[0.98] transition"
        >
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <TrendingDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--danger)' }} />
            Attention
          </div>
          <div className="mt-1 text-lg font-bold tabular">{pressureOverdue}</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('emis')}
          className="card p-3.5 text-left min-w-[112px] flex-1 active:scale-[0.98] transition"
        >
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--warn)' }} />
            Pending
          </div>
          <div className="mt-1 text-lg font-bold tabular">{pressureSoon}</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('wealth')}
          className="card p-3.5 text-left min-w-[138px] flex-1 active:scale-[0.98] transition"
        >
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <TrendingUp className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ok)' }} />
            EPF Corpus
          </div>
          <div className="mt-1 text-lg font-bold tabular whitespace-nowrap">
            {formatINR(vm.salary.totalPFCorpus)}
          </div>
        </button>
      </div>

      {/* Smart Fuel & Mileage Shortcut Card */}
      <button
        type="button"
        onClick={() => onNavigate('fuel')}
        className="w-full card p-4 flex items-center justify-between gap-3 text-left transition active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
            style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}
          >
            <Fuel className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold">Fuel &amp; Mileage</div>
            <div className="text-xs text-muted tabular">
              {vm.fuelAllTime.avgMileage > 0
                ? `Avg ${vm.fuelAllTime.avgMileage} km/l · ₹${vm.fuelAllTime.avgCostPerKm}/km`
                : 'Tap to log refuels & track mileage'}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          {vm.fuelAllTime.latestMileage !== undefined ? (
            <div className="text-sm font-bold tabular" style={{ color: 'var(--ok)' }}>
              {vm.fuelAllTime.latestMileage} km/l
            </div>
          ) : null}
          <div className="text-[10px] text-muted">
            {vm.fuelAllTime.segments.length} fills
          </div>
        </div>
      </button>

      {/* Action Queue */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold">Action Queue</h2>
            <p className="text-xs text-muted">Highest-priority commitments right now</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('people')}
            className="text-xs font-medium"
            style={{ color: 'var(--accent)' }}
          >
            View all
          </button>
        </div>

        {vm.actionQueue.length === 0 ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
            <p className="text-sm font-medium">Brain clear! Nothing pending.</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {vm.actionQueue.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{item.title}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0"
                      style={{
                        background:
                          item.urgency === 'overdue'
                            ? 'var(--danger-soft)'
                            : item.urgency === 'soon'
                            ? 'var(--warn-soft)'
                            : 'var(--accent-soft)',
                        color:
                          item.urgency === 'overdue'
                            ? 'var(--danger)'
                            : item.urgency === 'soon'
                            ? 'var(--warn)'
                            : 'var(--accent)',
                      }}
                    >
                      {item.dueLabel}
                    </span>
                  </div>
                  <div className="text-xs text-muted capitalize mt-0.5">{item.kind}</div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm font-semibold tabular">{formatINR(item.amount)}</span>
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
                      className="rounded-lg px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      Pay
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
