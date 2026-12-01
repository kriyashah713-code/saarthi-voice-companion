import { LogOut, ShieldAlert } from 'lucide-react';
import type { AppView } from '../types';

interface TopBarProps {
  currentView: AppView;
  displayName?: string;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

const DESKTOP_NAV: Array<{ view: AppView; label: string }> = [
  { view: 'home', label: 'Home' },
  { view: 'reminders', label: 'Reminders' },
  { view: 'family', label: 'Family' },
  { view: 'friends', label: 'Friends' },
  { view: 'activities', label: 'Activities' },
  { view: 'games', label: 'Games' },
  { view: 'news', label: 'News' },
  { view: 'settings', label: 'Settings' },
];

export function TopBar({ currentView, displayName, onNavigate, onLogout }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[var(--saarthi-surface)]/95 backdrop-blur-md border-b border-[var(--saarthi-border)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-2xl font-extrabold tracking-tight font-display text-[var(--saarthi-text)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--saarthi-accent)]"
          >
            SAARTHI
          </button>
          {displayName && (
            <span className="hidden xl:inline text-sm font-medium text-[var(--saarthi-text-muted)]">
              · {displayName}
            </span>
          )}
        </div>

        <nav className="hidden lg:flex items-center gap-5" aria-label="Primary navigation">
          {DESKTOP_NAV.map((item) => {
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`py-2 px-1 text-base font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[44px] flex items-center ${
                  active
                    ? 'border-[var(--saarthi-accent)] text-[var(--saarthi-accent)] font-semibold'
                    : 'border-transparent text-[var(--saarthi-text-muted)] hover:text-[var(--saarthi-text)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('safety')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--saarthi-danger)] text-white text-sm sm:text-base font-semibold whitespace-nowrap shrink-0 min-h-[44px] hover:opacity-90 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--saarthi-danger)]"
          >
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            <span>Safety</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Logout"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-[var(--saarthi-text)] text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] hover:bg-[var(--saarthi-surface-muted)] transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
