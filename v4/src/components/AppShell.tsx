import {
  Home,
  Wallet,
  CalendarClock,
  Fuel,
  TrendingUp,
  Settings,
  Plus,
  Moon,
  Sun,
  Search,
} from 'lucide-react';
import type { SyncStatus } from '../data/firebase';

export type NavTab = 'today' | 'cashflow' | 'commit' | 'emis' | 'people' | 'fuel' | 'wealth' | 'settings';

interface Props {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSearch: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  reconciliationBadge: number;
  children: React.ReactNode;
}

const LEFT_NAV: Array<{ id: NavTab; label: string; icon: typeof Home; match?: NavTab[] }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'cashflow', label: 'Spends', icon: Wallet, match: ['cashflow', 'fuel'] },
];

const RIGHT_NAV: Array<{ id: NavTab; label: string; icon: typeof Home; match?: NavTab[] }> = [
  { id: 'commit', label: 'Commit', icon: CalendarClock, match: ['commit', 'emis', 'people'] },
  { id: 'wealth', label: 'Wealth', icon: TrendingUp },
];

export function AppShell({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  onOpenSearch,
  darkMode,
  onToggleTheme,
  syncStatus,
  reconciliationBadge,
  children,
}: Props) {
  const isSynced = syncStatus === 'synced';

  return (
    <div className="min-h-screen w-full flex justify-center">
      <div
        className="w-full max-w-[460px] min-h-screen flex flex-col relative shadow-2xl"
        style={{ background: 'var(--bg)' }}
      >
        {/* Compact Sticky Top Bar */}
        <header
          className="sticky top-0 z-30 flex items-center justify-between px-4 pb-2 safe-top border-b backdrop-blur-md"
          style={{
            background: darkMode ? 'rgba(7, 11, 20, 0.88)' : 'rgba(244, 246, 251, 0.88)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => onTabChange('today')}
            className="flex items-center gap-2 active:scale-95 transition"
          >
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white font-bold text-[11px] shadow-sm"
              style={{ background: 'var(--accent)' }}
            >
              FC
            </div>
            <div className="text-left leading-tight">
              <div className="text-xs font-semibold">FinCenter</div>
              <div className="flex items-center gap-1 text-[10px] text-muted">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ background: isSynced ? 'var(--ok)' : 'var(--warn)' }}
                />
                {isSynced ? 'Synced' : syncStatus === 'seed' ? 'Preview' : 'Offline'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="surface-muted flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95"
              aria-label="Global Search"
              title="Search"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onTabChange('fuel')}
              className="flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95"
              style={{
                background: activeTab === 'fuel' ? 'var(--ok-soft)' : 'var(--surface-muted)',
                color: activeTab === 'fuel' ? 'var(--ok)' : 'var(--text)',
              }}
              aria-label="Fuel & Mileage"
              title="Fuel & Mileage"
            >
              <Fuel className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="surface-muted flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onTabChange('settings')}
              className="relative flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95"
              style={{
                background: activeTab === 'settings' ? 'var(--accent-soft)' : 'var(--surface-muted)',
                color: activeTab === 'settings' ? 'var(--accent)' : 'var(--text)',
              }}
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              {reconciliationBadge > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 h-3.5 min-w-3.5 rounded-full px-1 text-[9px] font-bold flex items-center justify-center text-white"
                  style={{ background: 'var(--warn)' }}
                >
                  {reconciliationBadge}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-3.5 pt-3.5 pb-24">{children}</main>

        {/* Balanced Bottom Dock: Today · Spends · + · Commit · Wealth */}
        <nav
          className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 w-full max-w-[460px] border-t px-2 pt-1 safe-bottom backdrop-blur-xl"
          style={{
            background: darkMode ? 'rgba(16, 24, 43, 0.94)' : 'rgba(255, 255, 255, 0.94)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="grid grid-cols-5 items-center">
            {LEFT_NAV.map(({ id, label, icon: Icon, match }) => {
              const active = match ? match.includes(activeTab) : activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className="flex flex-col items-center gap-0.5 py-1 active:scale-95 transition"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  <span
                    className="flex h-6 w-10 items-center justify-center rounded-full transition"
                    style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}

            <div className="flex justify-center">
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="flex h-11 w-11 -mt-4 items-center justify-center rounded-2xl text-white shadow-lg transition active:scale-90"
                style={{
                  background: 'var(--accent)',
                  boxShadow: '0 8px 20px -6px rgba(79, 70, 229, 0.6)',
                }}
                aria-label="Quick Add"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            {RIGHT_NAV.map(({ id, label, icon: Icon, match }) => {
              const active = match ? match.includes(activeTab) : activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className="flex flex-col items-center gap-0.5 py-1 active:scale-95 transition"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  <span
                    className="flex h-6 w-10 items-center justify-center rounded-full transition"
                    style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
