import crypto from 'node:crypto';
import * as db from './db.ts';
import type { AIProvider, NewsProvider, SpeechProvider } from './providers/interfaces.ts';
import { mapLanguageToTTSLocale, type TTSManager } from './providers/ttsManager.ts';
import {
  detectLanguageFromText,
  extractDisplayText,
  extractSpeechText,
  extractTranscriptText,
  normalizeLanguageCode,
  normalizeText,
} from '../shared/textUtils.ts';
import { normalizeNewsArticles } from './providers/newsProvider.ts';
import type {
  ActiveBillPayment,
  ActiveCallState,
  ActiveEventDraft,
  ActiveGameState,
  ActiveMessageDraft,
  ActiveNewsState,
  ActivityItem,
  AppView,
  CommunityEvent,
  Contact,
  FriendProfile,
  GameType,
  LanguageCode,
  MemoryItem,
  NewsArticle,
  PendingConfirmation,
  Reminder,
  StructuredVoiceAnalysis,
  TTSSynthesisOutput,
  TTSVoicePreference,
  VoiceActionResult,
  VoiceContextSnapshot,
  VoiceIntent,
} from './types.ts';

const sessions = new Map<string, VoiceContextSnapshot>();

function getOrCreateSession(sessionId: string): VoiceContextSnapshot {
  let session = sessions.get(sessionId);
  if (!session) {
    session = {
      recentTurns: [],
      pendingConfirmation: null,
      activeEventDraft: null,
      activeGame: null,
      activeNews: null,
      companionActive: false,
      lastReferencedTopic: null,
      activeLanguage: null,
    };
    sessions.set(sessionId, session);
  }
  return session;
}

function localizedDual(
  lang: LanguageCode,
  gu: { display: string; tts: string },
  hi: { display: string; tts: string },
  en: { display: string; tts: string }
): { display: string; tts: string } {
  if (lang === 'gu' || lang === 'gu-en') return gu;
  if (lang === 'hi' || lang === 'hi-en') return hi;
  return en;
}

function normalizeReminderType(raw?: string): Reminder['type'] {
  const v = (raw || '').toLowerCase();
  if (v.includes('med') || v.includes('dava')) return 'medicine';
  if (v.includes('doc') || v.includes('hospital')) return 'doctor';
  if (v.includes('meal') || v.includes('food') || v.includes('lunch') || v.includes('dinner')) return 'meal';
  if (v.includes('walk')) return 'walking';
  if (v.includes('exer') || v.includes('yoga')) return 'exercise';
  if (v.includes('bill')) return 'bill';
  if (v.includes('birth')) return 'birthday';
  return 'other';
}

function normalizeEventType(raw?: string): CommunityEvent['eventType'] {
  const v = (raw || '').toLowerCase();
  if (v.includes('picnic')) return 'picnic';
  if (v.includes('walk')) return 'walking';
  if (v.includes('birth')) return 'birthday';
  if (v.includes('quiz')) return 'quiz';
  if (v.includes('antak')) return 'antakshari';
  if (v.includes('meet')) return 'meetup';
  if (v.includes('announc')) return 'announcement';
  return 'gathering';
}

function normalizeGameType(raw?: string): GameType | null {
  const v = normalizeText(raw).toLowerCase();
  if (!v) return null;
  if (v.includes('kbc') || v.includes('kaun') || v.includes('crorepati') || v.includes('quiz show')) return 'kbc';
  if (v.includes('quiz')) return 'quiz';
  if (v.includes('rid') || v.includes('paheli') || v.includes('ukhana')) return 'riddles';
  if (v.includes('mem') || v.includes('yaad')) return 'memory';
  if (v.includes('math') || v.includes('hisab') || v.includes('ganit')) return 'maths';
  if (v.includes('word') || v.includes('shabd')) return 'word';
  if (v.includes('song') || v.includes('90') || v.includes('geet')) return 'songs';
  if (v.includes('antak')) return 'antakshari';
  return null;
}

function findMatchingContacts(
  contacts: Contact[],
  contactQuery?: string,
  relationQuery?: string
): Contact[] {
  const qName = normalizeText(contactQuery).toLowerCase();
  const qRel = normalizeText(relationQuery).toLowerCase();

  if (qRel) {
    const isDaughterQuery = qRel === 'dikri' || qRel === 'beti' || qRel.includes('daughter');
    const relMatches = contacts.filter(
      (c) =>
        c.relation.toLowerCase().includes(qRel) ||
        (qRel === 'beta' && c.relation.toLowerCase() === 'son') ||
        (qRel === 'dikra' && c.relation.toLowerCase() === 'son') ||
        (qRel === 'dikro' && c.relation.toLowerCase() === 'son') ||
        (isDaughterQuery && c.relation.toLowerCase() === 'daughter') ||
        (qRel === 'poti' && c.relation.toLowerCase() === 'granddaughter') ||
        (qRel === 'doctor' && c.relation.toLowerCase().includes('doctor'))
    );
    if (relMatches.length > 0 && !qName) {
      return relMatches;
    }
    if (isDaughterQuery && !qName) {
      const granddaughterFallback = contacts.filter((c) => c.relation.toLowerCase() === 'granddaughter');
      if (granddaughterFallback.length > 0) {
        return granddaughterFallback;
      }
    }
  }

  if (qName) {
    const exact = contacts.filter((c) => c.name.toLowerCase() === qName);
    if (exact.length > 0) return exact;
    const partial = contacts.filter((c) => c.name.toLowerCase().includes(qName));
    if (partial.length > 0) return partial;
  }

  return [];
}

function findMatchingFriends(friends: FriendProfile[], query?: string): FriendProfile[] {
  const q = normalizeText(query).toLowerCase();
  if (!q) return [];
  const exact = friends.filter((f) => f.name.toLowerCase() === q);
  if (exact.length > 0) return exact;
  const partial = friends.filter((f) => {
    const lowerName = f.name.toLowerCase();
    const firstWord = lowerName.split(' ')[0] || '';
    return lowerName.includes(q) || (firstWord.length >= 3 && q.includes(firstWord));
  });
  return partial;
}

function findMatchingActivity(activities: ActivityItem[], query?: string): ActivityItem | null {
  const q = normalizeText(query).toLowerCase();
  if (!q) return null;
  const exact = activities.find((a) => a.title.toLowerCase() === q);
  if (exact) return exact;
  const partial = activities.find((a) => a.title.toLowerCase().includes(q));
  if (partial) return partial;
  if (q.includes('walk')) return activities.find((a) => a.title.toLowerCase().includes('walk')) || null;
  if (q.includes('yoga')) return activities.find((a) => a.title.toLowerCase().includes('yoga')) || null;
  if (q.includes('tea') || q.includes('chai')) return activities.find((a) => a.title.toLowerCase().includes('tea')) || null;
  if (q.includes('picnic')) return activities.find((a) => a.title.toLowerCase().includes('picnic')) || null;
  return null;
}

type FastNavMatch =
  | { type: 'BACK' }
  | { type: 'VIEW'; view: AppView }
  | { type: 'NEWS'; category: NewsArticle['category'] }
  | { type: 'GAME_START'; gameType: GameType };

function detectFastNavigation(transcript: string): FastNavMatch | null {
  const lower = normalizeText(transcript).toLowerCase().replace(/[,।.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lower) return null;

  if (
    /^(back jao|go back|pacha jao|pachha jao|peeche jao|vapas jao|back|pachhu)$/.test(lower) ||
    lower.includes('back jao') ||
    lower.includes('go back') ||
    lower.includes('peeche jao') ||
    lower.includes('pacha jao')
  ) {
    return { type: 'BACK' };
  }

  // Fast News voice navigation & playback ("News sambhalavo", "Aaj na news sambhalavo", etc.)
  if (
    /\b(news|samachar|khabar|khabrein)\b/.test(lower) &&
    /\b(sambhalavo|kholo|batavo|open|play|sunao|sunaiye|dikhao|padho|read|aaj|aaje|today|gujarat|india|sports|business|weather)\b/.test(
      lower
    ) &&
    !/\b(detail|samjavo|explain|next|agli|stop|bandh|bas)\b/.test(lower)
  ) {
    const category: NewsArticle['category'] = lower.includes('sport')
      ? 'sports'
      : lower.includes('business') || lower.includes('finance')
        ? 'business'
        : lower.includes('india')
          ? 'india'
          : lower.includes('weather')
            ? 'weather'
            : lower.includes('entertain') || lower.includes('music')
              ? 'entertainment'
              : 'gujarat';
    return { type: 'NEWS', category };
  }

  // Fast Games menu & direct Quiz start
  if (
    /^(saarthi\s+)?(mane bore lage che\s+)?(game|games)\s+(ramvu|ramadvu|ramvi|khelna|kholo|batavo|play)(\s+che|\s+hai)?$/.test(
      lower
    ) ||
    /^(open|go to|start|play)\s+games?$/.test(lower) ||
    /^games?$/.test(lower)
  ) {
    return { type: 'VIEW', view: 'games' };
  }
  if (/^(start\s+)?(quick\s+)?quiz(\s+ramvu che|\s+khelna hai)?$/.test(lower)) {
    return { type: 'GAME_START', gameType: 'quiz' };
  }

  const navRules: Array<{ view: AppView; patterns: RegExp[] }> = [
    { view: 'home', patterns: [/^home$/, /^home par jao$/, /^home kholo$/, /^go home$/, /^go to home$/, /^open home$/, /^home jao$/] },
    { view: 'friends', patterns: [/^friends$/, /^friends kholo$/, /^friends batavo$/, /^go to friends$/, /^open friends$/, /^friends par jao$/] },
    { view: 'activities', patterns: [/^activities$/, /^activities kholo$/, /^activities batavo$/, /^go to activities$/, /^open activities$/, /^activities par jao$/] },
    { view: 'news', patterns: [/^news$/, /^news kholo$/, /^news batavo$/, /^open news$/, /^go to news$/, /^news par jao$/] },
    { view: 'games', patterns: [/^game kholo$/, /^games kholo$/, /^games batavo$/, /^open games?$/, /^go to games?$/, /^games? par jao$/] },
    { view: 'reminders', patterns: [/^reminders?$/, /^reminders? batavo$/, /^reminders? kholo$/, /^open reminders?$/, /^go to reminders?$/, /^mara reminders? batavo$/] },
    { view: 'family', patterns: [/^family$/, /^family kholo$/, /^family batavo$/, /^open family$/, /^go to family$/, /^contacts? batavo$/] },
    { view: 'community', patterns: [/^community kholo$/, /^community batavo$/, /^open community$/, /^go to community$/] },
    { view: 'safety', patterns: [/^safety$/, /^safety kholo$/, /^safety batavo$/, /^open safety$/, /^go to safety$/, /^emergency settings$/] },
    { view: 'payment-assistance', patterns: [/^payment assistance kholo$/, /^payments? kholo$/, /^bills? batavo$/, /^open bills?$/] },
    { view: 'history', patterns: [/^history batavo$/, /^history kholo$/, /^open history$/] },
    { view: 'memory', patterns: [/^memory kholo$/, /^memories batavo$/, /^open memory$/] },
    { view: 'settings', patterns: [/^settings? kholo$/, /^settings? batavo$/, /^open settings?$/] },
    { view: 'tts-lab', patterns: [/^open tts test lab$/, /^tts lab kholo$/] },
  ];

  for (const rule of navRules) {
    if (rule.patterns.some((re) => re.test(lower))) {
      return { type: 'VIEW', view: rule.view };
    }
  }
  return null;
}

function detectFastLanguageSwitch(transcript: string): LanguageCode | null {
  const lower = normalizeText(transcript).toLowerCase().replace(/[,।.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lower) return null;
  if (
    /^(gujarati ma vaat karo|gujarati mein baat karo|speak in gujarati|talk in gujarati|gujarati please|gujarati ma|gujarati)$/.test(
      lower
    ) ||
    (lower.includes('gujarati') && /\b(vaat|baat|speak|talk|bol|bolo|jawab)\b/.test(lower) && !lower.includes('news'))
  ) {
    return 'gu';
  }
  if (
    /^(hindi mein baat karo|hindi ma vaat karo|speak in hindi|talk in hindi|hindi please|hindi mein|hindi)$/.test(
      lower
    ) ||
    (lower.includes('hindi') && /\b(vaat|baat|speak|talk|bol|bolo|jawab)\b/.test(lower) && !lower.includes('news'))
  ) {
    return 'hi';
  }
  if (
    /^(speak in english|talk in english|english ma vaat karo|english mein baat karo|english please|english)$/.test(
      lower
    ) ||
    (lower.includes('english') && /\b(vaat|baat|speak|talk|bol|bolo|jawab)\b/.test(lower) && !lower.includes('news'))
  ) {
    return 'en';
  }
  return null;
}

function buildShortNewsSummary(
  articles: NewsArticle[],
  category: string,
  language: LanguageCode
): { headline: string; spokenSummary: string; ttsText: string } {
  const safeLang = normalizeLanguageCode(language, 'gu');
  const firstTitle = normalizeText(articles[0]?.title);
  const catLabel = normalizeText(category).toUpperCase() || 'NEWS';

  if (safeLang === 'hi' || safeLang === 'hi-en') {
    const shortMsg = firstTitle
      ? `आज की मुख्य खबरें ये हैं। ${firstTitle}`
      : 'आज की मुख्य खबरें ये हैं।';
    return {
      headline: `${catLabel} Headlines`,
      spokenSummary: shortMsg,
      ttsText: shortMsg,
    };
  }
  if (safeLang === 'en') {
    const shortMsg = firstTitle
      ? `Here are today's important news headlines. ${firstTitle}`
      : "Here are today's important news headlines.";
    return {
      headline: `${catLabel} Headlines`,
      spokenSummary: shortMsg,
      ttsText: shortMsg,
    };
  }
  const displayMsg = firstTitle
    ? `Aajna mukhya samachar ahi che. ${firstTitle}`
    : 'Aajna mukhya samachar ahi che.';
  return {
    headline: `${catLabel} Headlines`,
    spokenSummary: displayMsg,
    ttsText: 'આજના મુખ્ય સમાચાર અહીં છે.',
  };
}

const FALLBACK_QUIZ_QUESTIONS: Array<{
  q: Record<'gu' | 'hi' | 'en', { display: string; tts: string }>;
  options: string[];
  expected: string;
}> = [
  {
    q: {
      gu: {
        display: 'Question 1: Gujarat ni capital kai che? A Surat, B Gandhinagar, C Rajkot, D Vadodara.',
        tts: 'પ્રશ્ન ૧: ગુજરાતની રાજધાની કઈ છે? એ સુરત, બી ગાંધીનગર, સી રાજકોટ, ડી વડોદરા.',
      },
      hi: {
        display: 'प्रश्न 1: गुजरात की राजधानी क्या है? A सूरत, B गांधीनगर, C राजकोट, D वडोदरा।',
        tts: 'प्रश्न १: गुजरात की राजधानी क्या है? ए सूरत, बी गांधीनगर, सी राजकोट, डी वडोदरा।',
      },
      en: {
        display: 'Question 1: What is the capital of Gujarat? A Surat, B Gandhinagar, C Rajkot, D Vadodara.',
        tts: 'Question 1: What is the capital of Gujarat? A Surat, B Gandhinagar, C Rajkot, D Vadodara.',
      },
    },
    options: ['A Surat', 'B Gandhinagar', 'C Rajkot', 'D Vadodara'],
    expected: 'B Gandhinagar',
  },
  {
    q: {
      gu: {
        display: 'Question 2: Bharat no national bird kayo che? A Mor (Peacock), B Kabutar, C Popat, D Koyal.',
        tts: 'પ્રશ્ન ૨: ભારતનું રાષ્ટ્રીય પક્ષી કયું છે? એ મોર, બી કબૂતર, સી પોપટ, ડી કોયલ.',
      },
      hi: {
        display: 'प्रश्न 2: भारत का राष्ट्रीय पक्षी कौन सा है? A मोर, B कबूतर, C तोता, D कोयल।',
        tts: 'प्रश्न २: भारत का राष्ट्रीय पक्षी कौन सा है? ए मोर, बी कबूतर, सी तोता, डी कोयल।',
      },
      en: {
        display: 'Question 2: What is the national bird of India? A Peacock, B Pigeon, C Parrot, D Cuckoo.',
        tts: 'Question 2: What is the national bird of India? A Peacock, B Pigeon, C Parrot, D Cuckoo.',
      },
    },
    options: ['A Peacock', 'B Pigeon', 'C Parrot', 'D Cuckoo'],
    expected: 'A Peacock',
  },
  {
    q: {
      gu: {
        display: 'Question 3: Sabarmati Ashram kya shaher ma aavelo che? A Rajkot, B Surat, C Ahmedabad, D Bhavnagar.',
        tts: 'પ્રશ્ન ૩: સાબરમતી આશ્રમ કયા શહેરમાં આવેલો છે? એ રાજકોટ, બી સુરત, સી અમદાવાદ, ડી ભાવનગર.',
      },
      hi: {
        display: 'प्रश्न 3: साबरमती आश्रम किस शहर में स्थित है? A राजकोट, B सूरत, C अहमदाबाद, D भावनगर।',
        tts: 'प्रश्न ३: साबरमती आश्रम किस शहर में स्थित है? ए राजकोट, बी सूरत, सी अहमदाबाद, डी भावनगर।',
      },
      en: {
        display: 'Question 3: In which city is Sabarmati Ashram located? A Rajkot, B Surat, C Ahmedabad, D Bhavnagar.',
        tts: 'Question 3: In which city is Sabarmati Ashram located? A Rajkot, B Surat, C Ahmedabad, D Bhavnagar.',
      },
    },
    options: ['A Rajkot', 'B Surat', 'C Ahmedabad', 'D Bhavnagar'],
    expected: 'C Ahmedabad',
  },
  {
    q: {
      gu: {
        display: 'Question 4: Ek aathvadiya ma ketla divas hoy che? A 5, B 6, C 7, D 8.',
        tts: 'પ્રશ્ન ૪: એક અઠવાડિયામાં કેટલા દિવસ હોય છે? એ ૫, બી ૬, સી ૭, ડી ૮.',
      },
      hi: {
        display: 'प्रश्न 4: एक सप्ताह में कितने दिन होते हैं? A 5, B 6, C 7, D 8।',
        tts: 'प्रश्न ४: एक सप्ताह में कितने दिन होते हैं? ए ५, बी ६, सी ७, डी ८।',
      },
      en: {
        display: 'Question 4: How many days are there in a week? A 5, B 6, C 7, D 8.',
        tts: 'Question 4: How many days are there in a week? A 5, B 6, C 7, D 8.',
      },
    },
    options: ['A 5', 'B 6', 'C 7', 'D 8'],
    expected: 'C 7',
  },
  {
    q: {
      gu: {
        display: 'Question 5: Bharat ma Republic Day kyare ujvay che? A 15 August, B 26 January, C 2 October, D 14 November.',
        tts: 'પ્રશ્ન ૫: ભારતમાં પ્રજાસત્તાક દિન ક્યારે ઉજવાય છે? એ ૧૫ ઓગસ્ટ, બી ૨૬ જાન્યુઆરી, સી ૨ ઓક્ટોબર, ડી ૧૪ નવેમ્બર.',
      },
      hi: {
        display: 'प्रश्न 5: भारत में गणतंत्र दिवस कब मनाया जाता है? A 15 अगस्त, B 26 जनवरी, C 2 अक्टूबर, D 14 नवंबर।',
        tts: 'प्रश्न ५: भारत में गणतंत्र दिवस कब मनाया जाता है? ए १५ अगस्त, बी २६ जनवरी, सी २ अक्टूबर, डी १४ नवंबर।',
      },
      en: {
        display: 'Question 5: When is Republic Day celebrated in India? A 15 August, B 26 January, C 2 October, D 14 November.',
        tts: 'Question 5: When is Republic Day celebrated in India? A 15 August, B 26 January, C 2 October, D 14 November.',
      },
    },
    options: ['A 15 August', 'B 26 January', 'C 2 October', 'D 14 November'],
    expected: 'B 26 January',
  },
];

function buildFallbackGameTurn(params: {
  gameType: string;
  userTranscript: string;
  round: number;
  previousQuestion?: string;
  expectedAnswer?: string;
  language: LanguageCode;
}) {
  const baseLang: 'gu' | 'hi' | 'en' =
    params.language === 'hi' || params.language === 'hi-en'
      ? 'hi'
      : params.language === 'en'
        ? 'en'
        : 'gu';
  const idx = Math.max(0, Math.min(params.round - 1, FALLBACK_QUIZ_QUESTIONS.length - 1));
  const item = FALLBACK_QUIZ_QUESTIONS[idx];

  let isCorrect: boolean | null = null;
  let feedback =
    baseLang === 'hi' ? 'चलिए शुरू करते हैं!' : baseLang === 'en' ? "Let's begin!" : 'Chalo shuru kariye!';
  let feedbackTts =
    baseLang === 'hi' ? 'चलिए शुरू करते हैं!' : baseLang === 'en' ? "Let's begin!" : 'ચાલો શરૂ કરીએ!';

  if (params.previousQuestion && params.expectedAnswer) {
    const ansLower = normalizeText(params.userTranscript).toLowerCase();
    const expLower = params.expectedAnswer.toLowerCase();
    const expParts = expLower.split(/\s+/);
    const matched =
      ansLower.includes(expLower) ||
      expParts.some((p) => p.length >= 1 && (ansLower === p || ansLower.startsWith(`${p} `) || ansLower.includes(p)));
    isCorrect = matched;
    if (matched) {
      feedback =
        baseLang === 'hi'
          ? 'बिल्कुल सही जवाब! शाबाश!'
          : baseLang === 'en'
            ? 'Correct answer! Well done!'
            : 'Bilkul sacho jawab! Shabash!';
      feedbackTts =
        baseLang === 'hi'
          ? 'बिल्कुल सही जवाब! शाबाश!'
          : baseLang === 'en'
            ? 'Correct answer! Well done!'
            : 'બિલકુલ સાચો જવાબ! શાબાશ!';
    } else {
      feedback =
        baseLang === 'hi'
          ? `अच्छा प्रयास! सही जवाब ${params.expectedAnswer} है।`
          : baseLang === 'en'
            ? `Good try! The answer is ${params.expectedAnswer}.`
            : `Saras prayas! Sacho jawab ${params.expectedAnswer} che.`;
      feedbackTts =
        baseLang === 'hi'
          ? `अच्छा प्रयास! सही जवाब ${params.expectedAnswer} है।`
          : baseLang === 'en'
            ? `Good try! The answer is ${params.expectedAnswer}.`
            : `સરસ પ્રયાસ! સાચો જવાબ ${params.expectedAnswer} છે.`;
    }
  }

  return {
    isCorrect,
    feedback,
    feedbackTts,
    nextQuestion: item.q[baseLang].display,
    nextQuestionTts: item.q[baseLang].tts,
    expectedAnswer: item.expected,
    options: item.options,
    hint: '',
  };
}

function parseTimeFromTranscript(transcript: string): string {
  const lower = transcript.toLowerCase();
  const m = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!m) return '08:00';
  let hour = Number(m[1]);
  const min = (m[2] || '00').padStart(2, '0');
  const mer = m[3];
  if (mer === 'pm' && hour < 12) hour += 12;
  else if (mer === 'am' && hour === 12) hour = 0;
  else if (!mer && /\b(saanje|evening|night|raat|raatre)\b/.test(lower) && hour < 12) hour += 12;
  return `${String(hour).padStart(2, '0')}:${min}`;
}

function buildFallbackVoiceAnalysis(
  transcript: string,
  session: VoiceContextSnapshot,
  contacts: Contact[],
  friends: FriendProfile[],
  activities: ActivityItem[]
): StructuredVoiceAnalysis {
  const lower = normalizeText(transcript).toLowerCase();
  const lang = detectLanguageFromText(transcript, session.activeLanguage || 'gu');

  if (session.pendingConfirmation) {
    if (/^(ha|haa|haan|yes|ok|okay|barabar|theek|karo|moklo|sure)\b/.test(lower)) {
      return {
        intent: 'CONFIRM_ACTION',
        confidence: 0.95,
        language: lang,
        mood: 'neutral',
        needsClarification: false,
        clarificationQuestion: '',
        entities: { isConfirmationYes: true },
        spokenResponse: 'Barabar.',
        ttsText: 'બરાબર.',
      };
    }
    if (/^(na|nahi|no|cancel|rehne do|nathi|bandh)\b/.test(lower)) {
      return {
        intent: 'CANCEL_ACTION',
        confidence: 0.95,
        language: lang,
        mood: 'neutral',
        needsClarification: false,
        clarificationQuestion: '',
        entities: { isConfirmationNo: true },
        spokenResponse: 'Cancel kari didhu che.',
        ttsText: 'કેન્સલ કરી દીધું છે.',
      };
    }
  }

  // Active game answer
  if (
    session.activeGame &&
    (session.activeGame.gameStatus === 'question' ||
      session.activeGame.gameStatus === 'listening' ||
      session.activeGame.gameStatus === 'correct' ||
      session.activeGame.gameStatus === 'wrong')
  ) {
    if (/\b(stop|bandh|roko|cancel)\b/.test(lower)) {
      return {
        intent: 'GAME_STOP',
        confidence: 0.95,
        language: lang,
        mood: 'neutral',
        needsClarification: false,
        clarificationQuestion: '',
        entities: {},
        spokenResponse: 'Game bandh kari.',
        ttsText: 'ગેમ બંધ કરી.',
      };
    }
    return {
      intent: 'GAME_ANSWER',
      confidence: 0.9,
      language: lang,
      mood: 'happy',
      needsClarification: false,
      clarificationQuestion: '',
      entities: { gameAnswer: transcript },
      spokenResponse: transcript,
      ttsText: transcript,
    };
  }

  // Reminder creation ("Mane kaal savare 8 vagye dava levani yaad karavjo")
  if (/\b(yaad|reminder|remind|dava|dawa|medicine|tablet|vagye|baje)\b/.test(lower) && !/\b(batavo|kholo|show|list)\b/.test(lower)) {
    const timeStr = parseTimeFromTranscript(transcript);
    const dateStr = /\b(aaj|aaje|today)\b/.test(lower) ? 'Today' : 'Tomorrow';
    const isMed = /\b(dava|dawa|medicine|tablet|pill)\b/.test(lower);
    const isDoc = /\b(doctor|hospital|clinic|appointment)\b/.test(lower);
    const reminderType = isMed ? 'medicine' : isDoc ? 'doctor' : 'other';
    const reminderTitle = isMed ? 'Medicine' : isDoc ? 'Doctor Appointment' : 'Daily Reminder';
    return {
      intent: 'CREATE_REMINDER',
      confidence: 0.94,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: { reminderType, reminderTitle, dateStr, timeStr },
      spokenResponse: '',
      ttsText: '',
    };
  }

  if (/\b(reminder|reminders)\b/.test(lower)) {
    return {
      intent: 'GET_REMINDER',
      confidence: 0.92,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: {},
      spokenResponse: '',
      ttsText: '',
    };
  }

  // Friend / Contact call or message
  const friendMatch = friends.find((f) => lower.includes(f.name.toLowerCase()) || lower.includes(f.name.split(' ')[0].toLowerCase()));
  const contactMatch = contacts.find((c) => lower.includes(c.name.toLowerCase()) || lower.includes(c.name.split(' ')[0].toLowerCase()));
  if (/\b(call|phone|ring)\b/.test(lower)) {
    return {
      intent: friendMatch ? 'FRIEND_CALL' : 'CALL_CONTACT',
      confidence: 0.9,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: {
        friendQuery: friendMatch?.name,
        contactQuery: contactMatch?.name,
        relationQuery: /\b(son|beta|dikra|dikro)\b/.test(lower)
          ? 'son'
          : /\b(daughter|beti|dikri)\b/.test(lower)
            ? 'daughter'
            : /\b(doctor)\b/.test(lower)
              ? 'doctor'
              : undefined,
      },
      spokenResponse: '',
      ttsText: '',
    };
  }

  if (/\b(message|msg|sms)\b/.test(lower)) {
    return {
      intent: friendMatch ? 'FRIEND_MESSAGE' : 'SEND_MESSAGE',
      confidence: 0.9,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: { friendQuery: friendMatch?.name, contactQuery: contactMatch?.name },
      spokenResponse: '',
      ttsText: '',
    };
  }

  // Activities
  const actMatch = activities.find((a) => lower.includes(a.title.toLowerCase().split(' ')[0]));
  if (/\b(walk|walking|yoga|tea|chai|activity|activities)\b/.test(lower)) {
    return {
      intent: /\b(join|karavo)\b/.test(lower) ? 'ACTIVITY_JOIN' : 'ACTIVITY_DETAILS',
      confidence: 0.9,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: { activityQuery: actMatch?.title || transcript },
      spokenResponse: '',
      ttsText: '',
    };
  }

  // Bills
  if (/\b(bill|payment|electricity|water|gas|pay)\b/.test(lower)) {
    return {
      intent: 'PAY_BILL',
      confidence: 0.9,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: { billService: lower.includes('water') ? 'water' : lower.includes('gas') ? 'gas' : 'electricity' },
      spokenResponse: '',
      ttsText: '',
    };
  }

  // Games
  const gType = normalizeGameType(transcript);
  if (gType || /\b(game|games|bore|ramvu|ramadvu|khelna)\b/.test(lower)) {
    return {
      intent: gType ? 'GAME_START' : 'GAMES_OPEN',
      confidence: 0.9,
      language: lang,
      mood: lower.includes('bore') ? 'bored' : 'happy',
      needsClarification: false,
      clarificationQuestion: '',
      entities: gType ? { gameType: gType } : {},
      spokenResponse: '',
      ttsText: '',
    };
  }

  // News / Weather
  if (/\b(news|samachar|khabar|weather|mausam|havaman)\b/.test(lower)) {
    return {
      intent: /\b(weather|mausam|havaman)\b/.test(lower) ? 'GET_WEATHER' : 'NEWS_PLAY',
      confidence: 0.92,
      language: lang,
      mood: 'neutral',
      needsClarification: false,
      clarificationQuestion: '',
      entities: {
        newsCategory: lower.includes('sport')
          ? 'sports'
          : lower.includes('business')
            ? 'business'
            : lower.includes('india')
              ? 'india'
              : 'gujarat',
      },
      spokenResponse: '',
      ttsText: '',
    };
  }

  const msg = localizedDual(
    lang,
    {
      display: 'Hu samji gai chu. Tame reminders, news, games, friends ke family mate mane kahi shako cho.',
      tts: 'હું સમજી ગઈ છું. તમે રિમાઇન્ડર, ન્યૂઝ, ગેમ્સ, ફ્રેન્ડ્સ કે ફેમિલી માટે મને કહી શકો છો.',
    },
    {
      display: 'मैं समझ गई हूँ। आप रिमाइंडर, न्यूज़, गेम, फ्रेंड्स या परिवार के लिए मुझसे कह सकते हैं।',
      tts: 'मैं समझ गई हूँ। आप रिमाइंडर, न्यूज़, गेम, फ्रेंड्स या परिवार के लिए मुझसे कह सकते हैं।',
    },
    {
      display: 'I understand. You can ask me for reminders, news, games, friends, or family calls.',
      tts: 'I understand. You can ask me for reminders, news, games, friends, or family calls.',
    }
  );
  return {
    intent: 'CLARIFY_OR_UNKNOWN',
    confidence: 0.78,
    language: lang,
    mood: 'neutral',
    needsClarification: false,
    clarificationQuestion: '',
    entities: {},
    spokenResponse: msg.display,
    ttsText: msg.tts,
  };
}

function isStopSpeechUtterance(transcript: string): boolean {
  const lower = normalizeText(transcript).toLowerCase().replace(/[।.!?]/g, '').trim();
  return /^(bas|stop|stop speaking|stop audio|chup|mute|quiet|bandh|cancel)$/.test(lower);
}

function isBareAmbiguousCall(transcript: string): boolean {
  const lower = normalizeText(transcript).toLowerCase().replace(/[।.!?]/g, '').trim();
  return /^(call karo|phone karo|call|make a call|call lagavo|phone lagavo)$/.test(lower);
}

function checkEmergencyPhrase(transcript: string, customPhrase: string): boolean {
  const lower = normalizeText(transcript).toLowerCase();
  const triggers = [
    'help me',
    'mane padi gayu',
    'padi gayu',
    'bachao',
    'emergency',
    'gir gaya',
    'gir gayi',
    'chakkar',
    'chest pain',
    'ambulance',
  ];
  const customParts = normalizeText(customPhrase)
    .toLowerCase()
    .split('/')
    .map((s) => normalizeText(s))
    .filter((s) => s.length >= 3);

  return [...triggers, ...customParts].some((t) => lower.includes(t));
}

export class VoiceEngine {
  private readonly aiProvider: AIProvider;
  private readonly speechProvider: SpeechProvider;
  private readonly ttsManager: TTSManager;
  private readonly newsProvider: NewsProvider;

  constructor(deps: {
    aiProvider: AIProvider;
    speechProvider: SpeechProvider;
    ttsManager: TTSManager;
    newsProvider: NewsProvider;
  }) {
    this.aiProvider = deps.aiProvider;
    this.speechProvider = deps.speechProvider;
    this.ttsManager = deps.ttsManager;
    this.newsProvider = deps.newsProvider;
  }

  async transcribe(base64Audio: string, mimeType: string): Promise<string> {
    const settings = db.getSettings();
    const sttResult = await this.speechProvider.transcribeAudio(base64Audio, mimeType, settings.preferredLanguage);
    return extractTranscriptText(sttResult);
  }

  async synthesize(
    text: string,
    language: LanguageCode,
    voicePreference?: TTSVoicePreference
  ): Promise<TTSSynthesisOutput> {
    const cleanText = normalizeText(text);
    const safeLang = normalizeLanguageCode(language, 'en');
    if (!cleanText) {
      throw new Error('Cannot synthesize empty text');
    }
    const settings = db.getSettings();
    return this.ttsManager.synthesize(cleanText, safeLang, {
      speed: settings.voiceSpeed,
      ...voicePreference,
    });
  }

  getTTSConfig() {
    return this.ttsManager.getVerifiedConfig();
  }

  async getCuratedNews(category = 'gujarat') {
    return this.newsProvider.getNews(category);
  }

  async getCuratedNewsWithMeta(category = 'gujarat'): Promise<{ articles: NewsArticle[]; sourceType: 'live' | 'demo' }> {
    return this.newsProvider.getNewsWithMeta(category);
  }

  async summarizeNewsForClient(articles: NewsArticle[], category: string, language: LanguageCode) {
    const safeArticles = normalizeNewsArticles(articles, category as NewsArticle['category']);
    return this.aiProvider.summarizeNews(safeArticles.slice(0, 3), category, language);
  }

  getSessionSnapshot(sessionId: string): VoiceContextSnapshot {
    return getOrCreateSession(sessionId);
  }

  resetSession(sessionId: string): void {
    sessions.delete(sessionId);
  }

  async confirmPendingAction(sessionId: string, approved: boolean): Promise<VoiceActionResult> {
    const session = getOrCreateSession(sessionId);
    const pending = session.pendingConfirmation;
    const lang: LanguageCode = session.activeLanguage || 'en';

    if (!pending) {
      const msg = localizedDual(
        lang,
        {
          display: 'Hal koi pending action nathi. Hu tamne kevi rite madad kari shaku?',
          tts: 'હાલ કોઈ પેન્ડિંગ એક્શન નથી. હું તમને કેવી રીતે મદદ કરી શકું?',
        },
        {
          display: 'अभी कोई पेंडिंग काम नहीं है। मैं आपकी क्या मदद कर सकती हूँ?',
          tts: 'अभी कोई पेंडिंग काम नहीं है। मैं आपकी क्या मदद कर सकती हूँ?',
        },
        {
          display: 'There is no pending action right now. How can I help you?',
          tts: 'There is no pending action right now. How can I help you?',
        }
      );

      return {
        transcript: approved ? 'Yes' : 'No',
        language: lang,
        ttsLanguage: mapLanguageToTTSLocale(lang),
        ttsText: msg.tts,
        intent: approved ? 'CONFIRM_ACTION' : 'CANCEL_ACTION',
        confidence: 1,
        mood: 'neutral',
        spokenResponse: msg.display,
        actionSummary: 'No pending confirmation',
        targetView: null,
        requiresConfirmation: false,
        pendingConfirmation: null,
        activeCall: null,
        activeMessage: null,
        activeBillPayment: null,
        activeNews: null,
        activeGame: session.activeGame,
        activeEventDraft: session.activeEventDraft,
        emergencyTriggered: false,
        createdReminder: null,
        createdMemory: null,
        createdEvent: null,
        disambiguationContacts: null,
        companionMode: null,
      };
    }

    return this.executePendingConfirmation(session, pending, approved, approved ? 'Yes' : 'No', lang);
  }

  private async executePendingConfirmation(
    session: VoiceContextSnapshot,
    pending: PendingConfirmation,
    approved: boolean,
    transcript: string,
    language: LanguageCode
  ): Promise<VoiceActionResult> {
    session.pendingConfirmation = null;

    if (!approved) {
      const cancelMsg = localizedDual(
        language,
        {
          display: 'Barabar, aa action cancel kari didhu che.',
          tts: 'બરાબર, આ એક્શન કેન્સલ કરી દીધું છે.',
        },
        {
          display: 'ठीक है, मैंने यह काम रद्द कर दिया है।',
          tts: 'ठीक है, मैंने यह काम रद्द कर दिया है।',
        },
        {
          display: 'Okay, I have cancelled that action.',
          tts: 'Okay, I have cancelled that action.',
        }
      );
      return this.finishTurn(session, {
        transcript,
        language,
        intent: 'CANCEL_ACTION',
        confidence: 1,
        mood: 'neutral',
        spokenResponse: cancelMsg.display,
        ttsText: cancelMsg.tts,
        actionSummary: `Cancelled ${pending.actionType}`,
        targetView: null,
      });
    }

    let msg = { display: '', tts: '' };
    let actionSummary = '';
    let targetView: AppView | null = null;
    let activeCall: ActiveCallState | null = null;
    let activeMessage: ActiveMessageDraft | null = null;
    let activeBillPayment: ActiveBillPayment | null = null;
    let activeActivity: ActivityItem | null = null;
    let createdReminder: Reminder | null = null;
    let createdMemory: MemoryItem | null = null;
    let emergencyTriggered = false;

    if (pending.actionType === 'CALL_CONTACT') {
      const contact = pending.payload.contact as Contact;
      activeCall = {
        contactId: contact.id,
        contactName: contact.name,
        relation: contact.relation,
        phone: contact.phone,
        status: 'ringing',
      };
      msg = localizedDual(
        language,
        {
          display: `${contact.name} ne call lagavi rahi chu.`,
          tts: `${contact.name} ને કોલ લગાવી રહી છું.`,
        },
        {
          display: `${contact.name} को कॉल लगा रही हूँ।`,
          tts: `${contact.name} को कॉल लगा रही हूँ।`,
        },
        {
          display: `Calling ${contact.name} now.`,
          tts: `Calling ${contact.name} now.`,
        }
      );
      actionSummary = `Calling ${contact.name} (${contact.relation})`;
    } else if (pending.actionType === 'CALL_FRIEND') {
      const friend = pending.payload.friend as FriendProfile;
      activeCall = {
        contactId: friend.id,
        contactName: friend.name,
        relation: 'Friend',
        phone: friend.phone,
        status: 'ringing',
      };
      msg = localizedDual(
        language,
        {
          display: `${friend.name} ne call lagavi rahi chu.`,
          tts: `${friend.name} ને કોલ લગાવી રહી છું.`,
        },
        {
          display: `${friend.name} को कॉल लगा रही हूँ।`,
          tts: `${friend.name} को कॉल लगा रही हूँ।`,
        },
        {
          display: `Calling ${friend.name} now.`,
          tts: `Calling ${friend.name} now.`,
        }
      );
      actionSummary = `Calling friend ${friend.name}`;
    } else if (pending.actionType === 'SEND_MESSAGE' || pending.actionType === 'MESSAGE_FRIEND') {
      const person = (pending.payload.friend || pending.payload.contact) as { name: string; relation?: string };
      const messageText = String(pending.payload.messageText || 'Good morning!');
      activeMessage = {
        contactName: person.name,
        relation: person.relation || 'Friend',
        messageText,
        status: 'sent',
      };
      msg = localizedDual(
        language,
        {
          display: `Barabar. ${person.name} ne message mokli didho che.`,
          tts: `બરાબર. ${person.name} ને મેસેજ મોકલી દીધો છે.`,
        },
        {
          display: `ठीक है। ${person.name} को मैसेज भेज दिया है।`,
          tts: `ठीक है। ${person.name} को मैसेज भेज दिया है।`,
        },
        {
          display: `Done. I have sent the message to ${person.name}.`,
          tts: `Done. I have sent the message to ${person.name}.`,
        }
      );
      actionSummary = `Message sent to ${person.name}`;
    } else if (pending.actionType === 'JOIN_ACTIVITY') {
      const activityId = Number(pending.payload.activityId);
      const updated = db.setActivityJoined(activityId, true);
      activeActivity = updated;
      targetView = 'activities';
      const title = updated?.title || String(pending.payload.title || 'Activity');
      msg = localizedDual(
        language,
        {
          display: `Barabar! Tamne ${title} ma join kari didha che.`,
          tts: `બરાબર! તમને ${title} માં જોઇન કરી દીધા છે.`,
        },
        {
          display: `ठीक है! मैंने आपको ${title} में जॉइन कर दिया है।`,
          tts: `ठीक है! मैंने आपको ${title} में जॉइन कर दिया है।`,
        },
        {
          display: `Done! I have added you to ${title}.`,
          tts: `Done! I have added you to ${title}.`,
        }
      );
      actionSummary = `Joined activity: ${title}`;
    } else if (pending.actionType === 'PAY_BILL') {
      const billId = Number(pending.payload.billId);
      const serviceType = String(pending.payload.serviceType);
      const providerName = String(pending.payload.providerName);
      const amountInr = Number(pending.payload.amountInr);
      activeBillPayment = {
        billId,
        serviceType,
        providerName,
        amountInr,
        status: 'auth_required',
      };
      msg = localizedDual(
        language,
        {
          display: `Tamaro ₹${amountInr} no ${serviceType} bill payment kholi didho che. Please screen par secure authentication confirm karo.`,
          tts: `તમારો ${amountInr} રૂપિયાનો ${serviceType} બિલ પેમેન્ટ ખોલી દીધો છે. કૃપા કરીને સ્ક્રીન પર સિક્યોર ઓથેન્ટિકેશન કન્ફર્મ કરો.`,
        },
        {
          display: `आपका ₹${amountInr} का ${serviceType} बिल पेमेंट खोल दिया है। कृपया स्क्रीन पर सुरक्षित पुष्टि करें।`,
          tts: `आपका ${amountInr} रुपये का ${serviceType} बिल पेमेंट खोल दिया है। कृपया स्क्रीन पर सुरक्षित पुष्टि करें।`,
        },
        {
          display: `Opened your ₹${amountInr} ${serviceType} bill payment. Please complete secure authentication on screen.`,
          tts: `Opened your ${amountInr} rupees ${serviceType} bill payment. Please complete secure authentication on screen.`,
        }
      );
      actionSummary = `Bill auth opened: ₹${amountInr}`;
    } else if (pending.actionType === 'EMERGENCY_HELP') {
      const settings = db.getSettings();
      emergencyTriggered = true;
      activeCall = {
        contactId: 0,
        contactName: settings.trustedContactName,
        relation: 'Trusted Emergency Contact',
        phone: settings.emergencyNumber,
        status: 'ringing',
      };
      msg = localizedDual(
        language,
        {
          display: `Chinta na karo. Hu turant ${settings.trustedContactName} ne alert ane call kari rahi chu.`,
          tts: `ચિંતા ન કરો. હું તરત જ ${settings.trustedContactName} ને એલર્ટ અને કોલ કરી રહી છું.`,
        },
        {
          display: `चिंता न करें। मैं तुरंत ${settings.trustedContactName} को अलर्ट और कॉल कर रही हूँ।`,
          tts: `चिंता न करें। मैं तुरंत ${settings.trustedContactName} को अलर्ट और कॉल कर रही हूँ।`,
        },
        {
          display: `Stay calm. I am alerting and calling ${settings.trustedContactName} right now.`,
          tts: `Stay calm. I am alerting and calling ${settings.trustedContactName} right now.`,
        }
      );
      actionSummary = `Emergency alert sent to ${settings.trustedContactName}`;
    } else if (pending.actionType === 'CREATE_REMINDER') {
      const title = String(pending.payload.title || 'Medicine reminder');
      const type = normalizeReminderType(String(pending.payload.type || 'medicine'));
      const dateStr = String(pending.payload.dateStr || 'Tomorrow');
      const timeStr = String(pending.payload.timeStr || '08:00');
      createdReminder = db.createReminder({ title, type, dateStr, timeStr });
      msg = localizedDual(
        language,
        {
          display: `Barabar. ${dateStr} ${timeStr} vagye ${title} nu reminder muki didhu che.`,
          tts: `બરાબર. ${dateStr} ${timeStr} વાગ્યે ${title} નું રિમાઇન્ડર મૂકી દીધું છે.`,
        },
        {
          display: `ठीक है। ${dateStr} ${timeStr} बजे ${title} का रिमाइंडर लगा दिया है।`,
          tts: `ठीक है। ${dateStr} ${timeStr} बजे ${title} का रिमाइंडर लगा दिया है।`,
        },
        {
          display: `Done. I will remind you for ${title} on ${dateStr} at ${timeStr}.`,
          tts: `Done. I will remind you for ${title} on ${dateStr} at ${timeStr}.`,
        }
      );
      actionSummary = `Reminder created: ${title} (${timeStr})`;
    } else if (pending.actionType === 'SAVE_MEMORY') {
      const keyLabel = String(pending.payload.keyLabel || 'Important note');
      const valueText = String(pending.payload.valueText || '');
      const category = (pending.payload.category as MemoryItem['category']) || 'other';
      createdMemory = db.createMemory({ keyLabel, valueText, category });
      msg = localizedDual(
        language,
        {
          display: `Barabar. Me aa yaad rakhi lidhu che: ${keyLabel} — ${valueText}.`,
          tts: `બરાબર. મેં આ યાદ રાખી લીધું છે: ${keyLabel} — ${valueText}.`,
        },
        {
          display: `ठीक है। मैंने यह याद रख लिया है: ${keyLabel} — ${valueText}।`,
          tts: `ठीक है। मैंने यह याद रख लिया है: ${keyLabel} — ${valueText}।`,
        },
        {
          display: `Got it. I have saved to your memory: ${keyLabel} — ${valueText}.`,
          tts: `Got it. I have saved to your memory: ${keyLabel} — ${valueText}.`,
        }
      );
      actionSummary = `Memory saved: ${keyLabel}`;
    }

    return this.finishTurn(session, {
      transcript,
      language,
      intent: 'CONFIRM_ACTION',
      confidence: 1,
      mood: emergencyTriggered ? 'distressed' : 'neutral',
      spokenResponse: msg.display,
      ttsText: msg.tts,
      actionSummary,
      targetView,
      activeCall,
      activeMessage,
      activeBillPayment,
      activeActivity,
      emergencyTriggered,
      createdReminder,
      createdMemory,
    });
  }

  async processUtterance(sessionId: string, rawTranscript: unknown): Promise<VoiceActionResult> {
    const transcript = normalizeText(rawTranscript);
    const session = getOrCreateSession(normalizeText(sessionId) || 'default-senior');

    if (!transcript || transcript.length < 2) {
      const lang: LanguageCode = normalizeLanguageCode(session.activeLanguage, 'gu');
      const fallback = localizedDual(
        lang,
        {
          display: 'Mane clear sambhalayu nathi. Please fari ek vaar bolo.',
          tts: 'મને સ્પષ્ટ સંભળાયું નથી. કૃપા કરીને ફરી એકવાર બોલો.',
        },
        {
          display: 'मुझे साफ सुनाई नहीं दिया। कृपया एक बार फिर बोलिए।',
          tts: 'मुझे साफ सुनाई नहीं दिया। कृपया एक बार फिर बोलिए।',
        },
        {
          display: "I didn't catch that clearly. Could you please say it again?",
          tts: "I didn't catch that clearly. Could you please say it again?",
        }
      );
      return {
        transcript,
        language: lang,
        ttsLanguage: mapLanguageToTTSLocale(lang),
        ttsText: fallback.tts,
        intent: 'CLARIFY_OR_UNKNOWN',
        confidence: 0.2,
        mood: 'neutral',
        spokenResponse: fallback.display,
        actionSummary: 'Asked senior to repeat clearly',
        targetView: null,
        requiresConfirmation: false,
        pendingConfirmation: session.pendingConfirmation,
        activeCall: null,
        activeMessage: null,
        activeBillPayment: null,
        activeNews: null,
        activeGame: session.activeGame,
        activeEventDraft: session.activeEventDraft,
        emergencyTriggered: false,
        createdReminder: null,
        createdMemory: null,
        createdEvent: null,
        disambiguationContacts: null,
        companionMode: null,
      };
    }

    session.recentTurns.push({
      role: 'user',
      text: transcript,
      timestamp: new Date().toISOString(),
    });
    if (session.recentTurns.length > 12) {
      session.recentTurns = session.recentTurns.slice(-12);
    }

    const contacts = db.listContacts();
    const friends = db.listFriends();
    const activities = db.listActivities();
    const memories = db.listMemories();
    const reminders = db.listReminders();
    const settings = db.getSettings();

    const fastEmergency = checkEmergencyPhrase(transcript, settings.emergencyPhrase);
    const fastStopSpeech = !fastEmergency && !session.pendingConfirmation ? isStopSpeechUtterance(transcript) : false;
    const fastBareCall = !fastEmergency && !session.pendingConfirmation ? isBareAmbiguousCall(transcript) : false;
    const fastLangSwitch =
      !fastEmergency && !fastStopSpeech && !session.pendingConfirmation
        ? detectFastLanguageSwitch(transcript)
        : null;
    const fastNav =
      !fastEmergency && !fastStopSpeech && !fastLangSwitch && !session.pendingConfirmation
        ? detectFastNavigation(transcript)
        : null;
    const fastGamePick =
      !fastEmergency &&
      !fastStopSpeech &&
      !fastLangSwitch &&
      !fastNav &&
      !session.pendingConfirmation &&
      session.activeGame?.gameStatus === 'starting'
        ? normalizeGameType(transcript)
        : null;

    let analysis: StructuredVoiceAnalysis;
    if (fastEmergency && !session.pendingConfirmation) {
      const lang: LanguageCode = transcript.toLowerCase().includes('help')
        ? 'en'
        : session.activeLanguage || 'gu';
      const eMsg = localizedDual(
        lang,
        {
          display: `Chinta na karo. Shu hu tamara trusted contact ${settings.trustedContactName} ne turant call ane alert moklu?`,
          tts: `ચિંતા ન કરો. શું હું તમારા ટ્રસ્ટેડ કોન્ટેક્ટ ${settings.trustedContactName} ને તરત કોલ અને એલર્ટ મોકલું?`,
        },
        {
          display: `चिंता न करें। क्या मैं आपके भरोसेमंद संपर्क ${settings.trustedContactName} को तुरंत अलर्ट और कॉल करूँ?`,
          tts: `चिंता न करें। क्या मैं आपके भरोसेमंद संपर्क ${settings.trustedContactName} को तुरंत अलर्ट और कॉल करूँ?`,
        },
        {
          display: `Stay calm. Should I contact and alert your trusted contact ${settings.trustedContactName} right now?`,
          tts: `Stay calm. Should I contact and alert your trusted contact ${settings.trustedContactName} right now?`,
        }
      );
      analysis = {
        intent: 'EMERGENCY_HELP',
        confidence: 0.98,
        language: lang,
        mood: 'distressed',
        needsClarification: false,
        clarificationQuestion: '',
        entities: {},
        spokenResponse: eMsg.display,
        ttsText: eMsg.tts,
      };
    } else if (fastStopSpeech) {
      const stopLang = session.activeLanguage || detectLanguageFromText(transcript, 'gu');
      analysis = {
        intent: 'NEWS_STOP',
        confidence: 0.99,
        language: stopLang,
        mood: 'neutral',
        needsClarification: false,
        clarificationQuestion: '',
        entities: {},
        spokenResponse: 'Audio stopped.',
        ttsText: '',
      };
    } else if (fastBareCall) {
      const callLang = detectLanguageFromText(transcript, session.activeLanguage || 'gu');
      const askWho = localizedDual(
        callLang,
        { display: 'Kon ne call karu?', tts: 'કોને કોલ કરું?' },
        { display: 'किसको कॉल करूँ?', tts: 'किसको कॉल करूँ?' },
        { display: 'Who would you like me to call?', tts: 'Who would you like me to call?' }
      );
      analysis = {
        intent: 'CALL_CONTACT',
        confidence: 0.95,
        language: callLang,
        mood: 'neutral',
        needsClarification: true,
        clarificationQuestion: askWho.display,
        entities: {},
        spokenResponse: askWho.display,
        ttsText: askWho.tts,
      };
    } else if (fastLangSwitch) {
      session.activeLanguage = fastLangSwitch;
      const switchMsg = localizedDual(
        fastLangSwitch,
        {
          display: 'Ha chokkas! Have aapne Gujarati ma vaat kariye. Bolo, hu tamari shu madad karu?',
          tts: 'હા ચોક્કસ! હવે આપણે ગુજરાતીમાં વાત કરીએ. બોલો, હું તમારી શું મદદ કરું?',
        },
        {
          display: 'जी ज़रूर! अब हम हिंदी में बात करते हैं। बताइए, मैं आपकी क्या मदद करूँ?',
          tts: 'जी ज़रूर! अब हम हिंदी में बात करते हैं। बताइए, मैं आपकी क्या मदद करूँ?',
        },
        {
          display: "Sure! Let's speak in English. How can I help you today?",
          tts: "Sure! Let's speak in English. How can I help you today?",
        }
      );
      analysis = {
        intent: 'START_COMPANION',
        confidence: 0.99,
        language: fastLangSwitch,
        languageSwitchRequested: true,
        mood: 'happy',
        needsClarification: false,
        clarificationQuestion: '',
        entities: { companionMode: 'conversation' },
        spokenResponse: switchMsg.display,
        ttsText: switchMsg.tts,
      };
      return this.finishTurn(session, {
        transcript,
        language: fastLangSwitch,
        intent: 'START_COMPANION',
        confidence: 0.99,
        mood: 'happy',
        spokenResponse: switchMsg.display,
        ttsText: switchMsg.tts,
        actionSummary: `Switched language to ${fastLangSwitch.toUpperCase()}`,
        targetView: null,
        companionMode: 'conversation',
      });
    } else if (fastGamePick) {
      const gLang = session.activeLanguage || detectLanguageFromText(transcript, 'gu');
      analysis = {
        intent: 'GAME_SELECT',
        confidence: 0.98,
        language: gLang,
        mood: 'happy',
        needsClarification: false,
        clarificationQuestion: '',
        entities: { gameType: fastGamePick },
        spokenResponse: 'Chalo shuru kariye!',
        ttsText: 'ચાલો શરૂ કરીએ!',
      };
    } else if (fastNav) {
      const fallbackNavLang = detectLanguageFromText(transcript, session.activeLanguage || 'gu');
      if (fastNav.type === 'BACK') {
        const backMsg = localizedDual(
          fallbackNavLang,
          { display: 'Barabar, pachha jaiye chiye.', tts: 'બરાબર, પાછા જઈએ છીએ.' },
          { display: 'ठीक है, वापस चलते हैं।', tts: 'ठीक है, वापस चलते हैं।' },
          { display: 'Okay, going back.', tts: 'Okay, going back.' }
        );
        analysis = {
          intent: 'NAVIGATE_BACK',
          confidence: 0.98,
          language: fallbackNavLang,
          mood: 'neutral',
          needsClarification: false,
          clarificationQuestion: '',
          entities: {},
          spokenResponse: backMsg.display,
          ttsText: backMsg.tts,
        };
      } else if (fastNav.type === 'NEWS') {
        analysis = {
          intent: 'NEWS_PLAY',
          confidence: 0.98,
          language: fallbackNavLang,
          mood: 'neutral',
          needsClarification: false,
          clarificationQuestion: '',
          entities: { newsCategory: fastNav.category },
          spokenResponse: '',
          ttsText: '',
        };
      } else if (fastNav.type === 'GAME_START') {
        analysis = {
          intent: 'GAME_START',
          confidence: 0.98,
          language: fallbackNavLang,
          mood: 'happy',
          needsClarification: false,
          clarificationQuestion: '',
          entities: { gameType: fastNav.gameType },
          spokenResponse: 'Chalo quiz shuru kariye!',
          ttsText: 'ચાલો ક્વિઝ શરૂ કરીએ!',
        };
      } else {
        const mappedIntent: VoiceIntent =
          fastNav.view === 'friends'
            ? 'FRIENDS_OPEN'
            : fastNav.view === 'activities'
              ? 'ACTIVITIES_OPEN'
              : fastNav.view === 'news'
                ? 'NEWS_OPEN'
                : fastNav.view === 'games'
                  ? 'GAMES_OPEN'
                  : 'NAVIGATE_VIEW';
        const navLabelGu: Record<string, string> = {
          home: 'હોમ',
          friends: 'ફ્રેન્ડ્સ',
          activities: 'એક્ટિવિટીઝ',
          news: 'ન્યૂઝ',
          games: 'ગેમ્સ',
          reminders: 'રિમાઇન્ડર્સ',
          family: 'ફેમિલી',
        };
        const navLabelHi: Record<string, string> = {
          home: 'होम',
          friends: 'फ्रेंड्स',
          activities: 'एक्टिविटीज़',
          news: 'न्यूज़',
          games: 'गेम्स',
          reminders: 'रिमाइंडर्स',
          family: 'फैमिली',
        };
        const guName = navLabelGu[fastNav.view] || fastNav.view;
        const hiName = navLabelHi[fastNav.view] || fastNav.view;
        const navMsg = localizedDual(
          fallbackNavLang,
          { display: `Barabar, ${fastNav.view} kholi rahi chu.`, tts: `બરાબર, ${guName} ખોલી રહી છું.` },
          { display: `ठीक है, ${fastNav.view} खोल रही हूँ।`, tts: `ठीक है, ${hiName} खोल रही हूँ।` },
          { display: `Opening ${fastNav.view} for you.`, tts: `Opening ${fastNav.view} for you.` }
        );
        analysis = {
          intent: mappedIntent,
          confidence: 0.98,
          language: fallbackNavLang,
          mood: 'neutral',
          needsClarification: false,
          clarificationQuestion: '',
          entities: { targetView: fastNav.view },
          spokenResponse: navMsg.display,
          ttsText: navMsg.tts,
        };
      }
    } else {
      try {
        const rawAnalysis = await this.aiProvider.analyzeUtterance({
          transcript,
          context: session,
          contacts,
          friends,
          activities,
          memories,
          reminders,
          settings,
        });

        const safeDisplay =
          extractDisplayText(rawAnalysis) || 'Barabar, hu tamari madad karu chu.';
        const safeTts = extractSpeechText(rawAnalysis) || safeDisplay;
        const fallbackLang = detectLanguageFromText(transcript, session.activeLanguage || 'gu');

        analysis = {
          intent: rawAnalysis?.intent || 'CLARIFY_OR_UNKNOWN',
          confidence: typeof rawAnalysis?.confidence === 'number' ? rawAnalysis.confidence : 0.75,
          language: normalizeLanguageCode(rawAnalysis?.language, fallbackLang),
          languageSwitchRequested: Boolean(rawAnalysis?.languageSwitchRequested),
          mood: rawAnalysis?.mood || 'neutral',
          needsClarification: Boolean(rawAnalysis?.needsClarification),
          clarificationQuestion: normalizeText(rawAnalysis?.clarificationQuestion),
          entities: rawAnalysis?.entities && typeof rawAnalysis.entities === 'object' ? rawAnalysis.entities : {},
          spokenResponse: safeDisplay,
          ttsText: safeTts,
        };
      } catch (err) {
        console.warn('[SAARTHI AI fallback]', err instanceof Error ? err.message : String(err));
        analysis = buildFallbackVoiceAnalysis(transcript, session, contacts, friends, activities);
      }
    }

    // Multi-turn language memory: persist language unless user explicitly switches or spoke clearly in a new language
    const detectedLang: LanguageCode = normalizeLanguageCode(
      analysis.language,
      detectLanguageFromText(transcript, session.activeLanguage || 'gu')
    );
    const lang: LanguageCode =
      analysis.languageSwitchRequested || !session.activeLanguage || transcript.split(/\s+/).length >= 3
        ? detectedLang
        : normalizeLanguageCode(session.activeLanguage, detectedLang);
    session.activeLanguage = lang;

    // Handle active pending confirmation via voice ("Ha" / "Yes" / "Na" / "No")
    if (session.pendingConfirmation) {
      if (analysis.intent === 'CONFIRM_ACTION' || analysis.entities.isConfirmationYes) {
        return this.executePendingConfirmation(session, session.pendingConfirmation, true, transcript, lang);
      }
      if (analysis.intent === 'CANCEL_ACTION' || analysis.entities.isConfirmationNo) {
        return this.executePendingConfirmation(session, session.pendingConfirmation, false, transcript, lang);
      }
      if (analysis.confidence >= 0.72) {
        session.pendingConfirmation = null;
      }
    }

    // Contact or Friend disambiguation follow-up
    if (session.lastReferencedTopic === 'CONTACT_DISAMBIGUATION') {
      const matchedFriends = findMatchingFriends(friends, analysis.entities.friendQuery || transcript);
      if (matchedFriends.length === 1) {
        session.lastReferencedTopic = null;
        const friend = matchedFriends[0];
        const confirmPrompt = localizedDual(
          lang,
          { display: `Hu ${friend.name} ne call karu?`, tts: `હું ${friend.name} ને કોલ કરું?` },
          { display: `क्या मैं ${friend.name} को कॉल करूँ?`, tts: `क्या मैं ${friend.name} को कॉल करूँ?` },
          { display: `Should I call ${friend.name}?`, tts: `Should I call ${friend.name}?` }
        );
        const pending: PendingConfirmation = {
          id: crypto.randomUUID(),
          actionType: 'CALL_FRIEND',
          promptText: confirmPrompt.display,
          summaryLabel: `Call ${friend.name} (Friend)`,
          payload: { friend },
          createdAt: new Date().toISOString(),
        };
        session.pendingConfirmation = pending;
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'FRIEND_CALL',
          confidence: 0.95,
          mood: analysis.mood,
          spokenResponse: confirmPrompt.display,
          ttsText: confirmPrompt.tts,
          actionSummary: `Confirm call to ${friend.name}`,
          targetView: null,
          requiresConfirmation: true,
          pendingConfirmation: pending,
        });
      }

      const matched = findMatchingContacts(contacts, transcript, analysis.entities.relationQuery);
      if (matched.length === 1) {
        session.lastReferencedTopic = null;
        const contact = matched[0];
        const confirmPrompt = localizedDual(
          lang,
          {
            display: `Hu ${contact.name} ne call karu?`,
            tts: `હું ${contact.name} ને કોલ કરું?`,
          },
          {
            display: `क्या मैं ${contact.name} को कॉल करूँ?`,
            tts: `क्या मैं ${contact.name} को कॉल करूँ?`,
          },
          {
            display: `Should I call ${contact.name}?`,
            tts: `Should I call ${contact.name}?`,
          }
        );
        const pending: PendingConfirmation = {
          id: crypto.randomUUID(),
          actionType: 'CALL_CONTACT',
          promptText: confirmPrompt.display,
          summaryLabel: `Call ${contact.name} (${contact.relation})`,
          payload: { contact },
          createdAt: new Date().toISOString(),
        };
        session.pendingConfirmation = pending;
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CALL_CONTACT',
          confidence: 0.95,
          mood: analysis.mood,
          spokenResponse: confirmPrompt.display,
          ttsText: confirmPrompt.tts,
          actionSummary: `Confirm call to ${contact.name}`,
          targetView: null,
          requiresConfirmation: true,
          pendingConfirmation: pending,
        });
      }
    }

    // Low confidence recovery
    if (analysis.confidence < 0.55 || (analysis.needsClarification && analysis.intent === 'CLARIFY_OR_UNKNOWN')) {
      const fallbackQ = localizedDual(
        lang,
        {
          display: 'Mane clear sambhalayu nathi. Please fari ek vaar bolo.',
          tts: 'મને સ્પષ્ટ સંભળાયું નથી. કૃપા કરીને ફરી એકવાર બોલો.',
        },
        {
          display: 'मुझे साफ सुनाई नहीं दिया। कृपया एक बार फिर बोलिए।',
          tts: 'मुझे साफ सुनाई नहीं दिया। कृपया एक बार फिर बोलिए।',
        },
        {
          display: "I didn't catch that clearly. Could you please say it again?",
          tts: "I didn't catch that clearly. Could you please say it again?",
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: analysis.intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: analysis.clarificationQuestion || fallbackQ.display,
        ttsText: analysis.ttsText || fallbackQ.tts,
        actionSummary: 'Requested gentle clarification',
        targetView: null,
      });
    }

    const rawIntent = String(analysis.intent);
    let intent: VoiceIntent =
      rawIntent === 'SET_REMINDER' || rawIntent === 'ADD_REMINDER'
        ? 'CREATE_REMINDER'
        : (analysis.intent as VoiceIntent);

    // Follow-up reminder time recovery
    if (session.lastReferencedTopic?.startsWith('REMINDER_TIME:') && intent !== 'CANCEL_ACTION') {
      const [, prevTitle, prevType, prevDate] = session.lastReferencedTopic.split(':');
      if (analysis.entities.timeStr || /\d/.test(transcript)) {
        intent = 'CREATE_REMINDER';
        analysis.entities.reminderTitle = analysis.entities.reminderTitle || prevTitle;
        analysis.entities.reminderType = analysis.entities.reminderType || prevType;
        analysis.entities.dateStr = analysis.entities.dateStr || prevDate;
        if (!analysis.entities.timeStr) {
          const m = transcript.match(/(\d{1,2})(?::(\d{2}))?/);
          if (m) {
            analysis.entities.timeStr = `${m[1].padStart(2, '0')}:${(m[2] || '00').padStart(2, '0')}`;
          }
        }
        session.lastReferencedTopic = null;
      }
    }

    // 1. CREATE_REMINDER
    if (intent === 'CREATE_REMINDER') {
      const rType = normalizeReminderType(analysis.entities.reminderType);
      const timeStr = normalizeText(analysis.entities.timeStr);
      const dateStr = normalizeText(analysis.entities.dateStr) || 'Tomorrow';
      let title = normalizeText(analysis.entities.reminderTitle);

      if (!title) {
        if (rType === 'medicine') {
          const savedMed = memories.find((m) => m.category === 'health' || m.keyLabel.toLowerCase().includes('medicine'));
          title = savedMed ? `Medicine (${savedMed.valueText})` : 'Medicine reminder';
        } else {
          title = `${rType.charAt(0).toUpperCase() + rType.slice(1)} reminder`;
        }
      }

      if (!timeStr) {
        const askTime = localizedDual(
          lang,
          {
            display: `Barabar, ${title} yaad karavish. Reminder kaya samaye mukvo?`,
            tts: `બરાબર, ${title} યાદ કરાવીશ. રિમાઇન્ડર કયા સમયે મૂકવો?`,
          },
          {
            display: `ठीक है, ${title} याद दिलाऊँगी। रिमाइंडर किस समय सेट करूँ?`,
            tts: `ठीक है, ${title} याद दिलाऊँगी। रिमाइंडर किस समय सेट करूँ?`,
          },
          {
            display: `Sure, I can set a reminder for ${title}. What time should I set it for?`,
            tts: `Sure, I can set a reminder for ${title}. What time should I set it for?`,
          }
        );
        session.lastReferencedTopic = `REMINDER_TIME:${title}:${rType}:${dateStr}`;
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent,
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: analysis.clarificationQuestion || askTime.display,
          ttsText: analysis.ttsText || askTime.tts,
          actionSummary: 'Asked for reminder time',
          targetView: null,
        });
      }

      if (analysis.confidence < 0.72) {
        const confirmPrompt = localizedDual(
          lang,
          {
            display: `Mane clear sambhalayu nathi. Tame ${dateStr} ${timeStr} vagye ${title} nu reminder mukva mango cho?`,
            tts: `મને સ્પષ્ટ સંભળાયું નથી. તમે ${dateStr} ${timeStr} વાગ્યે ${title} નું રિમાઇન્ડર મૂકવા માંગો છો?`,
          },
          {
            display: `क्या आप ${dateStr} ${timeStr} बजे ${title} का रिमाइंडर सेट करना चाहते हैं?`,
            tts: `क्या आप ${dateStr} ${timeStr} बजे ${title} का रिमाइंडर सेट करना चाहते हैं?`,
          },
          {
            display: `Would you like me to set a reminder for ${title} on ${dateStr} at ${timeStr}?`,
            tts: `Would you like me to set a reminder for ${title} on ${dateStr} at ${timeStr}?`,
          }
        );
        const pending: PendingConfirmation = {
          id: crypto.randomUUID(),
          actionType: 'CREATE_REMINDER',
          promptText: confirmPrompt.display,
          summaryLabel: `${title} · ${dateStr} ${timeStr}`,
          payload: { title, type: rType, dateStr, timeStr },
          createdAt: new Date().toISOString(),
        };
        session.pendingConfirmation = pending;
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent,
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: confirmPrompt.display,
          ttsText: confirmPrompt.tts,
          actionSummary: 'Confirming reminder details',
          targetView: null,
          requiresConfirmation: true,
          pendingConfirmation: pending,
        });
      }

      const created = db.createReminder({ title, type: rType, dateStr, timeStr });
      session.lastReferencedTopic = `medicine:${title}`;
      const defaultResp = localizedDual(
        lang,
        {
          display: `Barabar. ${dateStr} ${timeStr} vagye tamne ${title} levani yaad karavish.`,
          tts: `બરાબર. ${dateStr} ${timeStr} વાગ્યે તમને દવા લેવાની યાદ કરાવીશ.`,
        },
        {
          display: `ठीक है। मैं आपको ${dateStr} ${timeStr} बजे ${title} लेने की याद दिलाऊँगा।`,
          tts: `ठीक है। मैं आपको ${dateStr} ${timeStr} बजे ${title} लेने की याद दिलाऊँगा।`,
        },
        {
          display: `Sure. I'll remind you to take your ${title} on ${dateStr} at ${timeStr}.`,
          tts: `Sure. I'll remind you to take your ${title} on ${dateStr} at ${timeStr}.`,
        }
      );

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: analysis.spokenResponse || defaultResp.display,
        ttsText: analysis.ttsText || defaultResp.tts,
        actionSummary: `Reminder created: ${title} (${dateStr} ${timeStr})`,
        targetView: null,
        createdReminder: created,
      });
    }

    // 2. GET_REMINDER
    if (intent === 'GET_REMINDER') {
      const upcoming = reminders.filter((r) => r.status === 'upcoming');
      const msg =
        upcoming.length === 0
          ? localizedDual(
              lang,
              { display: 'Tamara koi upcoming reminders nathi.', tts: 'તમારા કોઈ અપકમિંગ રિમાઇન્ડર નથી.' },
              { display: 'आपका कोई आने वाला रिमाइंडर नहीं है।', tts: 'आपका कोई आने वाला रिमाइंडर नहीं है।' },
              { display: 'You have no upcoming reminders right now.', tts: 'You have no upcoming reminders right now.' }
            )
          : localizedDual(
              lang,
              {
                display: `Tamara ${upcoming.length} reminders che: ${upcoming.slice(0, 2).map((r) => `${r.title} (${r.dateStr} ${r.timeStr})`).join(', ')}.`,
                tts: `તમારા ${upcoming.length} રિમાઇન્ડર્સ છે: ${upcoming.slice(0, 2).map((r) => `${r.title} (${r.dateStr} ${r.timeStr})`).join(', ')}.`,
              },
              {
                display: `आपके ${upcoming.length} रिमाइंडर हैं: ${upcoming.slice(0, 2).map((r) => `${r.title} (${r.dateStr} ${r.timeStr})`).join(', ')}।`,
                tts: `आपके ${upcoming.length} रिमाइंडर हैं: ${upcoming.slice(0, 2).map((r) => `${r.title} (${r.dateStr} ${r.timeStr})`).join(', ')}।`,
              },
              {
                display: `You have ${upcoming.length} upcoming reminders: ${upcoming.slice(0, 2).map((r) => `${r.title} at ${r.timeStr}`).join(', ')}.`,
                tts: `You have ${upcoming.length} upcoming reminders: ${upcoming.slice(0, 2).map((r) => `${r.title} at ${r.timeStr}`).join(', ')}.`,
              }
            );

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: `Listed ${upcoming.length} reminders`,
        targetView: 'reminders',
      });
    }

    // 3. FRIENDS & FAMILY CALLS / MESSAGES / INVITES
    if (intent === 'FRIENDS_OPEN') {
      session.lastReferencedTopic = 'FRIENDS_CONTEXT';
      const friendNames = friends.map((f) => f.name).join(', ');
      const msg = localizedDual(
        lang,
        {
          display: `Tamara trusted friends ${friendNames} online ane available che. Hu Friends page kholu chu.`,
          tts: `તમારા મિત્રો ${friendNames} ઉપલબ્ધ છે. હું ફ્રેન્ડ્સ પેજ ખોલું છું.`,
        },
        {
          display: `आपके मित्र ${friendNames} उपलब्ध हैं। मैं फ्रेंड्स पेज खोल रही हूँ।`,
          tts: `आपके मित्र ${friendNames} उपलब्ध हैं। मैं फ्रेंड्स पेज खोल रही हूँ।`,
        },
        {
          display: `Your friends ${friendNames} are available. Opening Friends for you.`,
          tts: `Your friends ${friendNames} are available. Opening Friends for you.`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'FRIENDS_OPEN',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: 'Opened Friends view',
        targetView: 'friends',
      });
    }

    if (intent === 'FRIEND_CALL' || intent === 'CALL_CONTACT') {
      const friendQ = normalizeText(analysis.entities.friendQuery);
      const contactQ = normalizeText(analysis.entities.contactQuery);
      const relationQ = normalizeText(analysis.entities.relationQuery);

      if (!friendQ && !contactQ && !relationQ) {
        session.lastReferencedTopic = 'CONTACT_DISAMBIGUATION';
        const askWho = localizedDual(
          lang,
          { display: 'Kon ne call karu?', tts: 'કોને કોલ કરું?' },
          { display: 'किसको कॉल करूँ?', tts: 'किसको कॉल करूँ?' },
          { display: 'Who would you like me to call?', tts: 'Who would you like me to call?' }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CALL_CONTACT',
          confidence: 0.9,
          mood: analysis.mood,
          spokenResponse: askWho.display,
          ttsText: askWho.tts,
          actionSummary: 'Asked who to call (never guessing)',
          targetView: null,
        });
      }

      const preferFriend =
        intent === 'FRIEND_CALL' ||
        session.lastReferencedTopic === 'FRIENDS_CONTEXT' ||
        Boolean(friendQ);
      const friendMatches = findMatchingFriends(friends, friendQ || contactQ);
      const contactMatches = findMatchingContacts(contacts, contactQ || friendQ, relationQ);

      if ((preferFriend && friendMatches.length > 0) || (contactMatches.length === 0 && friendMatches.length > 0)) {
        const friend = friendMatches[0];
        const confirmPrompt = localizedDual(
          lang,
          {
            display: `Hu ${friend.name} ne call karu?`,
            tts: `હું ${friend.name} ને કોલ કરું?`,
          },
          {
            display: `क्या मैं ${friend.name} को कॉल करूँ?`,
            tts: `क्या मैं ${friend.name} को कॉल करूँ?`,
          },
          {
            display: `Should I call ${friend.name}?`,
            tts: `Should I call ${friend.name}?`,
          }
        );
        const pending: PendingConfirmation = {
          id: crypto.randomUUID(),
          actionType: 'CALL_FRIEND',
          promptText: confirmPrompt.display,
          summaryLabel: `Call ${friend.name} · ${friend.phone}`,
          payload: { friend },
          createdAt: new Date().toISOString(),
        };
        session.pendingConfirmation = pending;

        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'FRIEND_CALL',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: confirmPrompt.display,
          ttsText: confirmPrompt.tts,
          actionSummary: `Awaiting confirmation to call ${friend.name}`,
          targetView: null,
          requiresConfirmation: true,
          pendingConfirmation: pending,
        });
      }

      if (contactMatches.length > 1) {
        session.lastReferencedTopic = 'CONTACT_DISAMBIGUATION';
        const names = contactMatches.slice(0, 2).map((c) => c.name);
        const disambigPrompt = localizedDual(
          lang,
          {
            display: `${analysis.entities.contactQuery || 'Aa'} naam na be contacts che. ${names[0]} ne call karu ke ${names[1]} ne?`,
            tts: `${analysis.entities.contactQuery || 'આ'} નામના બે કોન્ટેક્ટ છે. ${names[0]} ને કોલ કરું કે ${names[1]} ને?`,
          },
          {
            display: `${analysis.entities.contactQuery || 'इस'} नाम के दो संपर्क हैं। ${names[0]} को कॉल करूँ या ${names[1]} को?`,
            tts: `${analysis.entities.contactQuery || 'इस'} नाम के दो संपर्क हैं। ${names[0]} को कॉल करूँ या ${names[1]} को?`,
          },
          {
            display: `There are two contacts matching that name. Should I call ${names[0]} or ${names[1]}?`,
            tts: `There are two contacts matching that name. Should I call ${names[0]} or ${names[1]}?`,
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CALL_CONTACT',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: disambigPrompt.display,
          ttsText: disambigPrompt.tts,
          actionSummary: 'Clarifying which contact to call',
          targetView: null,
          disambiguationContacts: contactMatches,
        });
      }

      if (contactMatches.length === 0) {
        session.lastReferencedTopic = 'CONTACT_DISAMBIGUATION';
        const askContact = localizedDual(
          lang,
          {
            display: 'Aa naam malyu nathi. Tame Rahul Patel, Priya ke Asha Ben ne call karva mango cho?',
            tts: 'આ નામ મળ્યું નથી. તમે રાહુલ પટેલ, પ્રિયા કે આશા બેન ને કોલ કરવા માંગો છો?',
          },
          {
            display: 'यह नाम नहीं मिला। क्या आप राहुल पटेल, प्रिया या आशा बेन को कॉल करना चाहते हैं?',
            tts: 'यह नाम नहीं मिला। क्या आप राहुल पटेल, प्रिया या आशा बेन को कॉल करना चाहते हैं?',
          },
          {
            display: 'I could not find that name. Would you like to call Rahul Patel, Priya, or Asha Ben?',
            tts: 'I could not find that name. Would you like to call Rahul Patel, Priya, or Asha Ben?',
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CALL_CONTACT',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: askContact.display,
          ttsText: askContact.tts,
          actionSummary: 'Contact not found, asked senior',
          targetView: null,
        });
      }

      const contact = contactMatches[0];
      const confirmPrompt = localizedDual(
        lang,
        {
          display: `Hu ${contact.name} (${contact.relation}) ne call karu?`,
          tts: `હું ${contact.name} ને કોલ કરું?`,
        },
        {
          display: `क्या मैं ${contact.name} (${contact.relation}) को कॉल करूँ?`,
          tts: `क्या मैं ${contact.name} को कॉल करूँ?`,
        },
        {
          display: `Should I call ${contact.name} (${contact.relation})?`,
          tts: `Should I call ${contact.name} (${contact.relation})?`,
        }
      );
      const pending: PendingConfirmation = {
        id: crypto.randomUUID(),
        actionType: 'CALL_CONTACT',
        promptText: confirmPrompt.display,
        summaryLabel: `Call ${contact.name} · ${contact.phone}`,
        payload: { contact },
        createdAt: new Date().toISOString(),
      };
      session.pendingConfirmation = pending;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'CALL_CONTACT',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: confirmPrompt.display,
        ttsText: confirmPrompt.tts,
        actionSummary: `Awaiting confirmation to call ${contact.name}`,
        targetView: null,
        requiresConfirmation: true,
        pendingConfirmation: pending,
      });
    }

    // 4. SEND_MESSAGE / FRIEND_MESSAGE
    if (intent === 'SEND_MESSAGE' || intent === 'FRIEND_MESSAGE') {
      const friendMatches = findMatchingFriends(
        friends,
        analysis.entities.friendQuery || analysis.entities.contactQuery
      );
      const contactMatches = findMatchingContacts(
        contacts,
        analysis.entities.contactQuery,
        analysis.entities.relationQuery
      );
      const isFriendTarget =
        intent === 'FRIEND_MESSAGE' ||
        (friendMatches.length > 0 && contactMatches.length === 0);

      const targetFriend = isFriendTarget ? friendMatches[0] : undefined;
      const targetContact =
        !targetFriend
          ? contactMatches[0] || contacts.find((c) => c.relation.toLowerCase() === 'granddaughter') || contacts[0]
          : undefined;
      const recipientName = targetFriend ? targetFriend.name : targetContact!.name;
      const recipientRelation = targetFriend ? 'Friend' : targetContact!.relation;

      const draftMsg =
        analysis.entities.messageContent ||
        localizedDual(
          lang,
          {
            display: isFriendTarget
              ? 'Namaste! Aaje saanje chaha par maliye chhiye ke?'
              : 'Suprabhat beta! Aaj no divas khub saras rahe. Khub khush rehjo.',
            tts: isFriendTarget
              ? 'નમસ્તે! આજે સાંજે ચા પર મળીએ છીએ કે?'
              : 'સુપ્રભાત બેટા! આજનો દિવસ ખૂબ સરસ રહે.',
          },
          {
            display: isFriendTarget
              ? 'नमस्ते! आज शाम चाय पर मिलते हैं क्या?'
              : 'सुप्रभात बेटा! आज का दिन बहुत अच्छा रहे। हमेशा खुश रहो।',
            tts: isFriendTarget
              ? 'नमस्ते! आज शाम चाय पर मिलते हैं क्या?'
              : 'सुप्रभात बेटा! आज का दिन बहुत अच्छा रहे। हमेशा खुश रहो।',
          },
          {
            display: isFriendTarget
              ? 'Hello! Hope you are having a lovely day. Let us catch up soon.'
              : 'Good morning dear! Wishing you a wonderful and joyful day ahead.',
            tts: isFriendTarget
              ? 'Hello! Hope you are having a lovely day. Let us catch up soon.'
              : 'Good morning dear! Wishing you a wonderful and joyful day ahead.',
          }
        ).display;

      const confirmPrompt = localizedDual(
        lang,
        {
          display: `Me ${recipientName} mate message lakhyo che: "${draftMsg}". Aa message ${recipientName} ne moklu?`,
          tts: `મેં ${recipientName} માટે મેસેજ લખ્યો છે: ${draftMsg}. આ મેસેજ ${recipientName} ને મોકલું?`,
        },
        {
          display: `मैंने ${recipientName} के लिए मैसेज लिखा है: "${draftMsg}"। क्या यह मैसेज भेज दूँ?`,
          tts: `मैंने ${recipientName} के लिए मैसेज लिखा है: ${draftMsg}। क्या यह मैसेज भेज दूँ?`,
        },
        {
          display: `I drafted this message for ${recipientName}: "${draftMsg}". Should I send it?`,
          tts: `I drafted this message for ${recipientName}: ${draftMsg}. Should I send it?`,
        }
      );
      const pending: PendingConfirmation = {
        id: crypto.randomUUID(),
        actionType: targetFriend ? 'MESSAGE_FRIEND' : 'SEND_MESSAGE',
        promptText: confirmPrompt.display,
        summaryLabel: `Message to ${recipientName}`,
        payload: targetFriend
          ? { friend: targetFriend, messageText: draftMsg }
          : { contact: targetContact, messageText: draftMsg },
        createdAt: new Date().toISOString(),
      };
      session.pendingConfirmation = pending;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: confirmPrompt.display,
        ttsText: confirmPrompt.tts,
        actionSummary: `Confirm message to ${recipientName}`,
        targetView: null,
        requiresConfirmation: true,
        pendingConfirmation: pending,
        activeMessage: {
          contactName: recipientName,
          relation: recipientRelation,
          messageText: draftMsg,
          status: 'confirming',
        },
      });
    }

    // 4b. ACTIVITIES & INVITES
    if (intent === 'ACTIVITIES_OPEN') {
      session.lastReferencedTopic = 'ACTIVITIES_CONTEXT';
      const todayItems = activities.filter((a) => a.category === 'today').map((a) => `${a.title} at ${a.timeStr}`).join(', ');
      const weekItems = activities.filter((a) => a.category === 'week').slice(0, 2).map((a) => `${a.title} (${a.dayLabel})`).join(', ');
      const msg = localizedDual(
        lang,
        {
          display: `Aaje ${todayItems} che, ane aa aathvadiye ${weekItems} che. Hu Activities page kholu chu.`,
          tts: `આજે ${todayItems} છે, અને આ અઠવાડિયે ${weekItems} છે. હું એક્ટિવિટીઝ પેજ ખોલું છું.`,
        },
        {
          display: `आज ${todayItems} है, और इस सप्ताह ${weekItems} है। मैं एक्टिविटीज़ पेज खोल रही हूँ।`,
          tts: `आज ${todayItems} है, और इस सप्ताह ${weekItems} है। मैं एक्टिविटीज़ पेज खोल रही हूँ।`,
        },
        {
          display: `Today we have ${todayItems}, and this week ${weekItems}. Opening Activities for you.`,
          tts: `Today we have ${todayItems}, and this week ${weekItems}. Opening Activities for you.`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'ACTIVITIES_OPEN',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: 'Opened Activities view',
        targetView: 'activities',
      });
    }

    if (intent === 'ACTIVITY_DETAILS') {
      const matched = findMatchingActivity(activities, analysis.entities.activityQuery || transcript) || activities[0];
      const msg = localizedDual(
        lang,
        {
          display: `${matched.title} ${matched.dayLabel} ${matched.timeStr} vagye ${matched.location} par che. ${matched.description}`,
          tts: `${matched.title} ${matched.dayLabel} ${matched.timeStr} વાગ્યે ${matched.location} પર છે. ${matched.description}`,
        },
        {
          display: `${matched.title} ${matched.dayLabel} ${matched.timeStr} बजे ${matched.location} पर है। ${matched.description}`,
          tts: `${matched.title} ${matched.dayLabel} ${matched.timeStr} बजे ${matched.location} पर है। ${matched.description}`,
        },
        {
          display: `${matched.title} is on ${matched.dayLabel} at ${matched.timeStr} at ${matched.location}. ${matched.description}`,
          tts: `${matched.title} is on ${matched.dayLabel} at ${matched.timeStr} at ${matched.location}. ${matched.description}`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'ACTIVITY_DETAILS',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: `Checked details for ${matched.title}`,
        targetView: 'activities',
        activeActivity: matched,
      });
    }

    if (intent === 'ACTIVITY_JOIN') {
      const matched = findMatchingActivity(activities, analysis.entities.activityQuery || transcript);
      if (!matched) {
        const askAct = localizedDual(
          lang,
          {
            display: 'Tamne kai activity ma join thavu che? Morning Walk, Yoga Session ke Community Tea?',
            tts: 'તમને કઈ એક્ટિવિટીમાં જોઇન થવું છે? મોર્નિંગ વોક, યોગ સેશન કે કોમ્યુનિટી ટી?',
          },
          {
            display: 'आप किस एक्टिविटी में जुड़ना चाहते हैं? मॉर्निंग वॉक, योग सेशन या कम्युनिटी टी?',
            tts: 'आप किस एक्टिविटी में जुड़ना चाहते हैं? मॉर्निंग वॉक, योग सेशन या कम्युनिटी टी?',
          },
          {
            display: 'Which activity would you like to join? Morning Walk, Yoga Session, or Community Tea?',
            tts: 'Which activity would you like to join? Morning Walk, Yoga Session, or Community Tea?',
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'ACTIVITY_JOIN',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: askAct.display,
          ttsText: askAct.tts,
          actionSummary: 'Asked which activity to join',
          targetView: 'activities',
        });
      }

      const confirmPrompt = localizedDual(
        lang,
        {
          display: `Shu hu tamne ${matched.title} (${matched.dayLabel} ${matched.timeStr}) ma join karavu?`,
          tts: `શું હું તમને ${matched.title} માં જોઇન કરાવું?`,
        },
        {
          display: `क्या मैं आपको ${matched.title} (${matched.dayLabel} ${matched.timeStr}) में जॉइन कराऊँ?`,
          tts: `क्या मैं आपको ${matched.title} में जॉइन कराऊँ?`,
        },
        {
          display: `Should I add you to ${matched.title} (${matched.dayLabel} at ${matched.timeStr})?`,
          tts: `Should I add you to ${matched.title} on ${matched.dayLabel} at ${matched.timeStr}?`,
        }
      );
      const pending: PendingConfirmation = {
        id: crypto.randomUUID(),
        actionType: 'JOIN_ACTIVITY',
        promptText: confirmPrompt.display,
        summaryLabel: `Join ${matched.title} · ${matched.dayLabel} ${matched.timeStr}`,
        payload: { activityId: matched.id, title: matched.title },
        createdAt: new Date().toISOString(),
      };
      session.pendingConfirmation = pending;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'ACTIVITY_JOIN',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: confirmPrompt.display,
        ttsText: confirmPrompt.tts,
        actionSummary: `Confirming join for ${matched.title}`,
        targetView: 'activities',
        requiresConfirmation: true,
        pendingConfirmation: pending,
        activeActivity: matched,
      });
    }

    if (intent === 'FRIEND_INVITE' || intent === 'ACTIVITY_INVITE') {
      const friendMatch =
        findMatchingFriends(friends, analysis.entities.friendQuery || analysis.entities.contactQuery || transcript)[0] ||
        friends[0];
      const activityMatch =
        findMatchingActivity(activities, analysis.entities.activityQuery || transcript) ||
        activities.find((a) => a.title.toLowerCase().includes('picnic')) ||
        activities[0];
      const updated = db.inviteFriendToActivity(activityMatch.id, friendMatch.name) || activityMatch;
      const msg = localizedDual(
        lang,
        {
          display: `Barabar! ${updated.title} ma ${friendMatch.name} ne invite kari didha che.`,
          tts: `બરાબર! ${updated.title} માં ${friendMatch.name} ને આમંત્રણ મોકલી દીધું છે.`,
        },
        {
          display: `ठीक है! ${updated.title} में ${friendMatch.name} को आमंत्रित कर दिया है।`,
          tts: `ठीक है! ${updated.title} में ${friendMatch.name} को आमंत्रित कर दिया है।`,
        },
        {
          display: `Done! I have invited ${friendMatch.name} to ${updated.title}.`,
          tts: `Done! I have invited ${friendMatch.name} to ${updated.title}.`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'ACTIVITY_INVITE',
        confidence: analysis.confidence,
        mood: 'happy',
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: `Invited ${friendMatch.name} to ${updated.title}`,
        targetView: 'activities',
        activeActivity: updated,
      });
    }

    // 5. NEWS VOICE FLOW (OPEN / PLAY / CATEGORY / DETAILS / NEXT / STOP / WEATHER)
    if (intent === 'NEWS_STOP') {
      const stopMsg = localizedDual(
        lang,
        { display: 'Barabar, samachar rokya che.', tts: '' },
        { display: 'ठीक है, समाचार रोक दिए हैं।', tts: '' },
        { display: 'Okay, stopped reading the news.', tts: '' }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'NEWS_STOP',
        confidence: 0.99,
        mood: 'neutral',
        spokenResponse: stopMsg.display,
        ttsText: '',
        stopSpeech: true,
        actionSummary: 'Stopped voice playback',
        targetView: null,
        activeNews: session.activeNews,
      });
    }

    if (intent === 'NEWS_DETAILS') {
      let currentNews = session.activeNews;
      if (!currentNews || currentNews.articles.length === 0) {
        const { articles, sourceType } = await this.newsProvider.getNewsWithMeta('gujarat');
        const safeArticles = normalizeNewsArticles(articles, 'gujarat');
        const sum = buildShortNewsSummary(safeArticles, 'gujarat', lang);
        currentNews = {
          category: 'gujarat',
          language: lang,
          headline: sum.headline,
          spokenSummary: sum.spokenSummary,
          ttsText: sum.ttsText,
          articles: safeArticles,
          currentIndex: 0,
          sourceType,
        };
      }
      const idx =
        typeof analysis.entities.newsIndex === 'number' && analysis.entities.newsIndex >= 0
          ? Math.min(analysis.entities.newsIndex, currentNews.articles.length - 1)
          : Math.min(currentNews.currentIndex || 0, currentNews.articles.length - 1);
      const article = currentNews.articles[idx];
      let detailSummary: { headline: string; spokenSummary: string; ttsText: string };
      try {
        detailSummary = await this.aiProvider.summarizeNews([article], article.category, lang);
      } catch {
        detailSummary = buildShortNewsSummary([article], article.category, lang);
      }
      const updatedNews: ActiveNewsState = {
        ...currentNews,
        language: lang,
        currentIndex: idx,
        headline: article.title,
        spokenSummary: detailSummary.spokenSummary,
        ttsText: detailSummary.ttsText,
      };
      session.activeNews = updatedNews;
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'NEWS_DETAILS',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: detailSummary.spokenSummary,
        ttsText: detailSummary.ttsText,
        actionSummary: `Explained news #${idx + 1} in detail`,
        targetView: 'news',
        activeNews: updatedNews,
      });
    }

    if (intent === 'NEWS_NEXT') {
      let currentNews = session.activeNews;
      if (!currentNews || currentNews.articles.length === 0) {
        const { articles, sourceType } = await this.newsProvider.getNewsWithMeta('gujarat');
        const safeArticles = normalizeNewsArticles(articles, 'gujarat');
        const sum = buildShortNewsSummary(safeArticles, 'gujarat', lang);
        currentNews = {
          category: 'gujarat',
          language: lang,
          headline: sum.headline,
          spokenSummary: sum.spokenSummary,
          ttsText: sum.ttsText,
          articles: safeArticles,
          currentIndex: 0,
          sourceType,
        };
      }
      const nextIdx = (currentNews.currentIndex + 1) % currentNews.articles.length;
      const article = currentNews.articles[nextIdx];
      let nextSummary: { headline: string; spokenSummary: string; ttsText: string };
      try {
        nextSummary = await this.aiProvider.summarizeNews([article], article.category, lang);
      } catch {
        nextSummary = buildShortNewsSummary([article], article.category, lang);
      }
      const updatedNews: ActiveNewsState = {
        ...currentNews,
        language: lang,
        currentIndex: nextIdx,
        headline: article.title,
        spokenSummary: nextSummary.spokenSummary,
        ttsText: nextSummary.ttsText,
      };
      session.activeNews = updatedNews;
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'NEWS_NEXT',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: nextSummary.spokenSummary,
        ttsText: nextSummary.ttsText,
        actionSummary: `Next news #${nextIdx + 1}`,
        targetView: 'news',
        activeNews: updatedNews,
      });
    }

    if (
      intent === 'NEWS_OPEN' ||
      intent === 'NEWS_PLAY' ||
      intent === 'NEWS_CATEGORY' ||
      intent === 'GET_NEWS' ||
      intent === 'GET_WEATHER'
    ) {
      const category =
        intent === 'GET_WEATHER'
          ? 'weather'
          : (analysis.entities.newsCategory || session.activeNews?.category || 'gujarat').toLowerCase();
      const targetLang = normalizeLanguageCode(analysis.entities.requestedLanguage, lang);
      session.activeLanguage = targetLang;
      const { articles, sourceType } = await this.newsProvider.getNewsWithMeta(category);
      const safeArticles = normalizeNewsArticles(articles, category as NewsArticle['category']);
      const summary = buildShortNewsSummary(safeArticles, category, targetLang);
      const activeNews: ActiveNewsState = {
        category,
        language: targetLang,
        headline: summary.headline,
        spokenSummary: summary.spokenSummary,
        ttsText: summary.ttsText,
        articles: safeArticles,
        currentIndex: 0,
        sourceType,
      };
      session.activeNews = activeNews;
      session.lastReferencedTopic = 'NEWS_CONTEXT';

      return this.finishTurn(session, {
        transcript,
        language: targetLang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: summary.spokenSummary,
        ttsText: summary.ttsText,
        actionSummary: `Read ${category} news (${sourceType} · ${targetLang.toUpperCase()})`,
        targetView: 'news',
        activeNews,
      });
    }

    // 6. GAMES STATE MACHINE (7 voice-first games, 5 questions per game)
    if (
      intent === 'GAMES_OPEN' ||
      intent === 'GAME_START' ||
      intent === 'GAME_SELECT' ||
      intent === 'GAME_ANSWER' ||
      intent === 'GAME_NEXT' ||
      intent === 'GAME_STOP' ||
      intent === 'START_GAME' ||
      (session.activeGame &&
        (session.activeGame.gameStatus === 'question' ||
          session.activeGame.gameStatus === 'listening' ||
          session.activeGame.gameStatus === 'correct' ||
          session.activeGame.gameStatus === 'wrong') &&
        Boolean(analysis.entities.gameAnswer))
    ) {
      if (intent === 'GAME_STOP' || analysis.intent === 'CANCEL_ACTION') {
        session.activeGame = null;
        const stopMsg = localizedDual(
          lang,
          {
            display: 'Barabar, game ahiya stop kariye chiye. Khub saras ramya!',
            tts: 'બરાબર, ગેમ અહીં બંધ કરીએ છીએ. ખૂબ સરસ રમ્યા!',
          },
          {
            display: 'ठीक है, गेम यहीं बंद करते हैं। बहुत अच्छा खेला!',
            tts: 'ठीक है, गेम यहीं बंद करते हैं। बहुत अच्छा खेला!',
          },
          {
            display: 'Okay, stopping the game here. Well played!',
            tts: 'Okay, stopping the game here. Well played!',
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'GAME_STOP',
          confidence: 0.95,
          mood: 'happy',
          spokenResponse: stopMsg.display,
          ttsText: stopMsg.tts,
          actionSummary: 'Stopped voice game',
          targetView: 'games',
          activeGame: null,
        });
      }

      const requestedType = normalizeGameType(analysis.entities.gameType) || normalizeGameType(transcript);

      // Show game picker when entering Games without selecting a specific game
      if (
        intent === 'GAMES_OPEN' ||
        (!requestedType && (!session.activeGame || session.activeGame.gameStatus === 'completed' || session.activeGame.gameStatus === 'starting'))
      ) {
        const menuMsg = localizedDual(
          lang,
          {
            display: 'Sure! Tamne kai game ramvi che? Quick Quiz, Memory Challenge, Riddles, 90s Song Guess, Antakshari, Quick Maths ke KBC-style Quiz?',
            tts: 'ચોક્કસ! તમને કઈ ગેમ રમવી છે? ક્વિક ક્વિઝ, મેમરી ચેલેન્જ, ઉખાણાં, નેવુંના ગીતો, અંતાક્ષરી, ક્વિક મેથ્સ કે કેબીસી સ્ટાઇલ ક્વિઝ?',
          },
          {
            display: 'ज़रूर! आपको कौन सा गेम खेलना है? क्विक क्विज़, मेमोरी चैलेंज, पहेलियाँ, 90 के गाने, अंताक्षरी, क्विक मैथ्स या केबीसी स्टाइल क्विज़?',
            tts: 'ज़रूर! आपको कौन सा गेम खेलना है? क्विक क्विज़, मेमोरी चैलेंज, पहेलियाँ, 90 के गाने, अंताक्षरी, क्विक मैथ्स या केबीसी स्टाइल क्विज़?',
          },
          {
            display: 'Sure! Which game would you like to play? Quick Quiz, Memory Challenge, Riddles, 90s Song Guess, Antakshari, Quick Maths, or KBC-style Quiz?',
            tts: 'Sure! Which game would you like to play? Quick Quiz, Memory Challenge, Riddles, 90s Song Guess, Antakshari, Quick Maths, or KBC-style Quiz?',
          }
        );
        const startingState: ActiveGameState = {
          gameType: 'quiz',
          round: 0,
          currentQuestionIndex: 0,
          totalQuestions: 5,
          score: 0,
          currentQuestion: '',
          expectedAnswer: '',
          options: ['Quick Quiz', 'Memory Challenge', 'Riddles', '90s Song Guess', 'Antakshari', 'Quick Maths', 'KBC-style Quiz'],
          gameLanguage: lang,
          gameStatus: 'starting',
        };
        session.activeGame = startingState;
        session.lastReferencedTopic = 'GAME_MENU';
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'GAMES_OPEN',
          confidence: analysis.confidence,
          mood: 'happy',
          spokenResponse: menuMsg.display,
          ttsText: menuMsg.tts,
          actionSummary: 'Offered 7 voice games',
          targetView: 'games',
          activeGame: startingState,
        });
      }

      // Starting a newly picked game
      const isStartingNewGame =
        Boolean(requestedType) &&
        (!session.activeGame ||
          session.activeGame.gameStatus === 'starting' ||
          session.activeGame.gameStatus === 'completed' ||
          intent === 'GAME_SELECT' ||
          intent === 'GAME_START');

      if (isStartingNewGame) {
        const gameType = requestedType || 'quiz';
        let turn: Awaited<ReturnType<AIProvider['generateGameTurn']>>;
        try {
          turn = await this.aiProvider.generateGameTurn({
            gameType,
            userTranscript: transcript,
            round: 1,
            score: 0,
            language: lang,
          });
        } catch {
          turn = buildFallbackGameTurn({
            gameType,
            userTranscript: transcript,
            round: 1,
            language: lang,
          });
        }
        const nextGame: ActiveGameState = {
          gameType,
          round: 1,
          currentQuestionIndex: 1,
          totalQuestions: 5,
          score: 0,
          currentQuestion: turn.nextQuestion,
          expectedAnswer: turn.expectedAnswer,
          options: turn.options,
          hint: turn.hint,
          gameLanguage: lang,
          gameStatus: 'question',
          lastFeedback: turn.feedback,
        };
        session.activeGame = nextGame;
        session.lastReferencedTopic = `GAME:${gameType}`;

        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'GAME_START',
          confidence: analysis.confidence,
          mood: 'happy',
          spokenResponse: `${turn.feedback} ${turn.nextQuestion}`,
          ttsText: `${turn.feedbackTts} ${turn.nextQuestionTts}`,
          actionSummary: `Started ${gameType} (Question 1 of 5)`,
          targetView: 'games',
          activeGame: nextGame,
        });
      }

      // Evaluating an answer / advancing in active game
      const activeGame = session.activeGame!;
      const totalQuestions = activeGame.totalQuestions || 5;
      const currentIdx = activeGame.currentQuestionIndex || activeGame.round || 1;
      let turn: Awaited<ReturnType<AIProvider['generateGameTurn']>>;
      try {
        turn = await this.aiProvider.generateGameTurn({
          gameType: activeGame.gameType,
          userTranscript: analysis.entities.gameAnswer || transcript,
          round: currentIdx + 1,
          score: activeGame.score,
          previousQuestion: activeGame.currentQuestion,
          expectedAnswer: activeGame.expectedAnswer,
          language: lang,
        });
      } catch {
        turn = buildFallbackGameTurn({
          gameType: activeGame.gameType,
          userTranscript: analysis.entities.gameAnswer || transcript,
          round: currentIdx + 1,
          previousQuestion: activeGame.currentQuestion,
          expectedAnswer: activeGame.expectedAnswer,
          language: lang,
        });
      }

      const nextScore = turn.isCorrect === true ? activeGame.score + 1 : activeGame.score;

      if (currentIdx >= totalQuestions) {
        const completedMsg = localizedDual(
          lang,
          {
            display: `${turn.feedback} Tamaro score ${nextScore} out of ${totalQuestions} che. Very good! Biji game ramvi che?`,
            tts: `${turn.feedbackTts} તમારો સ્કોર ${totalQuestions} માંથી ${nextScore} છે. ખૂબ સરસ! બીજી ગેમ રમવી છે?`,
          },
          {
            display: `${turn.feedback} आपका स्कोर ${totalQuestions} में से ${nextScore} है। बहुत बढ़िया! क्या आप कोई और खेल खेलना चाहेंगे?`,
            tts: `${turn.feedbackTts} आपका स्कोर ${totalQuestions} में से ${nextScore} है। बहुत बढ़िया! क्या आप कोई और खेल खेलना चाहेंगे?`,
          },
          {
            display: `${turn.feedback} Your score is ${nextScore} out of ${totalQuestions}. Very good! Would you like to play another game?`,
            tts: `${turn.feedbackTts} Your score is ${nextScore} out of ${totalQuestions}. Very good! Would you like to play another game?`,
          }
        );
        const completedGame: ActiveGameState = {
          ...activeGame,
          round: totalQuestions,
          currentQuestionIndex: totalQuestions,
          score: nextScore,
          currentQuestion: '',
          expectedAnswer: '',
          options: [],
          gameLanguage: lang,
          gameStatus: 'completed',
          lastFeedback: turn.feedback,
        };
        session.activeGame = completedGame;
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'GAME_ANSWER',
          confidence: analysis.confidence,
          mood: 'happy',
          spokenResponse: completedMsg.display,
          ttsText: completedMsg.tts,
          actionSummary: `${activeGame.gameType} completed (${nextScore}/${totalQuestions})`,
          targetView: 'games',
          activeGame: completedGame,
        });
      }

      const nextIdx = currentIdx + 1;
      const nextStatus =
        turn.isCorrect === true ? 'correct' : turn.isCorrect === false ? 'wrong' : 'question';
      const nextGame: ActiveGameState = {
        gameType: activeGame.gameType,
        round: nextIdx,
        currentQuestionIndex: nextIdx,
        totalQuestions,
        score: nextScore,
        currentQuestion: turn.nextQuestion,
        expectedAnswer: turn.expectedAnswer,
        options: turn.options,
        hint: turn.hint,
        gameLanguage: lang,
        gameStatus: nextStatus,
        lastFeedback: turn.feedback,
      };
      session.activeGame = nextGame;
      session.lastReferencedTopic = `GAME:${activeGame.gameType}`;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'GAME_ANSWER',
        confidence: analysis.confidence,
        mood: 'happy',
        spokenResponse: `${turn.feedback} ${turn.nextQuestion}`,
        ttsText: `${turn.feedbackTts} ${turn.nextQuestionTts}`,
        actionSummary: `${activeGame.gameType} Q${nextIdx}/${totalQuestions} (Score: ${nextScore})`,
        targetView: 'games',
        activeGame: nextGame,
      });
    }

    // 7. START_COMPANION
    if (intent === 'START_COMPANION') {
      session.companionActive = true;
      const mode = analysis.entities.companionMode || (analysis.mood === 'bored' ? 'cheerful_suggestions' : 'conversation');
      let reply = { spokenResponse: '', ttsText: '' };

      if (analysis.mood === 'bored' && !transcript.toLowerCase().includes('vaat') && !transcript.toLowerCase().includes('baat')) {
        const boredMsg = localizedDual(
          lang,
          {
            display: 'Chalo, tame quiz ramsho, old songs sambhalsho ke thodi vaar mari sathe vaat karsho?',
            tts: 'ચાલો, તમે ક્વિઝ રમશો, જૂના ગીતો સાંભળશો કે થોડીવાર મારી સાથે વાત કરશો?',
          },
          {
            display: 'चलिए, आप क्विज़ खेलेंगे, पुराने गाने सुनेंगे या थोड़ी देर मुझसे बात करेंगे?',
            tts: 'चलिए, आप क्विज़ खेलेंगे, पुराने गाने सुनेंगे या थोड़ी देर मुझसे बात करेंगे?',
          },
          {
            display: 'Would you like to play a quiz, enjoy some classic song clues, or chat with me for a while?',
            tts: 'Would you like to play a quiz, enjoy some classic song clues, or chat with me for a while?',
          }
        );
        reply = { spokenResponse: boredMsg.display, ttsText: boredMsg.tts };
      } else {
        try {
          reply = await this.aiProvider.generateCompanionReply(transcript, mode, lang, session);
        } catch {
          const compFallback = localizedDual(
            lang,
            {
              display: 'Hu tamari sathe chu. Tamne koi madad, samachar ke game joie to kaho.',
              tts: 'હું તમારી સાથે છું. તમને કોઈ મદદ, સમાચાર કે ગેમ જોઈએ તો કહો.',
            },
            {
              display: 'मैं आपके साथ हूँ। आपको कोई मदद, समाचार या गेम चाहिए तो बताइए।',
              tts: 'मैं आपके साथ हूँ। आपको कोई मदद, समाचार या गेम चाहिए तो बताइए।',
            },
            {
              display: 'I am right here with you. Let me know if you want reminders, news, or a fun game.',
              tts: 'I am right here with you. Let me know if you want reminders, news, or a fun game.',
            }
          );
          reply = { spokenResponse: compFallback.display, ttsText: compFallback.tts };
        }
      }

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: reply.spokenResponse,
        ttsText: reply.ttsText,
        actionSummary: `Companion conversation (${mode})`,
        targetView: null,
        companionMode: mode,
      });
    }

    // 8. CREATE_EVENT
    if (intent === 'CREATE_EVENT' || (session.activeEventDraft && session.activeEventDraft.missingSlot)) {
      const draft: ActiveEventDraft = session.activeEventDraft || {
        eventType: normalizeEventType(analysis.entities.eventType),
        title: analysis.entities.eventTitle || 'Sunday Friends Picnic',
        dateStr: analysis.entities.eventDate || analysis.entities.dateStr || 'Sunday',
        timeStr: analysis.entities.eventTime || analysis.entities.timeStr || '10:00',
        location: analysis.entities.eventLocation || '',
        invitedCount: analysis.entities.invitedCount ?? null,
        missingSlot: null,
      };

      if (analysis.entities.eventLocation) draft.location = analysis.entities.eventLocation;
      if (typeof analysis.entities.invitedCount === 'number' && analysis.entities.invitedCount > 0) {
        draft.invitedCount = analysis.entities.invitedCount;
      }
      if (analysis.entities.eventDate) draft.dateStr = analysis.entities.eventDate;

      if (session.activeEventDraft?.missingSlot === 'location' && !draft.location) {
        draft.location = transcript;
      } else if (session.activeEventDraft?.missingSlot === 'invitedCount' && !draft.invitedCount) {
        const numMatch = transcript.match(/\d+/);
        draft.invitedCount = numMatch ? Number(numMatch[0]) : 4;
      }

      if (!draft.location) {
        draft.missingSlot = 'location';
        session.activeEventDraft = draft;
        const askLoc = localizedDual(
          lang,
          {
            display: `Barabar. ${draft.eventType === 'picnic' ? 'Picnic' : 'Gathering'} ${draft.dateStr} che. Location kya rakhvi?`,
            tts: `બરાબર. પિકનિક ${draft.dateStr} છે. લોકેશન ક્યાં રાખવી?`,
          },
          {
            display: `ठीक है। कार्यक्रम ${draft.dateStr} को है। जगह कहाँ रखनी है?`,
            tts: `ठीक है। कार्यक्रम ${draft.dateStr} को है। जगह कहाँ रखनी है?`,
          },
          {
            display: `Sounds lovely. It's planned for ${draft.dateStr}. Where would you like the location to be?`,
            tts: `Sounds lovely. It's planned for ${draft.dateStr}. Where would you like the location to be?`,
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CREATE_EVENT',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: askLoc.display,
          ttsText: askLoc.tts,
          actionSummary: 'Collecting event location',
          targetView: null,
          activeEventDraft: draft,
        });
      }

      if (!draft.invitedCount) {
        draft.missingSlot = 'invitedCount';
        session.activeEventDraft = draft;
        const askCount = localizedDual(
          lang,
          {
            display: `${draft.location} khub saras jagya che. Ketla friends ne invite karvana che?`,
            tts: `${draft.location} ખૂબ સરસ જગ્યા છે. કેટલા મિત્રોને આમંત્રણ આપવાનું છે?`,
          },
          {
            display: `${draft.location} बहुत अच्छी जगह है। कितने दोस्तों को बुलाना है?`,
            tts: `${draft.location} बहुत अच्छी जगह है। कितने दोस्तों को बुलाना है?`,
          },
          {
            display: `${draft.location} is a great choice. How many friends would you like to invite?`,
            tts: `${draft.location} is a great choice. How many friends would you like to invite?`,
          }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent: 'CREATE_EVENT',
          confidence: analysis.confidence,
          mood: analysis.mood,
          spokenResponse: askCount.display,
          ttsText: askCount.tts,
          actionSummary: 'Collecting friend count',
          targetView: null,
          activeEventDraft: draft,
        });
      }

      session.activeEventDraft = null;
      const profiles = db.listCommunityProfiles();
      const attendees = profiles.slice(0, Math.min(draft.invitedCount, profiles.length)).map((p) => p.name);
      const createdEvent = db.createCommunityEvent({
        title: draft.title || `${draft.dateStr} ${draft.eventType} at ${draft.location}`,
        eventType: draft.eventType,
        dateStr: draft.dateStr,
        timeStr: draft.timeStr,
        location: draft.location,
        invitedCount: draft.invitedCount,
        attendees,
      });

      const doneEventMsg = localizedDual(
        lang,
        {
          display: `Shabash! ${draft.dateStr} ${draft.location} par ${draft.invitedCount} friends sathe ${draft.eventType} plan save kari didho che.`,
          tts: `શાબાશ! ${draft.dateStr} ${draft.location} પર ${draft.invitedCount} મિત્રો સાથે પ્લાન સેવ કરી દીધો છે.`,
        },
        {
          display: `बहुत बढ़िया! ${draft.dateStr} को ${draft.location} पर ${draft.invitedCount} दोस्तों के साथ प्लान सेव कर दिया है।`,
          tts: `बहुत बढ़िया! ${draft.dateStr} को ${draft.location} पर ${draft.invitedCount} दोस्तों के साथ प्लान सेव कर दिया है।`,
        },
        {
          display: `Wonderful! Your ${draft.eventType} at ${draft.location} on ${draft.dateStr} for ${draft.invitedCount} friends is planned.`,
          tts: `Wonderful! Your ${draft.eventType} at ${draft.location} on ${draft.dateStr} for ${draft.invitedCount} friends is planned.`,
        }
      );

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'CREATE_EVENT',
        confidence: analysis.confidence,
        mood: 'happy',
        spokenResponse: doneEventMsg.display,
        ttsText: doneEventMsg.tts,
        actionSummary: `Planned event: ${createdEvent.title}`,
        targetView: 'community',
        createdEvent,
      });
    }

    if (intent === 'FIND_FRIENDS' || intent === 'JOIN_GATHERING') {
      const profiles = db.listCommunityProfiles();
      const msg = localizedDual(
        lang,
        {
          display: `Tamara aaspas ${profiles.map((p) => p.name).join(', ')} connected che. Hu community page kholu chu.`,
          tts: `તમારી આસપાસ ${profiles.map((p) => p.name).join(', ')} જોડાયેલા છે. હું કોમ્યુનિટી પેજ ખોલું છું.`,
        },
        {
          display: `आपके आसपास ${profiles.map((p) => p.name).join(', ')} जुड़े हुए हैं। मैं कम्युनिटी पेज खोल रही हूँ।`,
          tts: `आपके आसपास ${profiles.map((p) => p.name).join(', ')} जुड़े हुए हैं। मैं कम्युनिटी पेज खोल रही हूँ।`,
        },
        {
          display: `Nearby community friends include ${profiles.map((p) => p.name).join(', ')}. Opening community view.`,
          tts: `Nearby community friends include ${profiles.map((p) => p.name).join(', ')}. Opening community view.`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: 'Opened community friends & gatherings',
        targetView: 'community',
      });
    }

    // 9. PAY_BILL
    if (intent === 'PAY_BILL') {
      const bills = db.listBills();
      const serviceQuery = (analysis.entities.billService || 'electricity').toLowerCase();
      const bill =
        bills.find((b) => b.serviceType === serviceQuery && b.status === 'pending') ||
        bills.find((b) => b.status === 'pending');

      if (!bill) {
        const noBillMsg = localizedDual(
          lang,
          { display: 'Tamara badha bills hal paid che. Koi pending bill nathi.', tts: 'તમારા બધા બિલ હાલ પેઇડ છે. કોઈ બાકી બિલ નથી.' },
          { display: 'आपके सभी बिल अभी पेड हैं। कोई बाकी बिल नहीं है।', tts: 'आपके सभी बिल अभी पेड हैं। कोई बाकी बिल नहीं है।' },
          { display: 'All your bills are currently paid. There are no pending bills.', tts: 'All your bills are currently paid. There are no pending bills.' }
        );
        return this.finishTurn(session, {
          transcript,
          language: lang,
          intent,
          confidence: analysis.confidence,
          mood: 'happy',
          spokenResponse: noBillMsg.display,
          ttsText: noBillMsg.tts,
          actionSummary: 'No pending bills found',
          targetView: null,
        });
      }

      const confirmPrompt = localizedDual(
        lang,
        {
          display: `Tamaro ${bill.serviceType} bill ₹${bill.amountInr.toLocaleString('en-IN')} che. Shu hu payment process open karu?`,
          tts: `તમારો ${bill.serviceType} બિલ ${bill.amountInr} રૂપિયા છે. શું હું પેમેન્ટ પ્રોસેસ ખોલું?`,
        },
        {
          display: `आपका ${bill.serviceType} बिल ₹${bill.amountInr.toLocaleString('en-IN')} है। क्या मैं पेमेंट प्रक्रिया खोलूँ?`,
          tts: `आपका ${bill.serviceType} बिल ${bill.amountInr} रुपये है। क्या मैं पेमेंट प्रक्रिया खोलूँ?`,
        },
        {
          display: `Your ${bill.serviceType} bill is ₹${bill.amountInr.toLocaleString('en-IN')}. Should I open the payment process?`,
          tts: `Your ${bill.serviceType} bill is ${bill.amountInr} rupees. Should I open the payment process?`,
        }
      );
      const pending: PendingConfirmation = {
        id: crypto.randomUUID(),
        actionType: 'PAY_BILL',
        promptText: confirmPrompt.display,
        summaryLabel: `${bill.providerName} · ₹${bill.amountInr.toLocaleString('en-IN')}`,
        payload: {
          billId: bill.id,
          serviceType: bill.serviceType,
          providerName: bill.providerName,
          amountInr: bill.amountInr,
        },
        createdAt: new Date().toISOString(),
      };
      session.pendingConfirmation = pending;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: confirmPrompt.display,
        ttsText: confirmPrompt.tts,
        actionSummary: `Confirming ₹${bill.amountInr} ${bill.serviceType} bill`,
        targetView: 'payment-assistance',
        requiresConfirmation: true,
        pendingConfirmation: pending,
        activeBillPayment: {
          billId: bill.id,
          serviceType: bill.serviceType,
          providerName: bill.providerName,
          amountInr: bill.amountInr,
          status: 'confirming',
        },
      });
    }

    // 10. SAVE_MEMORY / GET_MEMORY
    if (intent === 'SAVE_MEMORY') {
      const keyLabel = analysis.entities.memoryKey || 'Saved Personal Note';
      const valueText = analysis.entities.memoryValue || transcript;
      const category = (analysis.entities.memoryCategory as MemoryItem['category']) || 'date';
      const createdMemory = db.createMemory({ keyLabel, valueText, category });

      const defaultResp = localizedDual(
        lang,
        {
          display: `Barabar. Me aa yaad rakhi lidhu che: ${keyLabel} — ${valueText}.`,
          tts: `બરાબર. મેં આ યાદ રાખી લીધું છે: ${keyLabel} — ${valueText}.`,
        },
        {
          display: `ठीक है। मैंने यह याद रख लिया है: ${keyLabel} — ${valueText}।`,
          tts: `ठीक है। मैंने यह याद रख लिया है: ${keyLabel} — ${valueText}।`,
        },
        {
          display: `Got it. I will remember: ${keyLabel} — ${valueText}.`,
          tts: `Got it. I will remember: ${keyLabel} — ${valueText}.`,
        }
      );

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: 'happy',
        spokenResponse: analysis.spokenResponse || defaultResp.display,
        ttsText: analysis.ttsText || defaultResp.tts,
        actionSummary: `Saved memory: ${keyLabel}`,
        targetView: null,
        createdMemory,
      });
    }

    if (intent === 'GET_MEMORY') {
      const msg = localizedDual(
        lang,
        {
          display: `Tamari ${memories.length} yaad rakhva layak vaato saved che. Hu Memory screen batavu chu.`,
          tts: `તમારી ${memories.length} યાદ રાખવા લાયક વાતો સેવ કરેલી છે. હું મેમરી સ્ક્રીન બતાવું છું.`,
        },
        {
          display: `आपकी ${memories.length} यादें सेव हैं। मैं मेमोरी स्क्रीन दिखा रही हूँ।`,
          tts: `आपकी ${memories.length} यादें सेव हैं। मैं मेमोरी स्क्रीन दिखा रही हूँ।`,
        },
        {
          display: `You have ${memories.length} saved memories. Opening your Memory view.`,
          tts: `You have ${memories.length} saved memories. Opening your Memory view.`,
        }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: msg.display,
        ttsText: msg.tts,
        actionSummary: 'Opened saved memories',
        targetView: 'memory',
      });
    }

    // 11. EMERGENCY_HELP
    if (intent === 'EMERGENCY_HELP') {
      const confirmPrompt = localizedDual(
        lang,
        {
          display: `Shu tame ${settings.trustedContactName} (${settings.emergencyNumber}) ne emergency alert ane call mokalva mango cho?`,
          tts: `શું તમે ${settings.trustedContactName} ને ઇમરજન્સી એલર્ટ અને કોલ મોકલવા માંગો છો?`,
        },
        {
          display: `क्या आप ${settings.trustedContactName} (${settings.emergencyNumber}) को इमरजेंसी अलर्ट और कॉल भेजना चाहते हैं?`,
          tts: `क्या आप ${settings.trustedContactName} को इमरजेंसी अलर्ट और कॉल भेजना चाहते हैं?`,
        },
        {
          display: `Are you asking SAARTHI to contact your trusted contact ${settings.trustedContactName} right now?`,
          tts: `Are you asking SAARTHI to contact your trusted contact ${settings.trustedContactName} right now?`,
        }
      );
      const pending: PendingConfirmation = {
        id: crypto.randomUUID(),
        actionType: 'EMERGENCY_HELP',
        promptText: confirmPrompt.display,
        summaryLabel: `Emergency Contact: ${settings.trustedContactName}`,
        payload: { trustedContact: settings.trustedContactName, phone: settings.emergencyNumber },
        createdAt: new Date().toISOString(),
      };
      session.pendingConfirmation = pending;

      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'EMERGENCY_HELP',
        confidence: analysis.confidence,
        mood: 'distressed',
        spokenResponse: confirmPrompt.display,
        ttsText: confirmPrompt.tts,
        actionSummary: 'Emergency confirmation activated',
        targetView: null,
        requiresConfirmation: true,
        pendingConfirmation: pending,
        emergencyTriggered: true,
      });
    }

    // 12. NAVIGATE_BACK & NAVIGATE_VIEW
    if (intent === 'NAVIGATE_BACK') {
      const backReply = localizedDual(
        lang,
        { display: 'Barabar, pachha jaiye chiye.', tts: 'બરાબર, પાછા જઈએ છીએ.' },
        { display: 'ठीक है, वापस चलते हैं।', tts: 'ठीक है, वापस चलते हैं।' },
        { display: 'Okay, going back.', tts: 'Okay, going back.' }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent: 'NAVIGATE_BACK',
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: analysis.spokenResponse || backReply.display,
        ttsText: analysis.ttsText || backReply.tts,
        actionSummary: 'Navigated back',
        targetView: null,
        navigateBack: true,
      });
    }

    if (intent === 'NAVIGATE_VIEW' && analysis.entities.targetView) {
      const rawView = analysis.entities.targetView;
      const view: AppView = rawView === 'emergency' ? 'safety' : rawView;
      const defaultNav = localizedDual(
        lang,
        { display: `Barabar, ${view} screen kholi rahi chu.`, tts: `બરાબર, ${view} સ્ક્રીન ખોલી રહી છું.` },
        { display: `ठीक है, ${view} स्क्रीन खोल रही हूँ।`, tts: `ठीक है, ${view} स्क्रीन खोल रही हूँ।` },
        { display: `Opening ${view} for you.`, tts: `Opening ${view} for you.` }
      );
      return this.finishTurn(session, {
        transcript,
        language: lang,
        intent,
        confidence: analysis.confidence,
        mood: analysis.mood,
        spokenResponse: analysis.spokenResponse || defaultNav.display,
        ttsText: analysis.ttsText || defaultNav.tts,
        actionSummary: `Navigated to ${view}`,
        targetView: view,
      });
    }

    // 13. Fallback conversational reply
    const fallbackReply = localizedDual(
      lang,
      {
        display: 'Hu samji gai chu. Tame reminders, calls, news, games ke bill payment mate mane kahi shako cho.',
        tts: 'હું સમજી ગઈ છું. તમે રિમાઇન્ડર, કોલ, ન્યૂઝ, ગેમ કે બિલ પેમેન્ટ માટે મને કહી શકો છો.',
      },
      {
        display: 'मैं समझ गई हूँ। आप रिमाइंडर, कॉल, न्यूज़, गेम या बिल पेमेंट के लिए मुझसे कह सकते हैं।',
        tts: 'मैं समझ गई हूँ। आप रिमाइंडर, कॉल, न्यूज़, गेम या बिल पेमेंट के लिए मुझसे कह सकते हैं।',
      },
      {
        display: 'I understand. You can ask me about reminders, family calls, news, voice games, or bill payments.',
        tts: 'I understand. You can ask me about reminders, family calls, news, voice games, or bill payments.',
      }
    );

    return this.finishTurn(session, {
      transcript,
      language: lang,
      intent,
      confidence: analysis.confidence,
      mood: analysis.mood,
      spokenResponse: analysis.spokenResponse || fallbackReply.display,
      ttsText: analysis.ttsText || fallbackReply.tts,
      actionSummary: 'Conversational response',
      targetView: null,
    });
  }

  private finishTurn(
    session: VoiceContextSnapshot,
    partial: {
      transcript: string;
      language: LanguageCode;
      intent: VoiceIntent;
      confidence: number;
      mood: VoiceActionResult['mood'];
      spokenResponse: string;
      ttsText: string;
      actionSummary: string;
      targetView: AppView | null;
      navigateBack?: boolean;
      stopSpeech?: boolean;
      requiresConfirmation?: boolean;
      pendingConfirmation?: PendingConfirmation | null;
      activeCall?: ActiveCallState | null;
      activeMessage?: ActiveMessageDraft | null;
      activeBillPayment?: ActiveBillPayment | null;
      activeNews?: ActiveNewsState | null;
      activeGame?: ActiveGameState | null;
      activeEventDraft?: ActiveEventDraft | null;
      activeActivity?: ActivityItem | null;
      emergencyTriggered?: boolean;
      createdReminder?: Reminder | null;
      createdMemory?: MemoryItem | null;
      createdEvent?: CommunityEvent | null;
      disambiguationContacts?: Contact[] | null;
      companionMode?: string | null;
    }
  ): VoiceActionResult {
    const safeLang = normalizeLanguageCode(partial.language, 'en');
    const safeDisplay =
      normalizeText(partial.spokenResponse) ||
      normalizeText(partial.ttsText) ||
      'Barabar, hu madad karu chu.';
    const safeTtsText = partial.stopSpeech ? '' : normalizeText(partial.ttsText) || safeDisplay;

    session.recentTurns.push({
      role: 'saarthi',
      text: safeDisplay,
      intent: partial.intent,
      timestamp: new Date().toISOString(),
    });

    db.addVoiceHistory({
      transcript: normalizeText(partial.transcript),
      language: safeLang,
      intent: partial.intent,
      confidence: partial.confidence,
      mood: partial.mood,
      responseText: safeDisplay,
      actionSummary: normalizeText(partial.actionSummary),
      targetView: partial.targetView,
    });

    return {
      transcript: normalizeText(partial.transcript),
      language: safeLang,
      ttsLanguage: mapLanguageToTTSLocale(safeLang),
      ttsText: safeTtsText,
      intent: partial.intent,
      confidence: partial.confidence,
      mood: partial.mood,
      spokenResponse: safeDisplay,
      actionSummary: normalizeText(partial.actionSummary),
      targetView: partial.targetView,
      navigateBack: Boolean(partial.navigateBack),
      stopSpeech: Boolean(partial.stopSpeech),
      requiresConfirmation: Boolean(partial.requiresConfirmation),
      pendingConfirmation: partial.pendingConfirmation ?? null,
      activeCall: partial.activeCall ?? null,
      activeMessage: partial.activeMessage ?? null,
      activeBillPayment: partial.activeBillPayment ?? null,
      activeNews: partial.activeNews ?? null,
      activeGame: partial.activeGame ?? null,
      activeEventDraft: partial.activeEventDraft ?? null,
      activeActivity: partial.activeActivity ?? null,
      emergencyTriggered: Boolean(partial.emergencyTriggered),
      createdReminder: partial.createdReminder ?? null,
      createdMemory: partial.createdMemory ?? null,
      createdEvent: partial.createdEvent ?? null,
      disambiguationContacts: partial.disambiguationContacts ?? null,
      companionMode: partial.companionMode ?? null,
    };
  }
}
