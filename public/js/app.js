import { AvatarStage } from './avatar.js';
import { VoiceEngine } from './audio.js';

const params = new URLSearchParams(window.location.search);
const isObsInit = params.get('obs') === '1';
const bgParam = params.get('bg');
const frameParam = params.get('frame');

// Elements
const appEl = document.getElementById('app');
const canvas = document.getElementById('avatarCanvas');
const portraitGuide = document.getElementById('portraitGuide');
const statusChip = document.getElementById('tiktokStatusChip');
const metricViewers = document.getElementById('metricViewers');
const metricLikes = document.getElementById('metricLikes');
const metricQueue = document.getElementById('metricQueue');
const avatarTitle = document.getElementById('avatarTitle');

const captionIncoming = document.getElementById('captionIncoming');
const captionText = document.getElementById('captionText');
const captionMood = document.getElementById('captionMood');
const captionSource = document.getElementById('captionSource');
const voiceMeter = document.getElementById('voiceMeter');

const giftBanner = document.getElementById('giftBanner');
const giftBannerIcon = document.getElementById('giftBannerIcon');
const giftBannerText = document.getElementById('giftBannerText');
const eventFeed = document.getElementById('eventFeed');
const replyCountLabel = document.getElementById('replyCountLabel');
const toastMsg = document.getElementById('toastMsg');

const tiktokUsername = document.getElementById('tiktokUsername');
const tiktokConnectBtn = document.getElementById('tiktokConnectBtn');
const tiktokFeedback = document.getElementById('tiktokFeedback');
const autoReplyToggle = document.getElementById('autoReplyToggle');

const aiModeSelect = document.getElementById('aiModeSelect');
const geminiKeyInput = document.getElementById('geminiKeyInput');
const geminiKeyStatus = document.getElementById('geminiKeyStatus');
const geminiModelSelect = document.getElementById('geminiModelSelect');
const languageModeSelect = document.getElementById('languageModeSelect');
const ttsEngineSelect = document.getElementById('ttsEngineSelect');
const ttsVoiceSelect = document.getElementById('ttsVoiceSelect');
const ttsRateRange = document.getElementById('ttsRateRange');
const ttsRateVal = document.getElementById('ttsRateVal');
const ttsPitchRange = document.getElementById('ttsPitchRange');
const ttsPitchVal = document.getElementById('ttsPitchVal');
const systemPromptInput = document.getElementById('systemPromptInput');

// Core instances
const voice = new VoiceEngine();
const stage = new AvatarStage(canvas, voice);

let serverState = null;
let defaultPrompt = '';
let toastTimer = null;
let giftTimer = null;
let feedInitialized = false;

voice.onStateChange = ({ isSpeaking }) => {
  voiceMeter.classList.toggle('speaking', isSpeaking);
};

// Unlock Web Audio on first user interaction
window.addEventListener('pointerdown', () => voice.unlock(), { once: true });

function showToast(msg, ms = 2600) {
  toastMsg.textContent = msg;
  toastMsg.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastMsg.classList.add('hidden'), ms);
}

function showGiftBanner(icon, text) {
  giftBannerIcon.textContent = icon;
  giftBannerText.textContent = text;
  giftBanner.classList.remove('hidden');
  clearTimeout(giftTimer);
  giftTimer = setTimeout(() => giftBanner.classList.add('hidden'), 3600);
}

function setObsMode(enabled) {
  appEl.classList.toggle('obs-mode', enabled);
  if (enabled && stage.bgMode === 'transparent') {
    document.body.classList.add('obs-transparent');
  } else {
    document.body.classList.remove('obs-transparent');
  }
  setTimeout(() => stage.resize(), 40);
}

function applyBg(mode) {
  stage.setBackground(mode);
  document.getElementById('quickBgSelect').value = mode;
  document.body.classList.toggle('obs-transparent', mode === 'transparent' && appEl.classList.contains('obs-mode'));
}

function applyState(next) {
  serverState = next;
  if (!next) return;

  avatarTitle.textContent = next.settings?.avatarName || 'तारा (Tara)';

  statusChip.className = 'status-chip';
  if (next.tiktokStatus === 'live') {
    statusChip.textContent = `LIVE @${next.tiktokUsername}`;
    statusChip.classList.add('live');
    tiktokConnectBtn.textContent = 'Disconnect';
    tiktokConnectBtn.classList.add('is-connected');
    tiktokFeedback.textContent = `Connected to @${next.tiktokUsername} live room (ID: ${next.roomId || 'active'}).`;
  } else if (next.tiktokStatus === 'connecting') {
    statusChip.textContent = 'CONNECTING...';
    statusChip.classList.add('connecting');
    tiktokConnectBtn.textContent = 'Connecting...';
    tiktokConnectBtn.classList.remove('is-connected');
    tiktokFeedback.textContent = `Connecting to @${next.tiktokUsername}...`;
  } else if (next.tiktokStatus === 'error') {
    statusChip.textContent = 'OFFLINE';
    statusChip.classList.add('error');
    tiktokConnectBtn.textContent = 'Connect';
    tiktokConnectBtn.classList.remove('is-connected');
    tiktokFeedback.textContent = next.tiktokError || 'Could not connect. Make sure the user is currently live.';
  } else {
    statusChip.textContent = 'OFFLINE';
    tiktokConnectBtn.textContent = 'Connect';
    tiktokConnectBtn.classList.remove('is-connected');
  }

  metricViewers.textContent = `${next.viewerCount || 0} viewers`;
  metricLikes.textContent = `${next.totalLikes || 0} likes`;
  metricQueue.textContent = `Q: ${next.queueLength || 0}`;
  replyCountLabel.textContent = `${next.totalReplies || 0} replies`;
  autoReplyToggle.checked = Boolean(next.autoReply);

  if (next.tiktokUsername && !tiktokUsername.value) {
    tiktokUsername.value = next.tiktokUsername;
  }

  // Sync settings controls safely (avoid clobbering active typing)
  if (next.settings) {
    aiModeSelect.value = next.settings.aiMode || 'demo';
    geminiModelSelect.value = next.settings.geminiModel || 'gemini-2.5-flash';
    languageModeSelect.value = next.settings.languageMode || 'nepali';
    ttsEngineSelect.value = next.settings.ttsEngine || 'edge';
    ttsVoiceSelect.value = next.settings.ttsVoice || 'ne-NP-HemkalaNeural';
    ttsRateRange.value = String(next.settings.ttsRate ?? 1.0);
    ttsRateVal.textContent = `${Number(next.settings.ttsRate ?? 1.0).toFixed(2)}x`;
    ttsPitchRange.value = String(next.settings.ttsPitch ?? 0);
    ttsPitchVal.textContent = `${next.settings.ttsPitch ?? 0}Hz`;
    if (document.activeElement !== systemPromptInput && !systemPromptInput.value) {
      systemPromptInput.value = next.settings.systemPrompt || defaultPrompt;
    }
  }

  if (next.hasEnvGeminiKey) {
    geminiKeyStatus.textContent = 'Env Key Active';
    geminiKeyStatus.style.color = '#34c27c';
  } else if (next.hasSessionGeminiKey) {
    geminiKeyStatus.textContent = 'Session Key Set';
    geminiKeyStatus.style.color = '#34c27c';
  } else {
    geminiKeyStatus.textContent = 'Demo Mode';
    geminiKeyStatus.style.color = '#eab65c';
  }
}

function appendFeedItem({ kind, user, badge, text }) {
  if (!feedInitialized) {
    eventFeed.innerHTML = '';
    feedInitialized = true;
  }
  const li = document.createElement('li');
  li.className = `feed-item ${kind}`;
  const head = document.createElement('div');
  head.className = 'feed-item-head';
  const userSpan = document.createElement('span');
  userSpan.className = 'feed-user';
  userSpan.textContent = user;
  const badgeSpan = document.createElement('span');
  badgeSpan.textContent = badge;
  head.append(userSpan, badgeSpan);
  const body = document.createElement('div');
  body.className = 'feed-body';
  body.textContent = text;
  li.append(head, body);
  eventFeed.prepend(li);
  while (eventFeed.children.length > 40) {
    eventFeed.lastElementChild.remove();
  }
}

function handleIncomingEvent(ev) {
  if (ev.type === 'gift') {
    const label = `${ev.username} sent ${ev.count > 1 ? ev.count + 'x ' : ''}${ev.giftName || 'Gift'}!`;
    showGiftBanner('🌹', label);
    stage.setMood('excited', 4.5);
    appendFeedItem({ kind: 'gift', user: ev.username, badge: 'GIFT', text: label });
  } else if (ev.type === 'follow') {
    showGiftBanner('★', `${ev.username} started following!`);
    stage.setMood('happy', 3.5);
    stage.spawnBurst(10);
    appendFeedItem({ kind: 'follow', user: ev.username, badge: 'FOLLOW', text: 'Started following!' });
  } else if (ev.type === 'like') {
    appendFeedItem({ kind: 'like', user: ev.username, badge: 'LIKES', text: ev.text });
  } else {
    appendFeedItem({ kind: 'chat', user: ev.username, badge: ev.source === 'tiktok' ? 'TIKTOK' : 'CHAT', text: ev.text });
  }
}

function handleReply(reply) {
  const ev = reply.event || {};
  captionIncoming.textContent = ev.type === 'gift'
    ? `${ev.username} sent ${ev.giftName || 'Gift'}`
    : `${ev.username || 'Viewer'}: ${ev.text || ''}`;
  captionIncoming.classList.remove('hidden');

  captionText.textContent = reply.text;
  captionMood.textContent = `mood: ${reply.mood || 'happy'}`;
  captionSource.textContent = reply.source === 'gemini' ? (reply.model || 'gemini') : 'nepali demo ai';

  stage.setMood(reply.mood || 'happy', 5.0);
  appendFeedItem({
    kind: 'reply',
    user: 'तारा (AI)',
    badge: reply.mood || 'happy',
    text: reply.text
  });

  voice.enqueue(reply.text, serverState?.settings || {});
}

// --- WebSocket Connection ---
function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/ws`);
  ws.onmessage = (msg) => {
    try {
      const data = JSON.parse(msg.data);
      if (data.type === 'state') applyState(data.payload);
      else if (data.type === 'event') handleIncomingEvent(data.payload);
      else if (data.type === 'reply') handleReply(data.payload);
      else if (data.type === 'notice') showToast(data.payload.message);
      else if (data.type === 'error') showToast(data.payload.message, 4000);
      else if (data.type === 'history' && Array.isArray(data.payload)) {
        [...data.payload].reverse().forEach((ev) => {
          appendFeedItem({
            kind: ev.type,
            user: ev.username,
            badge: ev.type.toUpperCase(),
            text: ev.text
          });
        });
      }
    } catch (_) {}
  };
  ws.onclose = () => {
    setTimeout(connectWS, 2500);
  };
}

// --- API Helpers ---
async function apiPost(url, body = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// --- Initial Load ---
async function init() {
  // Populate OBS URLs
  const origin = window.location.origin;
  document.getElementById('obsUrlTransparent').value = `${origin}/?obs=1&bg=transparent&frame=9x16`;
  document.getElementById('obsUrlGreen').value = `${origin}/?obs=1&bg=green&frame=9x16`;
  document.getElementById('obsUrlStudio').value = `${origin}/?obs=1&bg=studio`;

  // Apply URL flags
  if (bgParam && ['studio', 'room', 'green', 'blue', 'transparent'].includes(bgParam)) {
    applyBg(bgParam);
  }
  if (frameParam === '9x16') {
    stage.setFraming('bust');
  }
  if (isObsInit) {
    setObsMode(true);
  }

  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    defaultPrompt = cfg.defaultSystemPrompt || '';
    if (cfg.state) {
      applyState(cfg.state);
      systemPromptInput.value = cfg.state.settings?.systemPrompt || defaultPrompt;
    }
  } catch (err) {
    showToast('Failed to load server config');
  }

  connectWS();
}

// --- UI Event Wiring ---

// Tabs
document.querySelectorAll('.dock-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.dock-tab').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

// Framing buttons
document.querySelectorAll('[data-frame]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-frame]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    stage.setFraming(btn.dataset.frame);
  });
});

// Pose actions
document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    stage.triggerAction(btn.dataset.action, 2.5);
  });
});

// Background selector
document.getElementById('quickBgSelect').addEventListener('change', (e) => {
  applyBg(e.target.value);
});

// 9:16 Guide toggle
document.getElementById('toggleGuideBtn').addEventListener('click', (e) => {
  portraitGuide.classList.toggle('hidden');
  e.currentTarget.classList.toggle('active');
});

// Mute toggle
document.getElementById('muteBtn').addEventListener('click', (e) => {
  voice.unlock();
  const nextMuted = !voice.muted;
  voice.setMuted(nextMuted);
  e.currentTarget.textContent = nextMuted ? 'Muted' : 'Sound On';
  e.currentTarget.classList.toggle('active', nextMuted);
});

// OBS mode toggle
document.getElementById('obsModeBtn').addEventListener('click', () => setObsMode(true));
document.getElementById('obsExitBtn').addEventListener('click', () => setObsMode(false));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && appEl.classList.contains('obs-mode')) {
    setObsMode(false);
  }
});

// TikTok connect / disconnect
tiktokConnectBtn.addEventListener('click', async () => {
  if (serverState?.tiktokStatus === 'live' || serverState?.tiktokStatus === 'connecting') {
    await apiPost('/api/tiktok/disconnect').catch(() => {});
    showToast('Disconnected from TikTok LIVE');
    return;
  }
  const username = tiktokUsername.value.trim();
  if (!username) {
    showToast('Enter a TikTok @username first');
    tiktokUsername.focus();
    return;
  }
  try {
    tiktokConnectBtn.disabled = true;
    await apiPost('/api/tiktok/connect', { username });
    showToast(`Connected to @${username}!`);
  } catch (err) {
    showToast(err.message, 4200);
  } finally {
    tiktokConnectBtn.disabled = false;
  }
});

autoReplyToggle.addEventListener('change', async () => {
  await apiPost('/api/settings', { autoReply: autoReplyToggle.checked }).catch(() => {});
});

// Chat Simulator
document.getElementById('simChatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  voice.unlock();
  const msgEl = document.getElementById('simMessage');
  const text = msgEl.value.trim();
  if (!text) return;
  const username = document.getElementById('simUsername').value.trim() || 'Aarav';
  msgEl.value = '';
  try {
    await apiPost('/api/chat', { type: 'chat', username, text });
  } catch (err) {
    showToast(err.message);
  }
});

document.querySelectorAll('.quick-chip').forEach((chip) => {
  chip.addEventListener('click', async () => {
    voice.unlock();
    const username = document.getElementById('simUsername').value.trim() || 'Sita';
    await apiPost('/api/chat', { type: 'chat', username, text: chip.dataset.msg }).catch(() => {});
  });
});

document.querySelectorAll('[data-sim-gift]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    voice.unlock();
    const username = document.getElementById('simUsername').value.trim() || 'Rohan';
    await apiPost('/api/chat', {
      type: 'gift',
      username,
      giftName: btn.dataset.simGift,
      count: Number(btn.dataset.simCount || 1)
    }).catch(() => {});
  });
});

document.getElementById('simFollowBtn').addEventListener('click', async () => {
  voice.unlock();
  const username = document.getElementById('simUsername').value.trim() || 'Maya';
  await apiPost('/api/chat', { type: 'follow', username }).catch(() => {});
});

document.getElementById('simLikeBtn').addEventListener('click', async () => {
  voice.unlock();
  await apiPost('/api/chat', { type: 'like', username: 'TikTok Crowd', likeCount: 500 }).catch(() => {});
});

document.getElementById('clearQueueBtn').addEventListener('click', async () => {
  await apiPost('/api/queue/clear').catch(() => {});
  showToast('Queue cleared');
});

// Avatar presets & VRM loader
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    stage.applyPreset(btn.dataset.preset);
  });
});

document.getElementById('accessoryToggle').addEventListener('change', (e) => {
  stage.setAccessoriesVisible(e.target.checked);
});

document.querySelectorAll('[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    stage.setMood(btn.dataset.mood, 4.0);
    captionMood.textContent = `mood: ${btn.dataset.mood}`;
  });
});

document.getElementById('useBuiltinBtn').addEventListener('click', () => {
  stage.useBuiltinAvatar();
  document.getElementById('useBuiltinBtn').classList.add('active');
  document.getElementById('vrmStatus').textContent = 'Active model: Built-in Tara 3D host';
});

document.getElementById('vrmFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const vrmStatus = document.getElementById('vrmStatus');
  vrmStatus.textContent = `Loading ${file.name}...`;
  try {
    await stage.loadVRM(file);
    document.getElementById('useBuiltinBtn').classList.remove('active');
    vrmStatus.textContent = `Active model: ${file.name}`;
    showToast(`Loaded VRM avatar: ${file.name}`);
  } catch (err) {
    vrmStatus.textContent = `VRM load failed: ${err.message}`;
    showToast(`Could not load VRM: ${err.message}`, 4000);
  }
});

// AI & Voice Settings
ttsRateRange.addEventListener('input', () => {
  ttsRateVal.textContent = `${Number(ttsRateRange.value).toFixed(2)}x`;
});
ttsPitchRange.addEventListener('input', () => {
  ttsPitchVal.textContent = `${ttsPitchRange.value}Hz`;
});

async function saveCurrentSettings(extra = {}) {
  const res = await apiPost('/api/settings', {
    settings: {
      aiMode: aiModeSelect.value,
      geminiModel: geminiModelSelect.value,
      languageMode: languageModeSelect.value,
      ttsEngine: ttsEngineSelect.value,
      ttsVoice: ttsVoiceSelect.value,
      ttsRate: Number(ttsRateRange.value),
      ttsPitch: Number(ttsPitchRange.value),
      systemPrompt: systemPromptInput.value.trim() || defaultPrompt
    },
    ...extra
  });
  applyState(res.state);
}

document.getElementById('saveKeyBtn').addEventListener('click', async () => {
  const key = geminiKeyInput.value.trim();
  if (!key) return showToast('Paste your Gemini API key first');
  try {
    await saveCurrentSettings({ geminiApiKey: key });
    geminiKeyInput.value = '';
    showToast('Gemini API key set for this session');
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
  try {
    await saveCurrentSettings();
    showToast('Settings saved');
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('resetPromptBtn').addEventListener('click', () => {
  systemPromptInput.value = defaultPrompt;
});

document.getElementById('resetMemoryBtn').addEventListener('click', async () => {
  await apiPost('/api/settings', { resetHistory: true }).catch(() => {});
  showToast('Conversation memory cleared');
});

document.getElementById('testVoiceBtn').addEventListener('click', () => {
  voice.unlock();
  const sample = languageModeSelect.value === 'romanized'
    ? 'Namaste sathi haru! Ma Tara hu, tapai haru ko Nepali AI VTuber sathi!'
    : 'नमस्ते साथीहरू! म तारा हुँ, तपाईंहरूको नेपाली AI VTuber साथी!';
  captionText.textContent = sample;
  stage.setMood('wave', 3.5);
  voice.enqueue(sample, {
    ttsEngine: ttsEngineSelect.value,
    ttsVoice: ttsVoiceSelect.value,
    ttsRate: Number(ttsRateRange.value),
    ttsPitch: Number(ttsPitchRange.value)
  });
});

// Copy OBS URLs
document.querySelectorAll('.copy-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const input = document.getElementById(btn.dataset.copy);
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input.value);
      showToast('Copied OBS URL!');
    } catch (_) {
      input.select();
      document.execCommand('copy');
      showToast('Copied OBS URL!');
    }
  });
});

init();
