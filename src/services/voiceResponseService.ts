import { api } from './api';
import type { AudioLifecycleState, LanguageCode, TTSLocale } from '../types';
import {
  extractSpeechText,
  normalizeLanguageCode,
  normalizeText,
} from '../../shared/textUtils.ts';

export interface VoiceResponseRequest {
  text: string;
  language: string;
  fallbackDisplayText?: string;
}

export interface SpeakResult {
  status: AudioLifecycleState;
  ttsLanguage: TTSLocale;
  selectedProvider: string;
  selectedVoice: string;
  fallbackUsed: boolean;
  errorDetails: string | null;
  userErrorMessage: string | null;
}

export interface SpeakOptions {
  speed?: 'slow' | 'normal';
  fallbackDisplayText?: string;
  preferredProvider?: string;
  simulatePrimaryFailure?: boolean;
  simulateServerFailure?: boolean;
  onStatusChange?: (
    status: AudioLifecycleState,
    meta?: Partial<Omit<SpeakResult, 'status'>>
  ) => void;
}

export function mapLanguageToLocale(language: unknown): TTSLocale {
  const safeLang = normalizeLanguageCode(language, 'en');
  if (safeLang === 'gu' || safeLang === 'gu-en') return 'gu-IN';
  if (safeLang === 'hi' || safeLang === 'hi-en') return 'hi-IN';
  return 'en-IN';
}

export function getLanguageAwareTTSError(language: unknown): string {
  const safeLang = normalizeLanguageCode(language, 'en');
  if (safeLang === 'hi' || safeLang === 'hi-en') {
    return 'मुझे जवाब बोलने में समस्या हुई। एक बार फिर कोशिश करते हैं।';
  }
  if (safeLang === 'en') {
    return 'I had trouble speaking the response. Let me try again.';
  }
  return 'Mane tamaro jawab sambhalavama problem thai. Ek vaar fari try kariye.';
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function bytesToBlobUrl(bytes: Uint8Array, mimeType: string): string {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

class VoiceResponseServiceImpl {
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private activeBufferSource: AudioBufferSourceNode | null = null;
  private sharedAudioContext: AudioContext | null = null;
  private audioContextUnlocked = false;
  private currentRequestId = 0;

  private getOrCreateAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.sharedAudioContext) return this.sharedAudioContext;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    this.sharedAudioContext = new AudioCtx();
    return this.sharedAudioContext;
  }

  /**
   * Call synchronously inside click/tap event handlers so browsers allow
   * subsequent async audio playback after network calls complete.
   */
  unlockAudio(): void {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    try {
      const ctx = this.getOrCreateAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        if (!this.audioContextUnlocked) {
          const buffer = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.connect(ctx.destination);
          src.start(0);
          this.audioContextUnlocked = true;
        }
      }
    } catch {
      // Non-fatal unlock attempt
    }
  }

  stop(): void {
    this.currentRequestId += 1;
    this.cleanupAudioElement();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  }

  private cleanupAudioElement(): void {
    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.onended = null;
        this.activeBufferSource.stop();
        this.activeBufferSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.activeBufferSource = null;
    }
    if (this.activeAudio) {
      this.activeAudio.onended = null;
      this.activeAudio.onerror = null;
      this.activeAudio.onplaying = null;
      this.activeAudio.pause();
      this.activeAudio.src = '';
      this.activeAudio = null;
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
  }

  private async playWithAudioContext(
    bytes: Uint8Array,
    requestId: number,
    meta: Partial<Omit<SpeakResult, 'status'>>,
    onStatusChange?: SpeakOptions['onStatusChange']
  ): Promise<boolean> {
    const ctx = this.getOrCreateAudioContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const copy = bytes.slice().buffer;
      const audioBuffer = await ctx.decodeAudioData(copy);
      if (requestId !== this.currentRequestId) return false;

      return await new Promise<boolean>((resolve) => {
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        this.activeBufferSource = source;
        source.onended = () => {
          this.activeBufferSource = null;
          resolve(true);
        };
        onStatusChange?.('PLAYING', meta);
        source.start(0);
      });
    } catch {
      return false;
    }
  }

  private async loadNativeVoices(): Promise<SpeechSynthesisVoice[]> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const existing = window.speechSynthesis.getVoices();
    if (existing && existing.length > 0) return existing;

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', done);
        resolve(window.speechSynthesis.getVoices() || []);
      };
      window.speechSynthesis.addEventListener?.('voiceschanged', done);
      setTimeout(done, 350);
    });
  }

  private findCompatibleNativeVoice(
    voices: SpeechSynthesisVoice[],
    locale: TTSLocale
  ): SpeechSynthesisVoice | null {
    if (!voices || voices.length === 0) return null;

    const langPrefix = locale.split('-')[0].toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase());
    if (exact) return exact;

    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    return prefixMatch || null;
  }

  private async speakWithNativeFallback(
    text: string,
    locale: TTSLocale,
    speed: 'slow' | 'normal',
    requestId: number,
    onStatusChange?: SpeakOptions['onStatusChange'],
    fallbackDisplayText?: string
  ): Promise<{ ok: boolean; voiceName?: string; error?: string }> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return { ok: false, error: 'Browser speechSynthesis unavailable' };
    }

    const voices = await this.loadNativeVoices();
    if (requestId !== this.currentRequestId) {
      return { ok: false, error: 'Superseded by newer speech request' };
    }

    let compatibleVoice = this.findCompatibleNativeVoice(voices, locale);
    let utteranceText = text;
    let utteranceLang: string = locale;
    let voiceLabel = '';

    if (compatibleVoice) {
      voiceLabel = `${compatibleVoice.name} (${compatibleVoice.lang})`;
    } else {
      // If the OS lacks a Gujarati/Hindi voice pack, use readable display text with Indian English voice
      // so the senior still hears actual audio instead of silent Unicode failure.
      const enInVoice =
        this.findCompatibleNativeVoice(voices, 'en-IN') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
        voices[0] ||
        null;
      const cleanFallback = normalizeText(fallbackDisplayText);
      const hasNonAscii = /[^\u0000-\u007F]/.test(text);
      if (enInVoice && (cleanFallback || !hasNonAscii)) {
        compatibleVoice = enInVoice;
        utteranceText = cleanFallback || text;
        utteranceLang = enInVoice.lang || 'en-IN';
        voiceLabel = `${enInVoice.name} (${enInVoice.lang} phonetic fallback)`;
      } else if (voices.length === 0) {
        voiceLabel = `Browser default (${locale})`;
      } else {
        return {
          ok: false,
          error: `No compatible native voice found for ${locale}`,
        };
      }
    }

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      await new Promise((r) => setTimeout(r, 45));
    }

    if (requestId !== this.currentRequestId) {
      return { ok: false, error: 'Superseded by newer speech request' };
    }

    return new Promise((resolve) => {
      let settled = false;
      let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;

      const finish = (result: { ok: boolean; voiceName?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        if (keepAliveTimer) clearInterval(keepAliveTimer);
        if (safetyTimer) clearTimeout(safetyTimer);
        resolve(result);
      };

      try {
        const utterance = new SpeechSynthesisUtterance(utteranceText);
        if (compatibleVoice) {
          utterance.voice = compatibleVoice;
        }
        utterance.lang = utteranceLang;
        utterance.rate = speed === 'slow' ? 0.85 : 0.96;

        onStatusChange?.('READY_TO_PLAY', {
          ttsLanguage: locale,
          selectedProvider: 'Browser speechSynthesis (fallback)',
          selectedVoice: voiceLabel,
          fallbackUsed: true,
        });

        utterance.onstart = () => {
          if (requestId === this.currentRequestId) {
            onStatusChange?.('PLAYING', {
              ttsLanguage: locale,
              selectedProvider: 'Browser speechSynthesis (fallback)',
              selectedVoice: voiceLabel,
              fallbackUsed: true,
            });
          }
          keepAliveTimer = setInterval(() => {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          }, 5000);
        };

        utterance.onend = () => {
          finish({ ok: true, voiceName: voiceLabel });
        };

        utterance.onerror = (ev) => {
          if (ev.error === 'interrupted' || ev.error === 'canceled') {
            finish({ ok: true, voiceName: voiceLabel });
            return;
          }
          finish({ ok: false, error: `Native speechSynthesis error: ${ev.error || 'unknown'}` });
        };

        safetyTimer = setTimeout(() => {
          finish({ ok: true, voiceName: voiceLabel });
        }, Math.max(8000, utteranceText.length * 140));

        window.speechSynthesis.speak(utterance);
      } catch (err) {
        finish({
          ok: false,
          error: err instanceof Error ? err.message : 'Native speechSynthesis failed',
        });
      }
    });
  }

  async speak(request: VoiceResponseRequest, options?: SpeakOptions): Promise<SpeakResult>;
  async speak(
    responseText: string,
    detectedLanguage?: LanguageCode | string,
    options?: SpeakOptions
  ): Promise<SpeakResult>;
  async speak(
    responseOrRequest: string | VoiceResponseRequest,
    detectedLanguageOrOptions?: LanguageCode | string | SpeakOptions,
    options?: SpeakOptions
  ): Promise<SpeakResult> {
    let rawText: unknown = responseOrRequest;
    let rawLang: unknown =
      typeof detectedLanguageOrOptions === 'object' ? undefined : detectedLanguageOrOptions;
    let resolvedOptions: SpeakOptions | undefined =
      typeof detectedLanguageOrOptions === 'object' && detectedLanguageOrOptions !== null
        ? detectedLanguageOrOptions
        : options;
    let fallbackDisplayText = resolvedOptions?.fallbackDisplayText;

    if (responseOrRequest && typeof responseOrRequest === 'object') {
      const reqObj = responseOrRequest as unknown as Record<string, unknown>;
      rawText = extractSpeechText(reqObj);
      rawLang = reqObj.language ?? rawLang;
      if (!fallbackDisplayText && typeof reqObj.fallbackDisplayText === 'string') {
        fallbackDisplayText = reqObj.fallbackDisplayText;
      }
    }

    const safeLanguage =
      typeof rawLang === 'string' && rawLang.trim()
        ? normalizeLanguageCode(rawLang, 'en')
        : 'en';
    const text = normalizeText(rawText);

    if (!text || !text.trim()) {
      const errMsg = getLanguageAwareTTSError(safeLanguage);
      const ttsLanguage = mapLanguageToLocale(safeLanguage);
      console.error('SAARTHI voice pipeline error: VoiceResponseService received empty text', {
        detectedLanguage: rawLang,
        normalizedLanguage: safeLanguage,
        responseText: rawText,
      });
      resolvedOptions?.onStatusChange?.('FAILED', {
        ttsLanguage,
        errorDetails: 'Voice response text is empty',
        userErrorMessage: errMsg,
      });
      throw new Error('Voice response text is empty');
    }

    this.stop();
    const requestId = this.currentRequestId;
    const ttsLanguage = mapLanguageToLocale(safeLanguage);
    const speed = resolvedOptions?.speed || 'normal';
    const cleanText = text.trim();

    resolvedOptions?.onStatusChange?.('GENERATING_AUDIO', {
      ttsLanguage,
      selectedProvider: 'gemini-3.8-flash-lite-tts',
      selectedVoice: 'Resolving...',
      fallbackUsed: false,
      errorDetails: null,
    });

    const failureLog: string[] = [];

    // Step 1 & 2: Server-side TTSManager (Primary Provider -> Secondary Provider)
    if (!resolvedOptions?.simulateServerFailure) {
      try {
        const tts = await api.synthesizeTTS(cleanText, safeLanguage, {
          speed,
          preferredProvider: resolvedOptions?.preferredProvider,
          simulatePrimaryFailure: resolvedOptions?.simulatePrimaryFailure,
        });

        if (requestId !== this.currentRequestId) {
          return {
            status: 'COMPLETED',
            ttsLanguage: tts.ttsLanguage,
            selectedProvider: tts.provider,
            selectedVoice: tts.voice,
            fallbackUsed: tts.fallbackUsed,
            errorDetails: null,
            userErrorMessage: null,
          };
        }

        const audioBytes = base64ToUint8Array(tts.audioBase64);
        const objectUrl = bytesToBlobUrl(audioBytes, tts.mimeType);
        this.activeObjectUrl = objectUrl;

        const audio = new Audio(objectUrl);
        this.activeAudio = audio;

        const readyMeta = {
          ttsLanguage: tts.ttsLanguage,
          selectedProvider: tts.provider,
          selectedVoice: tts.voice,
          fallbackUsed: tts.fallbackUsed,
        };
        resolvedOptions?.onStatusChange?.('READY_TO_PLAY', readyMeta);

        let played = await new Promise<boolean>((resolve) => {
          audio.onplaying = () => {
            if (requestId === this.currentRequestId) {
              resolvedOptions?.onStatusChange?.('PLAYING', readyMeta);
            }
          };
          audio.onended = () => {
            this.cleanupAudioElement();
            resolve(true);
          };
          audio.onerror = () => {
            failureLog.push('HTMLAudioElement playback error');
            this.cleanupAudioElement();
            resolve(false);
          };
          audio.play().catch((err) => {
            failureLog.push(`Audio play blocked/failed: ${err instanceof Error ? err.message : String(err)}`);
            this.cleanupAudioElement();
            resolve(false);
          });
        });

        if (!played && requestId === this.currentRequestId) {
          played = await this.playWithAudioContext(
            audioBytes,
            requestId,
            readyMeta,
            resolvedOptions?.onStatusChange
          );
        }

        if (played) {
          if (requestId === this.currentRequestId) {
            resolvedOptions?.onStatusChange?.('COMPLETED', {
              ttsLanguage: tts.ttsLanguage,
              selectedProvider: tts.provider,
              selectedVoice: tts.voice,
              fallbackUsed: tts.fallbackUsed,
            });
          }
          return {
            status: 'COMPLETED',
            ttsLanguage: tts.ttsLanguage,
            selectedProvider: tts.provider,
            selectedVoice: tts.voice,
            fallbackUsed: tts.fallbackUsed,
            errorDetails: null,
            userErrorMessage: null,
          };
        }
      } catch (err) {
        failureLog.push(err instanceof Error ? err.message : String(err));
      }
    } else {
      failureLog.push('Simulated server TTS outage');
    }

    // Step 3: Native browser fallback
    if (requestId === this.currentRequestId) {
      const nativeResult = await this.speakWithNativeFallback(
        cleanText,
        ttsLanguage,
        speed,
        requestId,
        resolvedOptions?.onStatusChange,
        fallbackDisplayText
      );

      if (nativeResult.ok) {
        resolvedOptions?.onStatusChange?.('COMPLETED', {
          ttsLanguage,
          selectedProvider: 'Browser speechSynthesis (fallback)',
          selectedVoice: nativeResult.voiceName || ttsLanguage,
          fallbackUsed: true,
        });
        return {
          status: 'COMPLETED',
          ttsLanguage,
          selectedProvider: 'Browser speechSynthesis (fallback)',
          selectedVoice: nativeResult.voiceName || ttsLanguage,
          fallbackUsed: true,
          errorDetails: null,
          userErrorMessage: null,
        };
      }

      if (nativeResult.error) {
        failureLog.push(nativeResult.error);
      }
    }

    // Step 4: Honest failure state — DO NOT pretend audio played!
    const errorDetails = failureLog.join(' | ');
    const userErrorMessage = getLanguageAwareTTSError(safeLanguage);
    console.error('[SAARTHI VoiceResponseService]', errorDetails);

    resolvedOptions?.onStatusChange?.('FAILED', {
      ttsLanguage,
      selectedProvider: 'none',
      selectedVoice: 'none',
      fallbackUsed: true,
      errorDetails,
      userErrorMessage,
    });

    return {
      status: 'FAILED',
      ttsLanguage,
      selectedProvider: 'none',
      selectedVoice: 'none',
      fallbackUsed: true,
      errorDetails,
      userErrorMessage,
    };
  }
}

export const VoiceResponseService = new VoiceResponseServiceImpl();
