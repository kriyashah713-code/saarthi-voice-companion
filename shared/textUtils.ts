import type { LanguageCode } from '../server/types.ts';

/**
 * Safely normalizes any unknown value to a trimmed string.
 * Never throws on undefined/null and never coerces arbitrary objects to "[object Object]".
 */
export function normalizeText(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  return '';
}

/**
 * Safely extracts spoken/display response text from heterogeneous AI or API response shapes:
 * - plain string: "Hello"
 * - { text: "..." }
 * - { response: "..." }
 * - { message: "..." }
 * - { content: "..." }
 * - { reply: "..." }
 * - { spokenResponse: "..." } / { ttsText: "..." } / { spokenSummary: "..." }
 * - null / undefined -> ""
 */
export function extractResponseText(response: unknown): string {
  if (typeof response === 'string') {
    return response.trim();
  }
  if (!response || typeof response !== 'object') {
    return '';
  }

  const obj = response as Record<string, unknown>;
  const candidates = [
    obj.text,
    obj.response,
    obj.message,
    obj.content,
    obj.reply,
    obj.spokenResponse,
    obj.ttsText,
    obj.spokenSummary,
  ];

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return '';
}

/**
 * Extracts text meant specifically for TTS speech synthesis (prefers native-script ttsText when present).
 */
export function extractSpeechText(response: unknown): string {
  if (typeof response === 'string') {
    return response.trim();
  }
  if (!response || typeof response !== 'object') {
    return '';
  }
  const obj = response as Record<string, unknown>;
  const ttsCandidate = normalizeText(obj.ttsText);
  if (ttsCandidate) {
    return ttsCandidate;
  }
  return extractResponseText(obj);
}

/**
 * Extracts text meant for screen display (prefers spokenResponse/spokenSummary when present).
 */
export function extractDisplayText(response: unknown): string {
  if (typeof response === 'string') {
    return response.trim();
  }
  if (!response || typeof response !== 'object') {
    return '';
  }
  const obj = response as Record<string, unknown>;
  const displayCandidate = normalizeText(obj.spokenResponse) || normalizeText(obj.spokenSummary);
  if (displayCandidate) {
    return displayCandidate;
  }
  return extractResponseText(obj);
}

/**
 * Extracts a transcript string safely from an STT result (string or object).
 */
export function extractTranscriptText(sttResult: unknown): string {
  if (typeof sttResult === 'string') {
    return sttResult.trim();
  }
  if (!sttResult || typeof sttResult !== 'object') {
    return '';
  }
  const obj = sttResult as Record<string, unknown>;
  const candidates = [obj.transcript, obj.text, obj.response, obj.message];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

/**
 * Normalizes a language value safely with a valid LanguageCode fallback.
 */
export function normalizeLanguageCode(
  detectedLanguage: unknown,
  fallback: LanguageCode = 'en'
): LanguageCode {
  const raw = typeof detectedLanguage === 'string' ? detectedLanguage.trim().toLowerCase() : '';
  if (raw === 'gu' || raw === 'gu-in' || raw === 'gujarati') return 'gu';
  if (raw === 'gu-en' || raw === 'gu/en') return 'gu-en';
  if (raw === 'hi' || raw === 'hi-in' || raw === 'hindi') return 'hi';
  if (raw === 'hi-en' || raw === 'hi/en') return 'hi-en';
  if (raw === 'en' || raw === 'en-in' || raw === 'en-us' || raw === 'en-gb' || raw === 'english') {
    return 'en';
  }
  return fallback;
}

/**
 * Lightweight fallback language detector used when AI/STT metadata is missing.
 */
export function detectLanguageFromText(
  text: unknown,
  fallback: LanguageCode = 'gu'
): LanguageCode {
  const clean = normalizeText(text);
  if (!clean) return fallback;

  if (/[\u0A80-\u0AFF]/.test(clean)) {
    return /[a-zA-Z]{3,}/.test(clean) ? 'gu-en' : 'gu';
  }
  if (/[\u0900-\u097F]/.test(clean)) {
    return /[a-zA-Z]{3,}/.test(clean) ? 'hi-en' : 'hi';
  }

  const lower = clean.toLowerCase();
  const hasEnglishLoanwords =
    /\b(medicine|reminder|call|message|game|quiz|news|weather|bill|payment|picnic|birthday|help|friends|activities|home|family|back)\b/.test(
      lower
    );
  const hasGujaratiMarkers =
    /\b(vagye|mane|tamne|tamaro|tamari|tamaru|che|chhe|savare|kale|kaal|dava|levani|karavjo|karu|moklo|muki|bharvu|ramvu|ramadvu|ramvi|sambhalavo|batavo|kholo|nathi|shu|padi|gayu|vaat|sathe|jao|par|gujarati|maru|mari|mara|kem|aavjo|pachha|bandh|rokjo|yaad)\b/.test(
      lower
    );
  const hasHindiMarkers =
    /\b(baje|mujhe|subah|dilana|dawa|karo|dijiye|mera|meri|mein|baat|aaj|kal|kya|hai|nahi|yaad|bhajo|bhejo|samachar|kholiye|bataiye|dikhao|sunao|sunaiye|lagao|chahiye|hindi|khabar|khabrein|bachao)\b/.test(
      lower
    );

  if (/\bgujarati\b/.test(lower)) {
    return hasEnglishLoanwords ? 'gu-en' : 'gu';
  }
  if (/\bhindi\b/.test(lower)) {
    return hasEnglishLoanwords ? 'hi-en' : 'hi';
  }

  if (hasGujaratiMarkers && hasHindiMarkers) {
    return /\b(muki|vagye|mane|che|chhe|tamne|kholo|batavo|sambhalavo|ramvu|kaal|kale|jao|vaat|karavjo)\b/.test(lower)
      ? 'gu-en'
      : 'hi-en';
  }
  if (hasGujaratiMarkers) {
    return hasEnglishLoanwords ? 'gu-en' : 'gu';
  }
  if (hasHindiMarkers) {
    return hasEnglishLoanwords ? 'hi-en' : 'hi';
  }
  if (/^[a-zA-Z0-9\s.,?!'"-]+$/.test(clean) && clean.split(/\s+/).length >= 2) {
    return 'en';
  }

  return fallback;
}
