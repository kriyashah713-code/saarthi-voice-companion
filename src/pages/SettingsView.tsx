import {
  CreditCard,
  FlaskConical,
  Gamepad2,
  HeartHandshake,
  History,
  LogOut,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AppSettings, AppView } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onNavigate,
  onLogout,
}: SettingsViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Language, Voice & Safety
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Simple controls tailored for comfortable listening and reading.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-base font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          <LogOut className="w-5 h-5" aria-hidden="true" />
          <span>Switch Profile / Logout</span>
        </button>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('news')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <Newspaper className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">News & Weather</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Spoken daily briefings</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <Gamepad2 className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">Voice Games</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Quiz, riddles & song clues</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('payment-assistance')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <CreditCard className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">Payment Assistance</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Guided bills (no UPI PIN stored)</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('safety')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-danger)] flex items-center gap-4 text-left transition-colors"
        >
          <ShieldAlert className="w-7 h-7 text-[var(--saarthi-danger)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">Safety & Emergency</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Trusted contact & emergency phrases</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('memory')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <HeartHandshake className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">Personal Memory</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">View, edit, or delete saved memories</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <History className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">Voice History</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Review past spoken commands</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tts-lab')}
          className="min-h-[68px] p-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] flex items-center gap-4 text-left transition-colors"
        >
          <FlaskConical className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-[var(--saarthi-text)]">TTS Test Lab</p>
            <p className="text-sm text-[var(--saarthi-text-muted)]">Test Gujarati, Hindi & English voices</p>
          </div>
        </button>
      </div>

      {/* Language & Accessibility Controls */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-lg font-bold text-[var(--saarthi-text)]">Preferred Language</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'auto', label: 'Auto-Detect' },
              { id: 'gu', label: 'Gujarati' },
              { id: 'hi', label: 'Hindi' },
              { id: 'en', label: 'English' },
            ].map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => onUpdateSettings({ preferredLanguage: lang.id as AppSettings['preferredLanguage'] })}
                className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-base font-semibold border transition-colors ${
                  settings.preferredLanguage === lang.id
                    ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                    : 'bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] border-[var(--saarthi-border)]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--saarthi-border)] space-y-2">
          <p className="text-lg font-bold text-[var(--saarthi-text)]">Voice Speaking Speed</p>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            {[
              { id: 'slow', label: 'Gentle & Slow' },
              { id: 'normal', label: 'Natural Pace' },
            ].map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onUpdateSettings({ voiceSpeed: sp.id as AppSettings['voiceSpeed'] })}
                className={`min-h-[48px] px-4 py-2.5 rounded-2xl text-base font-semibold border transition-colors ${
                  settings.voiceSpeed === sp.id
                    ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                    : 'bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] border-[var(--saarthi-border)]'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--saarthi-border)] space-y-3">
          <p className="text-lg font-bold text-[var(--saarthi-text)]">Display Comfort</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  largeTextMode: settings.largeTextMode === 'extra-large' ? 'large' : 'extra-large',
                })
              }
              className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-base font-semibold border ${
                settings.largeTextMode === 'extra-large'
                  ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                  : 'bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] border-[var(--saarthi-border)]'
              }`}
            >
              Extra-Large Text: {settings.largeTextMode === 'extra-large' ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ highContrast: !settings.highContrast })}
              className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-base font-semibold border ${
                settings.highContrast
                  ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                  : 'bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] border-[var(--saarthi-border)]'
              }`}
            >
              High Contrast Mode: {settings.highContrast ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </section>

      {/* Privacy & Trust Guarantee */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-[var(--saarthi-accent)]" aria-hidden="true" />
          <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
            Privacy & Safety Commitments
          </h2>
        </div>
        <ul className="space-y-2.5 text-base sm:text-lg text-[var(--saarthi-text-muted)]">
          <li>• Voice audio is processed only to understand your spoken commands.</li>
          <li>• Sensitive actions (calls, messages, bill payments, emergency alerts) always require your confirmation.</li>
          <li>• Personal memory stores only details you explicitly approve, and you can edit or delete them anytime.</li>
          <li>• Emergency contacts and trigger phrases are fully configurable by you and your family.</li>
          <li>• Payment credentials, bank details, and UPI PINs are never requested, displayed, or stored.</li>
        </ul>
      </section>
    </div>
  );
}
