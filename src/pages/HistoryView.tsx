import { History, Volume2 } from 'lucide-react';
import type { LanguageCode, VoiceHistoryEntry } from '../types';

interface HistoryViewProps {
  history: VoiceHistoryEntry[];
  onReplayAudio: (text: string, lang: LanguageCode) => void;
}

export function HistoryView({ history, onReplayAudio }: HistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
          Voice History
        </h1>
        <p className="text-lg text-[var(--saarthi-text-muted)]">
          Recent spoken requests and SAARTHI responses used for conversational context.
        </p>
      </div>

      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8">
        {history.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <History className="w-10 h-10 text-[var(--saarthi-text-muted)] mx-auto" aria-hidden="true" />
            <p className="text-xl font-semibold text-[var(--saarthi-text)]">No voice history yet</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--saarthi-border)]">
            {history.map((entry) => (
              <li key={entry.id} className="py-5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-[var(--saarthi-text-muted)]">
                    {entry.language.toUpperCase()} · {entry.actionSummary} · Mood: {entry.mood}
                  </p>
                  <button
                    type="button"
                    onClick={() => onReplayAudio(entry.responseText, entry.language)}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--saarthi-surface-muted)]"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Hear</span>
                  </button>
                </div>
                <p className="text-lg font-bold text-[var(--saarthi-text)]">You: "{entry.transcript}"</p>
                <p className="text-base text-[var(--saarthi-text-muted)]">SAARTHI: "{entry.responseText}"</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
