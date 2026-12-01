import { normalizeLanguageCode, normalizeText } from '../../shared/textUtils.ts';
import type { LanguageCode, NewsArticle } from '../types';
import { api } from './api';
import {
  mapLanguageToLocale,
  type SpeakOptions,
  type SpeakResult,
  VoiceResponseService,
} from './voiceResponseService';

export interface NewsFetchResult {
  category: string;
  articles: NewsArticle[];
  sourceType: 'live' | 'demo';
}

export interface NewsSummaryResult {
  headline: string;
  spokenSummary: string;
  ttsText: string;
}

export class NewsVoiceService {
  static async getNews(category = 'gujarat'): Promise<NewsFetchResult> {
    const cleanCategory = normalizeText(category).toLowerCase() || 'gujarat';
    const res = await api.getNews(cleanCategory);
    const rawList = Array.isArray(res?.articles) ? res.articles : [];
    const safeArticles: NewsArticle[] = rawList
      .filter((item): item is NewsArticle => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: normalizeText(item.id) || `news-${idx}`,
        category: normalizeText(item.category) || cleanCategory,
        title: normalizeText(item.title) || 'Daily Headline',
        summary: normalizeText(item.summary) || normalizeText(item.title) || 'Details available.',
        source: normalizeText(item.source) || 'SAARTHI News',
        publishedLabel: normalizeText(item.publishedLabel) || 'Today',
      }));

    return {
      category: normalizeText(res?.category) || cleanCategory,
      articles: safeArticles,
      sourceType: res?.sourceType === 'live' ? 'live' : 'demo',
    };
  }

  static createSpokenSummary(articles: NewsArticle[], language: LanguageCode): string {
    const lang = normalizeLanguageCode(language, 'gu');
    const top = Array.isArray(articles) ? articles.slice(0, 3) : [];
    if (top.length === 0) {
      if (lang === 'hi' || lang === 'hi-en') {
        return 'अभी कोई समाचार उपलब्ध नहीं है। कृपया थोड़ी देर बाद फिर प्रयास करें।';
      }
      if (lang === 'en') {
        return 'No headlines are available right now. Please try again shortly.';
      }
      return 'હાલ કોઈ સમાચાર ઉપલબ્ધ નથી. કૃપા કરીને થોડી વાર પછી ફરી પ્રયાસ કરો.';
    }

    const intro =
      lang === 'hi' || lang === 'hi-en'
        ? 'आज की मुख्य खबरें: '
        : lang === 'en'
          ? "Here are today's top headlines: "
          : 'આજના મુખ્ય સમાચાર: ';

    const body = top
      .map((a, idx) => `${idx + 1}. ${normalizeText(a.title)}. ${normalizeText(a.summary)}`)
      .join(' ');
    return normalizeText(`${intro}${body}`);
  }

  static async summarizeNews(
    articles: NewsArticle[],
    category: string,
    language: LanguageCode
  ): Promise<NewsSummaryResult> {
    const safeLang = normalizeLanguageCode(language, 'gu');
    const cleanCategory = normalizeText(category) || 'gujarat';
    try {
      const summary = await api.summarizeNews(articles, cleanCategory, safeLang);
      const spokenSummary =
        normalizeText(summary?.spokenSummary) ||
        NewsVoiceService.createSpokenSummary(articles, safeLang);
      const ttsText = normalizeText(summary?.ttsText) || spokenSummary;
      const headline =
        normalizeText(summary?.headline) ||
        `${cleanCategory.toUpperCase()} Headlines`;
      return { headline, spokenSummary, ttsText };
    } catch {
      const fallback = NewsVoiceService.createSpokenSummary(articles, safeLang);
      return {
        headline: `${cleanCategory.toUpperCase()} Headlines`,
        spokenSummary: fallback,
        ttsText: fallback,
      };
    }
  }

  static async speakNewsSummary(
    text: unknown,
    language: unknown,
    onStatusChange?: SpeakOptions['onStatusChange'],
    voiceSpeed: 'slow' | 'normal' = 'normal'
  ): Promise<SpeakResult> {
    const cleanText = normalizeText(text);
    const safeLang = normalizeLanguageCode(language, 'gu');
    const ttsLanguage = mapLanguageToLocale(safeLang);
    if (!cleanText) {
      console.error('News TTS skipped: empty spoken summary');
      onStatusChange?.('FAILED', {
        ttsLanguage,
        errorDetails: 'Empty news summary',
        userErrorMessage: 'Voice response could not be played. Tap retry.',
      });
      return {
        status: 'FAILED',
        ttsLanguage,
        selectedProvider: 'gemini-3.8-flash-lite-tts',
        selectedVoice: 'N/A',
        fallbackUsed: false,
        errorDetails: 'Empty news summary',
        userErrorMessage: 'Voice response could not be played. Tap retry.',
      };
    }

    return VoiceResponseService.speak(cleanText, safeLang, {
      speed: voiceSpeed,
      onStatusChange,
    });
  }
}
