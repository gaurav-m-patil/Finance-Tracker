import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Fuel,
  Info,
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
  const [feedTab, setFeedTab] = useState<'recent' | 'upcoming' | 'fuel'>('recent');
  const [showFormula, setShowFormula] = useState(false);
  const [showAllQueue, setShowAllQueue] = useState(false);

  const safePositive = vm.safeToSpend >= 0;
  const visibleQueue = showAllQueue ? vm.actionQueue : vm.actionQueue.slice(0, 6);

  // Spend Mix bar segments (all 4 pillars equally represented!)
  const dailyOnly = Math.max(0, vm.monthlyVariableSpent - vm.monthlyFuelSpend);
  const mixTotal = Math.max(
    1,
    dailyOnly + vm.monthlyFuelSpend + vm.monthlyEmiCommitment + vm.monthlyDuesPaid
  );
  const pct = (v: number) => (v / mixTotal) * 100;

  return (
    <div className="space-y-3.5">
      {/* Balanced Hero: Budget Pulse + Savings Rate + 3 Equal Pillars */}
      <section
        className="rounded-3xl p-4.5 text-white shadow-lg"
        style={{
          background: safePositive
            ? 'linear-gradient(135deg, #1e293b 0%, #312e81 52%, #4f46e5 100%)'
            : 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 65%, #dc2626 100%)',
        }}
      >
        <div className="flex items-center justify-between text-[11px] text-white/80">
          <button
            type="button"
            onClick={() => setShowFormula((f) => !f)}
            className="inline-flex items-center gap-1 hover:text-white transition"
          >
            <span>{formatMonthShort(vm.currentMonth)} · Safe to Spend</span>
            <Info className="h-3.5 w-3.5 opacity-85" />
          </button>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tabular">
            {vm.savingsRatePct}% saved
          </span>
        </div>

        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight tabular">
            {formatINR(vm.safeToSpend)}
          </span>
          <span className="text-[11px] text-white/75 tabular">
            {formatINR(vm.dailySafePace)}/day pace
          </span>
        </div>

        {showFormula && (
          <div className="mt-2 rounded-xl bg-black/25 px-3 py-2 text-[11px] text-white/90 tabular leading-relaxed">
            Salary <strong>{formatINR(vm.salary.latestInHand)}</strong> − EMIs{' '}
            <strong>{formatINR(vm.monthlyEmiTotal)}</strong> − Budget/Spend{' '}
            <strong>{formatINR(Math.max(vm.monthlyVariableSpent, vm.plannedVariableBudget))}</strong>{' '}
            = <strong>{formatINR(vm.safeToSpend)}</strong>
          </div>
        )}

        {/* Budget Progress Bar */}
        <div className="mt-3">
          <div className="flex justify-between text-[10px] text-white/75 tabular mb-1">
            <span>Spent {formatINR(vm.monthlyVariableSpent)}</span>
            <span>Budget {formatINR(vm.plannedVariableBudget)} ({vm.budgetUsedPct}%)</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, vm.budgetUsedPct)}%`,
                background: vm.budgetUsedPct > 100 ? '#fca5a5' : '#34d399',
              }}
            />
          </div>
        </div>

        {/* Equal 3-Pillar Strip: Spends · Fuel · EMIs & Dues */}
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
          <button type="button" onClick={() => onNavigate('cashflow')} className="text-left">
            <div className="text-[10px] text-white/70">Daily Spend</div>
            <div className="text-sm font-semibold tabular">{formatINR(dailyOnly)}</div>
          </button>
          <button type="button" onClick={() => onNavigate('fuel')} className="text-left">
            <div className="text-[10px] text-white/70">Fuel</div>
            <div className="text-sm font-semibold tabular">{formatINR(vm.monthlyFuelSpend)}</div>
          </button>
          <button type="button" onClick={() => onNavigate('commit')} className="text-left">
            <div className="text-[10px] text-white/70">EMIs &amp; Dues</div>
            <div className="text-sm font-semibold tabular">
              {formatINR(vm.monthlyEmiTotal + vm.totalBorrowedPending)}
            </div>
          </button>
        </div>
      </section>

      {/* Reconciliation Banner (only if needed) */}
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
              {vm.pendingReconciliationCount} entries need review
            </span>
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" />
        </button>
      )}

      {/* Visual Spend Mix Bar (all 4 pillars side by side) */}
      <section className="card p-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold">Where Your Month Goes</span>
          <span className="text-[11px] font-bold tabular" style={{ color: vm.monthlyNetLeft >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
            Net {formatINR(vm.monthlyNetLeft)}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden flex surface-muted">
          {dailyOnly > 0 && <div style={{ width: `${pct(dailyOnly)}%`, background: '#6366f1' }} />}
          {vm.monthlyFuelSpend > 0 && <div style={{ width: `${pct(vm.monthlyFuelSpend)}%`, background: '#10b981' }} />}
          {vm.monthlyEmiCommitment > 0 && <div style={{ width: `${pct(vm.monthlyEmiCommitment)}%`, background: '#f59e0b' }} />}
          {vm.monthlyDuesPaid > 0 && <div style={{ width: `${pct(vm.monthlyDuesPaid)}%`, background: '#ef4444' }} />}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted tabular">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            Spend {formatINR(dailyOnly)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Fuel {formatINR(vm.monthlyFuelSpend)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            EMIs {formatINR(vm.monthlyEmiCommitment)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Dues {formatINR(vm.monthlyDuesPaid)}
          </span>
        </div>
      </section>

      {/* Balanced 3-Pill Feed: Recent · Upcoming · Fuel */}
      <section className="card p-4">
        <div className="surface-muted grid grid-cols-3 rounded-xl p-1 gap-0.5 text-[11px] mb-3">
          {(
            [
              ['recent', `Recent (${vm.allMonthlyFlow.length})`],
              ['upcoming', `Upcoming (${vm.actionQueue.length})`],
              ['fuel', 'Fuel'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFeedTab(id)}
              className="rounded-lg py-1.5 font-semibold transition truncate"
              style={{
                background: feedTab === id ? 'var(--surface)' : 'transparent',
                color: feedTab === id ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {feedTab === 'recent' && (
          vm.allMonthlyFlow.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted">
              No activity logged in {formatMonthShort(vm.currentMonth)} yet. Tap <strong>+</strong> to add a spend, fuel fill, or payment.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {vm.allMonthlyFlow.slice(0, 7).map((row) => {
                const isIn = row.kind === 'repayment_in';
                const dot =
                  row.kind === 'fuel'
                    ? 'var(--ok)'
                    : row.kind === 'emi_payment'
                    ? 'var(--warn)'
                    : row.kind === 'repayment_out'
                    ? 'var(--danger)'
                    : row.kind === 'repayment_in'
                    ? 'var(--ok)'
                    : 'var(--accent)';
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2.5 py-2.5 first:pt-1 last:pb-1"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: dot }} />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{row.title}</div>
                        <div className="text-[10px] text-muted">{row.category} · {row.date}</div>
                      </div>
                    </div>
                    <span
                      className="text-xs font-bold tabular shrink-0"
                      style={{ color: isIn ? 'var(--ok)' : 'var(--text)' }}
                    >
                      {isIn ? `+${formatINR(row.amount)}` : formatINR(row.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )
        )}

        {feedTab === 'upcoming' && (
          vm.actionQueue.length === 0 ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="h-7 w-7 mx-auto mb-1.5 text-emerald-500" />
              <p className="text-xs font-medium">Nothing pending right now.</p>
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
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ background: dotColor }} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium truncate">{item.title}</div>
                          <div className="text-[10px] text-muted truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-bold tabular">{formatINR(item.amount)}</div>
                          <div className="text-[10px] font-semibold" style={{ color: dotColor }}>
                            {item.dueLabel}
                          </div>
                        </div>
                        {item.kind === 'emi' && item.obligationId && (
                          <button
                            type="button"
                            onClick={() => onPayEmiFromQueue(item.obligationId!)}
                            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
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
                            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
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
          )
        )}

        {feedTab === 'fuel' && (
          <div className="space-y-3 py-1">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="surface-muted rounded-xl py-2.5 px-1">
                <div className="text-[10px] text-muted">Avg Mileage</div>
                <div className="text-sm font-bold tabular mt-0.5" style={{ color: 'var(--ok)' }}>
                  {vm.fuelAllTime.avgMileage > 0 ? `${vm.fuelAllTime.avgMileage}` : '—'}
                </div>
              </div>
              <div className="surface-muted rounded-xl py-2.5 px-1">
                <div className="text-[10px] text-muted">Last Fill</div>
                <div className="text-sm font-bold tabular mt-0.5">
                  {vm.fuelAllTime.latestMileage !== undefined ? `${vm.fuelAllTime.latestMileage}` : '—'}
                </div>
              </div>
              <div className="surface-muted rounded-xl py-2.5 px-1">
                <div className="text-[10px] text-muted">Cost/km</div>
                <div className="text-sm font-bold tabular mt-0.5">
                  {vm.fuelAllTime.avgCostPerKm > 0 ? `₹${vm.fuelAllTime.avgCostPerKm}` : '—'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fuel')}
              className="w-full surface-muted flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
            >
              <Fuel className="h-3.5 w-3.5 text-emerald-500" />
              Open Full Fuel &amp; Mileage
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
