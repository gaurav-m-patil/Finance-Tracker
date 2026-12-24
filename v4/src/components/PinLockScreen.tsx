import { useState } from 'react';
import { Lock, Delete, ShieldCheck } from 'lucide-react';
import { verifyPin } from '../data/pinAuth';

interface Props {
  onUnlock: () => void;
}

export function PinLockScreen({ onUnlock }: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length >= 4) {
      setChecking(true);
      const ok = await verifyPin(next);
      setChecking(false);
      if (ok) {
        onUnlock();
      } else if (next.length === 6) {
        setError('Incorrect PIN. Try again.');
        setPin('');
      }
    }
  };

  const handleSubmit = async () => {
    if (pin.length < 4) return;
    setChecking(true);
    const ok = await verifyPin(pin);
    setChecking(false);
    if (ok) {
      onUnlock();
    } else {
      setError('Incorrect PIN. Try again.');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card w-full max-w-xs p-7 text-center shadow-lg">
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">FinCenter Locked</h1>
        <p className="mt-1 text-xs text-muted">Enter your local PIN to continue</p>

        <div className="my-6 flex items-center justify-center gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className="h-3 w-3 rounded-full transition-all"
              style={{
                background: i < pin.length ? 'var(--accent)' : 'var(--border)',
                opacity: i < 4 || i < pin.length ? 1 : 0.35,
              }}
            />
          ))}
        </div>

        {error && (
          <p className="mb-3 text-xs font-medium" style={{ color: 'var(--danger)' }}>
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="surface-muted h-12 rounded-xl text-base font-semibold tabular transition hover:opacity-80 active:scale-95"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin((p) => p.slice(0, -1));
              setError('');
            }}
            className="surface-muted flex h-12 items-center justify-center rounded-xl transition hover:opacity-80 active:scale-95"
            aria-label="Backspace"
          >
            <Delete className="h-4 w-4 text-muted" />
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="surface-muted h-12 rounded-xl text-base font-semibold tabular transition hover:opacity-80 active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex h-12 items-center justify-center rounded-xl text-white transition active:scale-95"
            style={{ background: 'var(--accent)' }}
            aria-label="Unlock"
          >
            <ShieldCheck className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
