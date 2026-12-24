import { useState } from 'react';
import { ChevronLeft, ChevronRight, Fuel, Search, Trash2 } from 'lucide-react';
import { addMonths, formatINR, formatMonthShort } from '../domain/financeMath';
import type { UnifiedViewModel } from '../domain/selectors';

interface Props {
  vm: UnifiedViewModel;
  onChangeMonth: (nextIsoMonth: string) => void;
  onDeleteExpense: (txId: string) => void;
  onAddFuel: () => void;
}

export function CashFlowView({ vm, onChangeMonth, onDeleteExpense, onAddFuel }: Props) {
  const [subTab, setSubTab] = useState<'expenses' | 'fuel'>('expenses');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'Home' | 'Misc'>('all');

  const filteredExpenses = vm.monthlyExpenses.filter((e) => {
    if (catFilter !== 'all' && e.category !== catFilter) return false;
    if (query.trim() && !e.title.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  const homeTotal = vm.monthlyExpenses
    .filter((e) => e.category === 'Home')
    .reduce((s, e) => s + e.amount, 0);
  const miscTotal = vm.monthlyExpenses
    .filter((e) => e.category === 'Misc')
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Expenses &amp; Vehicle
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Cash Flow</h1>
        </div>
        <div className="card inline-flex items-center gap-1 px-1.5 py-1">
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(vm.currentMonth, -1))}
            className="p-1 rounded-lg hover:opacity-70"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 text-xs font-semibold tabular">
            {formatMonthShort(vm.currentMonth)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(addMonths(vm.currentMonth, 1))}
            className="p-1 rounded-lg hover:opacity-70"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="surface-muted inline-flex rounded-xl p-1 gap-1">
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className="rounded-lg px-4 py-1.5 text-xs font-semibold transition"
          style={{
            background: subTab === 'expenses' ? 'var(--surface)' : 'transparent',
            color: subTab === 'expenses' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Daily Spend ({vm.monthlyExpenses.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('fuel')}
          className="rounded-lg px-4 py-1.5 text-xs font-semibold transition"
          style={{
            background: subTab === 'fuel' ? 'var(--surface)' : 'transparent',
            color: subTab === 'fuel' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Fuel &amp; Mileage
        </button>
      </div>

      {subTab === 'expenses' ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="card p-4">
              <div className="text-[11px] text-muted">Home</div>
              <div className="mt-1 text-lg font-bold tabular">{formatINR(homeTotal)}</div>
            </div>
            <div className="card p-4">
              <div className="text-[11px] text-muted">Misc</div>
              <div className="mt-1 text-lg font-bold tabular">{formatINR(miscTotal)}</div>
            </div>
            <div className="card p-4">
              <div className="text-[11px] text-muted">Fuel</div>
              <div className="mt-1 text-lg font-bold tabular">
                {formatINR(vm.fuelCurrentMonth.totalFuelSpend)}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search expenses..."
                className="surface-muted w-full rounded-xl pl-9 pr-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="surface-muted inline-flex rounded-xl p-1 gap-1 self-start">
              {(['all', 'Home', 'Misc'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium capitalize"
                  style={{
                    background: catFilter === c ? 'var(--surface)' : 'transparent',
                    color: catFilter === c ? 'var(--text)' : 'var(--text-muted)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="card divide-y" style={{ borderColor: 'var(--border)' }}>
            {filteredExpenses.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted">
                No expenses recorded for {formatMonthShort(vm.currentMonth)}.
              </div>
            ) : (
              filteredExpenses.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{e.title}</div>
                    <div className="text-xs text-muted">
                      {e.category} · {e.date} · {e.origin === 'v4' ? 'v4' : 'legacy'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-semibold tabular">{formatINR(e.amount)}</span>
                    {e.origin === 'v4' && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(e.id)}
                        className="text-muted hover:text-red-500 transition"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <div className="text-[11px] text-muted">Avg Mileage</div>
              <div className="mt-1 text-xl font-bold tabular">
                {vm.fuelAllTime.avgMileage > 0 ? `${vm.fuelAllTime.avgMileage} km/l` : '—'}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-[11px] text-muted">Cost / km</div>
              <div className="mt-1 text-xl font-bold tabular">
                {vm.fuelAllTime.avgCostPerKm > 0 ? `₹${vm.fuelAllTime.avgCostPerKm}` : '—'}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-[11px] text-muted">Distance Tracked</div>
              <div className="mt-1 text-xl font-bold tabular">{vm.fuelAllTime.totalDistance} km</div>
            </div>
            <div className="card p-4">
              <div className="text-[11px] text-muted">Lifetime Spend</div>
              <div className="mt-1 text-xl font-bold tabular">
                {formatINR(vm.fuelAllTime.totalFuelSpend)}
              </div>
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Fuel className="h-4 w-4 text-indigo-500" />
                Refuel History
              </h2>
              <button
                type="button"
                onClick={onAddFuel}
                className="text-xs font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                + Log Refuel
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {vm.fuelAllTime.segments.map((seg) => (
                <div key={seg.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-medium">
                      Odo {seg.odo.toLocaleString('en-IN')} km
                      {seg.isOutlier && (
                        <span
                          className="ml-2 rounded-full px-1.5 py-0.5 text-[10px]"
                          style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}
                        >
                          outlier
                        </span>
                      )}
                    </div>
                    <div className="text-muted">
                      {seg.dateLabel} · {seg.liters} L @ ₹{seg.rate}
                    </div>
                  </div>
                  <div className="text-right tabular">
                    <div className="font-semibold">{formatINR(seg.amount)}</div>
                    <div className="text-muted">
                      {seg.mileage ? `${seg.mileage} km/l` : 'baseline'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
