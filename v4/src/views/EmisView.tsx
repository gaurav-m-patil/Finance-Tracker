import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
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
  onToggleInstallmentPaid: (
    emi: RecurringEmiView,
    month: string,
    isPaid: boolean,
    paymentTxId?: string
  ) => void;
  onPayAllDue: (emi: RecurringEmiView) => void;
  onEditEmi: (
    emiId: string,
    patch: { title: string; monthlyAmount: number; dueDay: number; startMonth: string }
  ) => void;
  onDeleteEmi: (emiId: string) => void;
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
  onEditEmi,
  onDeleteEmi,
  onCloseLoan,
  onReopenLoan,
}: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'due' | 'paid'>('all');
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAmt, setEditAmt] = useState('');
  const [editDay, setEditDay] = useState('5');
  const [editStart, setEditStart] = useState(currentMonth);
  const [confirmAction, setConfirmAction] = useState<'close' | 'delete' | null>(null);

  const selected = emis.find((e) => e.id === selectedId) ?? null;

  const filtered = emis.filter((e) => {
    if (filter === 'due') return e.unpaidCount > 0;
    if (filter === 'paid') return e.unpaidCount === 0;
    return true;
  });

  const dueCount = emis.filter((e) => e.unpaidCount > 0).length;
  const paidCount = emis.filter((e) => e.unpaidCount === 0).length;

  const openDetail = (emi: RecurringEmiView) => {
    setSelectedId(emi.id);
    setEditing(false);
    setConfirmAction(null);
    setEditTitle(emi.title);
    setEditAmt(String(emi.monthlyAmount));
    setEditDay(String(emi.dueDay));
    setEditStart(emi.startMonth);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const amt = parseFloat(editAmt);
    const day = Math.min(31, Math.max(1, parseInt(editDay, 10) || 5));
    if (!editTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onEditEmi(selected.id, {
      title: editTitle.trim(),
      monthlyAmount: amt,
      dueDay: day,
      startMonth: editStart || selected.startMonth,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">EMIs &amp; Loans</h1>
          <p className="text-[11px] text-muted tabular">
            {formatINR(monthlyEmiTotal)} due · {emiLoadRatioPct}% of {formatINR(latestInHand)}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddEmi}
          className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-white active:scale-95 transition"
          style={{ background: 'var(--accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add EMI
        </button>
      </div>

      {/* Compact Month Switcher + Filter Pills */}
      <div className="flex items-center gap-2">
        <div className="card inline-flex items-center px-1 py-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(currentMonth, -1))}
            className="p-1 rounded-lg"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1.5 text-xs font-semibold tabular">
            {formatMonthShort(currentMonth)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(currentMonth, 1))}
            className="p-1 rounded-lg"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="surface-muted flex-1 grid grid-cols-3 rounded-xl p-1 gap-0.5 text-[11px]">
          {(
            [
              ['all', `All (${emis.length})`],
              ['due', `Due (${dueCount})`],
              ['paid', `Paid (${paidCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="rounded-lg py-1 font-medium transition truncate"
              style={{
                background: filter === id ? 'var(--surface)' : 'transparent',
                color: filter === id ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact EMI Calendar Strip (Payday Due Dots) */}
      {emis.length > 0 && (
        <div className="card px-3 py-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Due Days · {formatMonthShort(currentMonth)}
            </span>
            <span className="text-[10px] text-muted tabular">
              {dueCount} pending · {paidCount} paid
            </span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {Array.from(
              new Map(
                [...emis]
                  .sort((a, b) => a.dueDay - b.dueDay)
                  .map((e) => {
                    const group = emis.filter((x) => x.dueDay === e.dueDay);
                    const hasCarry = group.some((x) => x.hasCarryOver);
                    const hasDue = group.some((x) => x.unpaidCount > 0);
                    return [e.dueDay, { dueDay: e.dueDay, count: group.length, hasCarry, hasDue }];
                  })
              ).values()
            ).map((d) => {
              const color = d.hasCarry
                ? 'var(--danger)'
                : d.hasDue
                ? 'var(--accent)'
                : 'var(--ok)';
              const bg = d.hasCarry
                ? 'var(--danger-soft)'
                : d.hasDue
                ? 'var(--accent-soft)'
                : 'var(--ok-soft)';
              return (
                <div
                  key={d.dueDay}
                  className="shrink-0 rounded-xl px-2.5 py-1.5 text-center tabular"
                  style={{ background: bg }}
                >
                  <div className="text-xs font-bold leading-tight" style={{ color }}>
                    {formatOrdinalDay(d.dueDay)}
                  </div>
                  <div className="text-[9px] text-muted">{d.count} EMI{d.count > 1 ? 's' : ''}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* High-Density 2-Column Compact Tile Grid (zero endless scrolling!) */}
      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <CalendarClock className="h-8 w-8 mx-auto mb-2 text-muted opacity-60" />
          <p className="text-sm font-medium">No EMIs here</p>
          <p className="text-xs text-muted mt-1">
            Add just name, amount &amp; due date — repeats monthly &amp; carries unpaid forward.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {filtered.map((emi) => {
            const allPaid = emi.unpaidCount === 0;
            const accent = allPaid
              ? 'var(--ok)'
              : emi.hasCarryOver
              ? 'var(--danger)'
              : 'var(--accent)';

            return (
              <button
                key={emi.id}
                type="button"
                onClick={() => openDetail(emi)}
                className="card p-3 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[96px]"
                style={{ borderLeftWidth: 3, borderLeftColor: accent }}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <span className="text-xs font-semibold leading-tight line-clamp-2">
                    {emi.title}
                  </span>
                  {emi.unpaidCount > 1 ? (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[9px] font-bold shrink-0 tabular"
                      style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                    >
                      {emi.unpaidCount}x
                    </span>
                  ) : allPaid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ok)' }} />
                  ) : null}
                </div>

                <div className="mt-2">
                  <div
                    className="text-base font-bold tabular leading-tight"
                    style={{ color: allPaid ? 'var(--ok)' : 'var(--text)' }}
                  >
                    {allPaid ? 'Paid' : formatINR(emi.totalDueAmount)}
                  </div>
                  <div className="text-[10px] text-muted tabular mt-0.5">
                    {formatOrdinalDay(emi.dueDay)} · {formatINR(emi.monthlyAmount)}/mo
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Closed Loans */}
      {closedEmis.length > 0 && (
        <section className="card p-3.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-2">
            Closed ({closedEmis.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {closedEmis.map((e) => (
              <div key={e.id} className="flex items-center justify-between py-2 gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{e.title}</div>
                  <div className="text-[10px] text-muted tabular">
                    {formatINR(e.monthlyAmount)}/mo · Closed{' '}
                    {e.closedMonth ? formatMonthShort(e.closedMonth) : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReopenLoan(e.id)}
                  className="surface-muted inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reopen
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tap-to-Open Detail Bottom Sheet (Pay / Edit / Delete / Close) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="card w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pt-3 pb-7 safe-bottom shadow-2xl">
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full opacity-30"
              style={{ background: 'var(--text-muted)' }}
            />
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold truncate">{selected.title}</h3>
                <p className="text-xs text-muted tabular">
                  Due {formatOrdinalDay(selected.dueDay)} · {formatINR(selected.monthlyAmount)}/mo
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
                  aria-label="Edit EMI"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-3">
                <div>
                  <label className="text-xs text-muted block mb-1">Loan Name</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm outline-none"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-muted block mb-1">Monthly Amount (₹)</label>
                    <input
                      type="number"
                      value={editAmt}
                      onChange={(e) => setEditAmt(e.target.value)}
                      className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm font-semibold tabular outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted block mb-1">Due Day</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={editDay}
                      onChange={(e) => setEditDay(e.target.value)}
                      className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm tabular outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Start Month</label>
                  <input
                    type="month"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm tabular outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="surface-muted flex-1 rounded-xl py-2.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl py-2.5 text-xs font-semibold text-white"
                    style={{ background: 'var(--accent)' }}
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                {selected.unpaidCount > 1 && (
                  <button
                    type="button"
                    onClick={() => onPayAllDue(selected)}
                    className="w-full rounded-xl py-2.5 text-xs font-semibold text-white active:scale-[0.98]"
                    style={{ background: 'var(--accent)' }}
                  >
                    Mark All {selected.unpaidCount} Paid ({formatINR(selected.totalDueAmount)})
                  </button>
                )}

                <div className="space-y-2">
                  {selected.installments.map((inst) => (
                    <div
                      key={inst.month}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5"
                      style={{ background: 'var(--surface-muted)' }}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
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
                        </div>
                        <div className="text-[11px] text-muted tabular">Due {inst.dueDateLabel}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tabular">{formatINR(inst.amount)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleInstallmentPaid(selected, inst.month, inst.isPaid, inst.paymentTxId)
                          }
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                          style={{
                            background: inst.isPaid ? 'var(--surface)' : 'var(--ok-soft)',
                            color: inst.isPaid ? 'var(--text-muted)' : 'var(--ok)',
                          }}
                        >
                          {inst.isPaid ? 'Undo' : 'Mark Paid'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="pt-3 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {confirmAction === null ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmAction('close')}
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--warn)' }}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Close Loan
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction('delete')}
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Loan
                      </button>
                    </>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[11px] text-muted">
                        {confirmAction === 'close'
                          ? `Stop recurring from ${formatMonthShort(addMonths(currentMonth, 1))}?`
                          : 'Delete this loan?'}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="surface-muted rounded-lg px-2.5 py-1 text-[11px] font-medium"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmAction === 'close') {
                              onCloseLoan(selected.id, currentMonth);
                            } else {
                              onDeleteEmi(selected.id);
                            }
                            setConfirmAction(null);
                            setSelectedId(null);
                          }}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                          style={{ background: 'var(--danger)' }}
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
