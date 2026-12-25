import { useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Search,
  Trash2,
  X,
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
  onEditEntry: (
    entryId: string,
    source: 'legacy' | 'v4',
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in',
    patch: { title: string; amount: number }
  ) => void;
  onDeleteEntry: (
    entryId: string,
    kind: 'borrowed' | 'lent' | 'repaid_out' | 'repaid_in'
  ) => void;
}

export function PeopleView({
  people,
  totalBorrowed,
  totalLent,
  onLogPayment,
  onEditEntry,
  onDeleteEntry,
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'owe' | 'owed' | 'settled'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmt, setEditAmt] = useState('');

  const filtered = people.filter((p) => {
    if (query.trim() && !p.displayName.toLowerCase().includes(query.trim().toLowerCase())) {
      return false;
    }
    if (filter === 'owe') return p.netYouOwe > 0;
    if (filter === 'owed') return p.netYouOwe < 0;
    if (filter === 'settled') return p.netYouOwe === 0;
    return true;
  });

  const selected = people.find((p) => p.id === selectedId) ?? null;

  const handleCopyShare = async (person: PersonSummary) => {
    try {
      await navigator.clipboard.writeText(person.shareText);
      setCopiedId(person.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Dues</h1>
        <p className="text-[11px] text-muted tabular">
          You owe <strong style={{ color: 'var(--danger)' }}>{formatINR(totalBorrowed)}</strong> ·
          Owed to you <strong style={{ color: 'var(--ok)' }}>{formatINR(totalLent)}</strong>
        </p>
      </div>

      {/* Compact Search & Filter */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dues..."
            className="surface-muted w-full rounded-xl pl-8.5 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="surface-muted grid grid-cols-4 rounded-xl p-1 gap-0.5 text-[11px]">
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
              className="rounded-lg py-1 font-medium transition"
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

      {/* High-Density 2-Column Compact Tile Grid */}
      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-xs text-muted">
          No pending dues yet. Tap <strong>+</strong> below to log borrowed or lent amounts.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {filtered.map((person) => {
            const pct =
              person.originalTotal > 0
                ? Math.min(100, Math.round((person.paidTotal / person.originalTotal) * 100))
                : 0;
            const accent =
              person.netYouOwe > 0
                ? 'var(--danger)'
                : person.netYouOwe < 0
                ? 'var(--ok)'
                : 'var(--border)';

            return (
              <button
                key={person.id}
                type="button"
                onClick={() => {
                  setSelectedId(person.id);
                  setEditingEntryId(null);
                }}
                className="card p-3 text-left transition active:scale-[0.97] flex flex-col justify-between min-h-[96px]"
                style={{ borderLeftWidth: 3, borderLeftColor: accent }}
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <span className="text-xs font-semibold leading-tight line-clamp-2">
                    {person.displayName}
                  </span>
                  <span className="text-[9px] text-muted shrink-0">
                    {person.entries.length}
                  </span>
                </div>

                <div className="mt-2 w-full">
                  <div
                    className="text-base font-bold tabular leading-tight"
                    style={{
                      color:
                        person.netYouOwe > 0
                          ? 'var(--danger)'
                          : person.netYouOwe < 0
                          ? 'var(--ok)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {person.netYouOwe === 0 ? 'Settled' : formatINR(Math.abs(person.netYouOwe))}
                  </div>
                  <div
                    className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden"
                    style={{ background: 'var(--surface-muted)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: person.netYouOwe === 0 ? 'var(--ok)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detail Bottom Sheet (Log Payment / Edit / Delete / Share) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="card w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-b-none rounded-t-3xl px-5 pt-3 pb-7 safe-bottom shadow-2xl">
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full opacity-30"
              style={{ background: 'var(--text-muted)' }}
            />
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="text-base font-bold">{selected.displayName}</h3>
                <p className="text-xs text-muted tabular">
                  Original {formatINR(selected.originalTotal)} · Paid {formatINR(selected.paidTotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="surface-muted flex h-8 w-8 items-center justify-center rounded-full"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2 mb-4">
              {selected.netYouOwe !== 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onLogPayment(
                      selected.displayName,
                      selected.netYouOwe > 0 ? 'repayment_out' : 'repayment_in',
                      Math.abs(selected.netYouOwe)
                    );
                    setSelectedId(null);
                  }}
                  className="flex-1 rounded-xl py-2.5 text-xs font-semibold text-white"
                  style={{ background: 'var(--accent)' }}
                >
                  {selected.netYouOwe > 0
                    ? `Log Repayment (${formatINR(selected.netYouOwe)})`
                    : `Log Received (${formatINR(Math.abs(selected.netYouOwe))})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopyShare(selected)}
                className="surface-muted inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
              >
                {copiedId === selected.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-muted" />
                    Share
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2">
              {selected.entries.map((entry) => {
                const isEditingThis = editingEntryId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="rounded-xl px-3 py-2.5"
                    style={{ background: 'var(--surface-muted)' }}
                  >
                    {isEditingThis ? (
                      <div className="space-y-2">
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg px-2.5 py-1.5 text-xs outline-none"
                          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                        />
                        <div className="flex gap-2">
                          <input
                            type="number"
                            value={editAmt}
                            onChange={(e) => setEditAmt(e.target.value)}
                            className="flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular outline-none"
                            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const n = parseFloat(editAmt);
                              if (editTitle.trim() && Number.isFinite(n) && n > 0) {
                                onEditEntry(entry.id, entry.source, entry.direction, {
                                  title: editTitle.trim(),
                                  amount: n,
                                });
                                setEditingEntryId(null);
                              }
                            }}
                            className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                            style={{ background: 'var(--accent)' }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingEntryId(null)}
                            className="rounded-lg px-2 py-1 text-[11px]"
                            style={{ background: 'var(--surface)' }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{entry.title}</div>
                          <div className="text-[10px] text-muted">{entry.date}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className="text-xs font-bold tabular"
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
                          {entry.source === 'v4' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEntryId(entry.id);
                                  setEditTitle(entry.title);
                                  setEditAmt(String(entry.amount));
                                }}
                                className="text-muted hover:opacity-80"
                                aria-label="Edit entry"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id, entry.direction)}
                                className="text-muted hover:text-red-500"
                                aria-label="Delete entry"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
