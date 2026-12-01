import type {
  AppSettings,
  BillItem,
  Contact,
  LanguageCode,
  LanguageVoiceConfigEntry,
  MemoryItem,
  OverviewPayload,
  Reminder,
  TTSSynthesisResponse,
  VoiceActionResult,
} from '../types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { userMessage?: string; error?: string }).userMessage ||
      'Aa service currently available nathi. Thodi vaar pachi fari try kariye.';
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getOverview: (): Promise<OverviewPayload> => requestJson<OverviewPayload>('/api/overview'),

  getTTSConfig: (): Promise<{ voiceConfig: Record<LanguageCode, LanguageVoiceConfigEntry> }> =>
    requestJson<{ voiceConfig: Record<LanguageCode, LanguageVoiceConfigEntry> }>('/api/voice/tts/config'),

  transcribeAudio: (audioBase64: string, mimeType: string): Promise<{ transcript: string }> =>
    requestJson<{ transcript: string }>('/api/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType }),
    }),

  processVoiceUtterance: (sessionId: string, transcript: string): Promise<VoiceActionResult> =>
    requestJson<VoiceActionResult>('/api/voice/process', {
      method: 'POST',
      body: JSON.stringify({ sessionId, transcript }),
    }),

  confirmVoiceAction: (sessionId: string, approved: boolean): Promise<VoiceActionResult> =>
    requestJson<VoiceActionResult>('/api/voice/confirm', {
      method: 'POST',
      body: JSON.stringify({ sessionId, approved }),
    }),

  synthesizeTTS: (
    text: string,
    language: LanguageCode,
    voicePreference?: {
      voice?: string;
      speed?: 'slow' | 'normal';
      preferredProvider?: string;
      simulatePrimaryFailure?: boolean;
    }
  ): Promise<TTSSynthesisResponse> =>
    requestJson<TTSSynthesisResponse>('/api/voice/tts', {
      method: 'POST',
      body: JSON.stringify({ text, language, voicePreference }),
    }),

  resetVoiceSession: (sessionId: string): Promise<{ ok: boolean }> =>
    requestJson<{ ok: boolean }>('/api/voice/reset', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    }),

  toggleReminder: (id: number): Promise<{ reminder: Reminder }> =>
    requestJson<{ reminder: Reminder }>(`/api/reminders/${id}/toggle`, { method: 'POST' }),

  deleteReminder: (id: number): Promise<{ deleted: boolean }> =>
    requestJson<{ deleted: boolean }>(`/api/reminders/${id}`, { method: 'DELETE' }),

  addContact: (input: { name: string; relation: string; phone: string; isTrusted?: boolean; notes?: string }): Promise<{ contact: Contact }> =>
    requestJson<{ contact: Contact }>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateMemory: (id: number, keyLabel: string, valueText: string): Promise<{ memory: MemoryItem }> =>
    requestJson<{ memory: MemoryItem }>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ keyLabel, valueText }),
    }),

  deleteMemory: (id: number): Promise<{ deleted: boolean }> =>
    requestJson<{ deleted: boolean }>(`/api/memories/${id}`, { method: 'DELETE' }),

  authenticateBillPayment: (id: number): Promise<{ bill: BillItem }> =>
    requestJson<{ bill: BillItem }>(`/api/bills/${id}/authenticate`, { method: 'POST' }),

  updateSettings: (partial: Partial<AppSettings>): Promise<{ settings: AppSettings }> =>
    requestJson<{ settings: AppSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(partial),
    }),

  toggleActivity: (id: number, joined: boolean): Promise<{ activity: import('../types').ActivityItem }> =>
    requestJson<{ activity: import('../types').ActivityItem }>(`/api/activities/${id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ joined }),
    }),

  inviteFriendToActivity: (
    id: number,
    friendName: string
  ): Promise<{ activity: import('../types').ActivityItem }> =>
    requestJson<{ activity: import('../types').ActivityItem }>(`/api/activities/${id}/invite`, {
      method: 'POST',
      body: JSON.stringify({ friendName }),
    }),

  getNews: (
    category = 'gujarat'
  ): Promise<{ category: string; articles: import('../types').NewsArticle[]; sourceType: 'live' | 'demo' }> =>
    requestJson<{ category: string; articles: import('../types').NewsArticle[]; sourceType: 'live' | 'demo' }>(
      `/api/news?category=${encodeURIComponent(category)}`
    ),

  summarizeNews: (
    articles: import('../types').NewsArticle[],
    category: string,
    language: LanguageCode
  ): Promise<{ headline: string; spokenSummary: string; ttsText: string }> =>
    requestJson<{ headline: string; spokenSummary: string; ttsText: string }>('/api/news/summarize', {
      method: 'POST',
      body: JSON.stringify({ articles, category, language }),
    }),
};
