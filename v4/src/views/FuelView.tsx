import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Fuel, Plus, ArrowRight, TrendingUp, TrendingDown, Trash2, Pencil } from 'lucide-react';
import {
  formatINR,
  formatMonthShort,
  getLocalTodayIso,
  type FuelInsights,
} from '../domain/financeMath';

interface Props {
  fuel: FuelInsights;
  onAddFuel: () => void;
  onEditFuel: (
    fuelId: string,
    patch: { date: string; odo: number; fTrip: number; amount: number; rate: number }
  ) => void;
  onDeleteFuel: (fuelId: string) => void;
}

export function FuelView({ fuel, onAddFuel, onEditFuel, onDeleteFuel }: Props) {
  const [viewMode, setViewMode] = useState<'refuels' | 'monthly'>('refuels');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editOdo, setEditOdo] = useState('');
  const [editFTrip, setEditFTrip] = useState('');
  const [editAmt, setEditAmt] = useState('');
  const [editRate, setEditRate] = useState('');

  const chartData = fuel.segments
    .filter((s) => s.mileage !== undefined && !s.isOutlier)
    .map((s) => ({
      label: s.dateLabel.length > 6 ? s.dateLabel.slice(0, 6) : s.dateLabel,
      mileage: s.mileage ?? 0,
      odo: s.odo,
    }));

  const segmentsNewestFirst = [...fuel.segments].reverse();

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Vehicle Analytics
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Fuel &amp; Mileage</h1>
        </div>
        <button
          type="button"
          onClick={onAddFuel}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition active:scale-95"
          style={{ background: 'var(--ok)' }}
        >
          <Plus className="h-4 w-4" />
          Log Refuel
        </button>
      </div>

      {/* Hero Mileage Card */}
      <section
        className="rounded-3xl p-5 text-white shadow-lg"
        style={{
          background: 'linear-gradient(135deg, #065f46 0%, #059669 60%, #10b981 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-white/80 flex items-center gap-1.5">
            <Fuel className="h-3.5 w-3.5" />
            Overall Average Mileage
          </span>
          {fuel.latestMileage !== undefined && (
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold tabular">
              Last: {fuel.latestMileage} km/l
            </span>
          )}
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-4xl font-bold tracking-tight tabular">
            {fuel.avgMileage > 0 ? fuel.avgMileage : '—'}
          </span>
          <span className="text-sm font-medium text-white/80">km/l</span>
        </div>
        <p className="mt-1 text-xs text-white/75 tabular">
          {fuel.avgCostPerKm > 0
            ? `Running cost ₹${fuel.avgCostPerKm}/km · ${fuel.totalDistance.toLocaleString('en-IN')} km tracked`
            : 'Log at least 2 refuels to compute tank-to-tank mileage'}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5">
          <div>
            <div className="text-[10px] text-white/70">Total Spend</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {formatINR(fuel.totalFuelSpend)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-white/70">Best Fill</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {fuel.bestMileage > 0 ? `${fuel.bestMileage} km/l` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-white/70">Lowest Fill</div>
            <div className="text-sm font-semibold tabular mt-0.5">
              {fuel.worstMileage > 0 ? `${fuel.worstMileage} km/l` : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Mileage Trend Chart */}
      {chartData.length >= 2 && (
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Mileage Trend</h2>
              <p className="text-[11px] text-muted">km/l between consecutive refuels</p>
            </div>
            <span className="text-[11px] font-semibold tabular" style={{ color: 'var(--ok)' }}>
              Avg {fuel.avgMileage}
            </span>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="milGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" width={30} />
                <ReferenceLine
                  y={fuel.avgMileage}
                  stroke="#6366f1"
                  strokeDasharray="4 4"
                />
                <Tooltip
                  formatter={(value: number) => [`${value} km/l`, 'Mileage']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="mileage"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#milGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Smart View Switcher */}
      <div className="surface-muted grid grid-cols-2 gap-1 rounded-xl p-1">
        <button
          type="button"
          onClick={() => setViewMode('refuels')}
          className="rounded-lg py-2 text-xs font-semibold transition"
          style={{
            background: viewMode === 'refuels' ? 'var(--surface)' : 'transparent',
            color: viewMode === 'refuels' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Between Refuels ({fuel.segments.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('monthly')}
          className="rounded-lg py-2 text-xs font-semibold transition"
          style={{
            background: viewMode === 'monthly' ? 'var(--surface)' : 'transparent',
            color: viewMode === 'monthly' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Month-Wise ({fuel.monthlySummaries.length})
        </button>
      </div>

      {/* Between Refuels Cards */}
      {viewMode === 'refuels' ? (
        segmentsNewestFirst.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">
            No refuel logs yet. Tap &quot;Log Refuel&quot; to start tracking mileage.
          </div>
        ) : (
          <div className="space-y-2.5">
            {segmentsNewestFirst.map((seg) => {
              const aboveAvg =
                seg.mileage !== undefined &&
                fuel.avgMileage > 0 &&
                seg.mileage >= fuel.avgMileage;
              const isEditing = editingId === seg.id;
              return (
                <div key={seg.id} className="card p-4">
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-muted block mb-0.5">Date</label>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="surface-muted w-full rounded-lg px-2.5 py-1.5 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted block mb-0.5">Odometer (km)</label>
                          <input
                            type="number"
                            value={editOdo}
                            onChange={(e) => setEditOdo(e.target.value)}
                            className="surface-muted w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular outline-none"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-muted block mb-0.5">Amount (₹)</label>
                          <input
                            type="number"
                            value={editAmt}
                            onChange={(e) => setEditAmt(e.target.value)}
                            className="surface-muted w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted block mb-0.5">Rate/L</label>
                          <input
                            type="number"
                            step="0.1"
                            value={editRate}
                            onChange={(e) => setEditRate(e.target.value)}
                            className="surface-muted w-full rounded-lg px-2.5 py-1.5 text-xs tabular outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted block mb-0.5">F-Trip</label>
                          <input
                            type="number"
                            step="0.1"
                            value={editFTrip}
                            onChange={(e) => setEditFTrip(e.target.value)}
                            className="surface-muted w-full rounded-lg px-2.5 py-1.5 text-xs tabular outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="surface-muted rounded-lg px-3 py-1.5 text-xs font-medium"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const odo = parseFloat(editOdo);
                            const amt = parseFloat(editAmt);
                            const rate = parseFloat(editRate);
                            const fTrip = parseFloat(editFTrip) || 0;
                            if (
                              Number.isFinite(odo) && odo > 0 &&
                              Number.isFinite(amt) && amt > 0 &&
                              Number.isFinite(rate) && rate > 0
                            ) {
                              onEditFuel(seg.id, {
                                date: editDate || getLocalTodayIso(),
                                odo,
                                fTrip,
                                amount: amt,
                                rate,
                              });
                              setEditingId(null);
                            }
                          }}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                          style={{ background: 'var(--ok)' }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold tabular">
                        {seg.prevOdo !== undefined ? (
                          <>
                            <span className="text-muted font-medium">
                              {seg.prevOdo.toLocaleString('en-IN')}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-muted" />
                            <span>{seg.odo.toLocaleString('en-IN')} km</span>
                          </>
                        ) : (
                          <span>Start: {seg.odo.toLocaleString('en-IN')} km</span>
                        )}
                      </div>
                      <p className="text-xs text-muted mt-0.5 tabular">
                        {seg.dateLabel} · {seg.liters} L @ ₹{seg.rate}/L · {formatINR(seg.amount)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {seg.mileage !== undefined ? (
                        <>
                          <div className="text-lg font-bold tabular">
                            {seg.mileage}{' '}
                            <span className="text-[11px] font-medium text-muted">km/l</span>
                          </div>
                          <div
                            className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold mt-0.5"
                            style={{
                              background: seg.isOutlier
                                ? 'var(--warn-soft)'
                                : aboveAvg
                                ? 'var(--ok-soft)'
                                : 'var(--danger-soft)',
                              color: seg.isOutlier
                                ? 'var(--warn)'
                                : aboveAvg
                                ? 'var(--ok)'
                                : 'var(--danger)',
                            }}
                          >
                            {seg.isOutlier ? (
                              'Outlier'
                            ) : aboveAvg ? (
                              <>
                                <TrendingUp className="h-2.5 w-2.5" /> Above avg
                              </>
                            ) : (
                              <>
                                <TrendingDown className="h-2.5 w-2.5" /> Below avg
                              </>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="surface-muted rounded-full px-2 py-0.5 text-[10px] font-medium text-muted">
                          Baseline
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] text-muted tabular"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span>
                      {seg.distance !== undefined
                        ? `+${seg.distance} km · ₹${seg.costPerKm}/km`
                        : 'Initial baseline reading'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(seg.id);
                          setEditDate(seg.isoDate || getLocalTodayIso());
                          setEditOdo(String(seg.odo));
                          setEditFTrip(String(seg.fTrip));
                          setEditAmt(String(seg.amount));
                          setEditRate(String(seg.rate));
                        }}
                        className="inline-flex items-center gap-1 text-muted hover:opacity-80 transition"
                        aria-label="Edit fuel log"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFuel(seg.id)}
                        className="inline-flex items-center gap-1 text-muted hover:text-red-500 transition"
                        aria-label="Delete fuel log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : fuel.monthlySummaries.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          No monthly fuel data yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {fuel.monthlySummaries.map((m) => (
            <div key={m.isoMonth} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">{formatMonthShort(m.isoMonth)}</h3>
                  <p className="text-xs text-muted mt-0.5 tabular">
                    {m.fillCount} {m.fillCount === 1 ? 'refuel' : 'refuels'} · {m.totalLiters} L ·{' '}
                    {m.totalDistance > 0 ? `${m.totalDistance} km` : 'baseline only'}
                  </p>
                </div>
                <div className="text-right tabular">
                  <div className="text-lg font-bold" style={{ color: 'var(--ok)' }}>
                    {m.avgMileage > 0 ? `${m.avgMileage} km/l` : '—'}
                  </div>
                  <div className="text-xs text-muted">
                    {formatINR(m.totalSpend)}
                    {m.avgCostPerKm > 0 ? ` · ₹${m.avgCostPerKm}/km` : ''}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
