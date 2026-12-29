# Tara (तारा) — AI 3D VTuber Studio for TikTok LIVE

A ready-to-run 3D anime-inspired AI VTuber studio that reads **TikTok LIVE** chat, gifts, follows, and likes in real time, replies in natural **Nepali** using **Gemini AI** (with a built-in Offline Nepali Demo Mode), speaks with free **Neural Nepali TTS** (`ne-NP-HemkalaNeural` / `ne-NP-SagarNeural`), and animates lips, expressions, and gestures in sync.

## Features

- **Stylized 3D Anime Host ("Tara / तारा")**: Cel-shaded Three.js avatar with expressive eyes, blinking, cursor gaze tracking, hair spring physics, toggleable studio headset & star hairpin, color presets, gift sparkle bursts, and smooth idle/wave/cheer/dance animations.
- **Custom `.VRM` Model Support**: Upload any VRoid Studio / BOOTH `.vrm` avatar directly from the **Avatar** tab — automatic expression mapping, blinking, lip-sync, and spring physics.
- **Nepali AI Chat Brain**: Powered by the **Gemini API** (`gemini-2.5-flash` / `gemini-2.0-flash`) with Nepali Devanagari, Romanized Nepali, or Bilingual modes, plus an editable Nepali system prompt and zero-key **Offline Demo Mode**.
- **Real-Time Nepali Neural Voice & Lip-Sync**: Uses free Microsoft Edge neural voices (`ne-NP-HemkalaNeural` female, `ne-NP-SagarNeural` male) routed through Web Audio API `AnalyserNode` for live mouth amplitude lip-sync (with automatic browser `speechSynthesis` fallback).
- **TikTok LIVE Connector**: Built on `tiktok-live-connector` v2 to listen to live `chat`, `gift`, `follow`, `share`, and batched `like` milestones using just a TikTok `@username`, backed by a priority queue.
- **OBS / TikTok LIVE Studio Mode**: One-click clean stage URLs for **9:16 Transparent Overlay**, **9:16 Green Screen**, and **16:9 Studio Stage**.

## Quick Start

```bash
cd tiktok-ai-vtuber
npm install
npm start
```

Open `http://localhost:3000` in your browser.

### Optional: Configure Gemini API Key

Copy `.env.example` to `.env` and add your Gemini key (or paste it directly inside the **AI & Voice** tab during your session):

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
TTS_VOICE=ne-NP-HemkalaNeural
PORT=3000
```

## Going Live on TikTok (OBS Studio / TikTok LIVE Studio)

1. Run `npm start` locally on your streaming PC.
2. In the **Go Live** tab, copy the **9:16 Transparent Overlay** URL:
   `http://localhost:3000/?obs=1&bg=transparent&frame=9x16`
   (Or use the **Green Screen** URL if your capture tool prefers Chroma Key.)
3. In **OBS Studio**, set your canvas to **1080×1920**, add a **Browser Source** with that URL, and enable **Control audio via OBS**.
4. Start your TikTok LIVE (via OBS Virtual Camera → TikTok LIVE Studio, or directly if you have TikTok RTMP access).
5. In the **Live** tab, enter your `@username` and click **Connect**. Tara will automatically read viewer comments, celebrate gifts with sparkles, and reply in Nepali!

## File Structure

- `server.js` — Express 5 + WebSocket backend, TikTok LIVE connector, priority queue, and Edge Neural TTS endpoint (`/api/tts`)
- `lib/nepaliBrain.js` — Gemini REST client, mood tag parser, conversation history, and Offline Nepali Demo responder
- `public/index.html` — Studio interface and OBS overlay container
- `public/css/style.css` — Warm broadcast studio styling with `Noto Sans Devanagari`
- `public/js/avatar.js` — Procedural cel-shaded anime 3D host Tara + `@pixiv/three-vrm` loader
- `public/js/audio.js` — Web Audio API playback and real-time amplitude lip-sync
- `public/js/app.js` — WebSocket sync, simulator controls, settings, and OBS mode controller
