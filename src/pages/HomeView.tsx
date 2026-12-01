import { ArrowRight, RotateCcw, Send, Volume2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ActionCard } from '../components/ActionCard';
import { DemoDrawer } from '../components/DemoDrawer';
import { VoiceOrb } from '../components/VoiceOrb';
import type { TTSLiveStatus } from '../hooks/useVoiceRecorder';
import { VoiceResponseService } from '../services/voiceResponseService';
import { normalizeText } from '../../shared/textUtils.ts';
import type {
  AppView,
  Contact,
  LanguageCode,
  VoiceActionResult,
  VoiceHistoryEntry,
  VoiceState,
} from '../types';

interface HomeViewProps {
  displayName?: string;
  preferredLanguage?: 'auto' | 'gu' | 'hi' | 'en';
  voiceState: VoiceState;
  ttsLiveStatus: TTSLiveStatus;
  interimTranscript: string;
  micPermissionError: string | null;
  errorMessage: string | null;
  lastResult: VoiceActionResult | null;
  recentHistory: VoiceHistoryEntry[];
  onToggleListen: () => void;
  onStopSpeaking: () => void;
  onSubmitTextUtterance: (text: string) => void;
  onConfirmAction: (approved: boolean) => void;
  onSelectContact: (contact: Contact) => void;
  onSelectGameOption: (option: string) => void;
  onAuthenticateBill: (billId: number) => void;
  onEndCall: () => void;
  onReplayAudio: (text: string, lang?: LanguageCode) => void;
  onResetSession: () => void;
  onNavigate: (view: AppView) => void;
}

export function HomeView({
  displayName,
  preferredLanguage,
  voiceState,
  ttsLiveStatus,
  interimTranscript,
  micPermissionError,
  errorMessage,
  lastResult,
  recentHistory,
  onToggleListen,
  onStopSpeaking,
  onSubmitTextUtterance,
  onConfirmAction,
  onSelectContact,
  onSelectGameOption,
  onAuthenticateBill,
  onEndCall,
  onReplayAudio,
  onResetSession,
  onNavigate,
}: HomeViewProps) {
  const [typedInput, setTypedInput] = useState('');
  const isBusy =
    voiceState === 'PROCESSING' ||
    voiceState === 'UNDERSTANDING' ||
    voiceState === 'EXECUTING';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeText(typedInput);
    if (!cleaned || isBusy) return;
    VoiceResponseService.unlockAudio();
    setTypedInput('');
    onSubmitTextUtterance(cleaned);
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Focal Anchor: Greeting + Voice Orb */}
        <section className="lg:col-span-5 rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-7 sm:p-9 flex flex-col items-center text-center space-y-7">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-[var(--saarthi-text)] tracking-tight">
              Namaste {displayName || 'Friend'} 👋
            </h1>
            <p className="text-lg sm:text-xl font-medium text-[var(--saarthi-text)]">
              Tell SAARTHI what you need.
            </p>
            <p className="text-sm sm:text-base text-[var(--saarthi-text-muted)]">
              One Voice. Everything You Need.
            </p>
          </div>

          <VoiceOrb
            voiceState={voiceState}
            interimTranscript={interimTranscript}
            preferredLanguage={lastResult?.language || preferredLanguage}
            statusMessage={errorMessage || lastResult?.actionSummary || null}
            onToggleListen={onToggleListen}
            onStopSpeaking={onStopSpeaking}
          />

          {micPermissionError && (
            <p className="text-sm text-[var(--saarthi-danger)] bg-[var(--saarthi-danger-soft)] px-4 py-3 rounded-2xl w-full">
              {micPermissionError}
            </p>
          )}

          {/* Subtle keyboard/accessibility voice input fallback */}
          <form onSubmit={handleSubmit} className="w-full pt-2 border-t border-[var(--saarthi-border)]">
            <label htmlFor="voice-text-fallback" className="sr-only">
              Type a voice command
            </label>
            <div className="flex items-center gap-2">
              <input
                id="voice-text-fallback"
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                disabled={isBusy}
                placeholder="Or type here (Gujarati, Hindi, English)..."
                className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base text-[var(--saarthi-text)] placeholder:text-[var(--saarthi-text-muted)] focus:outline-2 focus:outline-[var(--saarthi-accent)]"
              />
              <button
                type="submit"
                disabled={isBusy || !normalizeText(typedInput)}
                aria-label="Send phrase"
                className="min-h-[48px] min-w-[48px] px-4 rounded-2xl bg-[var(--saarthi-accent)] text-white flex items-center justify-center disabled:opacity-40 hover:brightness-105 transition-all"
              >
                <Send className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        {/* Right Stage: Transcript, AI Response, Audio Status, Active Task, Quick Actions, Recent Activity */}
        <section className="lg:col-span-7 space-y-6">
          {errorMessage && (
            <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-danger)]/40 p-6 text-lg text-[var(--saarthi-text)]">
              {errorMessage}
            </div>
          )}

          {/* Current Voice Transcript + Response */}
          {lastResult ? (
            <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-6">
              {lastResult.transcript && (
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">You said:</p>
                  <p className="text-xl sm:text-2xl font-medium text-[var(--saarthi-text)] leading-snug">
                    "{lastResult.transcript}"
                  </p>
                  <p className="text-sm text-[var(--saarthi-text-muted)]">
                    Language: {lastResult.language.toUpperCase()} ({lastResult.ttsLanguage}) · {lastResult.actionSummary}
                  </p>
                </div>
              )}

              <div className="pt-5 border-t border-[var(--saarthi-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-semibold text-[var(--saarthi-accent)]">SAARTHI:</p>
                    {ttsLiveStatus.ttsStatus === 'PLAYING' && (
                      <span className="text-sm font-bold text-[var(--saarthi-teal)]">
                        🔊 Speaking ({ttsLiveStatus.ttsLanguage})...
                      </span>
                    )}
                    {(ttsLiveStatus.ttsStatus === 'GENERATING_AUDIO' ||
                      ttsLiveStatus.ttsStatus === 'READY_TO_PLAY') && (
                      <span className="text-sm font-medium text-[var(--saarthi-text-muted)]">
                        Preparing {ttsLiveStatus.ttsLanguage} voice...
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      VoiceResponseService.unlockAudio();
                      onReplayAudio(lastResult.ttsText || lastResult.spokenResponse, lastResult.language);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)]"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Hear Again</span>
                  </button>
                </div>

                <p className="text-2xl sm:text-[26px] font-semibold text-[var(--saarthi-text)] leading-relaxed">
                  "{lastResult.spokenResponse}"
                </p>

                {/* Honest TTS failure recovery — never pretends audio played */}
                {ttsLiveStatus.ttsStatus === 'FAILED' && (
                  <div className="p-4 rounded-2xl bg-[var(--saarthi-danger-soft)] border border-[var(--saarthi-danger)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-base font-semibold text-[var(--saarthi-danger)]">
                      {ttsLiveStatus.userErrorMessage ||
                        'Voice response could not be played. Tap retry.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        VoiceResponseService.unlockAudio();
                        onReplayAudio(lastResult.ttsText || lastResult.spokenResponse, lastResult.language);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--saarthi-danger)] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Retry Audio</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-7 sm:p-8 space-y-4">
              <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                Just speak naturally in Gujarati, Hindi, or English
              </h2>
              <p className="text-lg text-[var(--saarthi-text-muted)] leading-relaxed">
                Try saying &ldquo;Friends kholo&rdquo;, &ldquo;Activities batavo&rdquo;, &ldquo;Saarthi, game ramvu che&rdquo;, &ldquo;Aaje Gujarat na news sambhalavo&rdquo;, or &ldquo;Kale 8 vagye dava yaad karavjo&rdquo;.
              </p>
            </div>
          )}

          {/* Contextual Action Card */}
          {lastResult && (
            <ActionCard
              result={lastResult}
              onConfirmAction={onConfirmAction}
              onSelectContact={onSelectContact}
              onSelectGameOption={onSelectGameOption}
              onAuthenticateBill={onAuthenticateBill}
              onEndCall={onEndCall}
              onReplayAudio={onReplayAudio}
              onOpenView={(v) => onNavigate(v)}
            />
          )}

          {/* Quick Actions Grid */}
          <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-4">
            <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
              Quick Actions (Or Just Say the Name)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  { view: 'friends', label: 'Friends', hint: '"Friends kholo"' },
                  { view: 'activities', label: 'Activities', hint: '"Activities batavo"' },
                  { view: 'games', label: 'Games', hint: '"Game ramvu che"' },
                  { view: 'news', label: 'News', hint: '"News sambhalavo"' },
                  { view: 'reminders', label: 'Reminders', hint: '"Reminder batavo"' },
                  { view: 'family', label: 'Family', hint: '"Family kholo"' },
                  { view: 'community', label: 'Community', hint: '"Community kholo"' },
                  { view: 'safety', label: 'Safety', hint: '"Safety kholo"' },
                ] as Array<{ view: AppView; label: string; hint: string }>
              ).map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className="min-h-[64px] p-3.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] hover:border-[var(--saarthi-accent)] text-left transition-colors"
                >
                  <p className="text-base font-bold text-[var(--saarthi-text)]">{item.label}</p>
                  <p className="text-xs text-[var(--saarthi-text-muted)] mt-0.5 truncate">{item.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Voice Activity */}
          <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
                Recent voice activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="min-h-[44px] px-3 py-1.5 text-sm font-semibold text-[var(--saarthi-accent)] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap"
              >
                <span>Full History</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {recentHistory.length === 0 ? (
              <p className="text-base text-[var(--saarthi-text-muted)]">
                Your recent voice conversations will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--saarthi-border)]">
                {recentHistory.slice(0, 4).map((item) => (
                  <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-base sm:text-lg font-medium text-[var(--saarthi-text)] truncate">
                        "{item.transcript}"
                      </p>
                      <p className="text-sm text-[var(--saarthi-text-muted)]">
                        {item.actionSummary} · {item.language.toUpperCase()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <DemoDrawer
        disabled={isBusy}
        onRunCommand={(phrase) => {
          VoiceResponseService.unlockAudio();
          onSubmitTextUtterance(phrase);
        }}
        onResetSession={onResetSession}
      />
    </div>
  );
}
