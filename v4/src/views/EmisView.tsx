import { CalendarClock, Plus } from 'lucide-react';
import { formatINR, formatMonthShort, formatOrdinalDay, type EmiCardModel } from '../domain/financeMath';

interface Props {
  emis: EmiCardModel[];
  monthlyEmiTotal: number;
  emiLoadRatioPct: number;
  latestInHand: number;
  onAddEmi: () => void;
}

export function EmisView({
  emis,
  monthlyEmiTotal,
  emiLoadRatioPct,
  latestInHand,
  onAddEmi,
}: Props) {
  const activeEmis = emis.filter((e) => e.status === 'active');
  const closedEmis = emis.filter((e) => e.status === 'closed');
  const totalRemainingPrincipal = activeEmis.reduce(
    (sum, e) => sum + (e.remainingAmount ?? 0),
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Structured Recurring Engine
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

      {/* EMI Load Summary */}
      <div className="card p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs text-muted">Active Monthly Commitment</div>
            <div className="text-2xl font-bold tabular mt-0.5">
              {formatINR(monthlyEmiTotal)}
              <span className="text-xs font-normal text-muted ml-1">/ mo</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">Known Remaining</div>
            <div className="text-base font-semibold tabular">
              {totalRemainingPrincipal > 0 ? formatINR(totalRemainingPrincipal) : '—'}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">EMI Load vs Take-Home ({formatINR(latestInHand)})</span>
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
          <p className="mt-2 text-[11px] text-muted">
            Healthy target is under 30%. EMIs are no longer stored as fragile regex text — each loan tracks tenure cleanly.
          </p>
        </div>
      </div>

      {/* Active EMI Cards */}
      {activeEmis.length === 0 ? (
        <div className="card p-10 text-center">
          <CalendarClock className="h-9 w-9 mx-auto mb-2.5 text-muted opacity-60" />
          <p className="text-sm font-medium">No active EMIs logged</p>
          <p className="text-xs text-muted mt-1">
            Tap &quot;Add EMI&quot; to track due day, installment progress, and exact payoff month.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeEmis.map((emi) => (
            <div key={emi.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{emi.title}</h3>
                  <p className="text-xs text-muted mt-0.5">
                    Due {formatOrdinalDay(emi.dueDay)} of month ·{' '}
                    {emi.endMonth ? `Ends ${formatMonthShort(emi.endMonth)}` : 'Ongoing'}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold tabular">{formatINR(emi.monthlyAmount)}</div>
                  <div className="text-[10px] text-muted">{emi.status === 'active' ? 'Active' : 'Paid'}</div>
                </div>
              </div>

              {emi.totalInstallments ? (
                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-muted mb-1 tabular">
                    <span>
                      {emi.paidInstallments} / {emi.totalInstallments} paid
                    </span>
                    <span>{emi.remainingInstallments} left</span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full overflow-hidden"
                    style={{ background: 'var(--surface-muted)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${emi.progressPct}%`, background: 'var(--accent)' }}
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-muted">
                  Recurring EMI (no fixed end tenure set).
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {closedEmis.length > 0 && (
        <section className="card p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Completed ({closedEmis.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {closedEmis.map((e) => (
              <div key={e.id} className="flex justify-between py-2 text-xs text-muted">
                <span>{e.title}</span>
                <span className="tabular">{formatINR(e.monthlyAmount)}/mo</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
