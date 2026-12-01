import { GoogleGenAI, Type } from '@google/genai';
import type { AIProvider, AIProviderInput, SpeechProvider } from './interfaces.ts';
import type { LanguageCode, NewsArticle, StructuredVoiceAnalysis, VoiceContextSnapshot } from '../types.ts';
import {
  detectLanguageFromText,
  extractDisplayText,
  extractResponseText,
  extractSpeechText,
  extractTranscriptText,
  normalizeLanguageCode,
  normalizeText,
} from '../../shared/textUtils.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.toLowerCase().includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, 650 * attempt + jitter));
    }
  }
  throw lastErr;
}

async function withTextModelFallback<T>(
  runForModel: (model: string) => Promise<T>
): Promise<T> {
  try {
    return await withRetry(() => runForModel('gemini-4-hydrogen'), 3);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isTransient =
      msg.includes('503') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('429') ||
      msg.includes('ECONNRESET') ||
      msg.includes('ETIMEDOUT') ||
      msg.toLowerCase().includes('fetch failed');
    if (!isTransient) {
      throw err;
    }
    return withRetry(() => runForModel('gemini-3.1-flash-lite'), 3);
  }
}

function safeJsonParseObject(rawCandidate: unknown): Record<string, unknown> {
  const raw = normalizeText(rawCandidate);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    if (typeof parsed === 'string' && parsed.trim()) {
      return { text: parsed.trim() };
    }
  } catch {
    return { text: raw };
  }
  return {};
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'GeminiAIProvider (gemini-4-hydrogen)';

  async analyzeUtterance(input: AIProviderInput): Promise<StructuredVoiceAnalysis> {
    const ai = getGeminiClient();

    const systemInstruction = `You are SAARTHI, a warm, respectful, patient, voice-first AI companion for senior citizens in India.
Today's date is ${getTodayIso()}.

Your job is to understand natural spoken commands in Gujarati (including Romanized Gujarati like "Kale 8 vagye dava yaad karavjo"), Hindi (including Romanized Hindi like "Kal subah 8 baje dawa yaad dilana"), English, or mixed Gujarati-English ("gu-en") / Hindi-English ("hi-en").
Tolerate imperfect grammar, pauses, repeated words, incomplete sentences, and Indian phonetic spellings.

KNOWN CONTACTS:
${input.contacts.map((c) => `- ${c.name} (${c.relation}, trusted=${c.isTrusted})`).join('\n')}

KNOWN FRIENDS:
${(input.friends || []).map((f) => `- ${f.name} (${f.language}, interests: ${f.interests}, status: ${f.statusLabel})`).join('\n') || '(none)'}

KNOWN ACTIVITIES:
${(input.activities || []).map((a) => `- ${a.title} (${a.dayLabel} at ${a.timeStr}, ${a.location}, joined=${a.joined})`).join('\n') || '(none)'}

KNOWN APPROVED MEMORIES:
${input.memories.map((m) => `- ${m.keyLabel}: ${m.valueText}`).join('\n')}

UPCOMING REMINDERS:
${input.reminders.slice(0, 5).map((r) => `- ${r.title} (${r.type}) on ${r.dateStr} at ${r.timeStr}`).join('\n')}

RECENT CONVERSATION CONTEXT:
${input.context.recentTurns.slice(-6).map((t) => `${t.role.toUpperCase()}: ${t.text}`).join('\n') || '(none)'}

LAST REFERENCED TOPIC:
${input.context.lastReferencedTopic || '(none)'}

ACTIVE CONVERSATION LANGUAGE:
${input.context.activeLanguage || input.settings.preferredLanguage || 'auto'}

PENDING CONFIRMATION:
${input.context.pendingConfirmation ? `${input.context.pendingConfirmation.actionType}: ${input.context.pendingConfirmation.promptText}` : '(none)'}

ACTIVE EVENT PLANNING DRAFT:
${input.context.activeEventDraft ? JSON.stringify(input.context.activeEventDraft) : '(none)'}

ACTIVE GAME STATE:
${input.context.activeGame ? JSON.stringify(input.context.activeGame) : '(none)'}

ACTIVE NEWS STATE:
${input.context.activeNews ? `category=${input.context.activeNews.category}, currentIndex=${input.context.activeNews.currentIndex}, titles=${input.context.activeNews.articles.map((a, i) => `${i + 1}:${a.title}`).join(' | ')}` : '(none)'}

USER SETTINGS:
- Preferred language setting: ${input.settings.preferredLanguage}
- Emergency phrase: ${input.settings.emergencyPhrase}

CRITICAL LANGUAGE DETECTION & PERSISTENCE RULES:
1. Classify "language" accurately as one of: "gu", "hi", "en", "gu-en", "hi-en".
   - NEVER classify Gujarati or Hindi speech as "en" merely because English loanwords like "medicine", "reminder", "call", "message", "game", "quiz", "payment", "bill", "news", "friends", "activities", "yoga", "picnic" appear!
   - Example: "Kal 8 baje medicine ka reminder muki do." -> "hi-en" or "gu-en" (NOT "en").
   - Example: "Kale savare 8 vagye mane dava yaad karavjo." -> "gu".
   - Example: "Kal subah 8 baje mujhe dawa yaad dilana." -> "hi".
   - Example: "Remind me to take my medicine tomorrow at 8." -> "en".
2. MULTI-TURN LANGUAGE MEMORY:
   - If ACTIVE CONVERSATION LANGUAGE is set (e.g. "gu" or "hi") and the current utterance is short/ambiguous (e.g., "Ha", "Haa", "Quiz", "B", "Gandhinagar", "Next news", "Bas"), KEEP the active language! Set languageSwitchRequested = false.
   - If the user explicitly asks to switch language (e.g. "Ab Hindi mein baat karo", "Hindi ma news sambhalavo", "Speak in English", "Gujarati ma vaat karo"), set languageSwitchRequested = true and switch to the requested language immediately!
3. DUAL RESPONSE TEXT FOR AUTHENTIC MULTILINGUAL TTS:
   - "spokenResponse": Warm, respectful, clear reply in the user's language (for Hindi use Devanagari, for Gujarati use warm natural Gujarati, for English use warm English, for mixed speech match the user's natural mixed style).
   - "ttsText": MUST be formatted in the native script of the target voice so the TTS synthesizer pronounces every Indian word authentically!
     * For "gu" or "gu-en": Write Gujarati words in Gujarati script. Keep common English loanwords in English if "gu-en".
     * For "hi" or "hi-en": Write Hindi words in Devanagari script.
     * For "en": Write natural clear English.

RULES FOR INTENT & ENTITY EXTRACTION:
1. If PENDING CONFIRMATION is active and user replies affirmatively ("ha", "haa", "haan", "yes", "ok", "barabar", "theek che", "karo", "moklo", "sure"), set intent = "CONFIRM_ACTION" and entities.isConfirmationYes = true. If they decline ("na", "nahi", "no", "cancel", "rehne do", "nathi"), set intent = "CANCEL_ACTION" and entities.isConfirmationNo = true.
2. FRIENDS INTENTS:
   - "Friends kholo" / "Go to Friends" / "Friends batavo" -> intent = "FRIENDS_OPEN".
   - "Asha Ben ne call karo" / "Asha ne call karvi che" -> intent = "FRIEND_CALL", entities.friendQuery = "Asha Ben" (or "Asha").
   - "Asha Ben ne message moklo" -> intent = "FRIEND_MESSAGE", entities.friendQuery, entities.messageContent.
   - "Picnic ma Asha Ben ne invite karo" -> intent = "ACTIVITY_INVITE", entities.activityQuery = "Picnic", entities.friendQuery = "Asha Ben".
   - If user just says "Call karo" without any name or relation, set intent = "CALL_CONTACT", needsClarification = true (do NOT guess who to call!).
3. ACTIVITIES INTENTS:
   - "Activities batavo" / "Go to Activities" / "Activities kholo" -> intent = "ACTIVITIES_OPEN".
   - "Kal walking che?" / "Morning walk kyare che?" -> intent = "ACTIVITY_DETAILS", entities.activityQuery = "walking".
   - "Yoga ma join karavo" / "Join Yoga session" -> intent = "ACTIVITY_JOIN", entities.activityQuery = "Yoga".
4. GAMES INTENTS:
   - If ACTIVE GAME STATE is active and gameStatus is "question"/"listening"/"correct"/"wrong":
     - If user says "bandh karo" / "stop" / "roko", set intent = "GAME_STOP".
     - If user says "next", set intent = "GAME_NEXT".
     - Otherwise set intent = "GAME_ANSWER" and put their answer in entities.gameAnswer (e.g. "B", "Gandhinagar").
   - If ACTIVE GAME STATE is "completed" and user says "Haa" / "Yes" -> intent = "GAMES_OPEN" (to pick another game).
   - "Saarthi, game ramvu che" / "Mane bore lage che, game ramadvu che" / "Games kholo" -> if no specific game named, set intent = "GAMES_OPEN"; if game named ("Quiz", "Quick Quiz", "Memory", "Riddles", "90s Song", "Antakshari", "Maths", "KBC"), set intent = "GAME_START" (or "GAME_SELECT") and entities.gameType ("quiz"|"memory"|"riddles"|"songs"|"antakshari"|"maths"|"kbc").
5. NEWS INTENTS:
   - "News kholo" -> intent = "NEWS_OPEN".
   - "Aaje Gujarat na news sambhalavo" / "News sambhalavo" -> intent = "NEWS_PLAY", entities.newsCategory = "gujarat" (or mentioned category).
   - "Sports na news sambhalavo" / "Business news" -> intent = "NEWS_CATEGORY", entities.newsCategory = "sports" (or category).
   - "Paheli news detail ma samjavo" / "First news detail" -> intent = "NEWS_DETAILS", entities.newsIndex = 0.
   - "Next news" / "Agli khabar" -> intent = "NEWS_NEXT".
   - "Bas" / "Stop speaking" -> intent = "NEWS_STOP".
6. REMINDERS, FAMILY CALLS/MESSAGES, COMPANION, COMMUNITY, BILLS, MEMORIES, EMERGENCY, NAVIGATION:
   - Reminders: intent = "CREATE_REMINDER" / "GET_REMINDER".
   - Family calls/messages: intent = "CALL_CONTACT" / "SEND_MESSAGE".
   - Community: intent = "CREATE_EVENT" / "FIND_FRIENDS" / "JOIN_GATHERING".
   - Bills: intent = "PAY_BILL".
   - Memories: intent = "SAVE_MEMORY" / "GET_MEMORY".
   - Navigation: "Home par jao" -> "NAVIGATE_VIEW" (targetView="home"); "Back" / "Back jao" -> "NAVIGATE_BACK"; "Safety kholo" -> targetView="safety"; "Payment assistance kholo" -> targetView="payment-assistance".
   - Emergency ("Help me", "Mane padi gayu", "Bachao", "Chakkar aave che") -> intent = "EMERGENCY_HELP", mood = "distressed", confidence >= 0.92.`;

    const response = await withTextModelFallback((model) =>
      ai.models.generateContent({
        model,
        contents: `User utterance: "${input.transcript}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: {
                type: Type.STRING,
                enum: [
                  'CREATE_REMINDER',
                  'GET_REMINDER',
                  'CALL_CONTACT',
                  'SEND_MESSAGE',
                  'FRIENDS_OPEN',
                  'FRIEND_CALL',
                  'FRIEND_MESSAGE',
                  'FRIEND_INVITE',
                  'ACTIVITIES_OPEN',
                  'ACTIVITY_JOIN',
                  'ACTIVITY_DETAILS',
                  'ACTIVITY_INVITE',
                  'GAMES_OPEN',
                  'GAME_START',
                  'GAME_SELECT',
                  'GAME_ANSWER',
                  'GAME_NEXT',
                  'GAME_STOP',
                  'NEWS_OPEN',
                  'NEWS_PLAY',
                  'NEWS_CATEGORY',
                  'NEWS_NEXT',
                  'NEWS_DETAILS',
                  'NEWS_STOP',
                  'GET_NEWS',
                  'START_COMPANION',
                  'START_GAME',
                  'CREATE_EVENT',
                  'FIND_FRIENDS',
                  'JOIN_GATHERING',
                  'PAY_BILL',
                  'SAVE_MEMORY',
                  'GET_MEMORY',
                  'EMERGENCY_HELP',
                  'GET_WEATHER',
                  'CONTROL_MEDIA',
                  'NAVIGATE_VIEW',
                  'NAVIGATE_BACK',
                  'CONFIRM_ACTION',
                  'CANCEL_ACTION',
                  'CLARIFY_OR_UNKNOWN',
                ],
              },
              confidence: { type: Type.NUMBER },
              language: {
                type: Type.STRING,
                enum: ['gu', 'hi', 'en', 'gu-en', 'hi-en'],
              },
              languageSwitchRequested: { type: Type.BOOLEAN },
              mood: {
                type: Type.STRING,
                enum: ['neutral', 'bored', 'lonely', 'happy', 'frustrated', 'tired', 'distressed'],
              },
              needsClarification: { type: Type.BOOLEAN },
              clarificationQuestion: { type: Type.STRING },
              spokenResponse: { type: Type.STRING },
              ttsText: { type: Type.STRING },
              entities: {
                type: Type.OBJECT,
                properties: {
                  reminderType: { type: Type.STRING },
                  reminderTitle: { type: Type.STRING },
                  dateStr: { type: Type.STRING },
                  timeStr: { type: Type.STRING },
                  contactQuery: { type: Type.STRING },
                  relationQuery: { type: Type.STRING },
                  friendQuery: { type: Type.STRING },
                  activityQuery: { type: Type.STRING },
                  messageContent: { type: Type.STRING },
                  newsCategory: { type: Type.STRING },
                  newsIndex: { type: Type.INTEGER },
                  requestedLanguage: { type: Type.STRING },
                  companionMode: { type: Type.STRING },
                  gameType: { type: Type.STRING },
                  gameAnswer: { type: Type.STRING },
                  eventType: { type: Type.STRING },
                  eventTitle: { type: Type.STRING },
                  eventLocation: { type: Type.STRING },
                  eventDate: { type: Type.STRING },
                  eventTime: { type: Type.STRING },
                  invitedCount: { type: Type.INTEGER },
                  billService: { type: Type.STRING },
                  memoryKey: { type: Type.STRING },
                  memoryValue: { type: Type.STRING },
                  memoryCategory: { type: Type.STRING },
                  targetView: {
                    type: Type.STRING,
                    enum: [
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
                      'tts-lab',
                    ],
                  },
                  isConfirmationYes: { type: Type.BOOLEAN },
                  isConfirmationNo: { type: Type.BOOLEAN },
                },
              },
            },
            required: ['intent', 'confidence', 'language', 'mood', 'needsClarification', 'spokenResponse', 'ttsText', 'entities'],
          },
        },
      })
    );

    const rawText = extractResponseText(response);
    const parsed = safeJsonParseObject(rawText) as Partial<StructuredVoiceAnalysis>;
    const fallbackLang = detectLanguageFromText(input.transcript, input.context.activeLanguage || 'en');
    const resolvedLang = normalizeLanguageCode(parsed.language, fallbackLang);
    const resolvedDisplay =
      extractDisplayText(parsed) || extractResponseText(rawText) || 'Barabar, hu madad karu chu.';
    const resolvedTts = extractSpeechText(parsed) || resolvedDisplay || 'બરાબર, હું મદદ કરું છું.';

    return {
      intent: parsed.intent || 'CLARIFY_OR_UNKNOWN',
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.75,
      language: resolvedLang,
      languageSwitchRequested: Boolean(parsed.languageSwitchRequested),
      mood: parsed.mood || 'neutral',
      needsClarification: Boolean(parsed.needsClarification),
      clarificationQuestion: normalizeText(parsed.clarificationQuestion),
      entities: parsed.entities && typeof parsed.entities === 'object' ? parsed.entities : {},
      spokenResponse: resolvedDisplay,
      ttsText: resolvedTts,
    };
  }

  async summarizeNews(
    articles: NewsArticle[],
    category: string,
    language: LanguageCode
  ): Promise<{ headline: string; spokenSummary: string; ttsText: string }> {
    const ai = getGeminiClient();
    const langInstruction =
      language === 'gu' || language === 'gu-en'
        ? 'Gujarati (spokenSummary: warm Gujarati, ttsText: native Gujarati script ગુજરાતી for authentic gu-IN speech synthesis)'
        : language === 'hi' || language === 'hi-en'
          ? 'Hindi (spokenSummary & ttsText: warm Devanagari Hindi हिन्दी for authentic hi-IN speech synthesis)'
          : 'Indian English (spokenSummary & ttsText: warm clear English)';

    const response = await withTextModelFallback((model) =>
      ai.models.generateContent({
        model,
        contents: `Summarize these ${category} news items for a senior citizen in ${langInstruction}:\n${articles
          .map((a) => `- ${a.title}: ${a.summary}`)
          .join('\n')}`,
        config: {
          systemInstruction:
            'Return JSON with "headline" (short 5-8 word title), "spokenSummary" (3-4 calm, clear sentences), and "ttsText" (exact same summary formatted in native Gujarati/Devanagari/English script for authentic TTS pronunciation).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              spokenSummary: { type: Type.STRING },
              ttsText: { type: Type.STRING },
            },
            required: ['headline', 'spokenSummary', 'ttsText'],
          },
        },
      })
    );

    const rawSummary = extractResponseText(response);
    const parsed = safeJsonParseObject(rawSummary) as {
      headline?: string;
      spokenSummary?: string;
      ttsText?: string;
    };
    const fallbackText = articles.map((a) => a.summary).join(' ');
    const spokenSummary =
      extractDisplayText(parsed) || extractResponseText(rawSummary) || fallbackText;
    const ttsText = extractSpeechText(parsed) || spokenSummary || fallbackText;
    return {
      headline: normalizeText(parsed.headline) || `${normalizeText(category).toUpperCase() || 'NEWS'} News Summary`,
      spokenSummary,
      ttsText,
    };
  }

  async generateCompanionReply(
    transcript: string,
    mode: string,
    language: LanguageCode,
    context: VoiceContextSnapshot
  ): Promise<{ spokenResponse: string; ttsText: string }> {
    const ai = getGeminiClient();
    const langInstruction =
      language === 'gu' || language === 'gu-en'
        ? 'Respond in warm, respectful Gujarati (respectful "tame"). Provide spokenResponse in readable Gujarati and ttsText in native Gujarati script (ગુજરાતી) for authentic gu-IN audio.'
        : language === 'hi' || language === 'hi-en'
          ? 'Respond in warm, respectful Devanagari Hindi (respectful "aap") in both spokenResponse and ttsText.'
          : 'Respond in warm, respectful, gentle English in both spokenResponse and ttsText.';

    const response = await withTextModelFallback((model) =>
      ai.models.generateContent({
        model,
        contents: `Recent context: ${context.recentTurns
          .slice(-4)
          .map((t) => `${t.role}: ${t.text}`)
          .join(' | ')}\nMode: ${mode}\nSenior said: "${transcript}"`,
        config: {
          systemInstruction: `You are SAARTHI, a warm, respectful, patient AI companion for an Indian senior citizen.
${langInstruction}
- Never claim to be a human or family member.
- Keep responses 2-4 gentle sentences, encouraging and conversational.
- Support casual chat, short uplifting stories, gentle clean jokes, 80s/90s nostalgia, or peaceful inspirational thoughts.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              spokenResponse: { type: Type.STRING },
              ttsText: { type: Type.STRING },
            },
            required: ['spokenResponse', 'ttsText'],
          },
        },
      })
    );

    const rawReply = extractResponseText(response);
    const parsed = safeJsonParseObject(rawReply) as {
      spokenResponse?: string;
      ttsText?: string;
    };
    const spokenResponse =
      extractDisplayText(parsed) || extractResponseText(rawReply) || 'Hu tamari sathe vaat karva mate taiyar chu.';
    const ttsText =
      extractSpeechText(parsed) || spokenResponse || 'હું તમારી સાથે વાત કરવા માટે તૈયાર છું.';
    return {
      spokenResponse,
      ttsText,
    };
  }

  async generateGameTurn(params: {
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
  }> {
    const ai = getGeminiClient();
    const langInstruction =
      params.language === 'gu' || params.language === 'gu-en'
        ? 'Speak in warm, encouraging Gujarati (respectful "tame"). Provide feedbackTts and nextQuestionTts in native Gujarati script (ગુજરાતી).'
        : params.language === 'hi' || params.language === 'hi-en'
          ? 'Speak in warm, encouraging Devanagari Hindi (respectful "aap") for both display and TTS fields.'
          : 'Speak in warm, encouraging English.';

    const response = await withTextModelFallback((model) =>
      ai.models.generateContent({
        model,
        contents: JSON.stringify({
          gameType: params.gameType,
          round: params.round,
          score: params.score,
          previousQuestion: params.previousQuestion || null,
          expectedAnswer: params.expectedAnswer || null,
          userAnswer: params.userTranscript,
        }),
        config: {
          systemInstruction: `You are SAARTHI's original, warm, encouraging voice game host for Indian senior citizens.
${langInstruction}
Supported game types:
- quiz (Quick Quiz: general knowledge, India, Gujarat, everyday life)
- memory (Memory Challenge: give 3-4 simple Indian fruits/cities/numbers to repeat or recall)
- riddles (Riddles / Ukhana: gentle, fun brain-teasers)
- songs (90s Song Guess: give ORIGINAL descriptive clue about mood/setting/actor/film theme WITHOUT reproducing copyrighted lyrics!)
- antakshari (Antakshari: give a starting letter/akshar for an original turn-taking prompt WITHOUT reproducing copyrighted lyrics)
- maths (Quick Maths: simple everyday mental arithmetic like 25 + 37 or 12 * 4)
- kbc (Original SAARTHI Quiz Show style: warm grand quiz host tone with 4 options A/B/C/D, ZERO copyrighted branding or copied show wording)

If previousQuestion is present, evaluate userAnswer fairly (accept option letters like "B" or full answer text!). Set isCorrect = true/false, give joyful encouraging feedback (e.g. "Bilkul sacho jawab! Shabash!"), and provide nextQuestion + nextQuestionTts (prefixing e.g. "Question number 2:" cleanly).
If previousQuestion is null (round 1), set isCorrect = null and ask "Question number one..." cleanly with 4 clear options for quiz/kbc/maths/songs/riddles.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCorrect: { type: Type.BOOLEAN, nullable: true },
              feedback: { type: Type.STRING },
              feedbackTts: { type: Type.STRING },
              nextQuestion: { type: Type.STRING },
              nextQuestionTts: { type: Type.STRING },
              expectedAnswer: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              hint: { type: Type.STRING },
            },
            required: ['feedback', 'feedbackTts', 'nextQuestion', 'nextQuestionTts', 'expectedAnswer', 'options', 'hint'],
          },
        },
      })
    );

    const parsed = safeJsonParseObject(extractResponseText(response)) as {
      isCorrect?: boolean | null;
      feedback?: string;
      feedbackTts?: string;
      nextQuestion?: string;
      nextQuestionTts?: string;
      expectedAnswer?: string;
      options?: string[];
      hint?: string;
    };

    const feedback = normalizeText(parsed.feedback) || 'Chalo shuru kariye!';
    const nextQuestion =
      normalizeText(parsed.nextQuestion) ||
      'Gujarat ni capital kai che? A Surat, B Gandhinagar, C Rajkot, D Vadodara?';

    return {
      isCorrect: parsed.isCorrect ?? null,
      feedback,
      feedbackTts: normalizeText(parsed.feedbackTts) || feedback,
      nextQuestion,
      nextQuestionTts: normalizeText(parsed.nextQuestionTts) || nextQuestion,
      expectedAnswer: normalizeText(parsed.expectedAnswer) || 'B Gandhinagar',
      options: Array.isArray(parsed.options) ? parsed.options.map((o) => normalizeText(o)).filter(Boolean) : [],
      hint: normalizeText(parsed.hint),
    };
  }
}

export class GeminiSpeechProvider implements SpeechProvider {
  readonly name = 'GeminiSpeechProvider (gemini-3.5-transcribe)';

  async transcribeAudio(base64Audio: string, mimeType: string, languageHint?: string): Promise<string> {
    const ai = getGeminiClient();
    const audioPart = {
      inlineData: {
        mimeType,
        data: base64Audio,
      },
    };

    const hint = languageHint && languageHint !== 'auto' ? ` Preferred language hint: ${languageHint}.` : '';
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            {
              text: `Transcribe this spoken audio from an Indian senior citizen accurately. They may speak Gujarati, Hindi, Indian English, or mixed Gujarati/Hindi-English.${hint} Return only the spoken words cleanly without commentary.`,
            },
          ],
        },
      })
    );

    return extractTranscriptText(response);
  }
}
