import { BellRing, Home, Settings, Users } from 'lucide-react';
import type { AppView } from '../types';

interface MobileNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

const MOBILE_TABS: Array<{ view: AppView; label: string; icon: typeof Home }> = [
  { view: 'home', label: 'Speak', icon: Home },
  { view: 'reminders', label: 'Reminders', icon: BellRing },
  { view: 'family', label: 'Family', icon: Users },
  { view: 'settings', label: 'More', icon: Settings },
];

export function MobileNav({ currentView, onNavigate }: MobileNavProps) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--saarthi-surface)]/95 backdrop-blur-md border-t border-[var(--saarthi-border)]"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-4 h-16 items-center">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            currentView === tab.view ||
            (tab.view === 'settings' &&
              (currentView === 'friends' ||
                currentView === 'activities' ||
                currentView === 'news' ||
                currentView === 'games' ||
                currentView === 'community' ||
                currentView === 'payment-assistance' ||
                currentView === 'safety' ||
                currentView === 'memory' ||
                currentView === 'history' ||
                currentView === 'tts-lab'));
          return (
            <button
              key={tab.view}
              type="button"
              onClick={() => onNavigate(tab.view)}
              className={`flex flex-col items-center justify-center min-h-[48px] w-full transition-colors ${
                active ? 'text-[var(--saarthi-accent)] font-semibold' : 'text-[var(--saarthi-text-muted)]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-xs mt-1 whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
