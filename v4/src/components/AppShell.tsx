import {
  Home,
  Users,
  CalendarClock,
  Wallet,
  TrendingUp,
  Settings,
  Plus,
  Moon,
  Sun,
} from 'lucide-react';
import type { SyncStatus } from '../data/firebase';

export type NavTab = 'today' | 'people' | 'emis' | 'cashflow' | 'wealth' | 'settings';

interface Props {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenQuickAdd: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  reconciliationBadge: number;
  children: React.ReactNode;
}

const LEFT_NAV: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'people', label: 'People', icon: Users },
];

const RIGHT_NAV: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'emis', label: 'EMIs', icon: CalendarClock },
  { id: 'wealth', label: 'Wealth', icon: TrendingUp },
];

export function AppShell({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  darkMode,
  onToggleTheme,
  syncStatus,
  reconciliationBadge,
  children,
}: Props) {
  const isSynced = syncStatus === 'synced';

  return (
    <div className="min-h-screen w-full flex justify-center">
      {/* True Mobile-First App Container (phone-native everywhere, sleek centered frame on desktop) */}
      <div
        className="w-full max-w-[460px] min-h-screen flex flex-col relative shadow-2xl"
        style={{ background: 'var(--bg)' }}
      >
        {/* Sticky Mobile App Bar */}
        <header
          className="sticky top-0 z-30 flex items-center justify-between px-4 pb-2.5 safe-top border-b backdrop-blur-md"
          style={{
            background: darkMode ? 'rgba(7, 11, 20, 0.88)' : 'rgba(244, 246, 251, 0.88)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => onTabChange('today')}
            className="flex items-center gap-2.5 active:scale-95 transition"
          >
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white font-bold text-xs shadow-sm"
              style={{ background: 'var(--accent)' }}
            >
              FC
            </div>
            <div className="text-left leading-tight">
              <div className="text-sm font-semibold">FinCenter</div>
              <div className="flex items-center gap-1 text-[10px] text-muted">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ background: isSynced ? 'var(--ok)' : 'var(--warn)' }}
                />
                {isSynced ? 'Synced · Read-Only' : syncStatus === 'seed' ? 'Seed Preview' : 'Offline'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTabChange('cashflow')}
              className="flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
              style={{
                background: activeTab === 'cashflow' ? 'var(--accent-soft)' : 'var(--surface-muted)',
                color: activeTab === 'cashflow' ? 'var(--accent)' : 'var(--text)',
              }}
              aria-label="Cash Flow & Fuel"
              title="Cash Flow & Fuel"
            >
              <Wallet className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="surface-muted flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => onTabChange('settings')}
              className="relative flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
              style={{
                background: activeTab === 'settings' ? 'var(--accent-soft)' : 'var(--surface-muted)',
                color: activeTab === 'settings' ? 'var(--accent)' : 'var(--text)',
              }}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
              {reconciliationBadge > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full px-1 text-[9px] font-bold flex items-center justify-center text-white"
                  style={{ background: 'var(--warn)' }}
                >
                  {reconciliationBadge}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

        {/* Native One-Thumb Bottom Dock with Center Quick-Add */}
        <nav
          className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 w-full max-w-[460px] border-t px-2 pt-1.5 safe-bottom backdrop-blur-xl"
          style={{
            background: darkMode ? 'rgba(16, 24, 43, 0.92)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="grid grid-cols-5 items-center">
            {LEFT_NAV.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className="flex flex-col items-center gap-0.5 py-1.5 active:scale-95 transition"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  <span
                    className="flex h-7 w-11 items-center justify-center rounded-full transition"
                    style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}

            {/* Center Integrated Quick-Add Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="flex h-12 w-12 -mt-5 items-center justify-center rounded-2xl text-white shadow-lg transition active:scale-90"
                style={{
                  background: 'var(--accent)',
                  boxShadow: '0 8px 20px -6px rgba(79, 70, 229, 0.6)',
                }}
                aria-label="Quick Add"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>

            {RIGHT_NAV.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className="flex flex-col items-center gap-0.5 py-1.5 active:scale-95 transition"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  <span
                    className="flex h-7 w-11 items-center justify-center rounded-full transition"
                    style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
                  >
                    <Icon className="h-[18px] w-[18px]" />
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
