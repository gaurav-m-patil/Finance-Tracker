import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  formatINR,
  formatMonthShort,
  simulateDebtPayoff,
} from '../domain/financeMath';
import type { SalaryRecord } from '../domain/types';
import type { UnifiedViewModel } from '../domain/selectors';

interface Props {
  vm: UnifiedViewModel;
  onAddSalary: () => void;
  onEditSalary: (record: SalaryRecord) => void;
  onDeleteSalary: (id: string) => void;
}

export function WealthView({ vm, onAddSalary, onEditSalary, onDeleteSalary }: Props) {
  const [subTab, setSubTab] = useState<'overview' | 'history'>('overview');
  const [historyQuery, setHistoryQuery] = useState('');
  const [extraMonthly, setExtraMonthly] = useState(10000);

  const basePay = Math.max(5000, Math.round(vm.safeToSpend > 0 ? vm.safeToSpend * 0.4 : 15000));
  const sim = simulateDebtPayoff(
    vm.totalBorrowedPending,
    basePay,
    extraMonthly,
    vm.currentMonth
  );

  const recentSeries = vm.salary.series.slice(-24).map((pt) => ({
    month: formatMonthShort(pt.isoMonth),
    inHand: pt.inHand,
    pfCorpus: pt.pfCorpus,
  }));

  const filteredHistory = vm.allSalaryRecords.filter((s) => {
    if (!historyQuery.trim()) return true;
    const q = historyQuery.trim().toLowerCase();
    return (
      s.monthYear.toLowerCase().includes(q) ||
      s.isoMonth.toLowerCase().includes(q) ||
      (s.bankName ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Wealth &amp; Salary</h1>
          <p className="text-[11px] text-muted">{vm.salary.monthCount} months tracked</p>
        </div>
        <button
          type="button"
          onClick={onAddSalary}
          className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-white active:scale-95 transition"
          style={{ background: 'var(--accent)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Salary
        </button>
      </div>

      {/* Sub-tab switcher */}
      <div className="surface-muted grid grid-cols-2 rounded-xl p-1 gap-1 text-xs">
        <button
          type="button"
          onClick={() => setSubTab('overview')}
          className="rounded-lg py-1.5 font-semibold transition"
          style={{
            background: subTab === 'overview' ? 'var(--surface)' : 'transparent',
            color: subTab === 'overview' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          Insights
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className="rounded-lg py-1.5 font-semibold transition"
          style={{
            background: subTab === 'history' ? 'var(--surface)' : 'transparent',
            color: subTab === 'history' ? 'var(--text)' : 'var(--text-muted)',
          }}
        >
          History ({vm.allSalaryRecords.length})
        </button>
      </div>

      {subTab === 'overview' ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="card p-3.5">
              <div className="text-[10px] text-muted">EPF Corpus</div>
              <div className="mt-0.5 text-lg font-bold tabular" style={{ color: 'var(--ok)' }}>
                {formatINR(vm.salary.totalPFCorpus)}
              </div>
              <div className="text-[10px] text-muted tabular">
                +{formatINR(vm.salary.totalInterestEarned)} int.
              </div>
            </div>
            <div className="card p-3.5">
              <div className="text-[10px] text-muted">Lifetime In-Hand</div>
              <div className="mt-0.5 text-lg font-bold tabular">
                {formatINR(vm.salary.totalInHand)}
              </div>
              <div className="text-[10px] text-muted">
                Latest: {formatINR(vm.salary.latestInHand)}
              </div>
            </div>
            <div className="card p-3.5">
              <div className="text-[10px] text-muted">EPS Pension</div>
              <div className="mt-0.5 text-lg font-bold tabular">
                {formatINR(vm.salary.totalPensionEPS)}
              </div>
              <div className="text-[10px] text-muted">₹1,250/mo cap</div>
            </div>
            <div className="card p-3.5">
              <div className="text-[10px] text-muted">Gratuity</div>
              <div className="mt-0.5 text-lg font-bold tabular">
                {formatINR(vm.salary.latestGratuity)}
              </div>
              <div className="text-[10px] text-muted tabular">
                Tax: {formatINR(vm.salary.totalTax)}
              </div>
            </div>
          </div>

          {vm.totalBorrowedPending > 0 && (
            <section className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Payoff Simulator</h2>
                  <p className="text-[11px] text-muted">
                    Extra boost toward {formatINR(vm.totalBorrowedPending)} owed
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-muted">Debt-Free</div>
                  <div className="text-sm font-bold tabular" style={{ color: 'var(--accent)' }}>
                    {formatMonthShort(sim.projectedFreeMonth)}
                  </div>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={50000}
                step={2500}
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(parseInt(e.target.value, 10))}
                className="w-full accent-indigo-500 mt-3"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-muted tabular">
                <span>+{formatINR(extraMonthly)}/mo boost</span>
                <span style={{ color: 'var(--ok)' }}>{sim.monthsSaved} mo saved</span>
              </div>
            </section>
          )}

          {recentSeries.length > 1 && (
            <section className="card p-4">
              <h2 className="text-sm font-semibold mb-3">EPF Corpus Growth (24m)</h2>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recentSeries}>
                    <defs>
                      <linearGradient id="pfGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      stroke="#94a3b8"
                      width={34}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value: number) => formatINR(value)}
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
                      dataKey="pfCorpus"
                      name="EPF Corpus"
                      stroke="#6366f1"
                      strokeWidth={2}
                      fill="url(#pfGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {recentSeries.length > 1 && (
            <section className="card p-4">
              <h2 className="text-sm font-semibold mb-3">Take-Home Salary (24m)</h2>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recentSeries}>
                    <defs>
                      <linearGradient id="salGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      stroke="#94a3b8"
                      width={34}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value: number) => formatINR(value)}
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
                      dataKey="inHand"
                      name="In-Hand"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#salGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Search month (e.g., 2026, NOV)..."
              className="surface-muted w-full rounded-xl pl-8.5 pr-3 py-2 text-xs outline-none"
            />
          </div>

          <div className="card divide-y" style={{ borderColor: 'var(--border)' }}>
            {filteredHistory.map((s) => {
              const inHand = s.totalEarnings - s.totalDeductions;
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold tabular">
                      {formatMonthShort(s.isoMonth)}
                    </div>
                    <div className="text-[10px] text-muted tabular">
                      Earn {formatINR(s.totalEarnings)} · PF {formatINR(s.employeePF)} · Tax {formatINR(s.taxDeduction)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold tabular" style={{ color: 'var(--ok)' }}>
                      {formatINR(inHand)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditSalary(s)}
                      className="text-muted hover:opacity-80"
                      aria-label="Edit salary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSalary(s.id)}
                      className="text-muted hover:text-red-500"
                      aria-label="Delete salary"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
