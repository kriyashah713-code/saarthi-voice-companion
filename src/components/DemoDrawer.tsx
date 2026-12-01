import { ChevronDown, ChevronUp, FlaskConical, RotateCcw } from 'lucide-react';
import { useState } from 'react';

interface DemoDrawerProps {
  disabled: boolean;
  onRunCommand: (command: string) => void;
  onResetSession: () => void;
}

const JUDGE_DEMO_COMMANDS: Array<{ label: string; phrase: string; note: string }> = [
  {
    label: '1. Medicine Reminder',
    phrase: 'Kale savare 8 vagye mane dava yaad karavjo.',
    note: 'Gujarati · Smart Reminder',
  },
  {
    label: '2. Call Son (Safety)',
    phrase: 'Mara son ne call karo.',
    note: 'Safety confirmation before call',
  },
  {
    label: '3. Gujarat News',
    phrase: 'Aaje Gujarat na news sambhalavo.',
    note: 'Summarized news + TTS',
  },
  {
    label: '4. Mood + Voice Game',
    phrase: 'Mane bore lage che, game ramadvu che.',
    note: 'Mood detection + multi-turn game',
  },
  {
    label: '5. Plan Picnic',
    phrase: 'Sunday friends sathe picnic plan karo.',
    note: 'Conversational slot filling',
  },
  {
    label: '6. Emergency Safety',
    phrase: 'Mane padi gayu.',
    note: 'Trusted contact alert flow',
  },
];

const EXTRA_SCENARIOS: Array<{ label: string; phrase: string }> = [
  { label: 'Friends Open', phrase: 'Friends kholo' },
  { label: 'Call Asha Ben', phrase: 'Asha Ben ne call karo.' },
  { label: 'Activities Open', phrase: 'Activities batavo' },
  { label: 'Join Yoga', phrase: 'Yoga ma join karavo' },
  { label: 'Invite Asha to Picnic', phrase: 'Picnic ma Asha Ben ne invite karo' },
  { label: 'Start Games Menu', phrase: 'Saarthi, game ramvu che.' },
  { label: 'Pick Quiz', phrase: 'Quiz' },
  { label: 'Sports News', phrase: 'Sports na news sambhalavo.' },
  { label: 'First News Detail', phrase: 'Paheli news detail ma samjavo.' },
  { label: 'Next News', phrase: 'Next news.' },
  { label: 'Stop News ("Bas")', phrase: 'Bas.' },
  { label: 'Confirm ("Haa")', phrase: 'Haa.' },
  { label: 'Go Home', phrase: 'Home par jao.' },
  { label: 'Go Back', phrase: 'Back.' },
];

export function DemoDrawer({ disabled, onRunCommand, onResetSession }: DemoDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Evaluator Demo Mode"
      className="mt-10 rounded-3xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface-muted)]/60 overflow-hidden"
    >
      <div className="px-6 py-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-3 text-left min-h-[44px] flex-1"
        >
          <FlaskConical className="w-5 h-5 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <div>
            <span className="text-base font-bold text-[var(--saarthi-text)]">
              Demo Mode (For Evaluation)
            </span>
            <span className="hidden sm:inline text-sm text-[var(--saarthi-text-muted)] ml-3">
              Test the full Voice Engine pipeline with real Gemini understanding & TTS
            </span>
          </div>
          {open ? (
            <ChevronUp className="w-5 h-5 text-[var(--saarthi-text-muted)] ml-auto shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--saarthi-text-muted)] ml-auto shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={onResetSession}
          disabled={disabled}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--saarthi-border)] bg-white text-sm font-medium text-[var(--saarthi-text)] inline-flex items-center gap-1.5 hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Reset Context</span>
        </button>
      </div>

      {open && (
        <div className="px-6 pb-6 pt-2 border-t border-[var(--saarthi-border)] space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {JUDGE_DEMO_COMMANDS.map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                disabled={disabled}
                onClick={() => onRunCommand(cmd.phrase)}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] text-left transition-colors disabled:opacity-50"
              >
                <p className="text-sm font-bold text-[var(--saarthi-accent)]">{cmd.label}</p>
                <p className="text-base font-medium text-[var(--saarthi-text)] mt-0.5">"{cmd.phrase}"</p>
                <p className="text-xs text-[var(--saarthi-text-muted)] mt-1">{cmd.note}</p>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">
              Additional Multilingual, Context & Safety Scenarios
            </p>
            <div className="flex flex-wrap gap-2">
              {EXTRA_SCENARIOS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onRunCommand(item.phrase)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)] text-sm font-medium text-[var(--saarthi-text)] transition-colors disabled:opacity-50"
                >
                  {item.label}: "{item.phrase}"
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
