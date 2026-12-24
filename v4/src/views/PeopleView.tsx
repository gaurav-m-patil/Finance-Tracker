import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { formatINR } from '../domain/financeMath';
import type { PersonSummary } from '../domain/selectors';

interface Props {
  people: PersonSummary[];
  totalBorrowed: number;
  totalLent: number;
  onLogPayment: (
    name: string,
    direction: 'repayment_out' | 'repayment_in',
    suggestedAmount: number
  ) => void;
}

export function PeopleView({
  people,
  totalBorrowed,
  totalLent,
  onLogPayment,
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'owe' | 'owed' | 'settled'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = people.filter((p) => {
    if (query.trim() && !p.displayName.toLowerCase().includes(query.trim().toLowerCase())) {
      return false;
    }
    if (filter === 'owe') return p.netYouOwe > 0;
    if (filter === 'owed') return p.netYouOwe < 0;
    if (filter === 'settled') return p.netYouOwe === 0;
    return true;
  });

  const handleCopyShare = async (person: PersonSummary) => {
    try {
      await navigator.clipboard.writeText(person.shareText);
      setCopiedId(person.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback ignored on restricted clipboard
    }
  };

  const net = totalBorrowed - totalLent;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          Unified Person Ledger
        </p>
        <h1 className="text-2xl font-bold tracking-tight mt-0.5">People &amp; Debts</h1>
      </div>

      {/* Net Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4">
          <div className="text-[11px] text-muted">You Owe</div>
          <div className="mt-1 text-lg font-bold tabular" style={{ color: 'var(--danger)' }}>
            {formatINR(totalBorrowed)}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] text-muted">Owed to You</div>
          <div className="mt-1 text-lg font-bold tabular" style={{ color: 'var(--ok)' }}>
            {formatINR(totalLent)}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-[11px] text-muted">Net Position</div>
          <div className="mt-1 text-lg font-bold tabular">
            {net > 0 ? `-${formatINR(net)}` : formatINR(Math.abs(net))}
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search person..."
            className="surface-muted w-full rounded-xl pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="surface-muted inline-flex rounded-xl p-1 gap-1 self-start">
          {(
            [
              ['all', 'All'],
              ['owe', 'I Owe'],
              ['owed', 'Owed'],
              ['settled', 'Settled'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium transition"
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

      {/* Person Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">
            No matching people found.
          </div>
        ) : (
          filtered.map((person) => {
            const expanded = expandedId === person.id;
            const pct =
              person.originalTotal > 0
                ? Math.min(100, Math.round((person.paidTotal / person.originalTotal) * 100))
                : 0;

            return (
              <div key={person.id} className="card overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-semibold">{person.displayName}</span>
                        {person.hasAnomaly && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Review split receipt
                          </span>
                        )}
                        {person.netYouOwe === 0 && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}
                          >
                            Settled
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted mt-0.5 tabular">
                        Original {formatINR(person.originalTotal)} · Paid {formatINR(person.paidTotal)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-muted">
                        {person.netYouOwe > 0
                          ? 'Remaining to pay'
                          : person.netYouOwe < 0
                          ? 'To receive'
                          : 'Balance'}
                      </div>
                      <div
                        className="text-lg font-bold tabular"
                        style={{
                          color:
                            person.netYouOwe > 0
                              ? 'var(--danger)'
                              : person.netYouOwe < 0
                              ? 'var(--ok)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {formatINR(Math.abs(person.netYouOwe))}
                      </div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div
                    className="mt-3 h-2 w-full rounded-full overflow-hidden"
                    style={{ background: 'var(--surface-muted)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        background:
                          person.netYouOwe === 0 ? 'var(--ok)' : 'var(--accent)',
                      }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {person.netYouOwe !== 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onLogPayment(
                              person.displayName,
                              person.netYouOwe > 0 ? 'repayment_out' : 'repayment_in',
                              Math.abs(person.netYouOwe)
                            )
                          }
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition active:scale-95"
                          style={{ background: 'var(--accent)' }}
                        >
                          {person.netYouOwe > 0 ? 'Log Repayment' : 'Log Received'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyShare(person)}
                        className="surface-muted inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:opacity-80"
                      >
                        {copiedId === person.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-muted" />
                            Share text
                          </>
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : person.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:opacity-80"
                    >
                      {person.entries.length} entries
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div
                    className="border-t px-4 py-3 space-y-2"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    {person.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 text-xs py-1"
                      >
                        <div className="min-w-0">
                          <span className="font-medium">{entry.title}</span>
                          <span className="ml-2 text-muted">
                            {entry.date} · {entry.source === 'v4' ? 'v4' : 'legacy'}
                          </span>
                        </div>
                        <span
                          className="font-semibold tabular shrink-0"
                          style={{
                            color:
                              entry.direction === 'repaid_out' || entry.direction === 'repaid_in'
                                ? 'var(--ok)'
                                : entry.direction === 'borrowed'
                                ? 'var(--danger)'
                                : 'var(--accent)',
                          }}
                        >
                          {entry.direction === 'repaid_out' || entry.direction === 'repaid_in'
                            ? `-${formatINR(entry.amount)}`
                            : formatINR(entry.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
