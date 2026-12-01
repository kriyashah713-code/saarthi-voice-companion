import { ArrowLeft, ArrowRight, CheckCircle2, Send, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { VoiceOrb } from '../components/VoiceOrb';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { VoiceResponseService } from '../services/voiceResponseService';
import { normalizeText } from '../../shared/textUtils.ts';
import type { AppView, DemoUserSession, LanguageCode, VoiceState } from '../types';

interface OnboardingViewProps {
  session: DemoUserSession;
  onCompleteOnboarding: (preferredLanguage: 'gu' | 'hi' | 'en') => Promise<void>;
  onNavigate: (view: AppView) => void;
}

function getInitialGreeting(session: DemoUserSession): {
  display: string;
  tts: string;
  lang: LanguageCode;
  suggestedAnswer: string;
} {
  if (session.preferredLanguage === 'hi') {
    return {
      display: `Namaste ${session.displayName}. Main SAARTHI hoon. Aap mujhse Gujarati, Hindi ya English mein baat kar sakte hain. Main aapko kis bhasha mein jawab doon?`,
      tts: `नमस्ते ${session.displayName}। मैं सारथी हूँ। आप मुझसे गुजराती, हिंदी या अंग्रेज़ी में बात कर सकते हैं। मैं आपको किस भाषा में जवाब दूँ?`,
      lang: 'hi',
      suggestedAnswer: 'Hindi mein.',
    };
  }
  if (session.preferredLanguage === 'en') {
    return {
      display: `Hello ${session.displayName}. I am SAARTHI. You can talk to me in Gujarati, Hindi, or English. Which language would you like me to answer in?`,
      tts: `Hello ${session.displayName}. I am SAARTHI. You can talk to me in Gujarati, Hindi, or English. Which language would you like me to answer in?`,
      lang: 'en',
      suggestedAnswer: 'English please.',
    };
  }
  return {
    display: `Namaste ${session.displayName}. Hu SAARTHI chu. Tame mari sathe Gujarati, Hindi ke English ma vaat kari shako cho. Tamne hu kai bhasha ma jawab aapu?`,
    tts: `નમસ્તે ${session.displayName}. હું સારથી છું. તમે મારી સાથે ગુજરાતી, હિન્દી કે અંગ્રેજીમાં વાત કરી શકો છો. તમને હું કઈ ભાષામાં જવાબ આપું?`,
    lang: 'gu',
    suggestedAnswer: 'Gujarati ma.',
  };
}

function detectPreferredLangChoice(
  text: string,
  fallback: 'gu' | 'hi' | 'en'
): 'gu' | 'hi' | 'en' {
  const lower = normalizeText(text).toLowerCase();
  if (lower.includes('hindi') || lower.includes('हिन्दी') || lower.includes('हिंदी') || lower.includes('mein')) {
    return 'hi';
  }
  if (lower.includes('english') || lower.includes('angrezi') || lower.includes('અંગ્રેજી')) {
    return 'en';
  }
  if (lower.includes('gujarati') || lower.includes('ગુજરાતી') || lower.includes('guj')) {
    return 'gu';
  }
  return fallback;
}

function getConfirmationMessage(lang: 'gu' | 'hi' | 'en'): { display: string; tts: string } {
  if (lang === 'hi') {
    return {
      display: 'Perfect. Ab aap mujhse bas baat karke apne saare kaam karva sakte hain.',
      tts: 'बिल्कुल ठीक। अब आप मुझसे बस बात करके अपने सारे काम करवा सकते हैं।',
    };
  }
  if (lang === 'en') {
    return {
      display: 'Perfect. Now you can simply talk to me to get everything done.',
      tts: 'Perfect. Now you can simply talk to me to get everything done.',
    };
  }
  return {
    display: 'Perfect. Have tame mane simply vaat kari ne tamaru kaam karavi shako cho.',
    tts: 'પરફેક્ટ. હવે તમે મને સિમ્પલી વાત કરીને તમારું કામ કરાવી શકો છો.',
  };
}

export function OnboardingView({
  session,
  onCompleteOnboarding,
  onNavigate,
}: OnboardingViewProps) {
  const initialGreeting = getInitialGreeting(session);
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [spokenPrompt, setSpokenPrompt] = useState(initialGreeting.display);
  const [spokenTtsText, setSpokenTtsText] = useState(initialGreeting.tts);
  const [activeLang, setActiveLang] = useState<LanguageCode>(initialGreeting.lang);
  const [userReply, setUserReply] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [chosenLang, setChosenLang] = useState<'gu' | 'hi' | 'en' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const greetedRef = useRef(false);

  const handleLanguageReplyRef = useRef(async (_text: string) => {});

  const {
    isRecording,
    ttsLiveStatus,
    interimTranscript,
    micPermissionError,
    startRecording,
    stopRecording,
    speakResponse,
    stopSpeaking,
  } = useVoiceRecorder({
    voiceSpeed: 'normal',
    onTranscriptReady: (transcript) => {
      void handleLanguageReplyRef.current(transcript);
    },
    onStateChange: (listening, transcribing) => {
      if (listening) setVoiceState('LISTENING');
      else if (transcribing) setVoiceState('PROCESSING');
    },
    onError: (msg) => {
      setErrorMsg(msg);
      setVoiceState('ERROR');
    },
  });

  useEffect(() => {
    if (ttsLiveStatus.ttsStatus === 'PLAYING') {
      setVoiceState('RESPONDING');
    } else if (ttsLiveStatus.ttsStatus === 'COMPLETED') {
      setVoiceState(chosenLang ? 'COMPLETED' : 'IDLE');
    } else if (ttsLiveStatus.ttsStatus === 'FAILED') {
      setVoiceState('IDLE');
    }
  }, [chosenLang, ttsLiveStatus.ttsStatus]);

  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    void speakResponse(initialGreeting.tts, initialGreeting.lang, undefined, initialGreeting.display);
  }, [initialGreeting.display, initialGreeting.lang, initialGreeting.tts, speakResponse]);

  const processChoice = useCallback(
    async (rawText: string) => {
      VoiceResponseService.unlockAudio();
      const cleaned = normalizeText(rawText);
      if (!cleaned) {
        setErrorMsg('Please tell me your preferred language (Gujarati, Hindi, or English).');
        setVoiceState('IDLE');
        return;
      }
      setErrorMsg(null);
      setUserReply(cleaned);
      setVoiceState('UNDERSTANDING');

      const selected = detectPreferredLangChoice(cleaned, session.preferredLanguage);
      await onCompleteOnboarding(selected);
      setChosenLang(selected);

      const confirm = getConfirmationMessage(selected);
      setSpokenPrompt(confirm.display);
      setSpokenTtsText(confirm.tts);
      setActiveLang(selected);
      await speakResponse(confirm.tts, selected, undefined, confirm.display);
      setVoiceState('COMPLETED');
    },
    [onCompleteOnboarding, session.preferredLanguage, speakResponse]
  );

  handleLanguageReplyRef.current = processChoice;

  const handleSubmitText = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeText(typedInput);
    if (!cleaned) return;
    setTypedInput('');
    void processChoice(cleaned);
  };

  return (
    <div className="min-h-screen bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] flex flex-col">
      <header className="bg-[var(--saarthi-surface)] border-b border-[var(--saarthi-border)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onNavigate('login');
            }}
            className="min-h-[44px] px-3 py-2 rounded-xl text-base font-semibold text-[var(--saarthi-text-muted)] hover:text-[var(--saarthi-text)] inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span>Switch Profile</span>
          </button>
          <span className="text-base font-semibold text-[var(--saarthi-teal)]">
            Voice Onboarding · {session.displayName}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-7 sm:p-10 flex flex-col items-center text-center space-y-7">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center justify-center gap-3">
              <p className="text-sm font-bold uppercase tracking-wider text-[var(--saarthi-accent)]">
                SAARTHI Greeting
              </p>
              <button
                type="button"
                onClick={() => {
                  VoiceResponseService.unlockAudio();
                  void speakResponse(spokenTtsText, activeLang);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--saarthi-surface-muted)]"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Hear Greeting</span>
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold font-display text-[var(--saarthi-text)] leading-snug">
              "{spokenPrompt}"
            </h1>

            {userReply && (
              <p className="text-lg font-medium text-[var(--saarthi-teal)]">
                You said: "{userReply}"
              </p>
            )}
          </div>

          <VoiceOrb
            voiceState={voiceState}
            interimTranscript={interimTranscript}
            onToggleListen={() => {
              VoiceResponseService.unlockAudio();
              if (isRecording) stopRecording();
              else void startRecording();
            }}
            onStopSpeaking={stopSpeaking}
          />

          {(micPermissionError || errorMsg) && (
            <p className="text-base text-[var(--saarthi-danger)] bg-[var(--saarthi-danger-soft)] px-4 py-3 rounded-2xl max-w-lg">
              {micPermissionError || errorMsg}
            </p>
          )}

          {/* Language Voice Quick Choices */}
          <div className="w-full max-w-xl space-y-3 pt-2 border-t border-[var(--saarthi-border)]">
            <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">
              Speak your language or tap a choice:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Gujarati ma.', lang: 'gu' as const },
                { label: 'Hindi mein.', lang: 'hi' as const },
                { label: 'English please.', lang: 'en' as const },
              ].map((opt) => (
                <button
                  key={opt.lang}
                  type="button"
                  onClick={() => void processChoice(opt.label)}
                  className={`min-h-[50px] px-4 py-3 rounded-2xl border text-base font-semibold transition-colors ${
                    chosenLang === opt.lang
                      ? 'bg-[var(--saarthi-accent)] text-white border-[var(--saarthi-accent)]'
                      : 'bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] border-[var(--saarthi-border)] hover:border-[var(--saarthi-accent)]'
                  }`}
                >
                  "{opt.label}"
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmitText} className="flex items-center gap-2 pt-2">
              <label htmlFor="onboarding-voice-text" className="sr-only">
                Type preferred language
              </label>
              <input
                id="onboarding-voice-text"
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder={`Try saying "${initialGreeting.suggestedAnswer}"`}
                className="flex-1 min-h-[48px] px-4 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
              />
              <button
                type="submit"
                disabled={!normalizeText(typedInput)}
                aria-label="Confirm language"
                className="min-h-[48px] min-w-[48px] px-4 rounded-2xl bg-[var(--saarthi-accent)] text-white flex items-center justify-center disabled:opacity-40"
              >
                <Send className="w-5 h-5" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="w-full pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            {chosenLang ? (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onNavigate('home');
                }}
                className="w-full sm:w-auto min-h-[56px] px-9 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold inline-flex items-center justify-center gap-3 hover:brightness-105 transition-all"
              >
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                <span>Start SAARTHI</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  stopSpeaking();
                  await onCompleteOnboarding(session.preferredLanguage);
                  onNavigate('home');
                }}
                className="min-h-[48px] px-6 py-3 rounded-2xl border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text-muted)] hover:text-[var(--saarthi-text)] hover:bg-[var(--saarthi-surface-muted)]"
              >
                Continue to SAARTHI Home →
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
