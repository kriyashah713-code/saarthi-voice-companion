import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import type {
  ActivityItem,
  AppSettings,
  BillItem,
  CommunityEvent,
  CommunityProfile,
  Contact,
  FriendProfile,
  MemoryItem,
  MoodSignal,
  Reminder,
  VoiceHistoryEntry,
  VoiceIntent,
  LanguageCode,
  AppView,
} from './types.ts';

const dbPath = path.resolve(process.cwd(), process.env.SAARTHI_DB_PATH || 'saarthi.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    date_str TEXT NOT NULL,
    time_str TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'upcoming',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    relation TEXT NOT NULL,
    phone TEXT NOT NULL,
    is_trusted INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key_label TEXT NOT NULL,
    value_text TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    approved_by_user INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    society TEXT NOT NULL,
    interests TEXT NOT NULL,
    availability TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    event_type TEXT NOT NULL,
    date_str TEXT NOT NULL,
    time_str TEXT NOT NULL,
    location TEXT NOT NULL,
    invited_count INTEGER NOT NULL DEFAULT 0,
    attendees_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'planned',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    amount_inr INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS voice_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transcript TEXT NOT NULL,
    language TEXT NOT NULL,
    intent TEXT NOT NULL,
    confidence REAL NOT NULL,
    mood TEXT NOT NULL,
    response_text TEXT NOT NULL,
    action_summary TEXT NOT NULL,
    target_view TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS friends (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    avatar_emoji TEXT NOT NULL,
    language TEXT NOT NULL,
    interests TEXT NOT NULL,
    status_label TEXT NOT NULL,
    phone TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    day_label TEXT NOT NULL,
    time_str TEXT NOT NULL,
    location TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    joined INTEGER NOT NULL DEFAULT 0,
    invited_friends_json TEXT NOT NULL DEFAULT '[]'
  );
`);

function seedInitialData(): void {
  const contactCount = (db.prepare('SELECT COUNT(*) as c FROM contacts').get() as { c: number }).c;
  if (contactCount === 0) {
    const insertContact = db.prepare(
      'INSERT INTO contacts (name, relation, phone, is_trusted, notes) VALUES (?, ?, ?, ?, ?)'
    );
    insertContact.run('Rahul Patel', 'Son', '+91 98250 11223', 1, 'Primary trusted emergency contact');
    insertContact.run('Anjali Patel', 'Daughter', '+91 98250 55667', 1, 'Lives in Surat · Calls every evening');
    insertContact.run('Rahul Shah', 'Nephew', '+91 98250 44556', 0, 'Lives in Vadodara');
    insertContact.run('Priya', 'Granddaughter', '+91 98791 77889', 0, 'College student in Ahmedabad');
    insertContact.run('Dr. Mehta', 'Family Doctor', '+91 79 2640 3311', 1, 'Morning clinic 9:30 AM - 1:00 PM');
    insertContact.run('Meena Ben', 'Neighbor', '+91 98980 22334', 0, 'Flat 302, Shanti Residency');
  }

  const reminderCount = (db.prepare('SELECT COUNT(*) as c FROM reminders').get() as { c: number }).c;
  if (reminderCount === 0) {
    const insertReminder = db.prepare(
      'INSERT INTO reminders (title, type, date_str, time_str, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const now = new Date().toISOString();
    insertReminder.run('Blood pressure medicine', 'medicine', 'Today', '20:30', 'upcoming', 'After dinner with warm water', now);
    insertReminder.run('Morning garden walk', 'walking', 'Tomorrow', '07:00', 'upcoming', 'With Rajesh Uncle at society park', now);
  }

  const memoryCount = (db.prepare('SELECT COUNT(*) as c FROM memories').get() as { c: number }).c;
  if (memoryCount === 0) {
    const insertMemory = db.prepare(
      'INSERT INTO memories (key_label, value_text, category, approved_by_user, created_at) VALUES (?, ?, ?, 1, ?)'
    );
    const now = new Date().toISOString();
    insertMemory.run('Saved morning medicine', 'Amlodipine 5mg after breakfast', 'health', now);
    insertMemory.run('Preferred tea', 'Low sugar masala chai with ginger', 'preference', now);
  }

  const profileCount = (db.prepare('SELECT COUNT(*) as c FROM community_profiles').get() as { c: number }).c;
  if (profileCount === 0) {
    const insertProfile = db.prepare(
      'INSERT INTO community_profiles (name, society, interests, availability) VALUES (?, ?, ?, ?)'
    );
    insertProfile.run('Meena Ben', 'Shanti Residency · Block A', 'Bhajan, Gujarati recipes, evening walk', 'Evenings 5:30 PM');
    insertProfile.run('Rajesh Uncle', 'Shanti Residency · Block B', 'Morning walk, cricket news, 90s Hindi songs', 'Mornings 7:00 AM');
    insertProfile.run('Hasmukh Uncle', 'Green Park Society', 'Chess, Gujarati literature, Sunday picnics', 'Weekends');
    insertProfile.run('Anita Ben', 'Shanti Residency · Block C', 'Gardening, Antakshari, temple visits', 'Afternoons 4:00 PM');
  }

  const eventCount = (db.prepare('SELECT COUNT(*) as c FROM community_events').get() as { c: number }).c;
  if (eventCount === 0) {
    const insertEvent = db.prepare(
      'INSERT INTO community_events (title, event_type, date_str, time_str, location, invited_count, attendees_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertEvent.run(
      'Saturday Evening Antakshari & Tea',
      'antakshari',
      'Saturday',
      '17:30',
      'Shanti Residency Clubhouse',
      6,
      JSON.stringify(['Meena Ben', 'Anita Ben', 'Rajesh Uncle']),
      'planned',
      new Date().toISOString()
    );
  }

  const billCount = (db.prepare('SELECT COUNT(*) as c FROM bills').get() as { c: number }).c;
  if (billCount === 0) {
    const insertBill = db.prepare(
      'INSERT INTO bills (service_type, provider_name, amount_inr, due_date, status, paid_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertBill.run('electricity', 'Torrent Power Ahmedabad', 1240, '2026-12-08', 'pending', null);
    insertBill.run('water', 'AMC Water Supply', 380, '2026-12-12', 'pending', null);
    insertBill.run('mobile', 'Jio Postpaid Family', 499, '2026-12-15', 'pending', null);
  }

  const settingsRow = db.prepare('SELECT value_json FROM settings WHERE key = ?').get('app_settings') as { value_json: string } | undefined;
  if (!settingsRow) {
    const defaultSettings: AppSettings = {
      preferredLanguage: 'auto',
      voiceSpeed: 'normal',
      trustedContactName: 'Rahul Patel',
      emergencyNumber: '+91 98250 11223',
      emergencyPhrase: 'Mane padi gayu / Help me',
      confirmBeforeEmergency: true,
      largeTextMode: 'large',
      highContrast: false,
    };
    db.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?)').run(
      'app_settings',
      JSON.stringify(defaultSettings)
    );
  }

  const friendCount = (db.prepare('SELECT COUNT(*) as c FROM friends').get() as { c: number }).c;
  if (friendCount === 0) {
    const insertFriend = db.prepare(
      'INSERT INTO friends (name, avatar_emoji, language, interests, status_label, phone, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertFriend.run('Asha Ben', '👵', 'Gujarati', 'Morning walk, Bhajans, Gardening', 'Online · Available', '+91 98250 77101', 'Lives in Shanti Residency Block A');
    insertFriend.run('Ramesh Bhai', '👴', 'Hindi & Gujarati', 'Cricket news, 90s songs, Chess', 'Online · Available', '+91 98250 77102', 'Morning walk companion');
    insertFriend.run('Kavita Ben', '👵', 'Gujarati & English', 'Yoga, Cooking, Antakshari', 'Available · Evening', '+91 98250 77103', 'Yoga group organizer');
    insertFriend.run('Mahesh Bhai', '👴', 'Hindi', 'Laughter club, News, Sunday picnics', 'Online · Available', '+91 98250 77104', 'Green Park Society');
  }

  const activityCount = (db.prepare('SELECT COUNT(*) as c FROM activities').get() as { c: number }).c;
  if (activityCount === 0) {
    const insertActivity = db.prepare(
      'INSERT INTO activities (title, category, day_label, time_str, location, description, joined, invited_friends_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertActivity.run('Morning Walk', 'today', 'Today', '9:00 AM', 'Society Garden', 'Gentle 30-minute group walk along shaded garden paths with water breaks.', 0, '["Ramesh Bhai"]');
    insertActivity.run('Yoga Session', 'week', 'Wednesday', '7:00 AM', 'Community Hall', 'Senior-friendly breathing, chair stretches, and gentle joint mobility.', 0, '["Kavita Ben"]');
    insertActivity.run('Community Tea', 'week', 'Friday', '5:00 PM', 'Shanti Residency Lounge', 'Warm masala chai, snacks, and relaxed conversation with neighbors.', 0, '["Asha Ben", "Mahesh Bhai"]');
    insertActivity.run('Picnic Planning', 'week', 'Sunday', '10:00 AM', 'Sabarmati Riverfront', 'Morning outing and picnic planning with trusted senior friends.', 0, '[]');
  }
}

seedInitialData();

export function listReminders(): Reminder[] {
  const rows = db.prepare('SELECT * FROM reminders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    type: String(r.type) as Reminder['type'],
    dateStr: String(r.date_str),
    timeStr: String(r.time_str),
    status: String(r.status) as Reminder['status'],
    notes: String(r.notes),
    createdAt: String(r.created_at),
  }));
}

export function createReminder(input: {
  title: string;
  type: Reminder['type'];
  dateStr: string;
  timeStr: string;
  notes?: string;
}): Reminder {
  const now = new Date().toISOString();
  const res = db
    .prepare('INSERT INTO reminders (title, type, date_str, time_str, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(input.title, input.type, input.dateStr, input.timeStr, 'upcoming', input.notes || '', now);
  return {
    id: Number(res.lastInsertRowid),
    title: input.title,
    type: input.type,
    dateStr: input.dateStr,
    timeStr: input.timeStr,
    status: 'upcoming',
    notes: input.notes || '',
    createdAt: now,
  };
}

export function toggleReminderStatus(id: number): Reminder | null {
  const existing = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const nextStatus = existing.status === 'completed' ? 'upcoming' : 'completed';
  db.prepare('UPDATE reminders SET status = ? WHERE id = ?').run(nextStatus, id);
  return {
    id: Number(existing.id),
    title: String(existing.title),
    type: String(existing.type) as Reminder['type'],
    dateStr: String(existing.date_str),
    timeStr: String(existing.time_str),
    status: nextStatus,
    notes: String(existing.notes),
    createdAt: String(existing.created_at),
  };
}

export function deleteReminder(id: number): boolean {
  const res = db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function listContacts(): Contact[] {
  const rows = db.prepare('SELECT * FROM contacts ORDER BY is_trusted DESC, id ASC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    relation: String(r.relation),
    phone: String(r.phone),
    isTrusted: Boolean(r.is_trusted),
    notes: String(r.notes),
  }));
}

export function addContact(input: { name: string; relation: string; phone: string; isTrusted?: boolean; notes?: string }): Contact {
  const res = db
    .prepare('INSERT INTO contacts (name, relation, phone, is_trusted, notes) VALUES (?, ?, ?, ?, ?)')
    .run(input.name, input.relation, input.phone, input.isTrusted ? 1 : 0, input.notes || '');
  return {
    id: Number(res.lastInsertRowid),
    name: input.name,
    relation: input.relation,
    phone: input.phone,
    isTrusted: Boolean(input.isTrusted),
    notes: input.notes || '',
  };
}

export function listMemories(): MemoryItem[] {
  const rows = db.prepare('SELECT * FROM memories ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    keyLabel: String(r.key_label),
    valueText: String(r.value_text),
    category: String(r.category) as MemoryItem['category'],
    approvedByUser: Boolean(r.approved_by_user),
    createdAt: String(r.created_at),
  }));
}

export function createMemory(input: { keyLabel: string; valueText: string; category: MemoryItem['category'] }): MemoryItem {
  const now = new Date().toISOString();
  const res = db
    .prepare('INSERT INTO memories (key_label, value_text, category, approved_by_user, created_at) VALUES (?, ?, ?, 1, ?)')
    .run(input.keyLabel, input.valueText, input.category, now);
  return {
    id: Number(res.lastInsertRowid),
    keyLabel: input.keyLabel,
    valueText: input.valueText,
    category: input.category,
    approvedByUser: true,
    createdAt: now,
  };
}

export function updateMemory(id: number, keyLabel: string, valueText: string): MemoryItem | null {
  const existing = db.prepare('SELECT * FROM memories WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  db.prepare('UPDATE memories SET key_label = ?, value_text = ? WHERE id = ?').run(keyLabel, valueText, id);
  return {
    id,
    keyLabel,
    valueText,
    category: String(existing.category) as MemoryItem['category'],
    approvedByUser: Boolean(existing.approved_by_user),
    createdAt: String(existing.created_at),
  };
}

export function deleteMemory(id: number): boolean {
  const res = db.prepare('DELETE FROM memories WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function listCommunityProfiles(): CommunityProfile[] {
  const rows = db.prepare('SELECT * FROM community_profiles ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    society: String(r.society),
    interests: String(r.interests),
    availability: String(r.availability),
  }));
}

export function listCommunityEvents(): CommunityEvent[] {
  const rows = db.prepare('SELECT * FROM community_events ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    eventType: String(r.event_type) as CommunityEvent['eventType'],
    dateStr: String(r.date_str),
    timeStr: String(r.time_str),
    location: String(r.location),
    invitedCount: Number(r.invited_count),
    attendees: JSON.parse(String(r.attendees_json || '[]')) as string[],
    status: String(r.status) as CommunityEvent['status'],
    createdAt: String(r.created_at),
  }));
}

export function createCommunityEvent(input: {
  title: string;
  eventType: CommunityEvent['eventType'];
  dateStr: string;
  timeStr: string;
  location: string;
  invitedCount: number;
  attendees: string[];
}): CommunityEvent {
  const now = new Date().toISOString();
  const res = db
    .prepare(
      'INSERT INTO community_events (title, event_type, date_str, time_str, location, invited_count, attendees_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      input.title,
      input.eventType,
      input.dateStr,
      input.timeStr,
      input.location,
      input.invitedCount,
      JSON.stringify(input.attendees),
      'planned',
      now
    );
  return {
    id: Number(res.lastInsertRowid),
    title: input.title,
    eventType: input.eventType,
    dateStr: input.dateStr,
    timeStr: input.timeStr,
    location: input.location,
    invitedCount: input.invitedCount,
    attendees: input.attendees,
    status: 'planned',
    createdAt: now,
  };
}

export function listBills(): BillItem[] {
  const rows = db.prepare('SELECT * FROM bills ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    serviceType: String(r.service_type) as BillItem['serviceType'],
    providerName: String(r.provider_name),
    amountInr: Number(r.amount_inr),
    dueDate: String(r.due_date),
    status: String(r.status) as BillItem['status'],
    paidAt: r.paid_at ? String(r.paid_at) : null,
  }));
}

export function markBillPaid(id: number): BillItem | null {
  const existing = db.prepare('SELECT * FROM bills WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare('UPDATE bills SET status = ?, paid_at = ? WHERE id = ?').run('paid', now, id);
  return {
    id: Number(existing.id),
    serviceType: String(existing.service_type) as BillItem['serviceType'],
    providerName: String(existing.provider_name),
    amountInr: Number(existing.amount_inr),
    dueDate: String(existing.due_date),
    status: 'paid',
    paidAt: now,
  };
}

export function listVoiceHistory(limit = 30): VoiceHistoryEntry[] {
  const rows = db
    .prepare('SELECT * FROM voice_history ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    transcript: String(r.transcript),
    language: String(r.language) as LanguageCode,
    intent: String(r.intent) as VoiceIntent,
    confidence: Number(r.confidence),
    mood: String(r.mood) as MoodSignal,
    responseText: String(r.response_text),
    actionSummary: String(r.action_summary),
    targetView: (r.target_view ? String(r.target_view) : null) as AppView | null,
    createdAt: String(r.created_at),
  }));
}

export function addVoiceHistory(entry: Omit<VoiceHistoryEntry, 'id' | 'createdAt'>): VoiceHistoryEntry {
  const now = new Date().toISOString();
  const res = db
    .prepare(
      'INSERT INTO voice_history (transcript, language, intent, confidence, mood, response_text, action_summary, target_view, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      entry.transcript,
      entry.language,
      entry.intent,
      entry.confidence,
      entry.mood,
      entry.responseText,
      entry.actionSummary,
      entry.targetView,
      now
    );
  return {
    id: Number(res.lastInsertRowid),
    ...entry,
    createdAt: now,
  };
}

export function getSettings(): AppSettings {
  const row = db.prepare('SELECT value_json FROM settings WHERE key = ?').get('app_settings') as { value_json: string } | undefined;
  if (!row) {
    return {
      preferredLanguage: 'auto',
      voiceSpeed: 'normal',
      trustedContactName: 'Rahul Patel',
      emergencyNumber: '+91 98250 11223',
      emergencyPhrase: 'Mane padi gayu / Help me',
      confirmBeforeEmergency: true,
      largeTextMode: 'large',
      highContrast: false,
    };
  }
  return JSON.parse(row.value_json) as AppSettings;
}

export function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next: AppSettings = { ...current, ...partial };
  db.prepare('INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)').run(
    'app_settings',
    JSON.stringify(next)
  );
  return next;
}

export function listFriends(): FriendProfile[] {
  const rows = db.prepare('SELECT * FROM friends ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    avatarEmoji: String(r.avatar_emoji),
    language: String(r.language),
    interests: String(r.interests),
    statusLabel: String(r.status_label),
    phone: String(r.phone),
    notes: String(r.notes),
  }));
}

export function listActivities(): ActivityItem[] {
  const rows = db.prepare('SELECT * FROM activities ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    category: String(r.category) as ActivityItem['category'],
    dayLabel: String(r.day_label),
    timeStr: String(r.time_str),
    location: String(r.location),
    description: String(r.description),
    joined: Boolean(r.joined),
    invitedFriends: JSON.parse(String(r.invited_friends_json || '[]')) as string[],
  }));
}

export function setActivityJoined(id: number, joined: boolean): ActivityItem | null {
  const existing = db.prepare('SELECT * FROM activities WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  db.prepare('UPDATE activities SET joined = ? WHERE id = ?').run(joined ? 1 : 0, id);
  return {
    id: Number(existing.id),
    title: String(existing.title),
    category: String(existing.category) as ActivityItem['category'],
    dayLabel: String(existing.day_label),
    timeStr: String(existing.time_str),
    location: String(existing.location),
    description: String(existing.description),
    joined,
    invitedFriends: JSON.parse(String(existing.invited_friends_json || '[]')) as string[],
  };
}

export function inviteFriendToActivity(activityId: number, friendName: string): ActivityItem | null {
  const existing = db.prepare('SELECT * FROM activities WHERE id = ?').get(activityId) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const currentInvited = JSON.parse(String(existing.invited_friends_json || '[]')) as string[];
  const updatedInvited = currentInvited.includes(friendName)
    ? currentInvited
    : [...currentInvited, friendName];
  db.prepare('UPDATE activities SET invited_friends_json = ? WHERE id = ?').run(
    JSON.stringify(updatedInvited),
    activityId
  );
  return {
    id: Number(existing.id),
    title: String(existing.title),
    category: String(existing.category) as ActivityItem['category'],
    dayLabel: String(existing.day_label),
    timeStr: String(existing.time_str),
    location: String(existing.location),
    description: String(existing.description),
    joined: Boolean(existing.joined),
    invitedFriends: updatedInvited,
  };
}

