import { ArrowLeft, Mic, Newspaper, RotateCcw, SkipForward, Square, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TTSLiveStatus } from '../hooks/useVoiceRecorder';
import { NewsVoiceService } from '../services/newsVoiceService';
import { VoiceResponseService } from '../services/voiceResponseService';
import type { ActiveNewsState, AppView, LanguageCode, NewsArticle } from '../types';

interface NewsViewProps {
  activeNews: ActiveNewsState | null;
  preferredLanguage: 'auto' | 'gu' | 'hi' | 'en';
  ttsLiveStatus: TTSLiveStatus;
  onReplayAudio: (text: string, lang?: LanguageCode) => void;
  onStopSpeaking: () => void;
  onVoiceNewsCommand: (phrase: string) => void;
  onNavigate: (view: AppView) => void;
}

const CATEGORIES = [
  { id: 'gujarat', label: 'Gujarat', phrase: 'Aaje Gujarat na news sambhalavo.' },
  { id: 'india', label: 'India', phrase: 'India na news sambhalavo.' },
  { id: 'sports', label: 'Sports', phrase: 'Sports na news sambhalavo.' },
  { id: 'business', label: 'Business', phrase: 'Business na news sambhalavo.' },
  { id: 'weather', label: 'Weather', phrase: 'Aaje weather kevu che?' },
];

export function NewsView({
  activeNews,
  preferredLanguage,
  ttsLiveStatus,
  onReplayAudio,
  onStopSpeaking,
  onVoiceNewsCommand,
  onNavigate,
}: NewsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState(activeNews?.category || 'gujarat');
  const [articles, setArticles] = useState<NewsArticle[]>(activeNews?.articles || []);
  const [sourceType, setSourceType] = useState<'live' | 'demo'>(activeNews?.sourceType || 'demo');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeNews) {
      setSelectedCategory(activeNews.category);
      setArticles(activeNews.articles);
      setSourceType(activeNews.sourceType || 'demo');
    }
  }, [activeNews]);

  useEffect(() => {
    if (activeNews && activeNews.category === selectedCategory && activeNews.articles.length > 0) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    NewsVoiceService.getNews(selectedCategory)
      .then((res) => {
        if (!cancelled) {
          setArticles(res.articles);
          setSourceType(res.sourceType);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeNews, selectedCategory]);

  const fallbackLang: LanguageCode =
    preferredLanguage === 'auto' ? 'gu' : preferredLanguage;

  const activeTtsText =
    activeNews?.ttsText ||
    activeNews?.spokenSummary ||
    NewsVoiceService.createSpokenSummary(articles, fallbackLang);

  const activeSpeechLang: LanguageCode = activeNews?.language || fallbackLang;

  const renderAudioStatusLabel = () => {
    switch (ttsLiveStatus.ttsStatus) {
      case 'GENERATING_RESPONSE':
        return 'Generating response...';
      case 'GENERATING_AUDIO':
      case 'READY_TO_PLAY':
        return `Preparing voice (${ttsLiveStatus.ttsLanguage})...`;
      case 'PLAYING':
        return `Speaking (${ttsLiveStatus.ttsLanguage})...`;
      case 'COMPLETED':
        return 'Completed';
      case 'FAILED':
        return 'Voice response could not be played. Tap retry.';
      default:
        return null;
    }
  };

  const audioStatusLabel = renderAudioStatusLabel();

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
              News · Today&apos;s Headlines
            </h1>
            <span
              className={`px-3 py-1 rounded-xl text-xs font-bold uppercase ${
                sourceType === 'live'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-[var(--saarthi-surface-muted)] text-[var(--saarthi-text-muted)] border border-[var(--saarthi-border)]'
              }`}
            >
              {sourceType === 'live' ? 'Live Feed' : 'Demo Fallback'}
            </span>
          </div>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Say &ldquo;Aaje Gujarat na news sambhalavo&rdquo;, &ldquo;Sports na news sambhalavo&rdquo;, &ldquo;Next news&rdquo;, or &ldquo;Bas&rdquo;.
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

      {/* Category Voice Shortcuts */}
      <div className="flex flex-wrap gap-3">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                VoiceResponseService.unlockAudio();
                setSelectedCategory(cat.id);
                onVoiceNewsCommand(cat.phrase);
              }}
              className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-base font-semibold border transition-colors ${
                active
                  ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                  : 'bg-[var(--saarthi-surface)] text-[var(--saarthi-text)] border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Ask SAARTHI + Spoken Summary Banner */}
      <section className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border border-[var(--saarthi-accent)]/30 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Newspaper className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--saarthi-teal)] uppercase">
                {selectedCategory} · {activeSpeechLang.toUpperCase()}
              </p>
              <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                {activeNews?.headline || 'Ask SAARTHI about these news'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {ttsLiveStatus.ttsStatus === 'PLAYING' ? (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[var(--saarthi-danger)] text-white text-base font-bold inline-flex items-center gap-2 hover:opacity-95"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Stop (&ldquo;Bas&rdquo;)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  VoiceResponseService.unlockAudio();
                  onVoiceNewsCommand(
                    selectedCategory === 'weather'
                      ? 'Aaje weather kevu che?'
                      : `Aaje ${selectedCategory} na news sambhalavo.`
                  );
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 hover:brightness-105"
              >
                <Mic className="w-5 h-5" aria-hidden="true" />
                <span>Ask SAARTHI about these news</span>
              </button>
            )}
          </div>
        </div>

        {audioStatusLabel && (
          <div
            className={`px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              ttsLiveStatus.ttsStatus === 'FAILED'
                ? 'bg-[var(--saarthi-danger-soft)] border-[var(--saarthi-danger)]/40 text-[var(--saarthi-danger)]'
                : 'bg-white/80 border-[var(--saarthi-border)] text-[var(--saarthi-text)]'
            }`}
          >
            <span className="text-base font-semibold">{audioStatusLabel}</span>
            {ttsLiveStatus.ttsStatus === 'FAILED' && (
              <button
                type="button"
                onClick={() => {
                  VoiceResponseService.unlockAudio();
                  onReplayAudio(activeTtsText, activeSpeechLang);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--saarthi-danger)] text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Voice</span>
              </button>
            )}
          </div>
        )}

        {activeNews?.spokenSummary && (
          <p className="text-xl text-[var(--saarthi-text)] leading-relaxed">
            &ldquo;{activeNews.spokenSummary}&rdquo;
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              VoiceResponseService.unlockAudio();
              onReplayAudio(activeTtsText, activeSpeechLang);
            }}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-white border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:border-[var(--saarthi-accent)]"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Listen Again</span>
          </button>

          <button
            type="button"
            onClick={() => {
              VoiceResponseService.unlockAudio();
              onVoiceNewsCommand('Paheli news detail ma samjavo.');
            }}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-white border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] hover:border-[var(--saarthi-accent)]"
          >
            Explain First News
          </button>

          <button
            type="button"
            onClick={() => {
              VoiceResponseService.unlockAudio();
              onVoiceNewsCommand('Next news.');
            }}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-white border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:border-[var(--saarthi-accent)]"
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
            <span>Next News</span>
          </button>
        </div>
      </section>

      {/* Headlines List */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-5">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)] capitalize">
          {selectedCategory} Headlines
        </h2>

        {loading ? (
          <p className="text-lg text-[var(--saarthi-text-muted)]">Loading news items...</p>
        ) : articles.length === 0 ? (
          <p className="text-lg text-[var(--saarthi-text-muted)]">No headlines available right now.</p>
        ) : (
          <ul className="divide-y divide-[var(--saarthi-border)]">
            {articles.map((article, idx) => (
              <li key={article.id} className="py-5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="text-xl font-bold text-[var(--saarthi-text)]">
                      {idx + 1}. {article.title}
                    </h3>
                    <p className="text-base text-[var(--saarthi-text-muted)] leading-relaxed">
                      {article.summary}
                    </p>
                    <p className="text-sm text-[var(--saarthi-text-muted)]">
                      {article.source} · {article.publishedLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      VoiceResponseService.unlockAudio();
                      onReplayAudio(`${article.title}. ${article.summary}`, activeSpeechLang);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold inline-flex items-center gap-2 shrink-0 hover:bg-[var(--saarthi-surface-muted)]"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Listen</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
