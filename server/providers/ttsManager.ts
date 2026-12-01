import { GoogleGenAI } from '@google/genai';
import type { TTSProvider } from './interfaces.ts';
import type { LanguageCode, TTSLocale, TTSSynthesisOutput, TTSVoicePreference } from '../types.ts';
import { normalizeLanguageCode, normalizeText } from '../../shared/textUtils.ts';

const GEMINI_PREBUILT_VOICES = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;

export interface LanguageVoiceConfigEntry {
  language: TTSLocale;
  provider: string;
  voice: string;
  fallbackProvider: string;
  fallbackVoice: string;
  verified: boolean;
}

export const voiceConfig: Record<LanguageCode, LanguageVoiceConfigEntry> = {
  gu: {
    language: 'gu-IN',
    provider: 'gemini-3.8-flash-lite-tts',
    voice: 'Kore',
    fallbackProvider: 'gemini-3.8-flash-tts',
    fallbackVoice: 'Zephyr',
    verified: false,
  },
  'gu-en': {
    language: 'gu-IN',
    provider: 'gemini-3.8-flash-lite-tts',
    voice: 'Kore',
    fallbackProvider: 'gemini-3.8-flash-tts',
    fallbackVoice: 'Zephyr',
    verified: false,
  },
  hi: {
    language: 'hi-IN',
    provider: 'gemini-3.8-flash-lite-tts',
    voice: 'Zephyr',
    fallbackProvider: 'gemini-3.8-flash-tts',
    fallbackVoice: 'Kore',
    verified: false,
  },
  'hi-en': {
    language: 'hi-IN',
    provider: 'gemini-3.8-flash-lite-tts',
    voice: 'Zephyr',
    fallbackProvider: 'gemini-3.8-flash-tts',
    fallbackVoice: 'Kore',
    verified: false,
  },
  en: {
    language: 'en-IN',
    provider: 'gemini-3.8-flash-lite-tts',
    voice: 'Kore',
    fallbackProvider: 'gemini-3.8-flash-tts',
    fallbackVoice: 'Puck',
    verified: false,
  },
};

export function mapLanguageToTTSLocale(language: unknown): TTSLocale {
  const safeLang = normalizeLanguageCode(language, 'en');
  return voiceConfig[safeLang]?.language || 'en-IN';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildLanguageStylePrompt(
  locale: TTSLocale,
  language: LanguageCode,
  speed: 'slow' | 'normal'
): string {
  const pace =
    speed === 'slow'
      ? 'Speak slowly, calmly, and clearly for a senior citizen with gentle pauses.'
      : 'Speak warmly, naturally, and clearly for a senior citizen.';

  if (locale === 'gu-IN') {
    const mixedNote =
      language === 'gu-en'
        ? ' This is natural Gujarati-English speech; pronounce Gujarati words with authentic Gujarati (gu-IN) accent and English words naturally.'
        : ' Speak in authentic, warm Gujarati (gu-IN) pronunciation.';
    return `${pace}${mixedNote}`;
  }

  if (locale === 'hi-IN') {
    const mixedNote =
      language === 'hi-en'
        ? ' This is natural Hindi-English speech; pronounce Hindi words with authentic Hindi (hi-IN) accent and English words naturally.'
        : ' Speak in authentic, warm Hindi (hi-IN) pronunciation.';
    return `${pace}${mixedNote}`;
  }

  return `${pace} Speak in warm, polite Indian English (en-IN) pronunciation.`;
}

function ensurePlayableAudio(
  base64Data: string,
  inlineMimeType?: string
): { audioBase64: string; mimeType: string } {
  const rawBuf = Buffer.from(base64Data, 'base64');
  const mime = (inlineMimeType || '').toLowerCase();

  // Already has a valid container header (RIFF/WAV, OggS, fLaC, ID3/MP3)
  const head4 = rawBuf.subarray(0, 4).toString('ascii');
  if (
    head4 === 'RIFF' ||
    head4 === 'OggS' ||
    head4 === 'fLaC' ||
    head4.startsWith('ID3') ||
    mime.includes('mpeg') ||
    mime.includes('mp3') ||
    mime.includes('ogg') ||
    mime.includes('webm')
  ) {
    return {
      audioBase64: base64Data,
      mimeType: mime && !mime.includes('l16') && !mime.includes('pcm') ? mime.split(';')[0] : 'audio/wav',
    };
  }

  // Raw PCM (e.g. audio/L16;codec=pcm;rate=24000) -> wrap with 44-byte WAV header
  const rateMatch = mime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = rawBuf.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return {
    audioBase64: Buffer.concat([header, rawBuf]).toString('base64'),
    mimeType: 'audio/wav',
  };
}

abstract class BaseGeminiTTSProvider implements TTSProvider {
  abstract readonly name: string;
  abstract readonly modelId: string;
  readonly supportedLocales: TTSLocale[] = ['gu-IN', 'hi-IN', 'en-IN'];
  readonly availableVoices: string[] = [...GEMINI_PREBUILT_VOICES];

  async synthesize(
    text: string,
    language: LanguageCode,
    voicePreference?: TTSVoicePreference
  ): Promise<TTSSynthesisOutput> {
    const start = Date.now();
    const cleanText = normalizeText(text);
    if (!cleanText) {
      throw new Error('Cannot synthesize empty text');
    }
    const safeLang = normalizeLanguageCode(language, 'en');
    const ai = getGeminiClient();
    const cfg = voiceConfig[safeLang] || voiceConfig.en;
    const requestedVoice = normalizeText(voicePreference?.voice) || cfg.voice;
    const resolvedVoice = this.availableVoices.includes(requestedVoice)
      ? requestedVoice
      : this.availableVoices[0];
    const speed = voicePreference?.speed === 'slow' ? 'slow' : 'normal';
    const style = buildLanguageStylePrompt(cfg.language, safeLang, speed);

    const response = await ai.models.generateContent({
      model: this.modelId,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: resolvedVoice },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => Boolean(p?.inlineData?.data));
    const rawBase64 = audioPart?.inlineData?.data;
    if (!rawBase64) {
      throw new Error(`No audio buffer returned by ${this.name}`);
    }

    const playable = ensurePlayableAudio(rawBase64, audioPart?.inlineData?.mimeType);

    return {
      audioBase64: playable.audioBase64,
      mimeType: playable.mimeType,
      provider: this.name,
      voice: resolvedVoice,
      ttsLanguage: cfg.language,
      fallbackUsed: false,
      latencyMs: Date.now() - start,
    };
  }
}

export class GeminiFlashLiteTTSProvider extends BaseGeminiTTSProvider {
  readonly name = 'gemini-3.8-flash-lite-tts';
  readonly modelId = 'gemini-3.8-flash-lite-tts';
}

export class GeminiFlashTTSProvider extends BaseGeminiTTSProvider {
  readonly name = 'gemini-3.8-flash-tts';
  readonly modelId = 'gemini-3.8-flash-tts';
}

export class TTSManager {
  private readonly providers: Map<string, TTSProvider> = new Map();

  constructor(providerList: TTSProvider[]) {
    for (const p of providerList) {
      this.providers.set(p.name, p);
    }
    this.verifyConfiguredVoices();
  }

  verifyConfiguredVoices(): Record<LanguageCode, LanguageVoiceConfigEntry> {
    (Object.keys(voiceConfig) as LanguageCode[]).forEach((lang) => {
      const entry = voiceConfig[lang];
      const primary = this.providers.get(entry.provider);
      const fallback = this.providers.get(entry.fallbackProvider);

      if (primary && !primary.availableVoices.includes(entry.voice)) {
        entry.voice = primary.availableVoices[0] || 'Kore';
      }
      if (fallback && !fallback.availableVoices.includes(entry.fallbackVoice)) {
        entry.fallbackVoice = fallback.availableVoices[0] || 'Zephyr';
      }
      entry.verified = Boolean(primary && primary.supportedLocales.includes(entry.language));
    });
    return voiceConfig;
  }

  getVerifiedConfig(): Record<LanguageCode, LanguageVoiceConfigEntry> {
    return voiceConfig;
  }

  async synthesize(
    text: string,
    language: LanguageCode,
    voicePreference?: TTSVoicePreference
  ): Promise<TTSSynthesisOutput> {
    const cleanText = normalizeText(text);
    const safeLang = normalizeLanguageCode(language, 'en');
    if (!cleanText) {
      console.error('SAARTHI voice pipeline error: TTS received empty text', {
        language: safeLang,
      });
      throw new Error('Cannot synthesize empty text');
    }

    const cfg = voiceConfig[safeLang] || voiceConfig.en;
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured');
    }
    const primaryName = normalizeText(voicePreference?.preferredProvider) || cfg.provider;
    const primaryProvider = this.providers.get(primaryName) || this.providers.values().next().value;
    const secondaryProvider =
      this.providers.get(cfg.fallbackProvider) ||
      Array.from(this.providers.values()).find((p) => p.name !== primaryProvider?.name);

    const errors: string[] = [];

    // 1. Primary provider attempt + single retry
    if (primaryProvider && !voicePreference?.simulatePrimaryFailure) {
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          return await primaryProvider.synthesize(cleanText, safeLang, {
            ...voicePreference,
            voice: normalizeText(voicePreference?.voice) || cfg.voice,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          errors.push(`${primaryProvider.name}#${attempt}: ${msg}`);
          if (attempt === 1) {
            await new Promise((r) => setTimeout(r, 400));
          }
        }
      }
    } else if (voicePreference?.simulatePrimaryFailure) {
      errors.push(`${primaryName}: Simulated primary failure for testing`);
    }

    // 2. Secondary TTS provider fallback (preserving exact requested language!)
    if (secondaryProvider) {
      try {
        const res = await secondaryProvider.synthesize(cleanText, safeLang, {
          ...voicePreference,
          voice: cfg.fallbackVoice,
        });
        return {
          ...res,
          fallbackUsed: true,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${secondaryProvider.name}: ${msg}`);
      }
    }

    throw new Error(`All server TTS providers failed for ${cfg.language}: ${errors.join(' | ')}`);
  }
}

export const ttsManager = new TTSManager([
  new GeminiFlashLiteTTSProvider(),
  new GeminiFlashTTSProvider(),
]);
