import type {
  ActivityItem,
  AppSettings,
  Contact,
  FriendProfile,
  LanguageCode,
  MemoryItem,
  NewsArticle,
  Reminder,
  StructuredVoiceAnalysis,
  TTSLocale,
  TTSSynthesisOutput,
  TTSVoicePreference,
  VoiceContextSnapshot,
} from '../types.ts';

export interface AIProviderInput {
  transcript: string;
  context: VoiceContextSnapshot;
  contacts: Contact[];
  friends?: FriendProfile[];
  activities?: ActivityItem[];
  memories: MemoryItem[];
  reminders: Reminder[];
  settings: AppSettings;
}

export interface AIProvider {
  readonly name: string;
  analyzeUtterance(input: AIProviderInput): Promise<StructuredVoiceAnalysis>;
  summarizeNews(
    articles: NewsArticle[],
    category: string,
    language: LanguageCode
  ): Promise<{ headline: string; spokenSummary: string; ttsText: string }>;
  generateCompanionReply(
    transcript: string,
    mode: string,
    language: LanguageCode,
    context: VoiceContextSnapshot
  ): Promise<{ spokenResponse: string; ttsText: string }>;
  generateGameTurn(params: {
    gameType: string;
    userTranscript: string;
    round: number;
    score: number;
    previousQuestion?: string;
    expectedAnswer?: string;
    language: LanguageCode;
  }): Promise<{
    isCorrect: boolean | null;
    feedback: string;
    feedbackTts: string;
    nextQuestion: string;
    nextQuestionTts: string;
    expectedAnswer: string;
    options: string[];
    hint: string;
  }>;
}

export interface SpeechProvider {
  readonly name: string;
  transcribeAudio(base64Audio: string, mimeType: string, languageHint?: string): Promise<string>;
}

export interface TTSProvider {
  readonly name: string;
  readonly supportedLocales: TTSLocale[];
  readonly availableVoices: string[];
  synthesize(
    text: string,
    language: LanguageCode,
    voicePreference?: TTSVoicePreference
  ): Promise<TTSSynthesisOutput>;
}

export interface NewsProvider {
  readonly name: string;
  getNews(category: string): Promise<NewsArticle[]>;
  getNewsWithMeta(category: string): Promise<{ articles: NewsArticle[]; sourceType: 'live' | 'demo' }>;
}
