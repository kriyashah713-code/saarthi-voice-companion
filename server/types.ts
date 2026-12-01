export type VoiceIntent =
  | 'CREATE_REMINDER'
  | 'GET_REMINDER'
  | 'CALL_CONTACT'
  | 'SEND_MESSAGE'
  | 'FRIENDS_OPEN'
  | 'FRIEND_CALL'
  | 'FRIEND_MESSAGE'
  | 'FRIEND_INVITE'
  | 'ACTIVITIES_OPEN'
  | 'ACTIVITY_JOIN'
  | 'ACTIVITY_DETAILS'
  | 'ACTIVITY_INVITE'
  | 'GAMES_OPEN'
  | 'GAME_START'
  | 'GAME_SELECT'
  | 'GAME_ANSWER'
  | 'GAME_NEXT'
  | 'GAME_STOP'
  | 'NEWS_OPEN'
  | 'NEWS_PLAY'
  | 'NEWS_CATEGORY'
  | 'NEWS_NEXT'
  | 'NEWS_DETAILS'
  | 'NEWS_STOP'
  | 'GET_NEWS'
  | 'START_COMPANION'
  | 'START_GAME'
  | 'CREATE_EVENT'
  | 'FIND_FRIENDS'
  | 'JOIN_GATHERING'
  | 'PAY_BILL'
  | 'SAVE_MEMORY'
  | 'GET_MEMORY'
  | 'EMERGENCY_HELP'
  | 'GET_WEATHER'
  | 'CONTROL_MEDIA'
  | 'NAVIGATE_VIEW'
  | 'NAVIGATE_BACK'
  | 'CONFIRM_ACTION'
  | 'CANCEL_ACTION'
  | 'CLARIFY_OR_UNKNOWN';

export type LanguageCode = 'gu' | 'hi' | 'en' | 'gu-en' | 'hi-en';

export type MoodSignal =
  | 'neutral'
  | 'bored'
  | 'lonely'
  | 'happy'
  | 'frustrated'
  | 'tired'
  | 'distressed';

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
  eventType: 'picnic' | 'gathering' | 'walking' | 'meetup' | 'birthday' | 'quiz' | 'antakshari' | 'announcement';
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
  intent: VoiceIntent;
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

export interface ActiveEventDraft {
  eventType: CommunityEvent['eventType'];
  title: string;
  dateStr: string;
  timeStr: string;
  location: string;
  invitedCount: number | null;
  missingSlot: 'location' | 'invitedCount' | 'dateStr' | null;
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

export type GameType = 'quiz' | 'memory' | 'riddles' | 'songs' | 'antakshari' | 'maths' | 'kbc' | 'word';

export interface ActiveGameState {
  gameType: GameType;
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
  category: 'gujarat' | 'india' | 'sports' | 'weather' | 'business' | 'entertainment';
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

export interface ConversationTurn {
  role: 'user' | 'saarthi';
  text: string;
  intent?: VoiceIntent;
  entities?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export type TTSLocale = 'gu-IN' | 'hi-IN' | 'en-IN';

export interface VoiceContextSnapshot {
  recentTurns: ConversationTurn[];
  pendingConfirmation: PendingConfirmation | null;
  activeEventDraft: ActiveEventDraft | null;
  activeGame: ActiveGameState | null;
  activeNews: ActiveNewsState | null;
  companionActive: boolean;
  lastReferencedTopic: string | null;
  activeLanguage: LanguageCode | null;
}

export interface StructuredVoiceAnalysis {
  intent: VoiceIntent;
  confidence: number;
  language: LanguageCode;
  languageSwitchRequested?: boolean;
  mood: MoodSignal;
  needsClarification: boolean;
  clarificationQuestion: string;
  entities: {
    reminderType?: string;
    reminderTitle?: string;
    dateStr?: string;
    timeStr?: string;
    contactQuery?: string;
    relationQuery?: string;
    friendQuery?: string;
    activityQuery?: string;
    messageContent?: string;
    newsCategory?: string;
    newsIndex?: number;
    requestedLanguage?: string;
    companionMode?: string;
    gameType?: string;
    gameAnswer?: string;
    eventType?: string;
    eventTitle?: string;
    eventLocation?: string;
    eventDate?: string;
    eventTime?: string;
    invitedCount?: number;
    billService?: string;
    memoryKey?: string;
    memoryValue?: string;
    memoryCategory?: string;
    targetView?: AppView;
    isConfirmationYes?: boolean;
    isConfirmationNo?: boolean;
  };
  spokenResponse: string;
  ttsText: string;
}

export interface VoiceActionResult {
  transcript: string;
  language: LanguageCode;
  ttsLanguage: TTSLocale;
  ttsText: string;
  intent: VoiceIntent;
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

export interface TTSVoicePreference {
  voice?: string;
  speed?: 'slow' | 'normal';
  preferredProvider?: string;
  simulatePrimaryFailure?: boolean;
}

export interface TTSSynthesisOutput {
  audioBase64: string;
  mimeType: string;
  provider: string;
  voice: string;
  ttsLanguage: TTSLocale;
  fallbackUsed: boolean;
  latencyMs: number;
}
