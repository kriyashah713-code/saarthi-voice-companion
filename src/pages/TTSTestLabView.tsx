import { ArrowLeft, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import {
  getLanguageAwareTTSError,
  mapLanguageToLocale,
  VoiceResponseService,
} from '../services/voiceResponseService';
import { normalizeLanguageCode, normalizeText } from '../../shared/textUtils.ts';
import type { AudioLifecycleState, LanguageCode, LanguageVoiceConfigEntry, TTSLocale } from '../types';

interface TTSTestLabViewProps {
  voiceSpeed: 'slow' | 'normal';
  onBack: () => void;
}

interface PresetSentence {
  id: string;
  label: string;
  language: LanguageCode;
  displayText: string;
  ttsText: string;
}

const PRESET_TESTS: PresetSentence[] = [
  {
    id: 'gu',
    label: 'Gujarati',
    language: 'gu',
    displayText: 'Namaste. Hu SAARTHI chu. Tamari vaat sambhalva mate taiyar chu.',
    ttsText: 'નમસ્તે. હું સારથી છું. તમારી વાત સાંભળવા માટે તૈયાર છું.',
  },
  {
    id: 'hi',
    label: 'Hindi',
    language: 'hi',
    displayText: 'नमस्ते। मैं सारथी हूँ। मैं आपकी बात सुनने के लिए तैयार हूँ।',
    ttsText: 'नमस्ते। मैं सारथी हूँ। मैं आपकी बात सुनने के लिए तैयार हूँ।',
  },
  {
    id: 'en',
    label: 'English',
    language: 'en',
    displayText: "Hello. I'm SAARTHI. I'm ready to listen.",
    ttsText: "Hello. I'm SAARTHI. I'm ready to listen.",
  },
  {
    id: 'gu-en',
    label: 'Mixed Gujarati-English',
    language: 'gu-en',
    displayText: 'Barabar. Kal 8 baje medicine no reminder muki daish.',
    ttsText: 'બરાબર. કાલે 8 વાગ્યે medicine નો reminder મૂકી દઈશ.',
  },
  {
    id: 'hi-en',
    label: 'Mixed Hindi-English',
    language: 'hi-en',
    displayText: 'Theek hai. Kal 8 baje medicine ka reminder laga dunga.',
    ttsText: 'ठीक है। कल 8 बजे medicine का reminder लगा दूँगा।',
  },
];

export function TTSTestLabView({ voiceSpeed, onBack }: TTSTestLabViewProps) {
  const [voiceConfig, setVoiceConfig] = useState<Record<LanguageCode, LanguageVoiceConfigEntry> | null>(null);
  const [selectedLang, setSelectedLang] = useState<LanguageCode>('gu');
  const [customText, setCustomText] = useState(PRESET_TESTS[0].ttsText);
  const [simulatePrimaryFail, setSimulatePrimaryFail] = useState(false);
  const [simulateServerFail, setSimulateServerFail] = useState(false);

  const [detectedLanguage, setDetectedLanguage] = useState<LanguageCode>('gu');
  const [ttsLocale, setTtsLocale] = useState<TTSLocale>('gu-IN');
  const [selectedProvider, setSelectedProvider] = useState<string>('—');
  const [selectedVoice, setSelectedVoice] = useState<string>('—');
  const [audioGenStatus, setAudioGenStatus] = useState<AudioLifecycleState>('IDLE');
  const [playbackStatus, setPlaybackStatus] = useState<string>('Idle');
  const [fallbackUsed, setFallbackUsed] = useState<boolean>(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<{ text: string; lang: LanguageCode } | null>(null);

  useEffect(() => {
    api
      .getTTSConfig()
      .then((res) => setVoiceConfig(res.voiceConfig))
      .catch((err) => console.error('Failed to load TTS config:', err));
  }, []);

  const runSynthesisTest = async (rawText: unknown, rawLang: unknown) => {
    VoiceResponseService.unlockAudio();
    const text = normalizeText(rawText);
    const lang = normalizeLanguageCode(rawLang, 'en');
    const locale = mapLanguageToLocale(lang);
    setLastPayload({ text, lang });
    setDetectedLanguage(lang);
    setTtsLocale(locale);
    setErrorDetails(null);
    setUserError(null);
    setFallbackUsed(false);

    if (!text) {
      setAudioGenStatus('FAILED');
      setPlaybackStatus('Playback failed');
      setSelectedProvider('none');
      setSelectedVoice('none');
      setErrorDetails('Voice response text is empty');
      setUserError(getLanguageAwareTTSError(lang));
      return;
    }

    setAudioGenStatus('GENERATING_AUDIO');
    setPlaybackStatus('Requesting audio synthesis...');

    try {
      const result = await VoiceResponseService.speak(
        { text, language: lang },
        {
          speed: voiceSpeed,
          simulatePrimaryFailure: simulatePrimaryFail,
          simulateServerFailure: simulateServerFail,
          onStatusChange: (status, meta) => {
            setAudioGenStatus(status);
            if (meta?.ttsLanguage) setTtsLocale(meta.ttsLanguage);
            if (meta?.selectedProvider) setSelectedProvider(meta.selectedProvider);
            if (meta?.selectedVoice) setSelectedVoice(meta.selectedVoice);
            if (typeof meta?.fallbackUsed === 'boolean') setFallbackUsed(meta.fallbackUsed);
            if (meta?.errorDetails) setErrorDetails(meta.errorDetails);
            if (meta?.userErrorMessage) setUserError(meta.userErrorMessage);

            if (status === 'GENERATING_AUDIO') setPlaybackStatus('Synthesizing audio buffer...');
            else if (status === 'READY_TO_PLAY') setPlaybackStatus('Audio ready · starting playback');
            else if (status === 'PLAYING') setPlaybackStatus('Playing audio');
            else if (status === 'COMPLETED') setPlaybackStatus('Playback completed');
            else if (status === 'FAILED') setPlaybackStatus('Playback failed');
          },
        }
      );

      setAudioGenStatus(result.status);
      setSelectedProvider(result.selectedProvider);
      setSelectedVoice(result.selectedVoice);
      setFallbackUsed(result.fallbackUsed);
      setErrorDetails(result.errorDetails);
      setUserError(result.userErrorMessage);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAudioGenStatus('FAILED');
      setPlaybackStatus('Playback failed');
      setErrorDetails(msg);
      setUserError(getLanguageAwareTTSError(lang));
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 text-base font-semibold text-[var(--saarthi-accent)] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Settings</span>
          </button>
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            TTS Test Lab
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Internal developer diagnostic console for multilingual voice synthesis, fallback verification, and audio playback.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            VoiceResponseService.stop();
            setAudioGenStatus('IDLE');
            setPlaybackStatus('Stopped');
          }}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-base font-semibold inline-flex items-center gap-2 shrink-0"
        >
          <Square className="w-4 h-4" aria-hidden="true" />
          <span>Stop Audio</span>
        </button>
      </div>

      {/* 5 Language Quick Tests */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-5">
        <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
          Predefined Multilingual Voice Tests
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PRESET_TESTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSelectedLang(preset.language);
                setCustomText(preset.ttsText);
                void runSynthesisTest(preset.ttsText, preset.language);
              }}
              className="min-h-[88px] p-5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] hover:border-[var(--saarthi-accent)] text-left flex flex-col justify-between gap-2 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-[var(--saarthi-accent)]">{preset.label}</span>
                <Volume2 className="w-5 h-5 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--saarthi-text)]">"{preset.displayText}"</p>
            </button>
          ))}
        </div>

        {/* Failure & Fallback Toggles */}
        <div className="pt-4 border-t border-[var(--saarthi-border)] flex flex-wrap gap-6">
          <label className="flex items-center gap-3 text-base cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={simulatePrimaryFail}
              onChange={(e) => setSimulatePrimaryFail(e.target.checked)}
              className="w-5 h-5 accent-[var(--saarthi-accent)]"
            />
            <span>Simulate Primary Provider Failure (test Secondary Gemini TTS fallback)</span>
          </label>
          <label className="flex items-center gap-3 text-base cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={simulateServerFail}
              onChange={(e) => setSimulateServerFail(e.target.checked)}
              className="w-5 h-5 accent-[var(--saarthi-accent)]"
            />
            <span>Simulate Full Server TTS Outage (test Native fallback & error recovery)</span>
          </label>
        </div>
      </section>

      {/* Live Diagnostics Panel */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
            Live Audio Pipeline Diagnostics
          </h2>
          {audioGenStatus === 'PLAYING' && (
            <span className="text-base font-bold text-[var(--saarthi-teal)]">🔊 Speaking...</span>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Detected Language</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1">
              {detectedLanguage} ({ttsLocale})
            </dd>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Selected Provider</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1 truncate">{selectedProvider}</dd>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Selected Voice</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1">{selectedVoice}</dd>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Audio Generation Status</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1">{audioGenStatus}</dd>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Playback Status</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1">{playbackStatus}</dd>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)]">
            <dt className="text-sm text-[var(--saarthi-text-muted)]">Fallback Used</dt>
            <dd className="text-lg font-bold text-[var(--saarthi-text)] mt-1">{fallbackUsed ? 'YES' : 'NO'}</dd>
          </div>
        </dl>

        {(errorDetails || userError) && (
          <div className="p-5 rounded-2xl bg-[var(--saarthi-danger-soft)] border border-[var(--saarthi-danger)]/40 space-y-3">
            {userError && <p className="text-lg font-bold text-[var(--saarthi-danger)]">{userError}</p>}
            {errorDetails && (
              <p className="text-sm font-mono text-[var(--saarthi-text)] break-words">
                Error details: {errorDetails}
              </p>
            )}
            {lastPayload && (
              <button
                type="button"
                onClick={() => void runSynthesisTest(lastPayload.text, lastPayload.lang)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--saarthi-danger)] text-white font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Audio</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Custom Phrase Tester */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">Custom Voice Test</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value as LanguageCode)}
            className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base font-medium"
          >
            <option value="gu">Gujarati (gu-IN)</option>
            <option value="hi">Hindi (hi-IN)</option>
            <option value="en">English (en-IN)</option>
            <option value="gu-en">Mixed Gujarati-English (gu-IN)</option>
            <option value="hi-en">Mixed Hindi-English (hi-IN)</option>
          </select>
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            className="sm:col-span-2 min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
          />
          <button
            type="button"
            onClick={() => void runSynthesisTest(customText, selectedLang)}
            className="min-h-[48px] px-5 rounded-xl bg-[var(--saarthi-accent)] text-white font-semibold inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Synthesize & Play</span>
          </button>
        </div>
      </section>

      {/* Verified Startup Configuration */}
      {voiceConfig && (
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
            Verified Language → Voice Configuration
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--saarthi-border)] text-sm text-[var(--saarthi-text-muted)]">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">TTS Locale</th>
                  <th className="py-2 pr-4">Primary Provider</th>
                  <th className="py-2 pr-4">Primary Voice</th>
                  <th className="py-2 pr-4">Fallback Provider</th>
                  <th className="py-2">Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--saarthi-border)] text-base">
                {(Object.keys(voiceConfig) as LanguageCode[]).map((key) => {
                  const row = voiceConfig[key];
                  return (
                    <tr key={key}>
                      <td className="py-3 pr-4 font-bold">{key}</td>
                      <td className="py-3 pr-4 tabular-nums">{row.language}</td>
                      <td className="py-3 pr-4">{row.provider}</td>
                      <td className="py-3 pr-4">{row.voice}</td>
                      <td className="py-3 pr-4">{row.fallbackProvider} ({row.fallbackVoice})</td>
                      <td className="py-3 font-semibold">{row.verified ? 'Verified' : 'Fallback'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
