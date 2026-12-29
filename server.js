'use strict';

require('dotenv').config();

const http = require('http');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const { NepaliBrain, DEFAULT_SYSTEM_PROMPT } = require('./lib/nepaliBrain');

const PORT = Number(process.env.PORT || 3000);
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.json({ limit: '1mb' }));

// Serve local Three.js & three-vrm ES modules so the 3D scene works fast & offline
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three')));
app.use('/vendor/three-vrm', express.static(path.join(__dirname, 'node_modules/@pixiv/three-vrm/lib')));
app.use(express.static(path.join(__dirname, 'public')));

// Runtime state
const brain = new NepaliBrain();
let sessionGeminiKey = '';
let tiktokConn = null;
let likeAccumulator = 0;
let lastLikeMilestone = 0;

const state = {
  tiktokStatus: 'offline', // offline | connecting | live | error
  tiktokUsername: process.env.TIKTOK_USERNAME || '',
  tiktokError: '',
  roomId: null,
  viewerCount: 0,
  totalLikes: 0,
  totalReplies: 0,
  totalGifts: 0,
  isGenerating: false,
  autoReply: true,
  settings: {
    avatarName: 'तारा (Tara)',
    aiMode: process.env.GEMINI_API_KEY ? 'auto' : 'demo', // auto | gemini | demo
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    languageMode: 'nepali', // nepali | romanized | bilingual
    ttsEngine: 'edge', // edge | browser
    ttsVoice: process.env.TTS_VOICE || 'ne-NP-HemkalaNeural',
    ttsRate: 1.0,
    ttsPitch: 0,
    systemPrompt: DEFAULT_SYSTEM_PROMPT
  }
};

// Priority queue (max 15 items)
const queue = [];
const MAX_QUEUE = 15;
const recentEvents = [];
const MAX_RECENT = 60;
let queueRunning = false;

function getEffectiveGeminiKey() {
  const raw = (sessionGeminiKey || process.env.GEMINI_API_KEY || '').trim();
  if (/^(none|skip|demo|test|na|n\/a|null|empty|-)$/i.test(raw)) return '';
  return raw;
}

function getPublicState() {
  return {
    ...state,
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasSessionGeminiKey: Boolean(sessionGeminiKey),
    hasGeminiKey: Boolean(getEffectiveGeminiKey()),
    queueLength: queue.length,
    queue: queue.slice(0, 8).map((item) => ({
      id: item.id,
      type: item.type,
      username: item.username,
      text: item.text,
      giftName: item.giftName,
      count: item.count,
      priority: item.priority
    }))
  };
}

function broadcast(type, payload) {
  const message = JSON.stringify({ type, payload, ts: Date.now() });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(message);
    }
  }
}

function broadcastState() {
  broadcast('state', getPublicState());
}

function sanitizeUsername(input) {
  return String(input || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/i, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')
    .slice(0, 60);
}

function recordEvent(ev) {
  recentEvents.unshift(ev);
  if (recentEvents.length > MAX_RECENT) recentEvents.pop();
  broadcast('event', ev);
}

function enqueueEvent(rawEvent) {
  const priorityMap = {
    gift: 3,
    follow: 2,
    share: 2,
    chat: 1,
    like: 0,
    member: 0
  };
  const priority = priorityMap[rawEvent.type] ?? 1;
  const ev = {
    id: crypto.randomUUID(),
    type: rawEvent.type || 'chat',
    username: String(rawEvent.username || 'Viewer').slice(0, 40),
    text: String(rawEvent.text || '').slice(0, 220),
    giftName: rawEvent.giftName ? String(rawEvent.giftName).slice(0, 50) : undefined,
    count: Number(rawEvent.count || 1),
    likeCount: Number(rawEvent.likeCount || 0),
    source: rawEvent.source || 'simulator',
    priority,
    ts: Date.now()
  };

  if (ev.type === 'gift') {
    state.totalGifts += ev.count;
  }

  recordEvent(ev);

  if (!state.autoReply && rawEvent.forceReply !== true) {
    broadcastState();
    return ev;
  }

  // Insert sorted by priority (FIFO within same priority)
  let insertIdx = queue.length;
  for (let i = 0; i < queue.length; i++) {
    if (queue[i].priority < ev.priority) {
      insertIdx = i;
      break;
    }
  }
  queue.splice(insertIdx, 0, ev);
  if (queue.length > MAX_QUEUE) {
    queue.pop();
  }

  broadcastState();
  processQueue();
  return ev;
}

async function processQueue() {
  if (queueRunning || queue.length === 0) return;
  queueRunning = true;

  while (queue.length > 0) {
    const ev = queue.shift();
    state.isGenerating = true;
    broadcastState();

    try {
      const reply = await brain.generateReply(ev, state.settings, getEffectiveGeminiKey());
      state.totalReplies += 1;
      broadcast('reply', {
        id: crypto.randomUUID(),
        event: ev,
        mood: reply.mood,
        text: reply.text,
        source: reply.source,
        model: reply.model,
        warning: reply.warning,
        ts: Date.now()
      });
    } catch (err) {
      broadcast('error', { message: `AI reply error: ${err.message}` });
    } finally {
      state.isGenerating = false;
      broadcastState();
    }

    // Small pacing delay between queued replies so avatar finishes animation smoothly
    await new Promise((r) => setTimeout(r, 450));
  }

  queueRunning = false;
}

async function disconnectTikTok() {
  if (tiktokConn) {
    try {
      await tiktokConn.disconnect();
    } catch (_) {
      // Ignore disconnect cleanup error
    }
    tiktokConn = null;
  }
  state.tiktokStatus = 'offline';
  state.tiktokError = '';
  state.roomId = null;
  state.viewerCount = 0;
  likeAccumulator = 0;
  lastLikeMilestone = 0;
  broadcastState();
}

async function connectTikTok(rawUsername) {
  const username = sanitizeUsername(rawUsername);
  if (!username) {
    throw new Error('Please enter a valid TikTok @username');
  }

  await disconnectTikTok();

  state.tiktokUsername = username;
  state.tiktokStatus = 'connecting';
  state.tiktokError = '';
  broadcastState();

  const conn = new TikTokLiveConnection(username, {
    processInitialData: false,
    enableExtendedGiftInfo: true,
    fetchRoomInfoOnConnect: true
  });
  tiktokConn = conn;

  conn.on(ControlEvent.CONNECTED, (roomState) => {
    if (tiktokConn !== conn) return;
    state.tiktokStatus = 'live';
    state.tiktokError = '';
    state.roomId = roomState?.roomId || null;
    broadcastState();
    broadcast('notice', { message: `Connected to @${username} TikTok LIVE!` });
  });

  conn.on(ControlEvent.DISCONNECTED, () => {
    if (tiktokConn !== conn) return;
    state.tiktokStatus = 'offline';
    state.roomId = null;
    state.viewerCount = 0;
    broadcastState();
    broadcast('notice', { message: `Disconnected from @${username}.` });
  });

  conn.on(ControlEvent.ERROR, (err) => {
    if (tiktokConn !== conn) return;
    state.tiktokError = err?.message || 'TikTok connection error';
    broadcastState();
  });

  conn.on(WebcastEvent.ROOM_USER, (data) => {
    if (typeof data?.viewerCount === 'number') {
      state.viewerCount = data.viewerCount;
      broadcastState();
    }
  });

  conn.on(WebcastEvent.CHAT, (data) => {
    const comment = String(data?.comment || '').trim();
    if (!comment) return;
    const username = data?.user?.nickname || data?.user?.uniqueId || 'Viewer';
    enqueueEvent({ type: 'chat', username, text: comment, source: 'tiktok' });
  });

  conn.on(WebcastEvent.GIFT, (data) => {
    // Wait until streak ends for repeatable streak gifts so we don't spam
    if (data?.giftType === 1 && !data?.repeatEnd) return;
    const username = data?.user?.nickname || data?.user?.uniqueId || 'Viewer';
    const giftName =
      data?.giftDetails?.giftName ||
      data?.extendedGiftInfo?.name ||
      data?.gift?.name ||
      data?.giftName ||
      'Gift';
    const count = Number(data?.repeatCount || 1);
    enqueueEvent({
      type: 'gift',
      username,
      giftName,
      count,
      text: `Sent ${count}x ${giftName}`,
      source: 'tiktok'
    });
  });

  conn.on(WebcastEvent.FOLLOW, (data) => {
    const username = data?.user?.nickname || data?.user?.uniqueId || 'Viewer';
    enqueueEvent({ type: 'follow', username, text: 'Started following!', source: 'tiktok' });
  });

  conn.on(WebcastEvent.SHARE, (data) => {
    const username = data?.user?.nickname || data?.user?.uniqueId || 'Viewer';
    enqueueEvent({ type: 'share', username, text: 'Shared the live!', source: 'tiktok' });
  });

  conn.on(WebcastEvent.LIKE, (data) => {
    const delta = Number(data?.likeCount || 1);
    const total = Number(data?.totalLikeCount || 0);
    likeAccumulator += delta;
    state.totalLikes = total > state.totalLikes ? total : state.totalLikes + delta;
    if (likeAccumulator >= 200 && state.totalLikes - lastLikeMilestone >= 200) {
      likeAccumulator = 0;
      lastLikeMilestone = state.totalLikes;
      enqueueEvent({
        type: 'like',
        username: 'TikTok Crowd',
        likeCount: state.totalLikes,
        text: `${state.totalLikes} likes!`,
        source: 'tiktok'
      });
    } else {
      broadcastState();
    }
  });

  try {
    const roomState = await conn.connect();
    state.tiktokStatus = 'live';
    state.roomId = roomState?.roomId || null;
    broadcastState();
    return roomState;
  } catch (err) {
    if (tiktokConn === conn) {
      tiktokConn = null;
      state.tiktokStatus = 'error';
      state.tiktokError = err?.message || 'Could not connect to TikTok LIVE (user may be offline)';
      broadcastState();
    }
    throw err;
  }
}

// --- API Routes ---

app.get('/api/config', (_req, res) => {
  res.json({
    state: getPublicState(),
    recentEvents: recentEvents.slice(0, 30),
    defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
    voices: [
      { id: 'ne-NP-HemkalaNeural', label: 'Hemkala (Nepali Female · Neural)' },
      { id: 'ne-NP-SagarNeural', label: 'Sagar (Nepali Male · Neural)' },
      { id: 'hi-IN-SwaraNeural', label: 'Swara (Hindi/Devanagari Female · Neural)' }
    ]
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: state.tiktokStatus, uptime: process.uptime() });
});

app.post('/api/settings', (req, res) => {
  const body = req.body || {};
  if (typeof body.autoReply === 'boolean') state.autoReply = body.autoReply;

  if (body.settings && typeof body.settings === 'object') {
    const s = body.settings;
    if (typeof s.avatarName === 'string' && s.avatarName.trim()) {
      state.settings.avatarName = s.avatarName.trim().slice(0, 40);
    }
    if (['auto', 'gemini', 'demo'].includes(s.aiMode)) {
      state.settings.aiMode = s.aiMode;
    }
    if (typeof s.geminiModel === 'string' && s.geminiModel.trim()) {
      state.settings.geminiModel = s.geminiModel.trim().slice(0, 60);
    }
    if (['nepali', 'romanized', 'bilingual'].includes(s.languageMode)) {
      state.settings.languageMode = s.languageMode;
    }
    if (['edge', 'browser'].includes(s.ttsEngine)) {
      state.settings.ttsEngine = s.ttsEngine;
    }
    if (typeof s.ttsVoice === 'string' && s.ttsVoice.trim()) {
      state.settings.ttsVoice = s.ttsVoice.trim().slice(0, 60);
    }
    if (typeof s.ttsRate === 'number' && Number.isFinite(s.ttsRate)) {
      state.settings.ttsRate = Math.min(1.5, Math.max(0.65, s.ttsRate));
    }
    if (typeof s.ttsPitch === 'number' && Number.isFinite(s.ttsPitch)) {
      state.settings.ttsPitch = Math.min(30, Math.max(-30, Math.round(s.ttsPitch)));
    }
    if (typeof s.systemPrompt === 'string' && s.systemPrompt.trim()) {
      state.settings.systemPrompt = s.systemPrompt.trim().slice(0, 2000);
    }
  }

  if (typeof body.geminiApiKey === 'string') {
    sessionGeminiKey = body.geminiApiKey.trim();
  }
  if (body.clearSessionKey === true) {
    sessionGeminiKey = '';
  }
  if (body.resetHistory === true) {
    brain.resetHistory();
  }

  broadcastState();
  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/chat', (req, res) => {
  const { type = 'chat', username = 'Sagar', text = '', giftName = 'Rose', count = 1, likeCount = 500 } = req.body || {};
  if (type === 'chat' && !String(text || '').trim()) {
    return res.status(400).json({ error: 'Message text is required' });
  }
  const ev = enqueueEvent({
    type,
    username,
    text: text || (type === 'gift' ? `Sent ${count}x ${giftName}` : ''),
    giftName,
    count,
    likeCount,
    source: 'simulator',
    forceReply: true
  });
  res.json({ ok: true, event: ev });
});

app.post('/api/queue/clear', (_req, res) => {
  queue.length = 0;
  broadcastState();
  res.json({ ok: true, state: getPublicState() });
});

app.post('/api/tiktok/connect', async (req, res) => {
  try {
    const username = req.body?.username;
    await connectTikTok(username);
    res.json({ ok: true, state: getPublicState() });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err?.message || 'Unable to connect to TikTok LIVE',
      state: getPublicState()
    });
  }
});

app.post('/api/tiktok/disconnect', async (_req, res) => {
  await disconnectTikTok();
  res.json({ ok: true, state: getPublicState() });
});

// Neural Nepali TTS endpoint powered by Microsoft Edge Read Aloud (FREE, zero API key!)
app.post('/api/tts', async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 400);
  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const requestedVoice = String(req.body?.voice || state.settings.ttsVoice || 'ne-NP-HemkalaNeural');
  const voice = /^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/.test(requestedVoice)
    ? requestedVoice
    : 'ne-NP-HemkalaNeural';
  const rateNum = Number(req.body?.rate ?? state.settings.ttsRate ?? 1.0);
  const pitchNum = Number(req.body?.pitch ?? state.settings.ttsPitch ?? 0);

  const ratePercent = Math.round((Math.min(1.5, Math.max(0.65, rateNum)) - 1) * 100);
  const rateStr = `${ratePercent >= 0 ? '+' : ''}${ratePercent}%`;
  const pitchHz = Math.round(Math.min(30, Math.max(-30, pitchNum)));
  const pitchStr = `${pitchHz >= 0 ? '+' : ''}${pitchHz}Hz`;

  let tts;
  let responded = false;
  const timeout = setTimeout(() => {
    if (!responded) {
      responded = true;
      try { tts?.close(); } catch (_) {}
      res.status(504).json({ error: 'TTS synthesis timed out' });
    }
  }, 12000);

  try {
    tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate: rateStr, pitch: pitchStr });

    const chunks = [];
    audioStream.on('data', (chunk) => chunks.push(chunk));
    audioStream.on('end', () => {
      clearTimeout(timeout);
      try { tts.close(); } catch (_) {}
      if (responded) return;
      responded = true;
      const buf = Buffer.concat(chunks);
      if (buf.length === 0) {
        return res.status(502).json({ error: 'Empty TTS audio' });
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    });
    audioStream.on('error', (err) => {
      clearTimeout(timeout);
      try { tts.close(); } catch (_) {}
      if (responded) return;
      responded = true;
      res.status(503).json({ error: err?.message || 'TTS stream error' });
    });
  } catch (err) {
    clearTimeout(timeout);
    try { tts?.close(); } catch (_) {}
    if (!responded) {
      responded = true;
      res.status(503).json({ error: err?.message || 'TTS unavailable' });
    }
  }
});

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'state', payload: getPublicState(), ts: Date.now() }));
  socket.send(JSON.stringify({ type: 'history', payload: recentEvents.slice(0, 25), ts: Date.now() }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n✨ Tara TikTok AI VTuber Studio running at http://localhost:${PORT}`);
  console.log(`   OBS 9:16 Green Screen:  http://localhost:${PORT}/?obs=1&bg=green&frame=9x16`);
  console.log(`   OBS Transparent Overlay: http://localhost:${PORT}/?obs=1&bg=transparent&frame=9x16`);
  console.log(`   AI Mode: ${state.settings.aiMode} (Gemini key configured: ${Boolean(getEffectiveGeminiKey())})\n`);
});
