import { ArrowLeft, Award, Gamepad2, Mic, Square, Volume2 } from 'lucide-react';
import { VoiceResponseService } from '../services/voiceResponseService';
import type { ActiveGameState, AppView, LanguageCode } from '../types';

interface GamesViewProps {
  activeGame: ActiveGameState | null;
  lastSpokenResponse: string | null;
  lastTtsText: string | null;
  lastLanguage: LanguageCode;
  isBusy: boolean;
  onSelectGameOption: (option: string) => void;
  onStartGameCommand: (phrase: string) => void;
  onSpeakAnswer: () => void;
  onReplayAudio: (text: string, lang?: LanguageCode) => void;
  onNavigate: (view: AppView) => void;
}

const GAME_MODES = [
  {
    id: 'quiz',
    title: 'Quick Quiz',
    desc: 'Light, joyful questions on India, Gujarat, and everyday life.',
    phrase: 'Quiz',
  },
  {
    id: 'memory',
    title: 'Memory Challenge',
    desc: 'Gentle word, fruit, and number recall challenges.',
    phrase: 'Memory',
  },
  {
    id: 'riddles',
    title: 'Riddles',
    desc: 'Classic Gujarati, Hindi & English brain-teasers and ukhana.',
    phrase: 'Riddles',
  },
  {
    id: 'songs',
    title: '90s Song Guess',
    desc: 'Guess classic 90s film melodies from gentle descriptive clues.',
    phrase: '90s Song Guess',
  },
  {
    id: 'antakshari',
    title: 'Antakshari',
    desc: 'Playful turn-taking prompts starting from an akshar or letter.',
    phrase: 'Antakshari',
  },
  {
    id: 'maths',
    title: 'Quick Maths',
    desc: 'Easy, confidence-building mental arithmetic puzzles.',
    phrase: 'Quick Maths',
  },
  {
    id: 'kbc',
    title: 'KBC-style Quiz',
    desc: 'Original SAARTHI grand quiz round with 4 friendly options.',
    phrase: 'KBC-style Quiz',
  },
];

const STATUS_LABELS: Record<ActiveGameState['gameStatus'], string> = {
  idle: 'Ready',
  starting: 'Choose a Game',
  question: 'Your Turn',
  listening: 'Listening...',
  evaluating: 'Checking...',
  correct: 'Correct!',
  wrong: 'Good Try!',
  completed: 'Game Completed',
};

export function GamesView({
  activeGame,
  lastSpokenResponse,
  lastTtsText,
  lastLanguage,
  isBusy,
  onSelectGameOption,
  onStartGameCommand,
  onSpeakAnswer,
  onReplayAudio,
  onNavigate,
}: GamesViewProps) {
  const status = activeGame?.gameStatus || 'idle';
  const showActiveQuestion =
    activeGame &&
    (status === 'question' ||
      status === 'listening' ||
      status === 'evaluating' ||
      status === 'correct' ||
      status === 'wrong');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Let&apos;s Have Some Fun 🎮
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Say &ldquo;Saarthi, game ramvu che&rdquo;, pick any game, answer by voice, or say &ldquo;Bandh karo&rdquo; anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-base font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Voice Home</span>
        </button>
      </div>

      {/* Active Game State Machine Card */}
      {activeGame && status === 'starting' && (
        <section className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border-2 border-[var(--saarthi-accent)]/30 p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
              Pick Your Game by Voice or Tap
            </h2>
            <span className="px-3 py-1 rounded-xl bg-white text-sm font-bold text-[var(--saarthi-accent)]">
              {STATUS_LABELS[status]}
            </span>
          </div>
          {lastSpokenResponse && (
            <p className="text-lg text-[var(--saarthi-text)] leading-relaxed">
              &ldquo;{lastSpokenResponse}&rdquo;
            </p>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={onSpeakAnswer}
            className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 hover:brightness-105 disabled:opacity-50"
          >
            <Mic className="w-5 h-5" aria-hidden="true" />
            <span>Speak Game Name</span>
          </button>
        </section>
      )}

      {showActiveQuestion && (
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border-2 border-[var(--saarthi-accent)]/40 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-[var(--saarthi-accent)]">
              <Gamepad2 className="w-7 h-7" aria-hidden="true" />
              <div>
                <h2 className="text-2xl font-bold font-display capitalize">
                  SAARTHI {activeGame.gameType === 'kbc' ? 'Quiz Show' : activeGame.gameType}
                </h2>
                <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">
                  Status: {STATUS_LABELS[status]} · Language: {activeGame.gameLanguage.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="px-4 py-1.5 rounded-xl bg-[var(--saarthi-accent-soft)] text-lg font-bold text-[var(--saarthi-text)] tabular-nums">
                Question {activeGame.currentQuestionIndex || activeGame.round} of {activeGame.totalQuestions || 5} · Score {activeGame.score}
              </span>
              <button
                type="button"
                onClick={() => {
                  VoiceResponseService.unlockAudio();
                  onReplayAudio(lastTtsText || activeGame.currentQuestion, lastLanguage);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)]"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Repeat Question</span>
              </button>
            </div>
          </div>

          {activeGame.lastFeedback && (
            <div
              className={`p-4 rounded-2xl border text-lg font-semibold ${
                status === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-[var(--saarthi-bg)] border-[var(--saarthi-border)] text-[var(--saarthi-text)]'
              }`}
            >
              {activeGame.lastFeedback}
            </div>
          )}

          <p className="text-2xl font-bold text-[var(--saarthi-text)] leading-relaxed">
            {activeGame.currentQuestion}
          </p>

          {activeGame.options.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeGame.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    VoiceResponseService.unlockAudio();
                    onSelectGameOption(opt);
                  }}
                  className="min-h-[54px] px-5 py-3.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] hover:border-[var(--saarthi-accent)] text-left text-lg font-semibold text-[var(--saarthi-text)] transition-colors disabled:opacity-50"
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--saarthi-border)]">
            <button
              type="button"
              disabled={isBusy}
              onClick={onSpeakAnswer}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 hover:brightness-105 disabled:opacity-50"
            >
              <Mic className="w-5 h-5" aria-hidden="true" />
              <span>Speak Answer</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                VoiceResponseService.unlockAudio();
                onStartGameCommand('Bandh karo');
              }}
              className="min-h-[52px] px-5 py-3 rounded-2xl border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)] disabled:opacity-50"
            >
              <Square className="w-4 h-4" aria-hidden="true" />
              <span>Stop Game</span>
            </button>
          </div>
        </section>
      )}

      {activeGame && status === 'completed' && (
        <section className="rounded-3xl bg-emerald-50/70 border-2 border-emerald-300 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-800">
            <Award className="w-8 h-8" aria-hidden="true" />
            <div>
              <h2 className="text-2xl font-extrabold font-display">
                Final Score: {activeGame.score} out of {activeGame.totalQuestions || 5}
              </h2>
              <p className="text-base font-medium">Well played!</p>
            </div>
          </div>

          {lastSpokenResponse && (
            <p className="text-xl text-[var(--saarthi-text)] leading-relaxed">
              &ldquo;{lastSpokenResponse}&rdquo;
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                VoiceResponseService.unlockAudio();
                onStartGameCommand('Saarthi, game ramvu che.');
              }}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 hover:brightness-105"
            >
              <Gamepad2 className="w-5 h-5" aria-hidden="true" />
              <span>Play Another Game</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[52px] px-5 py-3 rounded-2xl border border-[var(--saarthi-border)] bg-white text-base font-semibold text-[var(--saarthi-text)] hover:bg-[var(--saarthi-surface-muted)]"
            >
              Home par jao
            </button>
          </div>
        </section>
      )}

      {/* 7 Voice-First Games Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {GAME_MODES.map((game) => (
          <div
            key={game.id}
            className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                {game.title}
              </h2>
              <p className="text-base text-[var(--saarthi-text-muted)] leading-relaxed">
                {game.desc}
              </p>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                VoiceResponseService.unlockAudio();
                onStartGameCommand(game.phrase);
              }}
              className="min-h-[50px] px-5 py-3 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] text-base font-bold inline-flex items-center justify-center gap-2 hover:brightness-95 disabled:opacity-50"
            >
              <Gamepad2 className="w-5 h-5" aria-hidden="true" />
              <span>Play &ldquo;{game.phrase}&rdquo;</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
