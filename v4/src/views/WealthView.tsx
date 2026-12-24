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
import {
  formatINR,
  formatMonthShort,
  simulateDebtPayoff,
} from '../domain/financeMath';
import type { UnifiedViewModel } from '../domain/selectors';

interface Props {
  vm: UnifiedViewModel;
}

export function WealthView({ vm }: Props) {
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

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          Salary, Retirement &amp; Payoff Forecast
        </p>
        <h1 className="text-2xl font-bold tracking-tight mt-0.5">Wealth &amp; Insights</h1>
      </div>

      {/* KPI Grid (always 2x2 mobile-friendly) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="text-[11px] text-muted">EPF Corpus</div>
          <div className="mt-1 text-lg font-bold tabular" style={{ color: 'var(--ok)' }}>
            {formatINR(vm.salary.totalPFCorpus)}
          </div>
          <div className="text-[10px] text-muted mt-0.5 tabular">
            +{formatINR(vm.salary.totalInterestEarned)} interest
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] text-muted">Lifetime In-Hand</div>
          <div className="mt-1 text-lg font-bold tabular">
            {formatINR(vm.salary.totalInHand)}
          </div>
          <div className="text-[10px] text-muted mt-0.5">
            {vm.salary.monthCount} months tracked
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] text-muted">EPS Pension</div>
          <div className="mt-1 text-lg font-bold tabular">
            {formatINR(vm.salary.totalPensionEPS)}
          </div>
          <div className="text-[10px] text-muted mt-0.5">₹1,250/mo capped</div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] text-muted">Gratuity / Tax</div>
          <div className="mt-1 text-lg font-bold tabular">
            {formatINR(vm.salary.latestGratuity)}
          </div>
          <div className="text-[10px] text-muted mt-0.5 tabular">
            Tax: {formatINR(vm.salary.totalTax)}
          </div>
        </div>
      </div>

      {/* Debt-Free Payoff Simulator */}
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Debt-Free Payoff Simulator</h2>
            <p className="text-xs text-muted mt-0.5">
              See how extra monthly payments clear your {formatINR(vm.totalBorrowedPending)} pending borrowed balance
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">Projected Debt-Free</div>
            <div className="text-lg font-bold tabular" style={{ color: 'var(--accent)' }}>
              {vm.totalBorrowedPending > 0
                ? formatMonthShort(sim.projectedFreeMonth)
                : 'Debt Free!'}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">Extra monthly boost</span>
            <span className="font-semibold tabular">{formatINR(extraMonthly)} / mo</span>
          </div>
          <input
            type="range"
            min={0}
            max={50000}
            step={2500}
            value={extraMonthly}
            onChange={(e) => setExtraMonthly(parseInt(e.target.value, 10))}
            className="w-full accent-indigo-500"
          />
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted tabular">
            <span>
              Total monthly payment: <strong style={{ color: 'var(--text)' }}>{formatINR(sim.monthlyPaymentPool)}</strong>
            </span>
            <span>
              Months saved:{' '}
              <strong style={{ color: 'var(--ok)' }}>{sim.monthsSaved} mo</strong>
            </span>
          </div>
        </div>
      </section>

      {/* EPF Growth Chart */}
      {recentSeries.length > 1 && (
        <section className="card p-5">
          <h2 className="text-sm font-semibold mb-1">EPF Corpus Growth (Last 24 Months)</h2>
          <p className="text-xs text-muted mb-4">
            Employee + Employer share with March FY annual compounding
          </p>
          <div className="h-56 w-full">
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

      {/* Take-Home Salary Trend */}
      {recentSeries.length > 1 && (
        <section className="card p-5">
          <h2 className="text-sm font-semibold mb-1">Monthly Take-Home Salary</h2>
          <p className="text-xs text-muted mb-4">Recent 24-month trajectory</p>
          <div className="h-52 w-full">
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
    </div>
  );
}
