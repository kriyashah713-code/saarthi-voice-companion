import { PhoneCall, Save, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { normalizeText } from '../../shared/textUtils.ts';
import type { AppSettings } from '../types';

interface EmergencyViewProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onTriggerVoiceEmergency: () => void;
}

export function EmergencyView({
  settings,
  onUpdateSettings,
  onTriggerVoiceEmergency,
}: EmergencyViewProps) {
  const [trustedName, setTrustedName] = useState(settings.trustedContactName);
  const [phone, setPhone] = useState(settings.emergencyNumber);
  const [phrase, setPhrase] = useState(settings.emergencyPhrase);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdateSettings({
      trustedContactName: normalizeText(trustedName) || settings.trustedContactName,
      emergencyNumber: normalizeText(phone) || settings.emergencyNumber,
      emergencyPhrase: normalizeText(phrase) || settings.emergencyPhrase,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-[var(--saarthi-danger-soft)] border-2 border-[var(--saarthi-danger)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-3 text-[var(--saarthi-danger)]">
            <ShieldAlert className="w-8 h-8" aria-hidden="true" />
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display">
              Emergency Assistance
            </h1>
          </div>
          <p className="text-lg text-[var(--saarthi-text)]">
            Say "Help me" or "Mane padi gayu" anytime, or press below to confirm alerting {settings.trustedContactName}.
          </p>
        </div>
        <button
          type="button"
          onClick={onTriggerVoiceEmergency}
          className="min-h-[56px] px-7 py-4 rounded-2xl bg-[var(--saarthi-danger)] text-white text-lg font-bold inline-flex items-center gap-2.5 shrink-0 hover:opacity-95"
        >
          <PhoneCall className="w-6 h-6" aria-hidden="true" />
          <span>Request Help Now</span>
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-6"
      >
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
          Emergency Safety Settings
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label htmlFor="trusted-contact" className="block text-base font-bold text-[var(--saarthi-text)]">
              Trusted Contact Name
            </label>
            <input
              id="trusted-contact"
              type="text"
              value={trustedName}
              onChange={(e) => setTrustedName(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-lg"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="emergency-number" className="block text-base font-bold text-[var(--saarthi-text)]">
              Emergency Phone Number
            </label>
            <input
              id="emergency-number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-lg tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="emergency-phrase" className="block text-base font-bold text-[var(--saarthi-text)]">
            Emergency Voice Phrases
          </label>
          <input
            id="emergency-phrase"
            type="text"
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-lg"
          />
          <p className="text-sm text-[var(--saarthi-text-muted)]">
            Separate multiple phrases with "/" (e.g., Mane padi gayu / Help me / Bachao).
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-semibold inline-flex items-center gap-2"
          >
            <Save className="w-5 h-5" aria-hidden="true" />
            <span>Save Emergency Settings</span>
          </button>
          {savedNotice && (
            <span className="text-base font-semibold text-emerald-700">Settings saved.</span>
          )}
        </div>
      </form>
    </div>
  );
}
