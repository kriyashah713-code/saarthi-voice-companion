# SAARTHI

**One Voice → Everything They Need.**  
**No Touch. Just Talk.**

SAARTHI is a hands-free, voice-first AI companion prototype designed for senior citizens living independently in India. Instead of tapping, typing, scrolling, or navigating complicated menus across multiple apps, seniors speak naturally in **Gujarati, Hindi, English, or mixed language**, and SAARTHI understands, confirms sensitive actions, completes tasks, and responds aloud by voice.

---

## Problem

Everyday smartphone tasks—setting medicine reminders, calling family, reading local news, paying utility bills, planning society meetups, or reaching emergency help—require small touch targets, dense menus, English interfaces, and multi-step forms. For many senior citizens, this creates daily friction and dependency.

## Solution

SAARTHI replaces app navigation with a single, calm voice companion:

**Senior speaks → SAARTHI understands → SAARTHI confirms/performs → SAARTHI speaks back.**

---

## Why Voice-First

- **Zero Learning Curve**: Seniors do not need to memorize buttons or menus; they just talk.
- **Tolerates Natural Speech**: Understands slower speech, pauses, incomplete sentences, Indian accents, and mixed Gujarati/Hindi-English phrasing.
- **Context & Recovery**: Remembers recent conversation turns (e.g., *"Peli dava kale savare yaad karavjo"*) and asks gentle clarifying questions when confidence is low or contacts collide.

---

## Key Features

1. **Smart Reminders**: Voice-created reminders for medicine, doctor visits, meals, walking, bills, and birthdays stored in SQLite.
2. **Family Communication**: Contact lookup by name or relation (*"Mara son ne call karo"*, *"Mara granddaughter ne good morning message moklo"*), disambiguation when multiple contacts match (*Rahul Patel* vs *Rahul Shah*), and mandatory confirmation before dialing or sending.
3. **Multilingual News & Weather**: Summarizes Gujarat, India, sports, weather, business, and entertainment briefs in Gujarati, Hindi, or English and reads them aloud.
4. **Mood-Aware AI Companion**: Detects conversational mood cues (bored, lonely, happy, tired) without medical claims, offering warm stories, jokes, nostalgia, or uplifting conversation.
5. **Voice-Driven Games**: Multi-turn Quiz, Riddles, Memory Challenge, Quick Maths, Word Games, 90s Song Guessing, and Antakshari hosted by an original SAARTHI personality.
6. **Community & Social Planning**: Conversational slot-filling (*"Sunday friends sathe picnic plan karo"* → collects location & friend count) plus connected nearby senior profiles.
7. **Payment Assistance (Prototype)**: Confirms bill amount (*"Tamaro electricity bill ₹1,240 che"*) and opens a secure authentication placeholder without ever requesting, displaying, or storing UPI PINs or bank credentials.
8. **User-Approved Personal Memory**: Stores explicit memories (*"Mara grandson nu birthday 14 March che, yaad rakhjo"*) that can be viewed, edited, or deleted anytime.
9. **Emergency Assistance**: Voice-activated or one-tap emergency workflow with configurable trusted contact, phone number, and trigger phrases (*"Help me"*, *"Mane padi gayu"*).

---

## Architecture

```text
Microphone / Text Fallback
    ↓
Voice Capture (MediaRecorder + Web Speech Interim Preview)
    ↓
Speech-to-Text (GeminiSpeechProvider — gemini-3.5-transcribe)
    ↓
Language & Mood Detection + Structured Intent Extraction (GeminiAIProvider — gemini-4-hydrogen)
    ↓
Voice History + Context Engine (SQLite + Session Context)
    ↓
Modular Intent Router (18+ structured intents)
    ↓
Safety & Confirmation Layer (YES / NO voice or tap confirmation)
    ↓
Feature Modules (Reminders, Contacts, News, Companion, Games, Events, Bills, Memory, Emergency)
    ↓
Text-to-Speech (GeminiTTSProvider — gemini-3.8-flash-lite-tts + Browser SpeechSynthesis Fallback)
    ↓
Senior hears spoken response
```

### Provider Abstractions (`server/providers/interfaces.ts`)
- `AIProvider` → `GeminiAIProvider`
- `SpeechProvider` → `GeminiSpeechProvider`
- `TTSProvider` → `GeminiTTSProvider`
- `NewsProvider` → `CuratedNewsProvider`

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Backend**: Node.js, Express, TypeScript (`tsx` / Node 22 native TS)
- **Database**: SQLite (`node:sqlite` `DatabaseSync` with parameterized queries)
- **AI / Voice**: `@google/genai` (`gemini-4-hydrogen`, `gemini-3.5-transcribe`, `gemini-3.8-flash-lite-tts`)

---

## Multilingual Support

SAARTHI automatically detects and responds in:
- **Gujarati** (including Romanized Gujarati such as *"Kale 8 vagye dava yaad karavjo"*)
- **Hindi** (*"Kal subah 8 baje mujhe medicine yaad dilana"*)
- **English** (*"Remind me to take my medicine tomorrow at 8"*)
- **Mixed Gujlish / Hinglish** (*"Kal 8 baje medicine ka reminder muki do"*)

---

## Safety & Prototype Simulation Notice

This is a **working Round 2 prototype**. To protect users during demonstration:
- **Simulated Integrations**: Phone dialing (`CALL_CONTACT`), SMS/WhatsApp sending (`SEND_MESSAGE`), emergency alert dispatch (`EMERGENCY_HELP`), utility bill settlement (`PAY_BILL`), and curated news feeds (`NewsProvider`) are simulated locally with full SQLite persistence and real AI voice orchestration.
- **No Financial Credentials**: Payment assistance uses a simulated secure authentication confirmation step and never collects or stores UPI PINs or card details.

---

## Local Development

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY in .env
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables
See `.env.example`:
- `GEMINI_API_KEY`: Server-side Gemini API key (never exposed to browser)
- `PORT`: Express server port (default `3000`)
- `SAARTHI_DB_PATH`: SQLite database file path (default `./saarthi.db`)

### Build & Production Start
```bash
npm run build
npm start
```

---

## Demo Commands (Demo Mode)

Expand **Demo Mode (For Evaluation)** at the bottom of the Home screen to trigger these commands through the real Voice Engine:
1. `"Kale savare 8 vagye mane dava yaad karavjo."`
2. `"Mara son ne call karo."` (followed by `"Ha"`)
3. `"Aaje Gujarat na news sambhalavo."`
4. `"Mane bore lage che, game ramadvu che."` (followed by `"Quiz"`, then `"B Gandhinagar"`)
5. `"Sunday friends sathe picnic plan karo."`
6. `"Mane padi gayu."`
