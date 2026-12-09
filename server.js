// ============================================================
//  KALE KUŞATMASI - TikTok Canlı Yayın Etkileşim Sunucusu
//  TikTok LIVE olaylarını yakalar, normalize eder ve oyuna iletir.
// ============================================================
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DEBUG = process.env.DEBUG === '1';

// ---------------- Ayarlar ----------------
const defaultConfig = { username: '', signApiKey: '', autoReconnect: true, game: {} };
function loadConfig() {
  try { return { ...defaultConfig, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) }; }
  catch { return { ...defaultConfig }; }
}
function saveConfig() {
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2)); } catch (e) { console.error('Ayar kaydedilemedi:', e.message); }
}
let config = loadConfig();

// ---------------- Web sunucusu ----------------
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/panel' || /\.(html|js|css)$/i.test(req.path)) {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
  }
  next();
});
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three'), { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'allow', etag: false, lastModified: false }));
app.get('/panel', (req, res) => res.sendFile('panel.html', { root: path.join(__dirname, 'public'), dotfiles: 'allow' }));
app.get('/favicon.ico', (req, res) => res.status(204).end());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// ---------------- Yardımcılar ----------------
const firstUrl = (img) => {
  if (!img) return '';
  if (typeof img === 'string') return img;
  const list = img.urlList || img.url_list || img.urls || img.url || [];
  if (Array.isArray(list)) return list.find((u) => /^https?:/.test(u)) || list[0] || '';
  return typeof list === 'string' ? list : '';
};

function normUser(u = {}, fallback = {}) {
  u = u || {};
  const uniqueId = u.uniqueId || u.displayId || u.specialId || fallback.uniqueId || '';
  const nickname = u.nickname || fallback.nickname || uniqueId || 'İzleyici';
  const rawId = u.userId || u.id || fallback.userId;
  const id = (rawId && String(rawId) !== '0') ? String(rawId) : String(uniqueId || nickname);
  const avatar = u.profilePictureUrl || firstUrl(u.profilePicture) || firstUrl(u.avatarThumb) ||
    firstUrl(u.avatarMedium) || firstUrl(u.avatarLarge) || fallback.avatar || '';
  return { id, uniqueId, nickname: String(nickname).slice(0, 24), avatar };
}

function normGift(d) {
  const g = d.gift || {};
  const gd = d.giftDetails || {};
  const ex = d.extendedGiftInfo || {};
  const name = g.name || gd.giftName || ex.name || d.giftName || `Hediye #${d.giftId}`;
  const diamonds = Number(g.diamondCount || gd.diamondCount || ex.diamond_count || ex.diamondCount || d.diamondCount || 1) || 1;
  const type = Number(g.type ?? gd.giftType ?? ex.type ?? d.giftType ?? 0);
  const image = firstUrl(g.image) || firstUrl(g.icon) || gd.giftImage?.giftPictureUrl || firstUrl(gd.giftImage) ||
    firstUrl(ex.image) || firstUrl(ex.icon) || d.giftPictureUrl || '';
  return { id: String(d.giftId || g.id || name), name, diamonds, type, image };
}

// ---------------- Olay yayını ----------------
const stats = { gifts: 0, diamonds: 0, likes: 0, comments: 0, follows: 0, shares: 0, viewers: 0 };
let statusTimer = null;
function emitStatsSoon() {
  if (statusTimer) return;
  statusTimer = setTimeout(() => {
    statusTimer = null;
    io.emit('status', { ...status, stats });
  }, 350);
}
function emitGame(evt) {
  evt.ts = Date.now();
  io.emit('game-event', evt);
  if (DEBUG) console.log('[olay]', evt.type, evt.user?.nickname || '', evt.gift?.name || '', evt.count || '');
}

// Seri (streak) hediyeleri: her artışı ANINDA işleriz ki oyun gecikmesiz tepki versin.
const streaks = new Map(); // key -> { last, ts }
function handleGiftRaw(d, source = 'tiktok') {
  const user = normUser(d.user, d);
  const gift = normGift(d);
  const repeatCount = Math.max(1, Number(d.repeatCount || d.comboCount || 1));
  const repeatEnd = !!Number(d.repeatEnd) || d.repeatEnd === true;
  const streakable = gift.type === 1;
  let delta = repeatCount;

  if (streakable) {
    const key = `${user.id}|${gift.id}|${d.groupId || ''}`;
    const s = streaks.get(key);
    const last = s ? s.last : 0;
    delta = repeatCount - last;
    if (repeatEnd) streaks.delete(key);
    else streaks.set(key, { last: Math.max(last, repeatCount), ts: Date.now() });
    if (delta <= 0) return; // tekrar eden / bitiş mesajı - zaten işlendi
  }
  delta = Math.min(delta, 500); // güvenlik sınırı

  stats.gifts += delta;
  stats.diamonds += delta * gift.diamonds;
  emitGame({ type: 'gift', source, user, gift, count: delta, total: repeatCount });
  emitStatsSoon();
}
// eski seri kayıtlarını temizle
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of streaks) if (now - v.ts > 60_000) streaks.delete(k);
}, 30_000);

// ---------------- TikTok bağlantısı ----------------
let connection = null;
let status = { state: 'idle', message: 'Bağlı değil', username: '', roomId: null };
let reconnectTimer = null;
let wantConnected = false;
let reconnectDelay = 5000;

function setStatus(state, message, extra = {}) {
  status = { ...status, state, message, ...extra };
  io.emit('status', { ...status, stats });
  console.log(`[durum] ${state}: ${message}`);
}

function scheduleReconnect(reason) {
  if (!wantConnected || !config.autoReconnect) return;
  clearTimeout(reconnectTimer);
  const delay = reconnectDelay;
  reconnectDelay = Math.min(reconnectDelay * 1.5, 60_000);
  setStatus('waiting', `${reason} — ${Math.round(delay / 1000)} sn sonra tekrar denenecek...`);
  reconnectTimer = setTimeout(() => connectTikTok(config.username, true), delay);
}

async function disconnectTikTok() {
  wantConnected = false;
  clearTimeout(reconnectTimer);
  if (connection) {
    const c = connection; connection = null;
    try { c.removeAllListeners(); await c.disconnect(); } catch { /* yoksay */ }
  }
  setStatus('idle', 'Bağlantı kesildi');
}

async function connectTikTok(username, isRetry = false) {
  username = String(username || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?tiktok\.com\/@/, '').split(/[/?]/)[0];
  if (!username) { setStatus('error', 'Kullanıcı adı boş'); return; }
  if (!isRetry) reconnectDelay = 5000;
  clearTimeout(reconnectTimer);
  if (connection) { const c = connection; connection = null; try { c.removeAllListeners(); await c.disconnect(); } catch { } }

  wantConnected = true;
  config.username = username; saveConfig();
  setStatus('connecting', `@${username} yayınına bağlanılıyor...`, { username });

  const opts = { processInitialData: false, enableExtendedGiftInfo: false, fetchRoomInfoOnConnect: true };
  if (config.signApiKey) opts.signApiKey = config.signApiKey;
  const conn = new TikTokLiveConnection(username, opts);
  connection = conn;

  const safe = (fn) => (data) => { try { if (connection === conn) fn(data || {}); } catch (e) { console.error('Olay işleme hatası:', e); } };

  conn.on(WebcastEvent.GIFT, safe((d) => {
    if (DEBUG && !global.__gotGift) { global.__gotGift = true; fs.writeFileSync(path.join(__dirname, 'debug-gift.json'), JSON.stringify(d, (k, v) => (typeof v === 'bigint' ? String(v) : v), 2)); }
    handleGiftRaw(d);
  }));
  conn.on(WebcastEvent.LIKE, safe((d) => {
    const count = Math.max(1, Number(d.likeCount || d.count || 0) || 1);
    const total = Number(d.totalLikeCount || d.total || 0) || 0;
    stats.likes = Math.max(stats.likes + count, total);
    emitGame({ type: 'like', user: normUser(d.user, d), count, total });
    emitStatsSoon();
  }));
  conn.on(WebcastEvent.CHAT, safe((d) => {
    stats.comments++;
    emitGame({ type: 'chat', user: normUser(d.user, d), comment: String(d.comment ?? d.content ?? '').slice(0, 200) });
    emitStatsSoon();
  }));
  conn.on(WebcastEvent.FOLLOW, safe((d) => { stats.follows++; emitGame({ type: 'follow', user: normUser(d.user, d) }); emitStatsSoon(); }));
  conn.on(WebcastEvent.SHARE, safe((d) => { stats.shares++; emitGame({ type: 'share', user: normUser(d.user, d) }); emitStatsSoon(); }));
  conn.on(WebcastEvent.MEMBER, safe((d) => emitGame({ type: 'join', user: normUser(d.user, d) })));
  conn.on(WebcastEvent.ROOM_USER, safe((d) => {
    stats.viewers = Number(d.viewerCount || d.total || d.totalUser || 0);
    io.emit('status', { ...status, stats });
  }));
  conn.on(WebcastEvent.STREAM_END, safe(() => {
    setStatus('ended', 'Yayın sona erdi');
    scheduleReconnect('Yayın bitti');
  }));
  conn.on(ControlEvent.DISCONNECTED, safe(() => {
    if (!wantConnected) return;
    scheduleReconnect('Bağlantı koptu');
  }));
  conn.on(ControlEvent.ERROR, (err) => { console.error('[TikTok hata]', err?.info || err?.message || err); });

  try {
    const state = await conn.connect();
    if (connection !== conn) return;
    reconnectDelay = 5000;
    setStatus('connected', `@${username} yayınına bağlandı!`, { roomId: state?.roomId || null });
    emitGame({ type: 'system', message: 'connected', username });
  } catch (err) {
    if (connection !== conn) return;
    const name = err?.constructor?.name || '';
    let msg = err?.message || String(err);
    if (/offline|not live|UserOffline/i.test(name + msg)) msg = `@${username} şu an canlı yayında değil`;
    else if (/rate.?limit/i.test(name + msg)) msg = 'İmza sunucusu limiti doldu (Euler Stream API anahtarı ekleyebilirsiniz)';
    console.error('[bağlantı hatası]', name, err?.message || err);
    setStatus('error', msg);
    scheduleReconnect(msg);
  }
}

// ---------------- Socket.IO ----------------
io.on('connection', (socket) => {
  socket.emit('status', { ...status, stats });
  socket.emit('config', { username: config.username, hasKey: !!config.signApiKey, autoReconnect: config.autoReconnect, game: config.game });

  socket.on('connect-tiktok', ({ username, signApiKey } = {}) => {
    if (typeof signApiKey === 'string' && signApiKey.trim()) { config.signApiKey = signApiKey.trim(); saveConfig(); }
    connectTikTok(username);
  });
  socket.on('disconnect-tiktok', () => disconnectTikTok());
  socket.on('clear-key', () => { config.signApiKey = ''; saveConfig(); socket.emit('config', { ...config, signApiKey: undefined, hasKey: false }); });

  // Simülasyon: gerçek TikTok verisiyle AYNI yoldan geçer (seri mantığı dahil)
  socket.on('simulate', (s = {}) => {
    try { simulate(s); } catch (e) { console.error('Simülasyon hatası', e); }
  });
  // Oyun kontrol komutları (panel -> oyun)
  socket.on('game-control', (cmd) => io.emit('game-control', cmd));
  socket.on('game-settings', (g) => { config.game = { ...config.game, ...g }; saveConfig(); io.emit('game-settings', config.game); });
  socket.on('game-state', (st) => socket.broadcast.emit('game-state', st));
});

const fakeNames = ['Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Burak', 'Deniz', 'Ece', 'Kaan', 'Selin', 'Emre', 'Melis', 'Arda', 'Nehir', 'Yusuf', 'Duru', 'Mert', 'İrem', 'Ozan', 'Defne'];
function fakeUser(n) {
  const name = n || fakeNames[Math.floor(Math.random() * fakeNames.length)] + Math.floor(Math.random() * 99);
  return { userId: 'sim_' + name, uniqueId: name.toLowerCase(), nickname: name, profilePictureUrl: '' };
}
function simulate(s) {
  const u = fakeUser(s.nickname);
  switch (s.type) {
    case 'gift': {
      const diamonds = Number(s.diamonds || 1);
      const giftType = s.streak === false ? 2 : (diamonds <= 99 ? 1 : 2);
      const count = Math.max(1, Number(s.count || 1));
      const base = { user: u, giftId: String(s.giftId || 's' + diamonds), groupId: String(Date.now() + Math.random()),
        gift: { name: s.name || 'Hediye', diamondCount: diamonds, type: giftType, image: { urlList: s.image ? [s.image] : [] } } };
      if (giftType === 1) {
        // TikTok gibi davran: 1..count arası artan olaylar + bitiş olayı
        let i = 1;
        const step = () => {
          handleGiftRaw({ ...base, repeatCount: i, repeatEnd: 0 }, 'sim');
          if (i < count) { i++; setTimeout(step, 120); }
          else setTimeout(() => handleGiftRaw({ ...base, repeatCount: count, repeatEnd: 1 }, 'sim'), 300);
        };
        step();
      } else {
        handleGiftRaw({ ...base, repeatCount: count, repeatEnd: 1 }, 'sim');
      }
      break;
    }
    case 'like': {
      const cnt = Math.max(1, Number(s.count || 15));
      stats.likes += cnt;
      emitGame({ type: 'like', source: 'sim', user: normUser(u), count: cnt });
      emitStatsSoon();
      break;
    }
    case 'chat': stats.comments++; emitGame({ type: 'chat', source: 'sim', user: normUser(u), comment: String(s.comment || '') }); emitStatsSoon(); break;
    case 'follow': stats.follows++; emitGame({ type: 'follow', source: 'sim', user: normUser(u) }); emitStatsSoon(); break;
    case 'share': stats.shares++; emitGame({ type: 'share', source: 'sim', user: normUser(u) }); emitStatsSoon(); break;
    case 'join': emitGame({ type: 'join', source: 'sim', user: normUser(u) }); break;
  }
}

// HTTP üzerinden simülasyon (test/otomasyon için)
app.post('/api/simulate', (req, res) => { simulate(req.body || {}); res.json({ ok: true }); });
app.get('/api/status', (req, res) => res.json({ ...status, stats }));

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('  ║          KALE KUŞATMASI - TikTok Live            ║');
  console.log('  ╠══════════════════════════════════════════════════╣');
  console.log(`  ║  Oyun ekranı : http://localhost:${PORT}/            ║`);
  console.log(`  ║  Kontrol     : http://localhost:${PORT}/panel       ║`);
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log('');
  if (config.username && config.autoReconnect && process.env.NO_AUTOCONNECT !== '1') {
    console.log(`Son kullanıcıya otomatik bağlanılıyor: @${config.username}`);
    connectTikTok(config.username);
  }
});

process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e?.message || e));
process.on('uncaughtException', (e) => console.error('[uncaughtException]', e?.message || e));
