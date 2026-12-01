import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import * as db from './server/db.ts';
import { GeminiAIProvider, GeminiSpeechProvider } from './server/providers/geminiProvider.ts';
import { CuratedNewsProvider } from './server/providers/newsProvider.ts';
import { ttsManager } from './server/providers/ttsManager.ts';
import { VoiceEngine } from './server/voiceEngine.ts';
import type { LanguageCode, TTSVoicePreference } from './server/types.ts';
import { extractTranscriptText, normalizeLanguageCode, normalizeText } from './shared/textUtils.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const voiceEngine = new VoiceEngine({
  aiProvider: new GeminiAIProvider(),
  speechProvider: new GeminiSpeechProvider(),
  ttsManager,
  newsProvider: new CuratedNewsProvider(),
});

function getLanguageAwareError(language?: LanguageCode): string {
  if (language === 'hi' || language === 'hi-en') {
    return 'मुझे जवाब बोलने में समस्या हुई। एक बार फिर कोशिश करते हैं।';
  }
  if (language === 'en') {
    return 'I had trouble speaking the response. Let me try again.';
  }
  return 'Mane tamaro jawab sambhalavama problem thai. Ek vaar fari try kariye.';
}

const SENIOR_ERROR_MESSAGE = 'Aa service currently available nathi. Thodi vaar pachi fari try kariye.';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/voice/tts/config', (_req, res) => {
    res.json({
      voiceConfig: voiceEngine.getTTSConfig(),
    });
  });

  // Voice Pipeline Endpoints
  app.post('/api/voice/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as { audioBase64?: string; mimeType?: string };
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Missing audio data', userMessage: SENIOR_ERROR_MESSAGE });
        return;
      }
      const safeMime = typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType : 'audio/webm';
      const transcript = extractTranscriptText(await voiceEngine.transcribe(audioBase64, safeMime));
      res.json({ transcript });
    } catch (err) {
      console.error('[SAARTHI STT Error]', err);
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Transcription failed',
        userMessage: 'Mane clear sambhalayu nathi. Please fari ek vaar bolo.',
      });
    }
  });

  app.post('/api/voice/process', async (req, res) => {
    try {
      const body = (req.body || {}) as { sessionId?: unknown; transcript?: unknown; text?: unknown };
      const rawInput = body.transcript !== undefined ? body.transcript : body.text;
      const safeTranscript = normalizeText(rawInput);
      const safeSession = normalizeText(body.sessionId) || 'default-senior';
      const result = await voiceEngine.processUtterance(safeSession, safeTranscript);
      res.json(result);
    } catch (err) {
      console.error('SAARTHI voice pipeline error', {
        endpoint: '/api/voice/process',
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Voice processing failed',
        userMessage: SENIOR_ERROR_MESSAGE,
      });
    }
  });

  app.post('/api/voice/confirm', async (req, res) => {
    try {
      const { sessionId, approved } = (req.body || {}) as { sessionId?: unknown; approved?: boolean };
      const safeSession = normalizeText(sessionId) || 'default-senior';
      const result = await voiceEngine.confirmPendingAction(safeSession, Boolean(approved));
      res.json(result);
    } catch (err) {
      console.error('[SAARTHI Confirm Error]', err);
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Confirmation failed',
        userMessage: SENIOR_ERROR_MESSAGE,
      });
    }
  });

  app.post('/api/voice/tts', async (req, res) => {
    const body = (req.body || {}) as {
      text?: unknown;
      language?: unknown;
      voicePreference?: TTSVoicePreference;
    };
    const safeLang: LanguageCode = normalizeLanguageCode(body.language, 'gu');
    const cleanText = normalizeText(body.text);
    try {
      if (!cleanText) {
        console.error('SAARTHI voice pipeline error: TTS skipped on empty text', {
          detectedLanguage: safeLang,
        });
        res.status(400).json({
          error: 'Text is required',
          userMessage: getLanguageAwareError(safeLang),
        });
        return;
      }
      const audio = await voiceEngine.synthesize(cleanText.slice(0, 1200), safeLang, body.voicePreference);
      res.json(audio);
    } catch (err) {
      console.error('[SAARTHI TTS Error]', err);
      res.status(503).json({
        error: err instanceof Error ? err.message : 'TTS unavailable',
        userMessage: getLanguageAwareError(safeLang),
      });
    }
  });

  app.post('/api/voice/reset', (req, res) => {
    const { sessionId } = (req.body || {}) as { sessionId?: unknown };
    voiceEngine.resetSession(normalizeText(sessionId) || 'default-senior');
    res.json({ ok: true });
  });

  // Data Endpoints (SQLite backed)
  app.get('/api/overview', (_req, res) => {
    res.json({
      reminders: db.listReminders(),
      contacts: db.listContacts(),
      friends: db.listFriends(),
      activities: db.listActivities(),
      memories: db.listMemories(),
      communityProfiles: db.listCommunityProfiles(),
      communityEvents: db.listCommunityEvents(),
      bills: db.listBills(),
      history: db.listVoiceHistory(25),
      settings: db.getSettings(),
    });
  });

  app.get('/api/reminders', (_req, res) => {
    res.json({ reminders: db.listReminders() });
  });

  app.post('/api/reminders/:id/toggle', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid reminder ID' });
      return;
    }
    const updated = db.toggleReminderStatus(id);
    if (!updated) {
      res.status(404).json({ error: 'Reminder not found' });
      return;
    }
    res.json({ reminder: updated });
  });

  app.delete('/api/reminders/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid reminder ID' });
      return;
    }
    res.json({ deleted: db.deleteReminder(id) });
  });

  app.get('/api/contacts', (_req, res) => {
    res.json({ contacts: db.listContacts() });
  });

  app.post('/api/contacts', (req, res) => {
    const { name, relation, phone, isTrusted, notes } = req.body as {
      name?: string;
      relation?: string;
      phone?: string;
      isTrusted?: boolean;
      notes?: string;
    };
    const cleanName = normalizeText(name);
    const cleanRelation = normalizeText(relation);
    const cleanPhone = normalizeText(phone);
    if (!cleanName || !cleanRelation || !cleanPhone) {
      res.status(400).json({ error: 'Name, relation, and phone are required' });
      return;
    }
    const created = db.addContact({
      name: cleanName,
      relation: cleanRelation,
      phone: cleanPhone,
      isTrusted: Boolean(isTrusted),
      notes: normalizeText(notes),
    });
    res.json({ contact: created });
  });

  app.get('/api/memories', (_req, res) => {
    res.json({ memories: db.listMemories() });
  });

  app.patch('/api/memories/:id', (req, res) => {
    const id = Number(req.params.id);
    const { keyLabel, valueText } = (req.body || {}) as { keyLabel?: unknown; valueText?: unknown };
    const cleanKey = normalizeText(keyLabel);
    const cleanVal = normalizeText(valueText);
    if (!Number.isInteger(id) || !cleanKey || !cleanVal) {
      res.status(400).json({ error: 'Valid id, keyLabel, and valueText are required' });
      return;
    }
    const updated = db.updateMemory(id, cleanKey, cleanVal);
    if (!updated) {
      res.status(404).json({ error: 'Memory not found' });
      return;
    }
    res.json({ memory: updated });
  });

  app.delete('/api/memories/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid memory ID' });
      return;
    }
    res.json({ deleted: db.deleteMemory(id) });
  });

  app.get('/api/friends', (_req, res) => {
    res.json({ friends: db.listFriends() });
  });

  app.get('/api/activities', (_req, res) => {
    res.json({ activities: db.listActivities() });
  });

  app.post('/api/activities/:id/toggle', (req, res) => {
    const id = Number(req.params.id);
    const { joined } = (req.body || {}) as { joined?: boolean };
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid activity ID' });
      return;
    }
    const updated = db.setActivityJoined(id, Boolean(joined));
    if (!updated) {
      res.status(404).json({ error: 'Activity not found' });
      return;
    }
    res.json({ activity: updated });
  });

  app.post('/api/activities/:id/invite', (req, res) => {
    const id = Number(req.params.id);
    const { friendName } = (req.body || {}) as { friendName?: unknown };
    const cleanFriend = normalizeText(friendName);
    if (!Number.isInteger(id) || !cleanFriend) {
      res.status(400).json({ error: 'Valid activity ID and friendName are required' });
      return;
    }
    const updated = db.inviteFriendToActivity(id, cleanFriend);
    if (!updated) {
      res.status(404).json({ error: 'Activity not found' });
      return;
    }
    res.json({ activity: updated });
  });

  app.get('/api/community', (_req, res) => {
    res.json({
      profiles: db.listCommunityProfiles(),
      events: db.listCommunityEvents(),
    });
  });

  app.get('/api/bills', (_req, res) => {
    res.json({ bills: db.listBills() });
  });

  app.get('/api/news', async (req, res) => {
    const category = normalizeText(req.query.category) || 'gujarat';
    const { articles, sourceType } = await voiceEngine.getCuratedNewsWithMeta(category);
    res.json({ category, articles, sourceType });
  });

  app.post('/api/news/summarize', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        articles?: unknown;
        category?: unknown;
        language?: unknown;
      };
      const category = normalizeText(body.category) || 'gujarat';
      const language = normalizeLanguageCode(body.language, 'gu');
      const incomingArticles = Array.isArray(body.articles) ? body.articles : [];
      const fallbackMeta =
        incomingArticles.length === 0 ? await voiceEngine.getCuratedNewsWithMeta(category) : null;
      const articles = incomingArticles.length > 0 ? incomingArticles : fallbackMeta!.articles;
      const summary = await voiceEngine.summarizeNewsForClient(articles, category, language);
      res.json(summary);
    } catch (err) {
      console.error('[SAARTHI News Summarize Error]', err);
      res.status(503).json({
        error: err instanceof Error ? err.message : 'News summary failed',
        userMessage: SENIOR_ERROR_MESSAGE,
      });
    }
  });

  app.post('/api/bills/:id/authenticate', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid bill ID' });
      return;
    }
    const paid = db.markBillPaid(id);
    if (!paid) {
      res.status(404).json({ error: 'Bill not found' });
      return;
    }
    res.json({ bill: paid });
  });

  app.get('/api/history', (_req, res) => {
    res.json({ history: db.listVoiceHistory(40) });
  });

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: db.getSettings() });
  });

  app.patch('/api/settings', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const updated = db.updateSettings({
      ...(typeof body.preferredLanguage === 'string'
        ? { preferredLanguage: body.preferredLanguage as 'auto' | 'gu' | 'hi' | 'en' }
        : {}),
      ...(typeof body.voiceSpeed === 'string'
        ? { voiceSpeed: body.voiceSpeed as 'slow' | 'normal' }
        : {}),
      ...(typeof body.trustedContactName === 'string'
        ? { trustedContactName: normalizeText(body.trustedContactName) }
        : {}),
      ...(typeof body.emergencyNumber === 'string'
        ? { emergencyNumber: normalizeText(body.emergencyNumber) }
        : {}),
      ...(typeof body.emergencyPhrase === 'string'
        ? { emergencyPhrase: normalizeText(body.emergencyPhrase) }
        : {}),
      ...(typeof body.confirmBeforeEmergency === 'boolean'
        ? { confirmBeforeEmergency: body.confirmBeforeEmergency }
        : {}),
      ...(typeof body.largeTextMode === 'string'
        ? { largeTextMode: body.largeTextMode as 'large' | 'extra-large' }
        : {}),
      ...(typeof body.highContrast === 'boolean'
        ? { highContrast: body.highContrast }
        : {}),
    });
    res.json({ settings: updated });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAARTHI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAARTHI server:', err);
  process.exit(1);
});
