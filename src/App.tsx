import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileNav } from './components/MobileNav';
import { TopBar } from './components/TopBar';
import { useVoiceRecorder } from './hooks/useVoiceRecorder';
import { ActivitiesView } from './pages/ActivitiesView';
import { CommunityView } from './pages/CommunityView';
import { DemoLoginView, type DemoProfileOption } from './pages/DemoLoginView';
import { EmergencyView } from './pages/EmergencyView';
import { FamilyView } from './pages/FamilyView';
import { FriendsView } from './pages/FriendsView';
import { GamesView } from './pages/GamesView';
import { HistoryView } from './pages/HistoryView';
import { HomeView } from './pages/HomeView';
import { MemoryView } from './pages/MemoryView';
import { NewsView } from './pages/NewsView';
import { OnboardingView } from './pages/OnboardingView';
import { OverviewView } from './pages/OverviewView';
import { PaymentAssistanceView } from './pages/PaymentAssistanceView';
import { RemindersView } from './pages/RemindersView';
import { SettingsView } from './pages/SettingsView';
import { TTSTestLabView } from './pages/TTSTestLabView';
import { api } from './services/api';
import {
  getLanguageAwareTTSError,
  mapLanguageToLocale,
  VoiceResponseService,
} from './services/voiceResponseService';
import {
  extractDisplayText,
  extractSpeechText,
  normalizeLanguageCode,
  normalizeText,
} from '../shared/textUtils.ts';
import type {
  AppSettings,
  AppView,
  BillItem,
  Contact,
  ConversationVoiceState,
  DemoUserSession,
  FriendProfile,
  LanguageCode,
  OverviewPayload,
  VoiceActionResult,
  VoiceState,
} from './types';

const DEMO_SESSION_STORAGE_KEY = 'saarthi_demo_session';

const PROTECTED_VIEWS = new Set<AppView>([
  'onboarding',
  'home',
  'history',
  'reminders',
  'family',
  'friends',
  'activities',
  'news',
  'games',
  'community',
  'safety',
  'payment-assistance',
  'memory',
  'settings',
  'emergency',
]);

function pathToView(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '' || clean === '/') return 'overview';
  if (clean === '/login') return 'login';
  if (clean === '/onboarding') return 'onboarding';
  if (clean === '/home') return 'home';
  if (clean === '/history') return 'history';
  if (clean === '/reminders') return 'reminders';
  if (clean === '/family') return 'family';
  if (clean === '/friends') return 'friends';
  if (clean === '/activities') return 'activities';
  if (clean === '/news') return 'news';
  if (clean === '/games') return 'games';
  if (clean === '/community') return 'community';
  if (clean === '/safety' || clean === '/emergency') return 'safety';
  if (clean === '/payment-assistance') return 'payment-assistance';
  if (clean === '/memory') return 'memory';
  if (clean === '/settings') return 'settings';
  if (clean === '/tts-lab') return 'tts-lab';
  return 'overview';
}

function viewToPath(view: AppView): string {
  if (view === 'overview') return '/';
  if (view === 'emergency') return '/safety';
  return `/${view}`;
}

function loadStoredSession(): DemoUserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoUserSession>;
    if (!parsed || typeof parsed.displayName !== 'string' || typeof parsed.sessionId !== 'string') {
      return null;
    }
    return {
      profileId: parsed.profileId || 'meena',
      displayName: parsed.displayName,
      roleLabel: parsed.roleLabel || 'Senior Citizen',
      preferredLanguage:
        parsed.preferredLanguage === 'hi' || parsed.preferredLanguage === 'en'
          ? parsed.preferredLanguage
          : 'gu',
      languageLabel: parsed.languageLabel || 'Gujarati',
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      sessionId: parsed.sessionId,
      createdAt: parsed.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function saveStoredSession(session: DemoUserSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [demoSession, setDemoSession] = useState<DemoUserSession | null>(() => loadStoredSession());
  const [currentView, setCurrentView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? pathToView(window.location.pathname) : 'overview'
  );
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [lastResult, setLastResult] = useState<VoiceActionResult | null>(null);
  const [conversationState, setConversationState] = useState<ConversationVoiceState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const viewStackRef = useRef<AppView[]>(['home']);

  const sessionId = demoSession?.sessionId || 'senior-default';

  const refreshOverview = useCallback(async () => {
    try {
      const data = await api.getOverview();
      setOverview(data);
    } catch (err) {
      console.error('Failed to refresh overview:', err);
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    void refreshOverview();
  }, [refreshOverview]);

  useEffect(() => {
    const onPopState = () => setCurrentView(pathToView(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((view: AppView, opts?: { replace?: boolean; skipStack?: boolean }) => {
    const normalizedView: AppView = view === 'emergency' ? 'safety' : view;
    setCurrentView(normalizedView);

    if (!opts?.skipStack && normalizedView !== 'overview' && normalizedView !== 'login' && normalizedView !== 'onboarding') {
      const stack = viewStackRef.current;
      if (stack[stack.length - 1] !== normalizedView) {
        stack.push(normalizedView);
        if (stack.length > 20) stack.shift();
      }
    }

    const targetPath = viewToPath(normalizedView);
    if (window.location.pathname !== targetPath) {
      if (opts?.replace) {
        window.history.replaceState({}, '', targetPath);
      } else {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Route guard for protected senior routes
  useEffect(() => {
    if (!demoSession && PROTECTED_VIEWS.has(currentView)) {
      navigate('login', { replace: true, skipStack: true });
    }
  }, [currentView, demoSession, navigate]);

  const navigateBack = useCallback(() => {
    const stack = viewStackRef.current;
    if (stack.length > 1) {
      stack.pop();
      const prev = stack[stack.length - 1] || 'home';
      navigate(prev, { skipStack: true });
    } else {
      navigate('home', { skipStack: true });
    }
  }, [navigate]);

  useEffect(() => {
    const settings = overview?.settings;
    if (!settings) return;
    document.documentElement.classList.toggle('high-contrast', Boolean(settings.highContrast));
    document.documentElement.classList.toggle('text-extra-large', settings.largeTextMode === 'extra-large');
  }, [overview?.settings]);

  const handleStateChange = useCallback((listening: boolean, transcribing: boolean) => {
    if (listening) {
      setVoiceState('LISTENING');
    } else if (transcribing) {
      setVoiceState('PROCESSING');
    }
  }, []);

  const handleRecorderError = useCallback((msg: string) => {
    setErrorMessage(msg);
    setVoiceState('ERROR');
  }, []);

  const processTranscriptRef = useRef(async (_t: string) => {});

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
    voiceSpeed: overview?.settings.voiceSpeed || 'normal',
    preferredLanguage: conversationState?.language || demoSession?.preferredLanguage || overview?.settings.preferredLanguage || 'gu',
    onTranscriptReady: (transcript) => {
      void processTranscriptRef.current(transcript);
    },
    onStateChange: handleStateChange,
    onError: handleRecorderError,
  });

  // Sync VoiceState with real audio lifecycle
  useEffect(() => {
    if (ttsLiveStatus.ttsStatus === 'PLAYING') {
      setVoiceState('RESPONDING');
    } else if (ttsLiveStatus.ttsStatus === 'COMPLETED') {
      setVoiceState(lastResult?.requiresConfirmation ? 'CONFIRMING' : 'COMPLETED');
    } else if (ttsLiveStatus.ttsStatus === 'FAILED') {
      setVoiceState(lastResult?.requiresConfirmation ? 'CONFIRMING' : 'ERROR');
    }
  }, [lastResult?.requiresConfirmation, ttsLiveStatus.ttsStatus]);

  const applyActionResult = useCallback(
    async (res: VoiceActionResult | null | undefined) => {
      if (!res || typeof res !== 'object') {
        console.error('SAARTHI voice pipeline error', {
          aiResponse: res,
          responseText: '',
        });
        setErrorMessage(getLanguageAwareTTSError('gu'));
        setVoiceState('ERROR');
        return;
      }

      const safeLanguage = normalizeLanguageCode(
        res.language,
        conversationState?.language || demoSession?.preferredLanguage || 'gu'
      );
      const displayResponse = extractDisplayText(res);
      const speakText = extractSpeechText(res) || displayResponse;
      const safeTranscript = normalizeText(res.transcript);

      if (res.stopSpeech) {
        stopSpeaking();
        const stoppedResult: VoiceActionResult = {
          ...res,
          transcript: safeTranscript,
          language: safeLanguage,
          ttsLanguage: res.ttsLanguage || mapLanguageToLocale(safeLanguage),
          spokenResponse: displayResponse || 'Stopped.',
          ttsText: '',
        };
        setLastResult(stoppedResult);
        setConversationState({
          language: safeLanguage,
          inputText: safeTranscript,
          intent: stoppedResult.intent,
          responseText: stoppedResult.spokenResponse,
          ttsText: '',
          ttsLanguage: stoppedResult.ttsLanguage,
          ttsStatus: 'IDLE',
          selectedProvider: 'gemini-3.8-flash-lite-tts',
          selectedVoice: 'Stopped',
          fallbackUsed: false,
          errorDetails: null,
        });
        setVoiceState('IDLE');
        await refreshOverview();
        return;
      }

      if (!speakText) {
        console.error('SAARTHI voice pipeline error', {
          transcript: safeTranscript,
          detectedLanguage: safeLanguage,
          aiResponse: res,
          responseText: speakText,
        });
        setErrorMessage(getLanguageAwareTTSError(safeLanguage));
        setVoiceState(res.requiresConfirmation ? 'CONFIRMING' : 'ERROR');
        return;
      }

      const safeResult: VoiceActionResult = {
        ...res,
        transcript: safeTranscript,
        language: safeLanguage,
        ttsLanguage: res.ttsLanguage || mapLanguageToLocale(safeLanguage),
        spokenResponse: displayResponse || speakText,
        ttsText: speakText,
      };

      setLastResult(safeResult);
      setConversationState({
        language: safeLanguage,
        inputText: safeTranscript,
        intent: safeResult.intent,
        responseText: safeResult.spokenResponse,
        ttsText: speakText,
        ttsLanguage: safeResult.ttsLanguage,
        ttsStatus: 'GENERATING_AUDIO',
        selectedProvider: 'gemini-3.8-flash-lite-tts',
        selectedVoice: 'Resolving...',
        fallbackUsed: false,
        errorDetails: null,
      });

      if (safeResult.navigateBack) {
        navigateBack();
      } else if (safeResult.targetView && safeResult.targetView !== currentView) {
        navigate(safeResult.targetView);
      }

      // Refresh overview data in background without delaying voice playback
      void refreshOverview();

      const speakResult = await speakResponse(
        speakText,
        safeLanguage,
        (doneResult) => {
          setConversationState((prev) =>
            prev
              ? {
                  ...prev,
                  ttsStatus: doneResult.status,
                  selectedProvider: doneResult.selectedProvider,
                  selectedVoice: doneResult.selectedVoice,
                  fallbackUsed: doneResult.fallbackUsed,
                  errorDetails: doneResult.errorDetails,
                }
              : null
          );
        },
        safeResult.spokenResponse
      );

      if (speakResult.status === 'FAILED') {
        setVoiceState(safeResult.requiresConfirmation ? 'CONFIRMING' : 'ERROR');
      }
    },
    [
      conversationState?.language,
      currentView,
      demoSession?.preferredLanguage,
      navigate,
      navigateBack,
      refreshOverview,
      speakResponse,
      stopSpeaking,
    ]
  );

  const handleProcessUtterance = useCallback(
    async (rawTranscript: unknown) => {
      VoiceResponseService.unlockAudio();
      const transcript = normalizeText(rawTranscript);
      if (!transcript) {
        setErrorMessage('Mane clear sambhalayu nathi. Please fari ek vaar bolo.');
        setVoiceState('ERROR');
        return;
      }

      setErrorMessage(null);
      setVoiceState('UNDERSTANDING');
      try {
        const res = await api.processVoiceUtterance(sessionId, transcript);
        setVoiceState('EXECUTING');
        await applyActionResult(res);
      } catch (err) {
        console.error('SAARTHI voice pipeline error', {
          transcript,
          detectedLanguage: conversationState?.language,
          error: err instanceof Error ? err.message : String(err),
        });
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Aa service currently available nathi. Thodi vaar pachi fari try kariye.'
        );
        setVoiceState('ERROR');
      }
    },
    [applyActionResult, conversationState?.language, sessionId]
  );

  processTranscriptRef.current = handleProcessUtterance;

  const handleToggleListen = useCallback(() => {
    VoiceResponseService.unlockAudio();
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setVoiceState(lastResult?.requiresConfirmation ? 'CONFIRMING' : 'IDLE');
  }, [lastResult?.requiresConfirmation, stopSpeaking]);

  const handleConfirmAction = useCallback(
    async (approved: boolean) => {
      VoiceResponseService.unlockAudio();
      setErrorMessage(null);
      setVoiceState('EXECUTING');
      try {
        const res = await api.confirmVoiceAction(sessionId, approved);
        await applyActionResult(res);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Aa service currently available nathi. Thodi vaar pachi fari try kariye.'
        );
        setVoiceState('ERROR');
      }
    },
    [applyActionResult, sessionId]
  );

  const handleAuthenticateBill = useCallback(
    async (billId: number) => {
      VoiceResponseService.unlockAudio();
      try {
        await api.authenticateBillPayment(billId);
        await refreshOverview();
        const lang: LanguageCode = lastResult?.language || demoSession?.preferredLanguage || 'en';
        const doneMsg =
          lang === 'gu' || lang === 'gu-en'
            ? {
                display: 'Secure authentication verified. Payment completed.',
                tts: 'સિક્યોર ઓથેન્ટિકેશન સફળ થયું છે. તમારું પેમેન્ટ પૂર્ણ થયું છે.',
              }
            : lang === 'hi' || lang === 'hi-en'
              ? {
                  display: 'सुरक्षित पुष्टि सफल रही। आपका भुगतान पूरा हो गया है।',
                  tts: 'सुरक्षित पुष्टि सफल रही। आपका भुगतान पूरा हो गया है।',
                }
              : {
                  display: 'Secure authentication verified. Payment completed.',
                  tts: 'Secure authentication verified. Payment completed.',
                };

        setLastResult((prev) =>
          prev && prev.activeBillPayment
            ? {
                ...prev,
                spokenResponse: doneMsg.display,
                ttsText: doneMsg.tts,
                activeBillPayment: { ...prev.activeBillPayment, status: 'completed' },
              }
            : prev
        );
        await speakResponse(doneMsg.tts, lang);
      } catch {
        setErrorMessage('Aa service currently available nathi. Thodi vaar pachi fari try kariye.');
      }
    },
    [demoSession?.preferredLanguage, lastResult?.language, refreshOverview, speakResponse]
  );

  const handleEndCall = useCallback(() => {
    setLastResult((prev) => (prev ? { ...prev, activeCall: null } : prev));
    setVoiceState('IDLE');
  }, []);

  const handleReplayAudio = useCallback(
    (textOrResponse: unknown, lang?: unknown) => {
      VoiceResponseService.unlockAudio();
      const targetLang = normalizeLanguageCode(
        lang ?? conversationState?.language ?? lastResult?.language ?? demoSession?.preferredLanguage,
        'gu'
      );
      const textForSpeech = extractSpeechText(textOrResponse);
      if (!textForSpeech) {
        console.error('SAARTHI voice pipeline error: replay skipped on empty text', {
          detectedLanguage: targetLang,
          responseText: textOrResponse,
        });
        return;
      }
      void speakResponse(textForSpeech, targetLang, undefined, lastResult?.spokenResponse);
    },
    [conversationState?.language, demoSession?.preferredLanguage, lastResult?.language, speakResponse]
  );

  const handleResetSession = useCallback(async () => {
    stopSpeaking();
    await api.resetVoiceSession(sessionId);
    setLastResult(null);
    setConversationState(null);
    setErrorMessage(null);
    setVoiceState('IDLE');
  }, [sessionId, stopSpeaking]);

  const handleUpdateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const updated = await api.updateSettings(partial);
      setOverview((prev) => (prev ? { ...prev, settings: updated.settings } : prev));
    },
    []
  );

  const handleSelectProfile = useCallback(
    async (profile: DemoProfileOption) => {
      VoiceResponseService.unlockAudio();
      stopSpeaking();
      const newSessionId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `senior-${profile.profileId}-${crypto.randomUUID().slice(0, 6)}`
          : `senior-${profile.profileId}`;

      const nextSession: DemoUserSession = {
        profileId: profile.profileId,
        displayName: profile.displayName,
        roleLabel: profile.roleLabel,
        preferredLanguage: profile.preferredLanguage,
        languageLabel: profile.languageLabel,
        onboardingCompleted: false,
        sessionId: newSessionId,
        createdAt: new Date().toISOString(),
      };

      saveStoredSession(nextSession);
      setDemoSession(nextSession);
      setLastResult(null);
      setConversationState(null);
      setErrorMessage(null);
      setVoiceState('IDLE');
      viewStackRef.current = ['home'];

      try {
        await api.updateSettings({ preferredLanguage: profile.preferredLanguage });
        await refreshOverview();
      } catch {
        // Non-blocking
      }

      navigate('onboarding', { skipStack: true });
    },
    [navigate, refreshOverview, stopSpeaking]
  );

  const handleCompleteOnboarding = useCallback(
    async (preferredLanguage: 'gu' | 'hi' | 'en') => {
      const languageLabel =
        preferredLanguage === 'hi' ? 'Hindi' : preferredLanguage === 'en' ? 'English' : 'Gujarati';

      setDemoSession((prev) => {
        if (!prev) return prev;
        const updated: DemoUserSession = {
          ...prev,
          preferredLanguage,
          languageLabel,
          onboardingCompleted: true,
        };
        saveStoredSession(updated);
        return updated;
      });

      try {
        await api.updateSettings({ preferredLanguage });
        await refreshOverview();
      } catch {
        // Non-blocking
      }
    },
    [refreshOverview]
  );

  const handleLogout = useCallback(() => {
    stopSpeaking();
    void api.resetVoiceSession(sessionId).catch(() => {});
    saveStoredSession(null);
    setDemoSession(null);
    setLastResult(null);
    setConversationState(null);
    setErrorMessage(null);
    setVoiceState('IDLE');
    viewStackRef.current = ['home'];
    navigate('overview', { replace: true, skipStack: true });
  }, [navigate, sessionId, stopSpeaking]);

  const settings = overview?.settings || {
    preferredLanguage: 'auto',
    voiceSpeed: 'normal',
    trustedContactName: 'Rahul Patel',
    emergencyNumber: '+91 98250 11223',
    emergencyPhrase: 'Mane padi gayu / Help me',
    confirmBeforeEmergency: true,
    largeTextMode: 'large',
    highContrast: false,
  };

  if (currentView === 'overview') {
    return (
      <ErrorBoundary>
        <OverviewView activeSession={demoSession} onNavigate={(v) => navigate(v, { skipStack: true })} />
      </ErrorBoundary>
    );
  }

  if (currentView === 'login') {
    return (
      <ErrorBoundary>
        <DemoLoginView
          onSelectProfile={(p) => void handleSelectProfile(p)}
          onNavigate={(v) => navigate(v, { skipStack: true })}
        />
      </ErrorBoundary>
    );
  }

  if (currentView === 'onboarding' && demoSession) {
    return (
      <ErrorBoundary>
        <OnboardingView
          session={demoSession}
          onCompleteOnboarding={handleCompleteOnboarding}
          onNavigate={(v) => navigate(v, { skipStack: v !== 'home' })}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] pb-24 lg:pb-12">
        <TopBar
          currentView={currentView}
          displayName={demoSession?.displayName}
          onNavigate={(v) => navigate(v)}
          onLogout={handleLogout}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          {loadingInitial ? (
            <div className="py-20 text-center text-xl text-[var(--saarthi-text-muted)]">
              Loading SAARTHI...
            </div>
          ) : (
            <>
              {currentView === 'home' && (
                <HomeView
                  displayName={demoSession?.displayName}
                  preferredLanguage={settings.preferredLanguage}
                  voiceState={voiceState}
                  ttsLiveStatus={ttsLiveStatus}
                  interimTranscript={interimTranscript}
                  micPermissionError={micPermissionError}
                  errorMessage={errorMessage}
                  lastResult={lastResult}
                  recentHistory={overview?.history || []}
                  onToggleListen={handleToggleListen}
                  onStopSpeaking={handleStopSpeaking}
                  onSubmitTextUtterance={(text) => void handleProcessUtterance(text)}
                  onConfirmAction={(approved) => void handleConfirmAction(approved)}
                  onSelectContact={(contact: Contact) => void handleProcessUtterance(contact.name)}
                  onSelectGameOption={(opt: string) => void handleProcessUtterance(opt)}
                  onAuthenticateBill={(id: number) => void handleAuthenticateBill(id)}
                  onEndCall={handleEndCall}
                  onReplayAudio={handleReplayAudio}
                  onResetSession={() => void handleResetSession()}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'reminders' && (
                <RemindersView
                  reminders={overview?.reminders || []}
                  onToggleReminder={async (id) => {
                    await api.toggleReminder(id);
                    await refreshOverview();
                  }}
                  onDeleteReminder={async (id) => {
                    await api.deleteReminder(id);
                    await refreshOverview();
                  }}
                  onSpeakNew={() => {
                    navigate('home');
                    void startRecording();
                  }}
                />
              )}

              {currentView === 'family' && (
                <FamilyView
                  contacts={overview?.contacts || []}
                  bills={overview?.bills || []}
                  onAddContact={async (input) => {
                    await api.addContact(input);
                    await refreshOverview();
                  }}
                  onVoiceCallContact={(c: Contact) => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance(`Call ${c.name}`);
                  }}
                  onVoicePayBill={(b: BillItem) => {
                    VoiceResponseService.unlockAudio();
                    void handleProcessUtterance(`Pay my ${b.serviceType} bill`);
                  }}
                />
              )}

              {currentView === 'friends' && (
                <FriendsView
                  friends={overview?.friends || []}
                  activities={overview?.activities || []}
                  onVoiceCallFriend={(friend: FriendProfile) => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance(`${friend.name} ne call karo.`);
                  }}
                  onVoiceMessageFriend={(friend: FriendProfile) => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance(`${friend.name} ne message moklo.`);
                  }}
                  onInviteToActivity={async (activityId, friendName) => {
                    await api.inviteFriendToActivity(activityId, friendName);
                    await refreshOverview();
                  }}
                  onVoicePrompt={(phrase) => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance(phrase);
                  }}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'activities' && (
                <ActivitiesView
                  activities={overview?.activities || []}
                  friends={overview?.friends || []}
                  onToggleJoin={async (id, joined) => {
                    await api.toggleActivity(id, joined);
                    await refreshOverview();
                  }}
                  onInviteFriend={async (activityId, friendName) => {
                    await api.inviteFriendToActivity(activityId, friendName);
                    await refreshOverview();
                  }}
                  onVoiceCommand={(phrase) => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance(phrase);
                  }}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'news' && (
                <NewsView
                  activeNews={lastResult?.activeNews || null}
                  preferredLanguage={settings.preferredLanguage}
                  ttsLiveStatus={ttsLiveStatus}
                  onReplayAudio={handleReplayAudio}
                  onStopSpeaking={handleStopSpeaking}
                  onVoiceNewsCommand={(phrase) => void handleProcessUtterance(phrase)}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'games' && (
                <GamesView
                  activeGame={lastResult?.activeGame || null}
                  lastSpokenResponse={lastResult?.spokenResponse || null}
                  lastTtsText={lastResult?.ttsText || null}
                  lastLanguage={lastResult?.language || demoSession?.preferredLanguage || 'gu'}
                  isBusy={
                    voiceState === 'PROCESSING' ||
                    voiceState === 'UNDERSTANDING' ||
                    voiceState === 'EXECUTING'
                  }
                  onSelectGameOption={(opt) => void handleProcessUtterance(opt)}
                  onStartGameCommand={(phrase) => void handleProcessUtterance(phrase)}
                  onSpeakAnswer={() => {
                    navigate('home');
                    void startRecording();
                  }}
                  onReplayAudio={handleReplayAudio}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'community' && (
                <CommunityView
                  profiles={overview?.communityProfiles || []}
                  events={overview?.communityEvents || []}
                  onPlanByVoice={() => {
                    navigate('home');
                    void startRecording();
                  }}
                />
              )}

              {(currentView === 'safety' || currentView === 'emergency') && (
                <EmergencyView
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onTriggerVoiceEmergency={() => {
                    VoiceResponseService.unlockAudio();
                    navigate('home');
                    void handleProcessUtterance('Help me');
                  }}
                />
              )}

              {currentView === 'payment-assistance' && (
                <PaymentAssistanceView
                  bills={overview?.bills || []}
                  lastResult={lastResult}
                  onVoicePayBill={(b) => void handleProcessUtterance(`Pay my ${b.serviceType} bill`)}
                  onConfirmAction={(approved) => void handleConfirmAction(approved)}
                  onAuthenticateBill={(id) => void handleAuthenticateBill(id)}
                  onNavigate={(v) => navigate(v)}
                />
              )}

              {currentView === 'memory' && (
                <MemoryView
                  memories={overview?.memories || []}
                  onUpdateMemory={async (id, keyLabel, valueText) => {
                    await api.updateMemory(id, keyLabel, valueText);
                    await refreshOverview();
                  }}
                  onDeleteMemory={async (id) => {
                    await api.deleteMemory(id);
                    await refreshOverview();
                  }}
                />
              )}

              {currentView === 'history' && (
                <HistoryView
                  history={overview?.history || []}
                  onReplayAudio={(text, lang) => handleReplayAudio(text, lang)}
                />
              )}

              {currentView === 'settings' && (
                <SettingsView
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onNavigate={(v) => navigate(v)}
                  onLogout={handleLogout}
                />
              )}

              {currentView === 'tts-lab' && (
                <TTSTestLabView
                  voiceSpeed={settings.voiceSpeed}
                  onBack={() => navigate('settings')}
                />
              )}
            </>
          )}
        </main>

        <MobileNav currentView={currentView} onNavigate={(v) => navigate(v)} />
      </div>
    </ErrorBoundary>
  );
}
