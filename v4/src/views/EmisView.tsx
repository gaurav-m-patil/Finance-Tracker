import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  addMonths,
  formatINR,
  formatMonthShort,
  formatOrdinalDay,
  type RecurringEmiView,
} from '../domain/financeMath';

interface Props {
  currentMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  emis: RecurringEmiView[];
  closedEmis: RecurringEmiView[];
  monthlyEmiTotal: number;
  emiLoadRatioPct: number;
  latestInHand: number;
  onAddEmi: () => void;
  onToggleInstallmentPaid: (emi: RecurringEmiView, month: string, isPaid: boolean, paymentTxId?: string) => void;
  onPayAllDue: (emi: RecurringEmiView) => void;
  onCloseLoan: (emiId: string, closedMonth: string) => void;
  onReopenLoan: (emiId: string) => void;
}

export function EmisView({
  currentMonth,
  onChangeMonth,
  emis,
  closedEmis,
  monthlyEmiTotal,
  emiLoadRatioPct,
  latestInHand,
  onAddEmi,
  onToggleInstallmentPaid,
  onPayAllDue,
  onCloseLoan,
  onReopenLoan,
}: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);

  const totalDueCount = emis.reduce((s, e) => s + e.unpaidCount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Recurring Monthly
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">EMIs &amp; Loans</h1>
        </div>
        <button
          type="button"
          onClick={onAddEmi}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition active:scale-95"
          style={{ background: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4" />
          Add EMI
        </button>
      </div>

      {/* Month Switcher — step forward/backward to watch unpaid EMIs carry over */}
      <div className="card flex items-center justify-between px-3 py-2">
        <button
          type="button"
          onClick={() => onChangeMonth(addMonths(currentMonth, -1))}
          className="surface-muted flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 transition"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-center">
          <div className="text-sm font-semibold tabular">{formatMonthShort(currentMonth)}</div>
          <div className="text-[10px] text-muted">
            {totalDueCount === 0
              ? 'All clear this month'
              : `${totalDueCount} ${totalDueCount === 1 ? 'installment' : 'installments'} due`}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChangeMonth(addMonths(currentMonth, 1))}
          className="surface-muted flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 transition"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* EMI Load Summary */}
      <div className="card p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs text-muted">Total Due in {formatMonthShort(currentMonth)}</div>
            <div className="text-2xl font-bold tabular mt-0.5">
              {formatINR(monthlyEmiTotal)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">Active Loans</div>
            <div className="text-base font-semibold tabular">{emis.length}</div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">Load vs Take-Home ({formatINR(latestInHand)})</span>
            <span
              className="font-semibold tabular"
              style={{
                color:
                  emiLoadRatioPct > 45
                    ? 'var(--danger)'
                    : emiLoadRatioPct > 30
                    ? 'var(--warn)'
                    : 'var(--ok)',
              }}
            >
              {emiLoadRatioPct}%
            </span>
          </div>
          <div
            className="h-2.5 w-full rounded-full overflow-hidden"
            style={{ background: 'var(--surface-muted)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, emiLoadRatioPct)}%`,
                background:
                  emiLoadRatioPct > 45
                    ? 'var(--danger)'
                    : emiLoadRatioPct > 30
                    ? 'var(--warn)'
                    : 'var(--ok)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Active EMI Cards */}
      {emis.length === 0 ? (
        <div className="card p-10 text-center">
          <CalendarClock className="h-9 w-9 mx-auto mb-2.5 text-muted opacity-60" />
          <p className="text-sm font-medium">No active EMIs for {formatMonthShort(currentMonth)}</p>
          <p className="text-xs text-muted mt-1">
            Add just the name, amount &amp; due date — it repeats monthly and automatically carries over if unpaid.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {emis.map((emi) => {
            const expanded = expandedId === emi.id;
            const confirmingClose = confirmCloseId === emi.id;
            const allPaid = emi.unpaidCount === 0;

            return (
              <div key={emi.id} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : emi.id)}
                  className="w-full p-4 text-left active:opacity-90 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-semibold truncate">{emi.title}</h3>
                        {emi.unpaidCount > 1 && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}
                          >
                            {emi.unpaidCount} EMIs due
                          </span>
                        )}
                        {allPaid && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                            style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}
                          >
                            Paid
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted mt-0.5 tabular">
                        Due {formatOrdinalDay(emi.dueDay)} · {formatINR(emi.monthlyAmount)}/mo
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className="text-lg font-bold tabular"
                        style={{
                          color: allPaid
                            ? 'var(--ok)'
                            : emi.hasCarryOver
                            ? 'var(--warn)'
                            : 'var(--text)',
                        }}
                      >
                        {allPaid ? '₹0' : formatINR(emi.totalDueAmount)}
                      </div>
                      <div className="text-[10px] text-muted inline-flex items-center gap-0.5 mt-0.5">
                        {expanded ? 'Hide details' : 'Tap to view'}
                        {expanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {expanded && (
                  <div
                    className="border-t px-4 py-3 space-y-2.5"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    {/* Quick Pay All when 2+ EMIs accumulated */}
                    {emi.unpaidCount > 1 && (
                      <button
                        type="button"
                        onClick={() => onPayAllDue(emi)}
                        className="w-full rounded-xl py-2.5 text-xs font-semibold text-white transition active:scale-[0.98]"
                        style={{ background: 'var(--accent)' }}
                      >
                        Mark All {emi.unpaidCount} Paid ({formatINR(emi.totalDueAmount)})
                      </button>
                    )}

                    {/* Month-by-month breakdown */}
                    <div className="space-y-2">
                      {emi.installments.map((inst) => (
                        <div
                          key={inst.month}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold tabular">
                                {formatMonthShort(inst.month)}
                              </span>
                              {inst.isCarryOver && (
                                <span
                                  className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                  style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                                >
                                  Carry-over
                                </span>
                              )}
                              {inst.isPaid && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold"
                                  style={{ color: 'var(--ok)' }}
                                >
                                  <CheckCircle2 className="h-3 w-3" /> Paid
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted tabular">
                              Due {inst.dueDateLabel}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold tabular">
                              {formatINR(inst.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleInstallmentPaid(
                                  emi,
                                  inst.month,
                                  inst.isPaid,
                                  inst.paymentTxId
                                )
                              }
                              className="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition active:scale-95"
                              style={{
                                background: inst.isPaid
                                  ? 'var(--surface-muted)'
                                  : 'var(--ok-soft)',
                                color: inst.isPaid ? 'var(--text-muted)' : 'var(--ok)',
                              }}
                            >
                              {inst.isPaid ? 'Undo' : 'Mark Paid'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Mark Loan Closed (stops recurring from next month onward) */}
                    <div
                      className="pt-2 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {!confirmingClose ? (
                        <button
                          type="button"
                          onClick={() => setConfirmCloseId(emi.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold"
                          style={{ color: 'var(--danger)' }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Mark as Loan Closed
                        </button>
                      ) : (
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-[11px] text-muted">
                            Stop from {formatMonthShort(addMonths(currentMonth, 1))}?
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmCloseId(null)}
                              className="rounded-lg px-2.5 py-1 text-[11px] font-medium"
                              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onCloseLoan(emi.id, currentMonth);
                                setConfirmCloseId(null);
                                setExpandedId(null);
                              }}
                              className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                              style={{ background: 'var(--danger)' }}
                            >
                              Close Loan
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Closed Loans */}
      {closedEmis.length > 0 && (
        <section className="card p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2.5">
            Closed Loans ({closedEmis.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {closedEmis.map((e) => (
              <div key={e.id} className="flex items-center justify-between py-2.5 gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{e.title}</div>
                  <div className="text-[11px] text-muted tabular">
                    {formatINR(e.monthlyAmount)}/mo · Closed{' '}
                    {e.closedMonth ? formatMonthShort(e.closedMonth) : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReopenLoan(e.id)}
                  className="surface-muted inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reopen
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
