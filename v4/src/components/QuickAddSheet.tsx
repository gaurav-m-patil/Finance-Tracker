import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { QuickExpenseSchema, QuickFuelSchema, QuickObligationSchema } from '../domain/types';

export type QuickAddMode = 'expense' | 'emi' | 'debt' | 'fuel';

interface Props {
  open: boolean;
  initialMode?: QuickAddMode;
  currentMonth: string;
  onClose: () => void;
  onAddExpense: (payload: {
    title: string;
    amount: number;
    category: 'Home' | 'Misc';
    date: string;
    isDone: boolean;
  }) => void;
  onAddObligation: (payload: {
    kind: 'emi' | 'borrowed' | 'lent';
    title: string;
    amount: number;
    dueDay: number;
    totalInstallments?: number;
    paidInstallments?: number;
    startMonth: string;
    note?: string;
  }) => void;
  onAddFuel: (payload: {
    date: string;
    odo: number;
    fTrip: number;
    amount: number;
    rate: number;
  }) => void;
}

export function QuickAddSheet({
  open,
  initialMode = 'expense',
  currentMonth,
  onClose,
  onAddExpense,
  onAddObligation,
  onAddFuel,
}: Props) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<QuickAddMode>(initialMode);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'Home' | 'Misc'>('Home');
  const [debtKind, setDebtKind] = useState<'borrowed' | 'lent'>('borrowed');
  const [date, setDate] = useState(todayIso);
  const [dueDay, setDueDay] = useState('5');
  const [totalMonths, setTotalMonths] = useState('');
  const [paidMonths, setPaidMonths] = useState('0');
  const [odo, setOdo] = useState('');
  const [fTrip, setFTrip] = useState('0');
  const [rate, setRate] = useState('106');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const reset = () => {
    setTitle('');
    setAmount('');
    setError('');
    setTotalMonths('');
    setPaidMonths('0');
    setOdo('');
    setFTrip('0');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'expense') {
      const parsed = QuickExpenseSchema.safeParse({
        title,
        amount: parseFloat(amount),
        category,
        date,
        isDone: true,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Invalid expense');
        return;
      }
      onAddExpense(parsed.data);
      reset();
      onClose();
      return;
    }

    if (mode === 'emi' || mode === 'debt') {
      const parsed = QuickObligationSchema.safeParse({
        kind: mode === 'emi' ? 'emi' : debtKind,
        title,
        amount: parseFloat(amount),
        dueDay: parseInt(dueDay, 10) || 5,
        totalInstallments: totalMonths ? parseInt(totalMonths, 10) : undefined,
        paidInstallments: paidMonths ? parseInt(paidMonths, 10) : 0,
        startMonth: currentMonth,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Invalid entry');
        return;
      }
      onAddObligation(parsed.data);
      reset();
      onClose();
      return;
    }

    if (mode === 'fuel') {
      const parsed = QuickFuelSchema.safeParse({
        date,
        odo: parseFloat(odo),
        fTrip: parseFloat(fTrip) || 0,
        amount: parseFloat(amount),
        rate: parseFloat(rate),
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Invalid fuel entry');
        return;
      }
      onAddFuel(parsed.data);
      reset();
      onClose();
    }
  };

  const tabs: Array<{ id: QuickAddMode; label: string }> = [
    { id: 'expense', label: 'Expense' },
    { id: 'debt', label: 'Debt / Person' },
    { id: 'emi', label: 'EMI' },
    { id: 'fuel', label: 'Fuel' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]">
      <div className="card w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pt-3 pb-7 safe-bottom shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full opacity-30" style={{ background: 'var(--text-muted)' }} />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold">Quick Add</h3>
          <button
            type="button"
            onClick={onClose}
            className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="surface-muted mb-4 grid grid-cols-4 gap-1 rounded-xl p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                setError('');
              }}
              className="rounded-lg py-1.5 text-xs font-medium transition"
              style={{
                background: mode === t.id ? 'var(--surface)' : 'transparent',
                color: mode === t.id ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode !== 'fuel' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {mode === 'debt' ? 'Person Name' : mode === 'emi' ? 'Loan / Bank Name' : 'Description'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === 'debt'
                    ? 'e.g., Vivek S'
                    : mode === 'emi'
                    ? 'e.g., Moneyview Rutika'
                    : 'e.g., Groceries, Home Cash'
                }
                className="surface-muted w-full rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                autoFocus
              />
            </div>
          )}

          {mode === 'expense' && (
            <div className="grid grid-cols-2 gap-2">
              {(['Home', 'Misc'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className="rounded-xl py-2 text-xs font-semibold transition"
                  style={{
                    background: category === c ? 'var(--accent-soft)' : 'var(--surface-muted)',
                    color: category === c ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {mode === 'debt' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDebtKind('borrowed')}
                className="rounded-xl py-2 text-xs font-semibold transition"
                style={{
                  background: debtKind === 'borrowed' ? 'var(--danger-soft)' : 'var(--surface-muted)',
                  color: debtKind === 'borrowed' ? 'var(--danger)' : 'var(--text-muted)',
                }}
              >
                I Borrowed (Owe)
              </button>
              <button
                type="button"
                onClick={() => setDebtKind('lent')}
                className="rounded-xl py-2 text-xs font-semibold transition"
                style={{
                  background: debtKind === 'lent' ? 'var(--ok-soft)' : 'var(--surface-muted)',
                  color: debtKind === 'lent' ? 'var(--ok)' : 'var(--text-muted)',
                }}
              >
                I Lent (Receivable)
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {mode === 'emi' ? 'Monthly EMI (₹)' : 'Amount (₹)'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="surface-muted w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold tabular outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {mode === 'emi' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Due Day</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="surface-muted w-full rounded-xl px-3.5 py-2.5 text-sm tabular outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="surface-muted w-full rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
          </div>

          {mode === 'emi' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Total Months (opt)
                </label>
                <input
                  type="number"
                  min={1}
                  max={360}
                  value={totalMonths}
                  onChange={(e) => setTotalMonths(e.target.value)}
                  placeholder="e.g., 12"
                  className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm tabular outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Already Paid</label>
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={paidMonths}
                  onChange={(e) => setPaidMonths(e.target.value)}
                  className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm tabular outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {mode === 'fuel' && (
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Odometer</label>
                <input
                  type="number"
                  value={odo}
                  onChange={(e) => setOdo(e.target.value)}
                  placeholder="7120"
                  className="surface-muted w-full rounded-xl px-3 py-2 text-sm tabular outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">F-Trip</label>
                <input
                  type="number"
                  step="0.1"
                  value={fTrip}
                  onChange={(e) => setFTrip(e.target.value)}
                  className="surface-muted w-full rounded-xl px-3 py-2 text-sm tabular outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Rate/L</label>
                <input
                  type="number"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  className="surface-muted w-full rounded-xl px-3 py-2 text-sm tabular outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
            style={{ background: 'var(--accent)' }}
          >
            Save to v4 Shadow Ledger
          </button>
        </form>
      </div>
    </div>
  );
}
