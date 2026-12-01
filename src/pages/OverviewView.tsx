import {
  ArrowRight,
  BellRing,
  Check,
  CreditCard,
  Gamepad2,
  MessageCircle,
  Mic,
  Newspaper,
  ShieldCheck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { AppView, DemoUserSession } from '../types';

interface OverviewViewProps {
  activeSession: DemoUserSession | null;
  onNavigate: (view: AppView) => void;
}

const CAPABILITIES = [
  {
    icon: MessageCircle,
    title: 'Talk Naturally',
    desc: 'Gujarati, Hindi, English and mixed-language conversations.',
  },
  {
    icon: BellRing,
    title: 'Reminders',
    desc: 'Medicine, appointments, bills, birthdays and daily routines.',
  },
  {
    icon: Users,
    title: 'Family',
    desc: 'Calls, messages and staying connected with loved ones.',
  },
  {
    icon: Newspaper,
    title: 'News & Updates',
    desc: 'Simple spoken daily news summaries.',
  },
  {
    icon: Gamepad2,
    title: 'Voice Games',
    desc: 'Quizzes, riddles, memory games and music nostalgia.',
  },
  {
    icon: Users,
    title: 'Community',
    desc: 'Friends, gatherings and social activities.',
  },
  {
    icon: ShieldCheck,
    title: 'Safety & Emergency',
    desc: 'Trusted contact confirmation and quick help.',
  },
  {
    icon: CreditCard,
    title: 'Payment Assistance',
    desc: 'Safe guided bill help without storing UPI PINs.',
  },
];

const HOW_IT_WORKS_STEPS = [
  { step: '01', title: 'Speak', desc: 'Talk in your own words — Gujarati, Hindi, English, or mixed.' },
  { step: '02', title: 'Understand', desc: 'SAARTHI understands intent, context, and pauses naturally.' },
  { step: '03', title: 'Act', desc: 'Creates reminders, reads news, plays games, or starts calls.' },
  { step: '04', title: 'Respond', desc: 'Replies aloud clearly in your chosen language.' },
];

export function OverviewView({ activeSession, onNavigate }: OverviewViewProps) {
  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[var(--saarthi-bg)] text-[var(--saarthi-text)]">
      {/* Clean Overview Header */}
      <header className="sticky top-0 z-30 bg-[var(--saarthi-surface)]/90 backdrop-blur-md border-b border-[var(--saarthi-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="text-2xl font-extrabold font-display tracking-tight text-[var(--saarthi-text)]">
            SAARTHI
          </span>
          <div className="flex items-center gap-3">
            {activeSession && (
              <button
                type="button"
                onClick={() => onNavigate(activeSession.onboardingCompleted ? 'home' : 'onboarding')}
                className="hidden sm:inline-flex min-h-[44px] px-4 py-2 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] items-center hover:bg-[var(--saarthi-surface-muted)] transition-colors"
              >
                Continue as {activeSession.displayName}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--saarthi-accent)] text-white text-base font-semibold inline-flex items-center gap-2 hover:brightness-105 transition-all"
            >
              <span>Try SAARTHI</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-20">
        {/* 1. HERO */}
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-8 sm:p-12 lg:p-16">
          <div className="max-w-3xl space-y-6">
            <p className="text-sm sm:text-base font-bold tracking-widest uppercase text-[var(--saarthi-teal)]">
              SAARTHI · Voice-First Companion
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold font-display text-[var(--saarthi-text)] tracking-tight leading-[1.1]">
              One Voice. Everything You Need.
            </h1>
            <p className="text-xl sm:text-2xl text-[var(--saarthi-text)] leading-relaxed">
              A voice-first AI companion designed to make everyday technology simple for senior citizens.
            </p>
            <p className="text-lg sm:text-xl text-[var(--saarthi-text-muted)] leading-relaxed">
              Just talk naturally. SAARTHI listens, understands, acts and responds — without complicated menus, tiny buttons, or typing.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[56px] px-8 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold inline-flex items-center gap-3 hover:brightness-105 active:scale-[0.99] transition-all"
              >
                <Mic className="w-5 h-5" aria-hidden="true" />
                <span>Try SAARTHI</span>
              </button>
              <button
                type="button"
                onClick={scrollToHowItWorks}
                className="min-h-[56px] px-7 py-4 rounded-2xl bg-[var(--saarthi-surface-muted)] border border-[var(--saarthi-border)] text-[var(--saarthi-text)] text-lg font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-border)]/40 transition-colors"
              >
                <span>How It Works</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. HOW IT WORKS */}
        <section id="how-it-works" className="space-y-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--saarthi-text)]">
              How It Works
            </h2>
            <p className="text-lg text-[var(--saarthi-text-muted)]">
              Real multilingual voice understanding and spoken responses — not a static chatbot mockup.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-3"
              >
                <p className="text-sm font-bold text-[var(--saarthi-accent)] tabular-nums">
                  STEP {item.step}
                </p>
                <h3 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                  {item.title}
                </h3>
                <p className="text-base text-[var(--saarthi-text-muted)] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border border-[var(--saarthi-accent)]/25 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="text-sm font-bold uppercase tracking-wider text-[var(--saarthi-teal)]">
                Live Voice Example
              </p>
              <p className="text-xl sm:text-2xl font-bold text-[var(--saarthi-text)]">
                "Set a reminder for my medicine tomorrow at 8 AM."
              </p>
              <p className="text-base sm:text-lg text-[var(--saarthi-text-muted)]">
                SAARTHI understands the intent → creates the reminder in your schedule → responds aloud in your language.
              </p>
            </div>
            <div className="inline-flex items-center gap-2.5 text-[var(--saarthi-accent)] font-bold text-base shrink-0">
              <Volume2 className="w-6 h-6" aria-hidden="true" />
              <span>Real Voice Output</span>
            </div>
          </div>
        </section>

        {/* 3. CORE CAPABILITIES */}
        <section className="space-y-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--saarthi-text)]">
              Core Capabilities
            </h2>
            <p className="text-lg text-[var(--saarthi-text-muted)]">
              Everything seniors use every day, unified under one calm voice.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-3"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] flex items-center justify-center">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
                    {cap.title}
                  </h3>
                  <p className="text-base text-[var(--saarthi-text-muted)] leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. WHY SAARTHI */}
        <section className="space-y-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--saarthi-text)]">
            Why SAARTHI
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-[var(--saarthi-surface-muted)]/70 border border-[var(--saarthi-border)] p-7 sm:p-8 space-y-5">
              <h3 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                Traditional Apps
              </h3>
              <ul className="space-y-3.5 text-lg text-[var(--saarthi-text-muted)]">
                {[
                  'Many separate apps to learn',
                  'Small buttons and cluttered screens',
                  'Complex nested menus',
                  'English-first forms and labels',
                  'Typing required for every task',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <X className="w-5 h-5 text-[var(--saarthi-danger)] shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl bg-[var(--saarthi-surface)] border-2 border-[var(--saarthi-accent)]/40 p-7 sm:p-8 space-y-5">
              <h3 className="text-2xl font-bold font-display text-[var(--saarthi-accent)]">
                SAARTHI
              </h3>
              <ul className="space-y-3.5 text-lg text-[var(--saarthi-text)]">
                {[
                  'One calm voice interface',
                  'No touch or tiny targets needed',
                  'Simple natural conversation',
                  'Gujarati, Hindi, English & mixed speech',
                  'Speaks every response back clearly',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <Check className="w-5 h-5 text-[var(--saarthi-teal)] shrink-0" aria-hidden="true" />
                    <span className="font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5. BOTTOM CTA */}
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-8 sm:p-12 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--saarthi-text)]">
            Ready to experience voice-first technology?
          </h2>
          <p className="text-lg sm:text-xl text-[var(--saarthi-text-muted)] max-w-2xl mx-auto">
            Choose a senior or family demo profile, hear SAARTHI greet you in your language, and try real voice commands.
          </p>
          <div>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="min-h-[56px] px-9 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold inline-flex items-center gap-3 hover:brightness-105 transition-all"
            >
              <span>Try SAARTHI</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
