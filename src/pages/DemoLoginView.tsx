import { ArrowLeft, ArrowRight, Globe2, UserCheck } from 'lucide-react';
import type { AppView, DemoProfileId } from '../types';

export interface DemoProfileOption {
  profileId: DemoProfileId;
  displayName: string;
  roleLabel: string;
  preferredLanguage: 'gu' | 'hi' | 'en';
  languageLabel: string;
  description: string;
  recommended?: boolean;
}

export const DEMO_PROFILES: DemoProfileOption[] = [
  {
    profileId: 'meena',
    displayName: 'Meena Ben',
    roleLabel: 'Senior Citizen',
    preferredLanguage: 'gu',
    languageLabel: 'Gujarati',
    description: 'Primary voice-first senior demo in Gujarati & mixed Gujarati-English.',
    recommended: true,
  },
  {
    profileId: 'ramesh',
    displayName: 'Ramesh Bhai',
    roleLabel: 'Senior Citizen',
    preferredLanguage: 'hi',
    languageLabel: 'Hindi',
    description: 'Senior citizen profile tailored for Hindi & Hindi-English commands.',
  },
  {
    profileId: 'caregiver',
    displayName: 'Family / Caregiver',
    roleLabel: 'Family Support',
    preferredLanguage: 'en',
    languageLabel: 'English',
    description: 'Review safety controls, contacts, reminders, and English voice commands.',
  },
];

interface DemoLoginViewProps {
  onSelectProfile: (profile: DemoProfileOption) => void;
  onNavigate: (view: AppView) => void;
}

export function DemoLoginView({ onSelectProfile, onNavigate }: DemoLoginViewProps) {
  return (
    <div className="min-h-screen bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] flex flex-col">
      <header className="bg-[var(--saarthi-surface)] border-b border-[var(--saarthi-border)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="min-h-[44px] px-3 py-2 rounded-xl text-base font-semibold text-[var(--saarthi-text-muted)] hover:text-[var(--saarthi-text)] inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span>Back to Overview</span>
          </button>
          <span className="text-xl font-extrabold font-display text-[var(--saarthi-text)]">
            SAARTHI
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="space-y-3 max-w-2xl">
          <h1 className="text-4xl sm:text-5xl font-extrabold font-display text-[var(--saarthi-text)] tracking-tight">
            Welcome to SAARTHI
          </h1>
          <p className="text-xl text-[var(--saarthi-text-muted)]">
            Choose a demo profile to experience SAARTHI. No passwords or OTP needed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {DEMO_PROFILES.map((profile) => (
            <div
              key={profile.profileId}
              className={`rounded-3xl bg-[var(--saarthi-surface)] p-7 flex flex-col justify-between gap-6 transition-colors ${
                profile.recommended
                  ? 'border-2 border-[var(--saarthi-accent)]'
                  : 'border border-[var(--saarthi-border)]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] flex items-center justify-center">
                    <UserCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  {profile.recommended && (
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--saarthi-accent)]">
                      Primary Demo
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                    {profile.displayName}
                  </h2>
                  <p className="text-base font-medium text-[var(--saarthi-text-muted)]">
                    {profile.roleLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-base font-semibold text-[var(--saarthi-teal)]">
                  <Globe2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Preferred: {profile.languageLabel}</span>
                </div>

                <p className="text-base text-[var(--saarthi-text-muted)] leading-relaxed">
                  {profile.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectProfile(profile)}
                className={`w-full min-h-[54px] px-5 py-3.5 rounded-2xl text-base font-bold inline-flex items-center justify-center gap-2 transition-all ${
                  profile.recommended
                    ? 'bg-[var(--saarthi-accent)] text-white hover:brightness-105'
                    : 'bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] hover:brightness-95'
                }`}
              >
                <span>Continue as {profile.displayName}</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
