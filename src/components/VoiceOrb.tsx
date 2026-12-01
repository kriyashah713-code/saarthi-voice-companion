import { AlertCircle, CheckCircle2, Loader2, Mic, Square, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import type { LanguageCode, VoiceState } from '../types';

interface VoiceOrbProps {
  voiceState: VoiceState;
  interimTranscript: string;
  preferredLanguage?: 'auto' | 'gu' | 'hi' | 'en' | LanguageCode;
  statusMessage?: string | null;
  onToggleListen: () => void;
  onStopSpeaking: () => void;
}

function getStateLabels(
  voiceState: VoiceState,
  lang?: string,
  statusMessage?: string | null
): { title: string; subtitle: string } {
  const isGu = lang === 'gu' || lang === 'gu-en';
  const isHi = lang === 'hi' || lang === 'hi-en';

  switch (voiceState) {
    case 'IDLE':
      return {
        title: isGu ? 'Bolo, hu sambhalu chu' : isHi ? 'बोलिए, मैं सुन रही हूँ' : 'Speak to me',
        subtitle: 'Tap the microphone and talk naturally',
      };
    case 'LISTENING':
      return {
        title: 'Listening...',
        subtitle: 'Tap again when you finish speaking',
      };
    case 'PROCESSING':
      return {
        title: 'Hearing your voice...',
        subtitle: 'Converting speech carefully',
      };
    case 'UNDERSTANDING':
      return {
        title: isGu
          ? 'Hu samjhi rahi chu...'
          : isHi
            ? 'मैं समझ रही हूँ...'
            : 'Understanding...',
        subtitle: 'Understanding your request and language',
      };
    case 'CONFIRMING':
      return {
        title: 'Please confirm',
        subtitle: 'Say "Ha" / "Yes" or tap below',
      };
    case 'EXECUTING':
      return {
        title: 'Working on it...',
        subtitle: 'Completing your request',
      };
    case 'RESPONDING':
      return {
        title: 'Speaking...',
        subtitle: 'SAARTHI is replying aloud · Tap to stop',
      };
    case 'COMPLETED':
      return {
        title: 'Completed',
        subtitle:
          statusMessage ||
          (isGu ? 'Tamaru kaam thai gayu.' : isHi ? 'आपका काम हो गया।' : 'Action completed.'),
      };
    case 'ERROR':
      return {
        title: 'Please try again',
        subtitle: statusMessage || 'Tap the microphone and speak once more',
      };
  }
}

export function VoiceOrb({
  voiceState,
  interimTranscript,
  preferredLanguage,
  statusMessage,
  onToggleListen,
  onStopSpeaking,
}: VoiceOrbProps) {
  const isListening = voiceState === 'LISTENING';
  const isBusy =
    voiceState === 'PROCESSING' ||
    voiceState === 'UNDERSTANDING' ||
    voiceState === 'EXECUTING';
  const isSpeaking = voiceState === 'RESPONDING';
  const isCompleted = voiceState === 'COMPLETED';
  const isError = voiceState === 'ERROR';

  const label = getStateLabels(voiceState, preferredLanguage, statusMessage);

  const handlePress = () => {
    if (isSpeaking) {
      onStopSpeaking();
      return;
    }
    if (!isBusy) {
      onToggleListen();
    }
  };

  return (
    <div className="flex flex-col items-center text-center select-none">
      <div className="relative flex items-center justify-center w-52 h-52 sm:w-56 sm:h-56">
        {isListening && (
          <>
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-[var(--saarthi-accent)]/40"
              initial={{ scale: 0.9, opacity: 0.7 }}
              animate={{ scale: 1.24, opacity: 0 }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.span
              aria-hidden="true"
              className="absolute inset-3 rounded-full bg-[var(--saarthi-accent)]/12"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </>
        )}

        {isSpeaking && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-2 rounded-full border-2 border-[var(--saarthi-teal)]/50"
            animate={{ scale: [1, 1.1, 1], opacity: [0.6, 0.25, 0.6] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        <button
          type="button"
          onClick={handlePress}
          disabled={isBusy}
          aria-label={label.title}
          className={`relative z-10 w-40 h-40 sm:w-44 sm:h-44 rounded-full flex flex-col items-center justify-center gap-2 transition-transform duration-150 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[var(--saarthi-accent)] active:scale-95 shadow-lg ${
            isListening
              ? 'bg-[var(--saarthi-danger)] text-white shadow-red-900/15'
              : isSpeaking
                ? 'bg-[var(--saarthi-teal)] text-white shadow-cyan-900/15'
                : isBusy
                  ? 'bg-[var(--saarthi-surface-muted)] text-[var(--saarthi-text)] border-2 border-[var(--saarthi-border)] cursor-wait'
                  : isError
                    ? 'bg-[var(--saarthi-danger)]/90 text-white shadow-red-900/15'
                    : 'bg-[var(--saarthi-accent)] text-white shadow-sky-900/20 hover:brightness-105'
          }`}
        >
          {isListening ? (
            <>
              <Square className="w-10 h-10 fill-current" aria-hidden="true" />
              <span className="text-base font-semibold tracking-tight">Stop</span>
            </>
          ) : isBusy ? (
            <>
              <Loader2 className="w-11 h-11 animate-spin text-[var(--saarthi-accent)]" aria-hidden="true" />
              <span className="text-base font-semibold">Wait...</span>
            </>
          ) : isSpeaking ? (
            <>
              <Volume2 className="w-11 h-11" aria-hidden="true" />
              <span className="text-base font-semibold">Speaking</span>
            </>
          ) : isCompleted ? (
            <>
              <CheckCircle2 className="w-11 h-11" aria-hidden="true" />
              <span className="text-base font-bold tracking-tight">Talk Again</span>
            </>
          ) : isError ? (
            <>
              <AlertCircle className="w-11 h-11" aria-hidden="true" />
              <span className="text-base font-bold tracking-tight">Retry</span>
            </>
          ) : (
            <>
              <Mic className="w-12 h-12" aria-hidden="true" />
              <span className="text-lg font-bold tracking-tight">Talk</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-4 space-y-1.5 max-w-md">
        <p className="text-2xl sm:text-3xl font-bold font-display text-[var(--saarthi-text)]">
          {label.title}
        </p>
        <p className="text-base sm:text-lg text-[var(--saarthi-text-muted)]">
          {interimTranscript && isListening ? `"${interimTranscript}"` : label.subtitle}
        </p>
      </div>
    </div>
  );
}
