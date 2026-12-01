import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import {
  getLanguageAwareTTSError,
  mapLanguageToLocale,
  VoiceResponseService,
  type SpeakResult,
} from '../services/voiceResponseService';
import type { AudioLifecycleState, LanguageCode, TTSLocale } from '../types';
import {
  extractSpeechText,
  extractTranscriptText,
  normalizeLanguageCode,
  normalizeText,
} from '../../shared/textUtils.ts';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export interface TTSLiveStatus {
  ttsStatus: AudioLifecycleState;
  ttsLanguage: TTSLocale;
  selectedProvider: string;
  selectedVoice: string;
  fallbackUsed: boolean;
  errorDetails: string | null;
  userErrorMessage: string | null;
}

export function useVoiceRecorder(options: {
  voiceSpeed: 'slow' | 'normal';
  preferredLanguage?: 'auto' | 'gu' | 'hi' | 'en' | LanguageCode;
  onTranscriptReady: (transcript: string) => void;
  onStateChange: (listening: boolean, transcribing: boolean) => void;
  onError: (message: string) => void;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [ttsLiveStatus, setTtsLiveStatus] = useState<TTSLiveStatus>({
    ttsStatus: 'IDLE',
    ttsLanguage: 'gu-IN',
    selectedProvider: 'gemini-3.8-flash-lite-tts',
    selectedVoice: 'Kore',
    fallbackUsed: false,
    errorDetails: null,
    userErrorMessage: null,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalSpeechTextRef = useRef<string>('');
  const latestSpeechTextRef = useRef<string>('');
  const streamRef = useRef<MediaStream | null>(null);

  const stopSpeaking = useCallback(() => {
    VoiceResponseService.stop();
    setTtsLiveStatus((prev) => ({ ...prev, ttsStatus: 'IDLE' }));
  }, []);

  const speakResponse = useCallback(
    async (
      responseOrText: unknown,
      language: unknown,
      onDone?: (result: SpeakResult) => void,
      fallbackDisplayText?: string
    ): Promise<SpeakResult> => {
      const safeLang = normalizeLanguageCode(language, 'en');
      const ttsLanguage = mapLanguageToLocale(safeLang);
      const textForSpeech = extractSpeechText(responseOrText);

      if (!textForSpeech) {
        const userErrorMessage = getLanguageAwareTTSError(safeLang);
        console.error('SAARTHI voice pipeline error: TTS skipped on empty response', {
          detectedLanguage: language,
          aiResponse: responseOrText,
          responseText: textForSpeech,
        });
        const failResult: SpeakResult = {
          status: 'FAILED',
          ttsLanguage,
          selectedProvider: 'none',
          selectedVoice: 'none',
          fallbackUsed: false,
          errorDetails: 'TTS skipped: empty response',
          userErrorMessage,
        };
        setTtsLiveStatus((prev) => ({
          ...prev,
          ttsStatus: 'FAILED',
          ttsLanguage,
          errorDetails: failResult.errorDetails,
          userErrorMessage,
        }));
        onDone?.(failResult);
        return failResult;
      }

      try {
        const result = await VoiceResponseService.speak(
          { text: textForSpeech, language: safeLang, fallbackDisplayText },
          {
            speed: options.voiceSpeed,
            fallbackDisplayText,
            onStatusChange: (status, meta) => {
              setTtsLiveStatus((prev) => ({
                ttsStatus: status,
                ttsLanguage: meta?.ttsLanguage || prev.ttsLanguage,
                selectedProvider: meta?.selectedProvider || prev.selectedProvider,
                selectedVoice: meta?.selectedVoice || prev.selectedVoice,
                fallbackUsed: meta?.fallbackUsed ?? prev.fallbackUsed,
                errorDetails: meta?.errorDetails ?? null,
                userErrorMessage: meta?.userErrorMessage ?? null,
              }));
            },
          }
        );
        onDone?.(result);
        return result;
      } catch (err) {
        const errorDetails = err instanceof Error ? err.message : String(err);
        const userErrorMessage = getLanguageAwareTTSError(safeLang);
        console.error('SAARTHI voice pipeline error', {
          detectedLanguage: safeLang,
          responseText: textForSpeech,
          errorDetails,
        });
        const failResult: SpeakResult = {
          status: 'FAILED',
          ttsLanguage,
          selectedProvider: 'none',
          selectedVoice: 'none',
          fallbackUsed: false,
          errorDetails,
          userErrorMessage,
        };
        setTtsLiveStatus((prev) => ({
          ...prev,
          ttsStatus: 'FAILED',
          ttsLanguage,
          errorDetails,
          userErrorMessage,
        }));
        onDone?.(failResult);
        return failResult;
      }
    },
    [options.voiceSpeed]
  );

  const stopRecording = useCallback(() => {
    setIsRecording(false);
    options.onStateChange(false, true);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop race
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, [options]);

  const startRecording = useCallback(async () => {
    VoiceResponseService.unlockAudio();
    stopSpeaking();
    setMicPermissionError(null);
    setInterimTranscript('');
    finalSpeechTextRef.current = '';
    latestSpeechTextRef.current = '';

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionError('Microphone access is not available in this browser. You can type or use Demo Mode below.');
      options.onError('Microphone access is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const blob = new Blob(chunksRef.current, { type: mimeType.split(';')[0] });
        chunksRef.current = [];

        try {
          if (blob.size > 1500) {
            const base64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const res = String(reader.result || '');
                const commaIdx = res.indexOf(',');
                resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
              };
              reader.onerror = () => reject(new Error('Audio read failed'));
              reader.readAsDataURL(blob);
            });

            const stt = await api.transcribeAudio(base64, mimeType.split(';')[0]);
            const cleanText =
              extractTranscriptText(stt) ||
              normalizeText(finalSpeechTextRef.current) ||
              normalizeText(latestSpeechTextRef.current);
            options.onStateChange(false, false);
            options.onTranscriptReady(cleanText);
            return;
          }

          const fallbackText =
            normalizeText(finalSpeechTextRef.current) ||
            normalizeText(latestSpeechTextRef.current);
          options.onStateChange(false, false);
          options.onTranscriptReady(fallbackText);
        } catch (err) {
          const fallbackText =
            normalizeText(finalSpeechTextRef.current) ||
            normalizeText(latestSpeechTextRef.current);
          options.onStateChange(false, false);
          if (fallbackText) {
            options.onTranscriptReady(fallbackText);
          } else {
            options.onError(err instanceof Error ? err.message : 'Mane clear sambhalayu nathi. Please fari ek vaar bolo.');
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      options.onStateChange(true, false);

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          const pref = options.preferredLanguage;
          rec.lang =
            pref === 'hi' || pref === 'hi-en'
              ? 'hi-IN'
              : pref === 'en'
                ? 'en-IN'
                : 'gu-IN';
          rec.onresult = (event) => {
            let live = '';
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const item = event.results[i];
              const txt = normalizeText(item?.[0]?.transcript);
              if (item.isFinal && txt) {
                finalSpeechTextRef.current = `${finalSpeechTextRef.current} ${txt}`.trim();
              } else if (txt) {
                live = `${live} ${txt}`.trim();
              }
            }
            const combined = normalizeText(`${finalSpeechTextRef.current} ${live}`);
            latestSpeechTextRef.current = combined;
            setInterimTranscript(combined);
          };
          rec.onerror = () => {
            // Silent fallback to Gemini STT via MediaRecorder
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // ignore if SpeechRecognition fails
        }
      }
    } catch {
      setMicPermissionError('Please allow microphone permission to speak with SAARTHI, or use the text/demo bar.');
      options.onError('Please allow microphone permission to speak with SAARTHI.');
    }
  }, [options, stopSpeaking]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopSpeaking]);

  return {
    isRecording,
    isSpeaking: ttsLiveStatus.ttsStatus === 'PLAYING',
    ttsLiveStatus,
    interimTranscript,
    micPermissionError,
    startRecording,
    stopRecording,
    speakResponse,
    stopSpeaking,
  };
}
