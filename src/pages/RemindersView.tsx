import { BellRing, CheckCircle2, Circle, Mic, Trash2 } from 'lucide-react';
import type { Reminder } from '../types';

interface RemindersViewProps {
  reminders: Reminder[];
  onToggleReminder: (id: number) => void;
  onDeleteReminder: (id: number) => void;
  onSpeakNew: () => void;
}

export function RemindersView({
  reminders,
  onToggleReminder,
  onDeleteReminder,
  onSpeakNew,
}: RemindersViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Reminders
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Created automatically when you ask SAARTHI by voice.
          </p>
        </div>
        <button
          type="button"
          onClick={onSpeakNew}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-semibold inline-flex items-center gap-2.5 shrink-0 hover:brightness-105"
        >
          <Mic className="w-5 h-5" aria-hidden="true" />
          <span>Add by Voice</span>
        </button>
      </div>

      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8">
        {reminders.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <BellRing className="w-10 h-10 text-[var(--saarthi-text-muted)] mx-auto" aria-hidden="true" />
            <p className="text-xl font-semibold text-[var(--saarthi-text)]">No reminders yet</p>
            <p className="text-base text-[var(--saarthi-text-muted)]">
              Say "Kale savare 8 vagye mane dava yaad karavjo" on Home.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--saarthi-border)]">
            {reminders.map((r) => {
              const done = r.status === 'completed';
              return (
                <li key={r.id} className="py-5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleReminder(r.id)}
                    className="flex items-start gap-4 text-left flex-1 min-h-[48px]"
                  >
                    {done ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Circle className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="space-y-1">
                      <p
                        className={`text-xl font-bold ${
                          done ? 'line-through text-[var(--saarthi-text-muted)]' : 'text-[var(--saarthi-text)]'
                        }`}
                      >
                        {r.title}
                      </p>
                      <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">
                        {r.dateStr} · {r.timeStr} · {r.type}
                        {r.notes ? ` · ${r.notes}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReminder(r.id)}
                    aria-label={`Delete ${r.title}`}
                    className="min-h-[48px] min-w-[48px] rounded-xl border border-[var(--saarthi-border)] flex items-center justify-center text-[var(--saarthi-text-muted)] hover:text-[var(--saarthi-danger)] hover:border-[var(--saarthi-danger)] transition-colors shrink-0"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
