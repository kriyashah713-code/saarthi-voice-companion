export type VoiceState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'UNDERSTANDING'
  | 'CONFIRMING'
  | 'EXECUTING'
  | 'RESPONDING'
  | 'COMPLETED'
  | 'ERROR';

export type LanguageCode = 'gu' | 'hi' | 'en' | 'gu-en' | 'hi-en';
export type TTSLocale = 'gu-IN' | 'hi-IN' | 'en-IN';
export type MoodSignal = 'neutral' | 'bored' | 'lonely' | 'happy' | 'frustrated' | 'tired' | 'distressed';
export type AppView =
  | 'overview'
  | 'login'
  | 'onboarding'
  | 'home'
  | 'history'
  | 'reminders'
  | 'family'
  | 'friends'
  | 'activities'
  | 'news'
  | 'games'
  | 'community'
  | 'safety'
  | 'payment-assistance'
  | 'memory'
  | 'settings'
  | 'emergency'
  | 'tts-lab';

export type DemoProfileId = 'meena' | 'ramesh' | 'caregiver';

export interface DemoUserSession {
  profileId: DemoProfileId;
  displayName: string;
  roleLabel: string;
  preferredLanguage: 'gu' | 'hi' | 'en';
  languageLabel: string;
  onboardingCompleted: boolean;
  sessionId: string;
  createdAt: string;
}

export type AudioLifecycleState =
  | 'IDLE'
  | 'GENERATING_RESPONSE'
  | 'GENERATING_AUDIO'
  | 'READY_TO_PLAY'
  | 'PLAYING'
  | 'COMPLETED'
  | 'FAILED';

export interface ConversationVoiceState {
  language: LanguageCode;
  inputText: string;
  intent: string;
  responseText: string;
  ttsText: string;
  ttsLanguage: TTSLocale;
  ttsStatus: AudioLifecycleState;
  selectedProvider: string;
  selectedVoice: string;
  fallbackUsed: boolean;
  errorDetails: string | null;
}

export interface TTSSynthesisResponse {
  audioBase64: string;
  mimeType: string;
  provider: string;
  voice: string;
  ttsLanguage: TTSLocale;
  fallbackUsed: boolean;
  latencyMs: number;
}

export interface LanguageVoiceConfigEntry {
  language: TTSLocale;
  provider: string;
  voice: string;
  fallbackProvider: string;
  fallbackVoice: string;
  verified: boolean;
}

export interface Reminder {
  id: number;
  title: string;
  type: 'medicine' | 'doctor' | 'meal' | 'walking' | 'exercise' | 'bill' | 'birthday' | 'other';
  dateStr: string;
  timeStr: string;
  status: 'upcoming' | 'completed';
  notes: string;
  createdAt: string;
}

export interface Contact {
  id: number;
  name: string;
  relation: string;
  phone: string;
  isTrusted: boolean;
  notes: string;
}

export interface FriendProfile {
  id: number;
  name: string;
  avatarEmoji: string;
  language: string;
  interests: string;
  statusLabel: string;
  phone: string;
  notes: string;
}

export interface ActivityItem {
  id: number;
  title: string;
  category: 'today' | 'week';
  dayLabel: string;
  timeStr: string;
  location: string;
  description: string;
  joined: boolean;
  invitedFriends: string[];
}

export interface MemoryItem {
  id: number;
  keyLabel: string;
  valueText: string;
  category: 'family' | 'health' | 'preference' | 'date' | 'other';
  approvedByUser: boolean;
  createdAt: string;
}

export interface CommunityProfile {
  id: number;
  name: string;
  society: string;
  interests: string;
  availability: string;
}

export interface CommunityEvent {
  id: number;
  title: string;
  eventType: string;
  dateStr: string;
  timeStr: string;
  location: string;
  invitedCount: number;
  attendees: string[];
  status: 'planned' | 'joined';
  createdAt: string;
}

export interface BillItem {
  id: number;
  serviceType: 'electricity' | 'water' | 'mobile' | 'gas';
  providerName: string;
  amountInr: number;
  dueDate: string;
  status: 'pending' | 'paid';
  paidAt: string | null;
}

export interface VoiceHistoryEntry {
  id: number;
  transcript: string;
  language: LanguageCode;
  intent: string;
  confidence: number;
  mood: MoodSignal;
  responseText: string;
  actionSummary: string;
  targetView: AppView | null;
  createdAt: string;
}

export interface AppSettings {
  preferredLanguage: 'auto' | 'gu' | 'hi' | 'en';
  voiceSpeed: 'slow' | 'normal';
  trustedContactName: string;
  emergencyNumber: string;
  emergencyPhrase: string;
  confirmBeforeEmergency: boolean;
  largeTextMode: 'large' | 'extra-large';
  highContrast: boolean;
}

export interface PendingConfirmation {
  id: string;
  actionType:
    | 'CALL_CONTACT'
    | 'CALL_FRIEND'
    | 'SEND_MESSAGE'
    | 'MESSAGE_FRIEND'
    | 'JOIN_ACTIVITY'
    | 'PAY_BILL'
    | 'EMERGENCY_HELP'
    | 'CREATE_REMINDER'
    | 'SAVE_MEMORY';
  promptText: string;
  summaryLabel: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface ActiveCallState {
  contactId: number;
  contactName: string;
  relation: string;
  phone: string;
  status: 'ringing' | 'connected' | 'ended';
}

export interface ActiveMessageDraft {
  contactName: string;
  relation: string;
  messageText: string;
  status: 'confirming' | 'sent';
}

export interface ActiveBillPayment {
  billId: number;
  serviceType: string;
  providerName: string;
  amountInr: number;
  status: 'confirming' | 'auth_required' | 'completed';
}

export interface NewsArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  source: string;
  publishedLabel: string;
}

export interface ActiveNewsState {
  category: string;
  language: LanguageCode;
  headline: string;
  spokenSummary: string;
  ttsText: string;
  articles: NewsArticle[];
  currentIndex: number;
  sourceType: 'live' | 'demo';
}

export type GameStatus =
  | 'idle'
  | 'starting'
  | 'question'
  | 'listening'
  | 'evaluating'
  | 'correct'
  | 'wrong'
  | 'completed';

export interface ActiveGameState {
  gameType: string;
  round: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  score: number;
  currentQuestion: string;
  expectedAnswer: string;
  options: string[];
  hint?: string;
  gameLanguage: LanguageCode;
  gameStatus: GameStatus;
  lastFeedback?: string;
}

export interface ActiveEventDraft {
  eventType: string;
  title: string;
  dateStr: string;
  timeStr: string;
  location: string;
  invitedCount: number | null;
  missingSlot: string | null;
}

export interface VoiceActionResult {
  transcript: string;
  language: LanguageCode;
  ttsLanguage: TTSLocale;
  ttsText: string;
  intent: string;
  confidence: number;
  mood: MoodSignal;
  spokenResponse: string;
  actionSummary: string;
  targetView: AppView | null;
  navigateBack?: boolean;
  stopSpeech?: boolean;
  requiresConfirmation: boolean;
  pendingConfirmation: PendingConfirmation | null;
  activeCall: ActiveCallState | null;
  activeMessage: ActiveMessageDraft | null;
  activeBillPayment: ActiveBillPayment | null;
  activeNews: ActiveNewsState | null;
  activeGame: ActiveGameState | null;
  activeEventDraft: ActiveEventDraft | null;
  activeActivity?: ActivityItem | null;
  emergencyTriggered: boolean;
  createdReminder: Reminder | null;
  createdMemory: MemoryItem | null;
  createdEvent: CommunityEvent | null;
  disambiguationContacts: Contact[] | null;
  companionMode: string | null;
}

export interface OverviewPayload {
  reminders: Reminder[];
  contacts: Contact[];
  friends: FriendProfile[];
  activities: ActivityItem[];
  memories: MemoryItem[];
  communityProfiles: CommunityProfile[];
  communityEvents: CommunityEvent[];
  bills: BillItem[];
  history: VoiceHistoryEntry[];
  settings: AppSettings;
}
