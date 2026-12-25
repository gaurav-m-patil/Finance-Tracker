import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Fuel, Search, TrendingUp, Users, Wallet, X } from 'lucide-react';
import { formatINR, formatMonthShort } from '../domain/financeMath';
import type { UnifiedViewModel } from '../domain/selectors';
import type { NavTab } from './AppShell';

interface Props {
  open: boolean;
  vm: UnifiedViewModel;
  onClose: () => void;
  onJump: (tab: NavTab) => void;
}

interface SearchHit {
  id: string;
  tab: NavTab;
  title: string;
  subtitle: string;
  amount: string;
}

export function GlobalSearchSheet({ open, vm, onClose, onJump }: Props) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const hits: SearchHit[] = [];

  if (q) {
    for (const emi of [...vm.emis, ...vm.closedEmis]) {
      if (emi.title.toLowerCase().includes(q)) {
        hits.push({
          id: `s_emi_${emi.id}`,
          tab: 'emis',
          title: emi.title,
          subtitle: `EMI · ${emi.status === 'closed' ? 'Closed' : `${emi.monthlyAmount}/mo`}`,
          amount: formatINR(emi.status === 'closed' ? emi.monthlyAmount : emi.totalDueAmount),
        });
      }
    }
    for (const p of vm.people) {
      if (p.displayName.toLowerCase().includes(q)) {
        hits.push({
          id: `s_p_${p.id}`,
          tab: 'people',
          title: p.displayName,
          subtitle: `Dues · ${p.netYouOwe > 0 ? 'You owe' : p.netYouOwe < 0 ? 'Owed to you' : 'Settled'}`,
          amount: formatINR(Math.abs(p.netYouOwe)),
        });
      }
    }
    for (const e of vm.allExpenses) {
      if (e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)) {
        hits.push({
          id: `s_e_${e.id}`,
          tab: 'cashflow',
          title: e.title,
          subtitle: `Expense · ${e.category} · ${e.date}`,
          amount: formatINR(e.amount),
        });
      }
    }
    for (const f of vm.fuelAllTime.segments) {
      if (String(f.odo).includes(q) || f.dateLabel.toLowerCase().includes(q) || 'fuel'.includes(q)) {
        hits.push({
          id: `s_f_${f.id}`,
          tab: 'fuel',
          title: `Odo ${f.odo.toLocaleString('en-IN')} km`,
          subtitle: `Fuel · ${f.dateLabel}${f.mileage ? ` · ${f.mileage} km/l` : ''}`,
          amount: formatINR(f.amount),
        });
      }
    }
    for (const s of vm.allSalaryRecords) {
      if (
        s.monthYear.toLowerCase().includes(q) ||
        s.isoMonth.toLowerCase().includes(q) ||
        'salary'.includes(q)
      ) {
        hits.push({
          id: `s_s_${s.id}`,
          tab: 'wealth',
          title: formatMonthShort(s.isoMonth),
          subtitle: `Salary · PF ${formatINR(s.employeePF)}`,
          amount: formatINR(s.totalEarnings - s.totalDeductions),
        });
      }
    }
  }

  const iconFor = (tab: NavTab) => {
    switch (tab) {
      case 'emis':
        return <CalendarClock className="h-4 w-4 text-indigo-400" />;
      case 'people':
        return <Users className="h-4 w-4 text-rose-400" />;
      case 'fuel':
        return <Fuel className="h-4 w-4 text-emerald-400" />;
      case 'wealth':
        return <TrendingUp className="h-4 w-4 text-emerald-400" />;
      default:
        return <Wallet className="h-4 w-4 text-amber-400" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-[2px] pt-16 px-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card w-full max-w-[440px] max-h-[72vh] overflow-hidden flex flex-col shadow-2xl">
        <div
          className="flex items-center gap-2 px-3.5 py-3 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="h-4 w-4 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search loans, dues, expenses, fuel, salary..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="surface-muted flex h-7 w-7 items-center justify-center rounded-full"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-y-auto p-2 space-y-1">
          {!q ? (
            <p className="py-8 text-center text-xs text-muted">
              Type anything — e.g. &quot;HDFC&quot;, &quot;fuel&quot;, &quot;2026&quot;, &quot;groceries&quot;
            </p>
          ) : hits.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">
              No results for &quot;{query}&quot;
            </p>
          ) : (
            hits.slice(0, 20).map((hit) => (
              <button
                key={hit.id}
                type="button"
                onClick={() => {
                  onJump(hit.tab);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:opacity-90"
                style={{ background: 'var(--surface-muted)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {iconFor(hit.tab)}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{hit.title}</div>
                    <div className="text-[10px] text-muted truncate">{hit.subtitle}</div>
                  </div>
                </div>
                <span className="text-xs font-bold tabular shrink-0">{hit.amount}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
