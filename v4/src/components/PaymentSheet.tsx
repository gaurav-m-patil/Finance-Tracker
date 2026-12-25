import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatINR, getLocalTodayIso } from '../domain/financeMath';

interface Props {
  open: boolean;
  title: string;
  direction: 'repayment_out' | 'repayment_in';
  suggestedAmount: number;
  onClose: () => void;
  onConfirm: (amount: number, date: string, notes: string) => void;
}

export function PaymentSheet({
  open,
  title,
  direction,
  suggestedAmount,
  onClose,
  onConfirm,
}: Props) {
  const todayIso = getLocalTodayIso();
  const [amount, setAmount] = useState(suggestedAmount > 0 ? String(suggestedAmount) : '');
  const [date, setDate] = useState(todayIso);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(suggestedAmount > 0 ? String(suggestedAmount) : '');
      setDate(getLocalTodayIso());
      setNotes('');
      setError('');
    }
  }, [open, suggestedAmount, title]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError('Enter a valid amount greater than ₹0.');
      return;
    }
    onConfirm(n, date || todayIso, notes.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pt-3 pb-7 safe-bottom shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full opacity-30" style={{ background: 'var(--text-muted)' }} />
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold">
              {direction === 'repayment_out' ? 'Log Repayment' : 'Log Collection'}
            </h3>
            <p className="text-xs text-muted">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 rounded-xl px-3 py-2 text-xs text-muted surface-muted">
          Saved as a new payment entry — your previous history is always preserved.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Amount (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder={suggestedAmount > 0 ? String(suggestedAmount) : '0'}
              className="surface-muted w-full rounded-xl px-3.5 py-2.5 text-lg font-semibold tabular outline-none focus:ring-2 focus:ring-indigo-500"
              autoFocus
            />
            {suggestedAmount > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {[0.25, 0.5, 1].map((frac) => {
                  const val = Math.round(suggestedAmount * frac);
                  return (
                    <button
                      key={frac}
                      type="button"
                      onClick={() => setAmount(String(val))}
                      className="surface-muted rounded-lg px-2.5 py-1 text-xs font-medium tabular hover:opacity-80"
                    >
                      {frac === 1 ? `Full (${formatINR(val)})` : `${frac * 100}% (${formatINR(val)})`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Note (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="UPI ref, bank transfer, cash..."
              className="surface-muted w-full rounded-xl px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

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
            Save Payment Entry
          </button>
        </form>
      </div>
    </div>
  );
}
