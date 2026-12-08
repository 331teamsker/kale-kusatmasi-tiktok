// ============================================================
//  KALE KUŞATMASI - TikTok Canlı Yayın Oyunu
//  İzleyiciler hediye atarak yayıncının kalesini KORUR ya da YIKAR.
// ============================================================
(function () {
'use strict';

// ------------------------------------------------------------
//  Sabitler & ayarlar
// ------------------------------------------------------------
const W = 1080, H = 1920;
const HORIZON = 520;           // ufuk çizgisi / portal
const WALL_Y = 1170;           // sur hattı (dünya koordinatı)
const SIEGE_Y = 1150;          // düşmanların sura dayandığı çizgi
const CASTLE_X = 220, CASTLE_Y = 940, CASTLE_W = 640, CASTLE_H = 560;
const MAX_UNITS_PER_TEAM = 85;
// TikTok LIVE güvenli alanı (1080x1920): üst ~220px ve alt ~660px mobilde TikTok arayüzü/yorumlarla kapanır.
// Kale ve portal tam ortada (FIELD_CX=540), hediyeler iki yan sütunda simetrik yer alır.
const SCR_HORIZON = 445;       // ekran ufuk çizgisi (tam yatay ve simetrik)
const COL_W = 216, COL_LX = 14, COL_RX = W - 14 - 216;
const FIELD_CX = 540;          // savaş alanı TAM ORTA eksen
const WORLD_S = 0.78;          // kale 499x437, ekran x=290..790, y=768..1205
const WORLD_OX = FIELD_CX - 540 * WORLD_S;
const WORLD_OY = 1205 - 1500 * WORLD_S;

const settings = {
  roundSeconds: 180,
  castleHpMul: 1,
  defaultTeam: 'def',      // 'def' | 'atk' | 'balance'
  streamerName: 'YAYINCI',
  sound: true,
  passiveEnemies: true,
  showRightGuide: true,
  tts: true,
  showSafeZone: /safe=1/.test(location.search),
};

const TIERS = [
  { min: 1,    key: 'rose',   icon: '🌹', label: '1',     name: 'Gül',            def: '2 Şövalye',   atk: '3 Goblin' },
  { min: 5,    key: 'heart',  icon: '🫰', label: '5',     name: 'Parmak Kalp',    def: '3 Okçu',      atk: '3 Ork' },
  { min: 30,   key: 'donut',  icon: '🍩', label: '30',    name: 'Donut',          def: 'Can+Kalkan',  atk: 'Dev Trol' },
  { min: 99,   key: 'cap',    icon: '🎩', label: '99',    name: 'Şapka',          def: 'Yıldırım',    atk: 'Meteor' },
  { min: 500,  key: 'gun',    icon: '🔫', label: '500',   name: 'Para Tabancası', def: 'Altın Ejder', atk: 'Kara Ejder' },
  { min: 1000, key: 'galaxy', icon: '🌌', label: '1.000', name: 'Galaksi',        def: 'KUTSAL',      atk: 'KIYAMET' },
];
// Vektörel HD Hediye İkonları (256x256 süper-örneklemeli keskin önbellek)
const tierCanvases = TIERS.map((t) => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(64, 64);
  // Hafif dairesel arka parlama
  const bg = g.createRadialGradient(0, 0, 8, 0, 0, 58);
  const glowCols = {
    rose: 'rgba(255,60,110,0.34)', heart: 'rgba(255,95,160,0.36)', donut: 'rgba(255,140,210,0.34)',
    cap: 'rgba(70,150,255,0.36)', gun: 'rgba(74,222,128,0.32)', galaxy: 'rgba(168,85,247,0.42)',
  };
  bg.addColorStop(0, glowCols[t.key] || 'rgba(255,215,90,0.3)');
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 58, 0, Math.PI * 2); g.fill();

  if (t.key === 'rose') {
    g.strokeStyle = '#22c55e'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 10); g.quadraticCurveTo(-4, 34, 2, 54); g.stroke();
    g.fillStyle = '#4ade80';
    g.beginPath(); g.ellipse(-16, 30, 15, 7.5, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(16, 36, 14, 6.5, 0.5, 0, Math.PI * 2); g.fill();
    const rg = g.createRadialGradient(-8, -18, 4, 0, -10, 36);
    rg.addColorStop(0, '#ff9ebb'); rg.addColorStop(0.5, '#f4184f'); rg.addColorStop(1, '#7f0624');
    g.fillStyle = rg; g.beginPath(); g.arc(0, -10, 33, 0, Math.PI * 2); g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#ffd1df'; g.stroke();
    g.strokeStyle = 'rgba(255,220,232,0.85)'; g.lineWidth = 3.2;
    g.beginPath(); g.arc(-2, -12, 20, 0.15, Math.PI * 1.45); g.stroke();
    g.beginPath(); g.arc(2, -10, 10, 0, Math.PI * 1.6); g.stroke();
  } else if (t.key === 'heart') {
    const hg = g.createLinearGradient(-32, -40, 32, 34);
    hg.addColorStop(0, '#ffa3c8'); hg.addColorStop(0.5, '#ff3b7f'); hg.addColorStop(1, '#b80f4c');
    g.fillStyle = hg; g.shadowColor = '#ff4d8d'; g.shadowBlur = 16;
    g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-54, 8, -46, -42, 0, -14); g.bezierCurveTo(46, -42, 54, 8, 0, 40); g.fill();
    g.shadowBlur = 0; g.strokeStyle = '#ffd6e6'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(-16, -15, 10, 5.5, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe066'; g.beginPath(); g.arc(30, -28, 5, 0, Math.PI * 2); g.arc(-32, -22, 4, 0, Math.PI * 2); g.fill();
  } else if (t.key === 'donut') {
    const dg = g.createRadialGradient(-8, -8, 12, 0, 0, 48);
    dg.addColorStop(0, '#f7cb87'); dg.addColorStop(1, '#b56e28');
    g.fillStyle = dg; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
    const ig = g.createLinearGradient(-40, -40, 40, 40);
    ig.addColorStop(0, '#ff85b8'); ig.addColorStop(0.5, '#ff4d88'); ig.addColorStop(1, '#6ce0ff');
    g.fillStyle = ig; g.beginPath(); g.arc(0, 0, 42, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 42, -2.5, -0.5); g.stroke();
    ['#fff', '#ffe23f', '#6dff9e', '#5ce1e6'].forEach((col, idx) => {
      g.fillStyle = col;
      const a = idx * 1.5 + 0.4;
      g.fillRect(Math.cos(a) * 26 - 4, Math.sin(a) * 26 - 2, 9, 4);
      g.fillRect(Math.cos(a + 0.8) * 30 - 3, Math.sin(a + 0.8) * 30 - 2, 8, 4);
    });
  } else if (t.key === 'cap') {
    const cg1 = g.createLinearGradient(-40, 0, 40, 20);
    cg1.addColorStop(0, '#60a5fa'); cg1.addColorStop(1, '#1d4ed8');
    g.fillStyle = cg1; g.strokeStyle = '#dbeafe'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0, 14, 44, 14, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
    const cg2 = g.createLinearGradient(0, -24, 0, 12);
    cg2.addColorStop(0, '#3b82f6'); cg2.addColorStop(1, '#1e3a8a');
    g.fillStyle = cg2; g.beginPath(); g.arc(0, 8, 28, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.fillRect(-26, 2, 52, 8);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-10, -10, 4, 0, Math.PI * 2); g.fill();
  } else if (t.key === 'gun') {
    g.save(); g.rotate(-0.2);
    const gg = g.createLinearGradient(-40, -20, 32, 16);
    gg.addColorStop(0, '#ff85c0'); gg.addColorStop(1, '#db2777');
    g.fillStyle = gg; g.strokeStyle = '#fce7f3'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-42, -20, 74, 30, 8); g.fill(); g.stroke();
    g.fillStyle = '#be185d'; g.beginPath(); g.roundRect(-24, 6, 22, 34, 6); g.fill(); g.stroke();
    g.fillStyle = '#4ade80'; g.strokeStyle = '#bbf7d0'; g.lineWidth = 2; g.fillRect(14, -30, 30, 18); g.strokeRect(14, -30, 30, 18);
    g.fillStyle = '#fff'; g.font = '900 18px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$$', -6, -4);
    g.restore();
  } else if (t.key === 'galaxy') {
    const gg = g.createRadialGradient(0, 0, 4, 0, 0, 52);
    gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.25, '#c084fc'); gg.addColorStop(0.6, '#2563eb'); gg.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = gg; g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#bae6fd'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(0, 0, 48, 16, -0.45, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(244,114,182,0.85)'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(0, 0, 40, 12, 0.35, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fde047'; g.beginPath(); g.arc(-28, -22, 4.5, 0, Math.PI * 2); g.arc(32, 20, 4, 0, Math.PI * 2); g.arc(24, -26, 3, 0, Math.PI * 2); g.fill();
  }
  return cv;
});
function drawTierIcon(c, i, x, y, size) {
  const cv = tierCanvases[i];
  if (cv) c.drawImage(cv, x, y, size, size);
}
function tierOf(diamonds) {
  let t = 0;
  for (let i = 0; i < TIERS.length; i++) if (diamonds >= TIERS[i].min) t = i;
  return t;
}

const TEAM = {
  def: { name: 'KORUYUCULAR', short: 'KORU', color: '#3fa9ff', color2: '#1a5fd6', glow: 'rgba(63,169,255,', icon: '🛡️' },
  atk: { name: 'YIKICILAR', short: 'YIK', color: '#ff4a5a', color2: '#b3122a', glow: 'rgba(255,74,90,', icon: '💀' },
};

// Birim tanımları
const KINDS = {
  knight:  { team: 'def', hp: 240, dmg: 30, cd: 0.8, speed: 120, range: 38, size: 1.0, castleDmg: 0, value: 1 },
  archer:  { team: 'def', hp: 100, dmg: 24, cd: 1.1, speed: 0,   range: 620, size: 0.95, ranged: true, value: 1 },
  golem:   { team: 'def', hp: 1800, dmg: 95, cd: 1.1, speed: 70, range: 60, size: 1.9, value: 8 },
  gdragon: { team: 'def', hp: 2200, dmg: 80, cd: 0.45, speed: 260, range: 260, size: 1.6, flying: true, life: 32, value: 25 },
  goblin:  { team: 'atk', hp: 70,  dmg: 9,  cd: 0.9, speed: 135, range: 34, size: 0.82, castleDmg: 8, value: 1 },
  orc:     { team: 'atk', hp: 260, dmg: 20, cd: 1.0, speed: 95,  range: 42, size: 1.2, castleDmg: 18, value: 3 },
  troll:   { team: 'atk', hp: 1100, dmg: 55, cd: 1.4, speed: 55, range: 70, size: 2.1, castleDmg: 55, value: 10 },
  ddragon: { team: 'atk', hp: 1600, dmg: 0, cd: 2.0, speed: 220, range: 0, size: 1.6, flying: true, life: 40, castleDmg: 85, value: 25 },
  boss:    { team: 'atk', hp: 5000, dmg: 160, cd: 1.6, speed: 38, range: 95, size: 3.0, castleDmg: 170, value: 60 },
};

// ------------------------------------------------------------
//  Tuval
// ------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let vw = window.innerWidth, vh = window.innerHeight, pixelScale = 1, stageScale = 1, stageX = 0, stageY = 0;
function resize() {
  vw = Math.max(320, window.innerWidth);
  vh = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Küçük pencerede bile keskin 1080p+ çizim kalitesi
  const minScale = vw >= vh ? Math.max(1, 1080 / vh) : Math.max(1, 1080 / vw);
  pixelScale = Math.min(2.5, Math.max(dpr, minScale));
  canvas.width = Math.round(vw * pixelScale);
  canvas.height = Math.round(vh * pixelScale);
  stageScale = Math.min(vw / W, vh / H);
  stageX = (vw - W * stageScale) / 2;
  stageY = (vh - H * stageScale) / 2;
}
window.addEventListener('resize', resize);
resize();

// ------------------------------------------------------------
//  Yardımcılar
// ------------------------------------------------------------
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const depthScale = (y) => clamp(0.60 + 0.52 * (y - HORIZON) / (WALL_Y - HORIZON), 0.58, 1.18);
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hashColor(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) | 0; return `hsl(${Math.abs(h) % 360},65%,50%)`; }
function fmt(n) { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(1) + 'B' : String(n); }
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function fitText(c, text, maxW) {
  if (c.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const FONT_B = '"Segoe UI Black", "Arial Black", "Segoe UI", Arial, sans-serif';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

// Avatar önbelleği
const avatarCache = new Map();
function getAvatar(url) {
  if (!url) return null;
  let a = avatarCache.get(url);
  if (!a) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    a = { img, ok: false };
    img.onload = () => { a.ok = true; };
    img.onerror = () => { a.ok = false; a.failed = true; };
    img.src = url;
    avatarCache.set(url, a);
    if (avatarCache.size > 400) avatarCache.delete(avatarCache.keys().next().value);
  }
  return a.ok ? a.img : null;
}
function drawAvatar(c, user, x, y, r, ring) {
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath();
  const img = user && getAvatar(user.avatar);
  if (img) {
    c.save(); c.clip(); c.drawImage(img, x - r, y - r, r * 2, r * 2); c.restore();
  } else {
    c.fillStyle = hashColor(user ? user.nickname : '?'); c.fill();
    c.fillStyle = '#fff'; c.font = `900 ${Math.round(r * 1.1)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(((user && user.nickname) || '?').charAt(0).toUpperCase(), x, y + r * 0.05);
  }
  if (ring) { c.lineWidth = Math.max(2, r * 0.16); c.strokeStyle = ring; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); }
  c.restore();
}

// ------------------------------------------------------------
//  Oyun durumu
// ------------------------------------------------------------
const G = {
  phase: 'intro', phaseT: 0, time: 0,
  level: 1, round: 1, timeLeft: 180,
  castle: { hp: 2500, max: 2500, shieldT: 0, holyT: 0, flash: 0, lastHit: 0 },
  units: [], projectiles: [], particles: [], floaters: [], bolts: [], rings: [],
  spawnQueue: [], effectQueue: [], effectCd: 0, pending: [],
  toasts: [], splashes: [], hearts: [],
  teams: new Map(),               // userId -> 'def' | 'atk'
  users: new Map(),               // userId -> user
  roundScore: { def: new Map(), atk: new Map() },
  sessionScore: new Map(),
  power: { def: 0, atk: 0 },
  members: { def: 0, atk: 0 },
  likeAcc: { def: 0, atk: 0 },
  goalAcc: { def: 0, atk: 0 },
  combo: { count: 0, timer: 0, maxT: 8 },
  totalLikes: 0,
  wins: { def: 0, atk: 0 },
  shake: 0, flash: null, paused: false,
  passiveT: 3, waveT: 14, towerT: [0.5, 1.1],
  lastWinner: null, mvp: null, lastChamp: null, lastAlarm: 0,
  clickMarkers: [],
  stats: { gifts: 0, spawned: 0, events: 0, clicks: 0 },
  connected: false,
};
window.GAME = G;

function castleMax() { return Math.round(2500 * settings.castleHpMul * (1 + 0.22 * (G.level - 1))); }

function startRound(keepLevel) {
  G.units.length = 0; G.projectiles.length = 0; G.bolts.length = 0;
  G.spawnQueue.length = 0; G.effectQueue.length = 0;
  G.castle.max = castleMax(); G.castle.hp = G.castle.max;
  G.castle.shieldT = 0; G.castle.holyT = 0;
  G.roundScore = { def: new Map(), atk: new Map() };
  G.power = { def: 0, atk: 0 };
  G.timeLeft = settings.roundSeconds;
  G.phase = 'intro'; G.phaseT = 0;
  G.passiveT = 4; G.waveT = 16;
  G.goalAcc = { def: 0, atk: 0 };
  G.mvp = null;
}

function beginBattle() {
  G.phase = 'battle'; G.phaseT = 0;
  SFX.horn();
  const p = G.pending.splice(0);
  for (const fn of p) fn();
}

function endRound(winner) {
  if (G.phase !== 'battle') return;
  G.phase = 'end'; G.phaseT = 0; G.lastWinner = winner;
  G.wins[winner]++;
  // MVP: kazanan takımın en çok puan yapanı
  let best = null;
  for (const [id, pts] of G.roundScore[winner]) if (!best || pts > best.pts) best = { id, pts };
  G.mvp = best ? { user: G.users.get(best.id), pts: best.pts, team: winner } : null;
  if (G.mvp) G.lastChamp = G.mvp;
  if (winner === 'def') { SFX.win(); G.level++; }
  else { SFX.lose(); G.shake = 30; for (let i = 0; i < 40; i++) spawnDebris(rand(260, 820), rand(1000, 1400)); }
}

// ------------------------------------------------------------
//  Takım & puan
// ------------------------------------------------------------
function teamOf(user) {
  let t = G.teams.get(user.id);
  if (!t) {
    if (settings.defaultTeam === 'balance') t = G.members.def <= G.members.atk ? 'def' : 'atk';
    else t = settings.defaultTeam === 'atk' ? 'atk' : 'def';
    setTeam(user, t, true);
  }
  return t;
}
function setTeam(user, t, silent) {
  const prev = G.teams.get(user.id);
  if (prev === t) return;
  if (prev) G.members[prev]--;
  G.teams.set(user.id, t); G.members[t]++;
  G.users.set(user.id, user);
  if (!silent) {
    addToast(user, t, `${TEAM[t].name} takımına katıldı ${TEAM[t].icon}`, null, 2.6);
    SFX.join();
  }
}
function addScore(user, team, pts) {
  G.users.set(user.id, user);
  const m = G.roundScore[team];
  m.set(user.id, (m.get(user.id) || 0) + pts);
  G.sessionScore.set(user.id, (G.sessionScore.get(user.id) || 0) + pts);
  G.power[team] += pts;
}

// ------------------------------------------------------------
//  Birimler
// ------------------------------------------------------------
let uidSeq = 1;
function createUnit(kind, owner, opts = {}) {
  const k = KINDS[kind];
  const lvlMul = k.team === 'atk' && !owner ? 1 + 0.12 * (G.level - 1) : 1;
  const u = {
    id: uidSeq++, kind, team: k.team, owner: owner || null,
    hp: k.hp * lvlMul, maxHp: k.hp * lvlMul, dmg: k.dmg * lvlMul, cd: rand(0, k.cd), speed: k.speed * rand(0.9, 1.1),
    x: 0, y: 0, vx: 0, vy: 0, face: 1, walk: rand(0, 6), atkAnim: 0, hitFlash: 0, spawnT: 0,
    state: 'move', target: null, life: k.life || 0, alt: 0, wobble: rand(0, 6), drop: 0, dead: false,
    tx: rand(340, 740),
  };
  if (u.team === 'atk') {
    if (k.flying) { u.x = Math.random() < 0.5 ? -120 : W + 120; u.y = rand(620, 760); u.alt = 0; }
    else { const a = rand(-1, 1); u.x = 540 + a * 260 + rand(-40, 40); u.y = HORIZON + rand(0, 30); }
    u.face = u.x < 540 ? 1 : -1;
  } else {
    if (kind === 'archer') { u.x = opts.x ?? rand(330, 750); u.y = WALL_Y + rand(-4, 6); u.drop = 0; }
    else if (k.flying) { u.x = 540; u.y = 1100; u.alt = 0; }
    else { u.x = rand(320, 760); u.y = WALL_Y - 10; u.drop = 1; }
  }
  if (opts.x != null && kind !== 'archer') u.x = opts.x;
  if (opts.y != null) u.y = opts.y;
  G.units.push(u);
  G.stats.spawned++;
  // giriş efekti
  const col = u.team === 'def' ? '#7cc8ff' : '#c27bff';
  for (let i = 0; i < 12; i++) addParticle({ x: u.x, y: u.y - 20, vx: rand(-120, 120), vy: rand(-180, -20), life: rand(0.4, 0.8), size: rand(4, 9), color: col, add: true, grav: 200 });
  if (u.team === 'def') SFX.spawn(); else SFX.enemySpawn();
  return u;
}

function teamCount(team) { let n = 0; for (const u of G.units) if (u.team === team && !u.dead) n++; return n; }

function queueSpawn(kind, owner, count, opts) {
  for (let i = 0; i < count; i++) G.spawnQueue.push({ kind, owner, opts });
}

function processSpawnQueue(dt) {
  G.spawnTimer = (G.spawnTimer || 0) - dt;
  if (G.spawnTimer > 0 || !G.spawnQueue.length) return;
  G.spawnTimer = G.spawnQueue.length > 40 ? 0.03 : 0.08;
  const batch = G.spawnQueue.length > 60 ? 4 : 2;
  for (let i = 0; i < batch && G.spawnQueue.length; i++) {
    const s = G.spawnQueue.shift();
    const k = KINDS[s.kind];
    if (teamCount(k.team) >= MAX_UNITS_PER_TEAM && !k.flying && s.kind !== 'boss') {
      // Kapasite dolu: gücü doğrudan uygula
      if (k.team === 'def') { healCastle(G.castle.max * 0.004 * k.value, false); buffTeam('def', k.value); }
      else { damageCastle(k.castleDmg * 1.5, 540 + rand(-200, 200), 1200 + rand(0, 150)); buffTeam('atk', k.value); }
      continue;
    }
    createUnit(s.kind, s.owner, s.opts);
  }
}
function buffTeam(team, v) {
  const list = G.units.filter((u) => u.team === team && !u.dead);
  if (!list.length) return;
  const u = list[randi(0, list.length - 1)];
  u.hp = Math.min(u.maxHp * 1.5, u.hp + u.maxHp * 0.2 * v); u.dmg *= 1.02;
  addFloater(u.x, u.y - 60, 'GÜÇ+', team === 'def' ? '#8fd3ff' : '#ff8f9a', 22);
}

// ------------------------------------------------------------
//  Kale hasar / iyileştirme
// ------------------------------------------------------------
function damageCastle(amount, x, y) {
  if (G.phase !== 'battle') return;
  const c = G.castle;
  if (c.holyT > 0 || c.shieldT > 0) {
    G.rings.push({ x: x ?? 540, y: y ?? 1200, r: 10, max: 120, life: 0.4, maxLife: 0.4, color: c.holyT > 0 ? '#ffd86b' : '#7cd4ff', w: 6 });
    return;
  }
  c.hp -= amount; c.flash = 1; c.lastHit = G.time;
  addFloater(x ?? rand(380, 700), (y ?? 1180) - 30, '-' + Math.round(amount), '#ff5a5a', 26 + Math.min(30, amount / 8));
  for (let i = 0; i < 5; i++) spawnDebris(x ?? rand(330, 750), y ?? rand(1150, 1350));
  SFX.castleHit();
  if (c.hp <= 0) { c.hp = 0; endRound('atk'); }
}
function healCastle(amount, fx = true) {
  const c = G.castle;
  const before = c.hp;
  c.hp = Math.min(c.max, c.hp + amount);
  const got = c.hp - before;
  if (fx && got > 0) {
    addFloater(540, 1060, '+' + Math.round(got), '#6dff9e', 40);
    for (let i = 0; i < 40; i++) addParticle({ x: rand(260, 820), y: rand(1100, 1480), vx: rand(-20, 20), vy: rand(-160, -60), life: rand(0.8, 1.6), size: rand(4, 10), color: '#7dffb0', add: true, shape: 'plus' });
  }
}

// ------------------------------------------------------------
//  Parçacıklar & efektler
// ------------------------------------------------------------
function addParticle(p) {
  if (G.particles.length > 1600) return;
  p.max = p.life; p.drag = p.drag ?? 1; p.grav = p.grav ?? 0; p.rot = p.rot ?? rand(0, 6); p.vr = p.vr ?? rand(-4, 4);
  G.particles.push(p);
}
function addFloater(x, y, text, color, size = 28) {
  if (G.floaters.length > 80) G.floaters.shift();
  G.floaters.push({ x, y, text, color, size, life: 1.3, max: 1.3 });
}
function spawnDebris(x, y) {
  addParticle({ x, y, vx: rand(-260, 260), vy: rand(-420, -120), life: rand(0.6, 1.2), size: rand(5, 12), color: ['#8b8f9c', '#6d717d', '#a9adb8'][randi(0, 2)], grav: 900, shape: 'rock' });
}
function explosion(x, y, scale = 1, color = '#ffb347') {
  G.rings.push({ x, y, r: 10, max: 160 * scale, life: 0.5, maxLife: 0.5, color: '#fff3c4', w: 10 * scale });
  for (let i = 0; i < 28 * scale; i++) {
    const a = rand(0, Math.PI * 2), s = rand(80, 520) * scale;
    addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: rand(0.35, 0.9), size: rand(8, 22) * scale, color: [color, '#ffe066', '#ff6b35'][randi(0, 2)], add: true, drag: 0.9 });
  }
  for (let i = 0; i < 10 * scale; i++) addParticle({ x: x + rand(-30, 30), y: y + rand(-20, 10), vx: rand(-60, 60), vy: rand(-120, -30), life: rand(1, 2), size: rand(18, 40) * scale, color: 'rgba(60,55,65,0.55)', shape: 'smoke' });
  G.shake = Math.max(G.shake, 10 * scale);
  SFX.explosion();
}

// ------------------------------------------------------------
//  Hediye etkileri
// ------------------------------------------------------------
function applyGift(team, tier, count, user, gift) {
  const owner = user;
  const run = () => {
    if (team === 'def') {
      switch (tier) {
        case 0: queueSpawn('knight', owner, 2 * count); break;
        case 1: queueSpawn('archer', owner, 3 * count); break;
        case 2:
          healCastle(G.castle.max * 0.08 * count);
          G.castle.shieldT = Math.min(60, Math.max(G.castle.shieldT, 0) + 8 * count);
          SFX.heal(); SFX.shield();
          break;
        case 3: for (let i = 0; i < count; i++) G.effectQueue.push({ type: 'lightning', owner }); break;
        case 4: queueSpawn('gdragon', owner, count); SFX.roar(); break;
        case 5: for (let i = 0; i < count; i++) G.effectQueue.push({ type: 'holy', owner }); break;
      }
    } else {
      switch (tier) {
        case 0: queueSpawn('goblin', owner, 3 * count); break;
        case 1: queueSpawn('orc', owner, 3 * count); break;
        case 2: queueSpawn('troll', owner, count); SFX.roar(); break;
        case 3: for (let i = 0; i < count; i++) G.effectQueue.push({ type: 'meteor', owner }); break;
        case 4: queueSpawn('ddragon', owner, count); SFX.roar(); break;
        case 5: for (let i = 0; i < count; i++) G.effectQueue.push({ type: 'doom', owner }); break;
      }
    }
  };
  if (G.phase === 'end') G.pending.push(run); else run();
}

function processEffects(dt) {
  G.effectCd -= dt;
  if (G.effectCd > 0 || !G.effectQueue.length || G.phase !== 'battle') return;
  const e = G.effectQueue.shift();
  if (e.type === 'lightning') { startLightning(e.owner); G.effectCd = 1.6; }
  else if (e.type === 'meteor') { startMeteors(e.owner, 8, 0.15); G.effectCd = 1.8; }
  else if (e.type === 'holy') { startHoly(e.owner); G.effectCd = 2.5; }
  else if (e.type === 'doom') { startDoom(e.owner); G.effectCd = 3; }
}

const timers = [];
function after(sec, fn) { timers.push({ t: sec, fn }); }
function updateTimers(dt) {
  for (let i = timers.length - 1; i >= 0; i--) {
    timers[i].t -= dt;
    if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { console.error(e); } }
  }
}

function startLightning(owner) {
  G.flash = { color: '#cfe8ff', a: 0.6 };
  for (let i = 0; i < 14; i++) {
    after(i * 0.13, () => {
      const enemies = G.units.filter((u) => u.team === 'atk' && !u.dead);
      let tx, ty, target = null;
      if (enemies.length) {
        enemies.sort((a, b) => b.hp - a.hp);
        target = enemies[Math.min(enemies.length - 1, randi(0, Math.min(3, enemies.length - 1)))];
        tx = target.x; ty = target.y - target.alt;
      } else { tx = rand(150, 930); ty = rand(600, 1100); }
      G.bolts.push(makeBolt(tx + rand(-40, 40), -20, tx, ty));
      G.flash = { color: '#dff0ff', a: 0.35 };
      G.shake = Math.max(G.shake, 8);
      SFX.thunder();
      for (const u of G.units) if (u.team === 'atk' && !u.dead && dist2(u, { x: tx, y: ty + u.alt }) < 120 * 120) hurt(u, 420, null);
      for (let k = 0; k < 18; k++) addParticle({ x: tx, y: ty, vx: rand(-300, 300), vy: rand(-300, 100), life: rand(0.2, 0.5), size: rand(3, 7), color: '#bfe3ff', add: true });
      G.rings.push({ x: tx, y: ty, r: 5, max: 110, life: 0.35, maxLife: 0.35, color: '#a8d8ff', w: 5 });
    });
  }
}
function makeBolt(x1, y1, x2, y2) {
  const pts = [{ x: x1, y: y1 }];
  const n = 14;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pts.push({ x: lerp(x1, x2, t) + rand(-45, 45) * (1 - t * 0.5), y: lerp(y1, y2, t) });
  }
  pts.push({ x: x2, y: y2 });
  const branches = [];
  for (let b = 0; b < 3; b++) {
    const s = pts[randi(3, n - 3)];
    const br = [{ x: s.x, y: s.y }];
    let bx = s.x, by = s.y;
    for (let j = 0; j < 4; j++) { bx += rand(-60, 60); by += rand(30, 70); br.push({ x: bx, y: by }); }
    branches.push(br);
  }
  return { pts, branches, life: 0.35, max: 0.35 };
}

function startMeteors(owner, n, spacing) {
  G.flash = { color: '#ff7a3c', a: 0.3 };
  const per = G.castle.max * 0.15 / n;
  for (let i = 0; i < n; i++) {
    after(i * spacing, () => {
      const tx = rand(300, 780), ty = rand(1120, 1380);
      G.projectiles.push({ kind: 'meteor', sx: tx + rand(250, 500), sy: -150, tx, ty, t: 0, dur: rand(0.75, 0.95), dmg: per, size: rand(26, 40) });
    });
  }
}

function startHoly(owner) {
  SFX.holy();
  G.flash = { color: '#fff4c2', a: 0.8 };
  addSplash('✨ KUTSAL KALKAN ✨', owner, '#ffd86b', 'Kale tamamen onarıldı + 20 sn ölümsüzlük!');
  G.castle.holyT = Math.max(G.castle.holyT, 20);
  healCastle(G.castle.max, true);
  for (let i = 0; i < 4; i++) after(0.3 + i * 0.25, () => createUnit('golem', owner, { x: 360 + i * 120 }));
  after(0.4, () => startLightning(owner));
  G.rings.push({ x: 540, y: 1250, r: 20, max: 700, life: 1.0, maxLife: 1.0, color: '#ffe9a3', w: 18 });
}

function startDoom(owner) {
  SFX.doom();
  G.flash = { color: '#3a0010', a: 0.75 };
  if (G.castle.shieldT > 0 && G.castle.holyT <= 0) G.castle.shieldT = 0; // Normal kalkanı kırar, Kutsal Kalkan korur
  addSplash('☠ KIYAMET ☠', owner, '#ff3355', 'İblis Lordu uyandı! Kale -%30');
  after(0.6, () => createUnit('boss', owner, { x: 540 }));
  after(0.8, () => startMeteors(owner, 12, 0.12));
  after(1.2, () => damageCastle(G.castle.max * 0.12, 540, 1150));
}

// ------------------------------------------------------------
//  Savaş mantığı
// ------------------------------------------------------------
function hurt(u, dmg, src) {
  if (u.dead) return;
  u.hp -= dmg; u.hitFlash = 1;
  if (src && src.owner) u.lastHitBy = src.owner;
  if (dmg >= 25) addFloater(u.x + rand(-10, 10), u.y - u.alt - 70 * KINDS[u.kind].size * depthScale(u.y), Math.round(dmg), '#fff', 18 + Math.min(16, dmg / 30));
  for (let i = 0; i < 4; i++) addParticle({ x: u.x, y: u.y - u.alt - 30 * KINDS[u.kind].size, vx: rand(-150, 150), vy: rand(-200, -40), life: rand(0.2, 0.45), size: rand(3, 6), color: u.team === 'atk' ? '#c6ff7a' : '#ffffff', add: true, grav: 400 });
  if (u.hp <= 0) killUnit(u);
}
function killUnit(u) {
  u.dead = true;
  const k = KINDS[u.kind];
  const big = k.size > 1.5;
  const col = u.team === 'atk' ? '#a855f7' : '#60a5fa';
  for (let i = 0; i < (big ? 50 : 16); i++) {
    const a = rand(0, Math.PI * 2), s = rand(60, big ? 420 : 220);
    addParticle({ x: u.x, y: u.y - u.alt - 25 * k.size, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rand(0.4, 0.9), size: rand(4, big ? 16 : 9), color: i % 3 ? col : '#ffffff', add: true, drag: 0.92 });
  }
  addParticle({ x: u.x, y: u.y - 10, vx: 0, vy: -30, life: 0.9, size: 40 * k.size, color: 'rgba(80,80,90,0.5)', shape: 'smoke' });
  if (big) { explosion(u.x, u.y - u.alt - 40, 1.2, col); }
  else SFX.hit();
}

function nearestEnemy(u, maxD, opts = {}) {
  let best = null, bd = maxD * maxD;
  for (const o of G.units) {
    if (o.dead || o.team === u.team) continue;
    if (opts.groundOnly && KINDS[o.kind].flying) continue;
    const d = dist2(u, o);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function fireArrow(from, target, dmg, owner, color) {
  G.projectiles.push({ kind: 'arrow', sx: from.x, sy: from.y, target, tx: target.x, ty: target.y - target.alt - 25, t: 0, dur: clamp(Math.sqrt(dist2(from, target)) / 1100, 0.25, 0.8), dmg, owner, arc: rand(40, 90), color: color || '#e8d7a8' });
  SFX.arrow();
}

function updateUnits(dt) {
  const units = G.units;
  for (const u of units) {
    if (u.dead) continue;
    const k = KINDS[u.kind];
    u.spawnT += dt; u.cd -= dt; u.atkAnim = Math.max(0, u.atkAnim - dt * 3.5); u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
    let moving = false;

    if (u.drop > 0) { u.drop = Math.max(0, u.drop - dt * 2.2); if (u.drop === 0) { for (let i = 0; i < 8; i++) addParticle({ x: u.x, y: u.y, vx: rand(-90, 90), vy: rand(-60, -10), life: 0.5, size: rand(6, 12), color: 'rgba(170,150,120,0.6)', shape: 'smoke' }); } continue; }

    if (k.life) { u.life -= dt; if (u.life <= 0) { u.leaving = true; } }

    if (u.kind === 'gdragon') { updateGoldDragon(u, dt); continue; }
    if (u.kind === 'ddragon') { updateDarkDragon(u, dt); continue; }

    if (u.kind === 'archer') {
      const t = nearestEnemy(u, k.range);
      if (t) { u.face = t.x > u.x ? 1 : -1; if (u.cd <= 0) { u.cd = k.cd; u.atkAnim = 1; fireArrow({ x: u.x, y: u.y - 45 }, t, u.dmg, u.owner); } }
      continue;
    }

    if (u.team === 'def') {
      // Şövalye / golem: en yakın yer düşmanına saldır
      const t = nearestEnemy(u, 1400, { groundOnly: true });
      if (t) {
        const reach = (k.range + KINDS[t.kind].range * 0.3) * depthScale(u.y) + 10 * KINDS[t.kind].size;
        const d = Math.sqrt(dist2(u, t));
        u.face = t.x > u.x ? 1 : -1;
        if (d > reach) { moveTo(u, t.x, t.y, dt); moving = true; }
        else if (u.cd <= 0) { u.cd = k.cd; u.atkAnim = 1; hurt(t, u.dmg, u); SFX.sword(); if (u.kind === 'golem') { G.shake = Math.max(G.shake, 4); for (const o of units) if (!o.dead && o.team === 'atk' && o !== t && dist2(o, t) < 90 * 90) hurt(o, u.dmg * 0.5, u); } }
      } else {
        // devriye noktası
        const px = u.tx, py = 1040 + (u.id % 5) * 12;
        if (Math.abs(u.x - px) + Math.abs(u.y - py) > 12) { moveTo(u, px, py, dt * 0.6); moving = true; }
      }
    } else {
      // Saldırgan: önünde savunucu varsa onunla dövüş, yoksa kaleye yürü
      const blocker = nearestEnemy(u, 90 * k.size * depthScale(u.y) + 30, { groundOnly: true });
      if (blocker && blocker.kind !== 'archer' || (blocker && u.y > SIEGE_Y - 30)) {
        const reach = (k.range * depthScale(u.y)) + 12 * KINDS[blocker.kind].size;
        const d = Math.sqrt(dist2(u, blocker));
        u.face = blocker.x > u.x ? 1 : -1;
        if (d > reach) { moveTo(u, blocker.x, blocker.y, dt); moving = true; }
        else if (u.cd <= 0) { u.cd = k.cd; u.atkAnim = 1; hurt(blocker, u.dmg, u); SFX.hit(); if (u.kind === 'boss' || u.kind === 'troll') { G.shake = Math.max(G.shake, 5); for (const o of units) if (!o.dead && o.team === 'def' && o !== blocker && dist2(o, blocker) < 80 * 80) hurt(o, u.dmg * 0.4, u); } }
      } else {
        const tx = clamp(u.tx, 330, 750), ty = SIEGE_Y + (u.id % 4) * 4;
        if (u.y < ty - 4) { moveTo(u, tx, ty, dt); moving = true; u.face = tx > u.x ? 1 : -1; }
        else if (u.cd <= 0) {
          u.cd = k.cd; u.atkAnim = 1;
          damageCastle(k.castleDmg * (1 + 0.1 * (G.level - 1)), u.x, u.y + 20);
          if (u.kind === 'boss' || u.kind === 'troll') G.shake = Math.max(G.shake, 7);
        }
      }
    }
    if (moving) u.walk += dt * (u.speed / 14);
  }

  // Ayrışma (üst üste binmeyi engelle)
  for (let i = 0; i < units.length; i++) {
    const a = units[i]; if (a.dead || KINDS[a.kind].flying || a.kind === 'archer' || a.drop > 0) continue;
    const ra = 20 * KINDS[a.kind].size * depthScale(a.y);
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j]; if (b.dead || KINDS[b.kind].flying || b.kind === 'archer' || b.drop > 0) continue;
      const rb = 20 * KINDS[b.kind].size * depthScale(b.y);
      const dx = b.x - a.x, dy = (b.y - a.y) * 1.6, min = ra + rb;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2), push = (min - d) / d * 0.25;
        const wa = KINDS[b.kind].size / (KINDS[a.kind].size + KINDS[b.kind].size);
        a.x -= dx * push * wa; a.y -= dy * push * wa * 0.4;
        b.x += dx * push * (1 - wa); b.y += dy * push * (1 - wa) * 0.4;
      }
    }
    a.x = clamp(a.x, 155, 925);
    a.y = clamp(a.y, HORIZON - 10, WALL_Y + 10);
  }

  // Kaleden çıkanlar / ölüler
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i];
    if (u.dead || (u.leaving && (u.x < -200 || u.x > W + 200))) units.splice(i, 1);
  }
}

function moveTo(u, tx, ty, dt) {
  const dx = tx - u.x, dy = ty - u.y;
  const d = Math.hypot(dx, dy) || 1;
  const s = u.speed * depthScale(u.y) * dt;
  if (d <= s) { u.x = tx; u.y = ty; return; }
  u.x += dx / d * s; u.y += dy / d * s * 0.85;
}

function updateGoldDragon(u, dt) {
  const k = KINDS.gdragon;
  u.walk += dt * 9;
  if (u.leaving) { u.x += 420 * dt * (u.face || 1); u.alt = lerp(u.alt, 420, dt); return; }
  u.alt = lerp(u.alt, 300, dt * 1.5);
  const t = nearestEnemy(u, 1600);
  let tx, ty;
  if (t) { tx = t.x - u.face * 140; ty = t.y; } else { const a = G.time * 0.6 + u.id; tx = 540 + Math.cos(a) * 330; ty = 850 + Math.sin(a * 2) * 120; }
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d > 30) { u.x += dx / d * u.speed * dt; u.y += dy / d * u.speed * dt * 0.8; }
  if (Math.abs(dx) > 20) u.face = dx > 0 ? 1 : -1;
  if (t) {
    u.face = t.x > u.x ? 1 : -1;
    if (Math.hypot(t.x - u.x, t.y - u.y) < k.range + 60) {
      u.breath = 0.25;
      if (u.cd <= 0) {
        u.cd = k.cd;
        for (const o of G.units) if (!o.dead && o.team === 'atk' && dist2(o, t) < 120 * 120) hurt(o, u.dmg, u);
      }
      const mx = u.x + u.face * 70, my = u.y - u.alt - 10;
      for (let i = 0; i < 3; i++) {
        const tt = rand(0.2, 1);
        addParticle({ x: mx, y: my, vx: (t.x - mx) * rand(1.6, 2.4) * tt + rand(-40, 40), vy: (t.y - t.alt - 20 - my) * rand(1.6, 2.4) * tt + rand(-40, 40), life: rand(0.3, 0.55), size: rand(10, 22), color: ['#ffd23f', '#ff9f1c', '#fff1a8'][randi(0, 2)], add: true, drag: 0.95 });
      }
    }
  }
  u.breath = Math.max(0, (u.breath || 0) - dt);
}

function updateDarkDragon(u, dt) {
  const k = KINDS.ddragon;
  u.walk += dt * 8;
  if (u.leaving) { u.x += 420 * dt * (u.face || 1); u.alt = lerp(u.alt, 420, dt); return; }
  u.alt = lerp(u.alt, 330, dt * 1.5);
  const a = G.time * 0.8 + u.id;
  const tx = 540 + Math.sin(a) * 280, ty = 900 + Math.cos(a * 1.3) * 60;
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d > 10) { u.x += dx / d * Math.min(u.speed, d * 2) * dt; u.y += dy / d * Math.min(u.speed, d * 2) * dt; }
  u.face = (540 - u.x) > 0 ? 1 : -1;
  if (u.cd <= 0 && G.phase === 'battle' && d < 300) {
    u.cd = k.cd; u.atkAnim = 1;
    G.projectiles.push({ kind: 'fireball', sx: u.x + u.face * 60, sy: u.y - u.alt, tx: rand(330, 750), ty: rand(1120, 1300), t: 0, dur: 0.7, dmg: k.castleDmg * (1 + 0.1 * (G.level - 1)), size: 22 });
  }
}

function updateTowers(dt) {
  // Kulelerin otomatik okları - kale kendini biraz savunur
  const towers = [{ x: CASTLE_X + 105, y: CASTLE_Y + 110 }, { x: CASTLE_X + 535, y: CASTLE_Y + 110 }];
  const rate = Math.max(1.0, 1.7 - G.level * 0.03);
  for (let i = 0; i < 2; i++) {
    G.towerT[i] -= dt;
    if (G.towerT[i] > 0) continue;
    const tw = towers[i];
    let best = null, bd = 560 * 560;
    for (const o of G.units) {
      if (o.dead || o.team !== 'atk') continue;
      const d = dist2(tw, { x: o.x, y: o.y - o.alt });
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { fireArrow(tw, best, 26, null, '#ffe3a1'); G.towerT[i] = rate; }
    else G.towerT[i] = 0.3;
  }
}

function updateProjectiles(dt) {
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    p.t += dt / p.dur;
    if (p.kind === 'arrow' && p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y - p.target.alt - 25 * KINDS[p.target.kind].size * depthScale(p.target.y); }
    if (p.kind === 'meteor' || p.kind === 'fireball') {
      const pos = projPos(p);
      if (Math.random() < 0.9) addParticle({ x: pos.x + rand(-6, 6), y: pos.y + rand(-6, 6), vx: rand(-30, 30), vy: rand(-30, 30), life: rand(0.25, 0.5), size: p.size * rand(0.5, 0.9), color: p.kind === 'meteor' ? ['#ff9f1c', '#ffd23f', '#ff4d00'][randi(0, 2)] : ['#b44dff', '#ff3d81', '#6a00f4'][randi(0, 2)], add: true });
      if (Math.random() < 0.4) addParticle({ x: pos.x, y: pos.y, vx: rand(-20, 20), vy: rand(-40, 0), life: rand(0.6, 1.1), size: p.size * 0.9, color: 'rgba(50,40,50,0.45)', shape: 'smoke' });
    }
    if (p.t >= 1) {
      if (p.kind === 'arrow') { if (p.target && !p.target.dead) hurt(p.target, p.dmg, { owner: p.owner }); }
      else if (p.kind === 'meteor') {
        explosion(p.tx, p.ty, 1.3);
        damageCastle(p.dmg, p.tx, p.ty);
        for (const u of G.units) if (!u.dead && u.team === 'def' && !KINDS[u.kind].flying && dist2(u, { x: p.tx, y: p.ty }) < 140 * 140) hurt(u, 220, null);
      } else if (p.kind === 'fireball') {
        explosion(p.tx, p.ty, 0.8, '#c04dff');
        damageCastle(p.dmg, p.tx, p.ty);
      }
      G.projectiles.splice(i, 1);
    }
  }
}
function projPos(p) {
  const t = clamp(p.t, 0, 1);
  if (p.kind === 'arrow') {
    return { x: lerp(p.sx, p.tx, t), y: lerp(p.sy, p.ty, t) - Math.sin(Math.PI * t) * p.arc };
  }
  const e = p.kind === 'meteor' ? t * t : t;
  return { x: lerp(p.sx, p.tx, e), y: lerp(p.sy, p.ty, e) };
}

function updatePassive(dt) {
  if (!settings.passiveEnemies || G.phase !== 'battle') return;
  G.passiveT -= dt;
  if (G.passiveT <= 0) {
    G.passiveT = Math.max(1.4, 4.2 - G.level * 0.35);
    if (teamCount('atk') < 40) createUnit('goblin', null);
  }
  G.waveT -= dt;
  if (G.waveT <= 0) {
    G.waveT = Math.max(12, 24 - G.level);
    const n = 2 + G.level;
    for (let i = 0; i < n; i++) after(i * 0.25, () => createUnit(i % 4 === 3 && G.level >= 2 ? 'orc' : 'goblin', null));
    if (G.level >= 4) after(1.5, () => createUnit('troll', null));
    addBanner('⚔ Karanlık ordu saldırıyor! ⚔', '#c084fc');
  }
}

// ------------------------------------------------------------
//  Bildirimler
// ------------------------------------------------------------
function addToast(user, team, text, gift, dur = 4) {
  G.toasts.unshift({ user, team, text, gift, life: dur, max: dur, t: 0 });
  if (G.toasts.length > 3) G.toasts.length = 3;
}
function addSplash(title, user, color, sub) {
  G.splashes.push({ title, user, color, sub, life: 2.8, max: 2.8 });
  if (G.splashes.length > 3) G.splashes.shift();
}
let banner = null;
function addBanner(text, color) { banner = { text, color, life: 3, max: 3 }; }

// ------------------------------------------------------------
//  TikTok olaylarını işleme
// ------------------------------------------------------------
const giftImgCache = new Map();
function giftImage(url) {
  if (!url) return null;
  let a = giftImgCache.get(url);
  if (!a) { const img = new Image(); img.referrerPolicy = 'no-referrer'; a = { img, ok: false }; img.onload = () => (a.ok = true); img.src = url; giftImgCache.set(url, a); }
  return a.ok ? a.img : null;
}

const DEF_WORDS = ['1', 'koru', 'k', 'defend', '🛡', '🛡️', 'koruyucu', 'savun'];
const ATK_WORDS = ['2', 'yık', 'yik', 'y', 'attack', '💀', 'yıkıcı', 'yikici', 'saldır', 'saldir'];
function parseTeamChat(raw) {
  const c = String(raw || '').trim().toLocaleLowerCase('tr').replace(/^[!./]+/, '').replace(/[!.?]+$/, '').trim();
  if (!c) return null;
  if (DEF_WORDS.includes(c) || /^1+(\s|$)/.test(c) || /\b(koru|savun|koruyucu|defend)\b/.test(c)) return 'def';
  if (ATK_WORDS.includes(c) || /^2+(\s|$)/.test(c) || /\b(yık|yik|yıkıcı|yikici|saldır|saldir|attack)\b/.test(c)) return 'atk';
  return null;
}
function handleEvent(evt) {
  if (!evt || !evt.type) return;
  G.stats.events++;
  const user = evt.user || { id: 'anon', nickname: 'İzleyici' };
  switch (evt.type) {
    case 'chat': {
      const picked = parseTeamChat(evt.comment);
      if (picked) {
        const prev = G.teams.get(user.id);
        if (prev === picked) {
          addToast(user, picked, `zaten ${TEAM[picked].name} takımında ${TEAM[picked].icon}`, null, 2.0);
        } else {
          setTeam(user, picked);
        }
      }
      break;
    }
    case 'gift': {
      const g = evt.gift || { diamonds: 1, name: 'Hediye' };
      const count = Math.max(1, Math.min(500, evt.count || 1));
      const team = teamOf(user);
      const tier = tierOf(g.diamonds);
      // Hediye Kombo Barı (8 sn içinde arka arkaya hediye atıldıkça güç artar!)
      G.combo.count += count;
      G.combo.timer = G.combo.maxT;
      const comboMul = G.combo.count >= 20 ? 3 : G.combo.count >= 8 ? 2 : 1;
      const frenzyMul = G.phase === 'battle' && G.timeLeft <= 30 ? 2 : 1;
      const effCount = Math.min(500, count * frenzyMul * (tier <= 1 ? comboMul : 1));
      G.stats.gifts += count;
      addScore(user, team, g.diamonds * count);
      applyGift(team, tier, effCount, user, g);
      // Sesli okuma (TTS) - orta/büyük hediyelerde
      if (settings.tts && g.diamonds >= 30 && typeof speechSynthesis !== 'undefined') {
        try {
          if (!speechSynthesis.speaking) {
            const ut = new SpeechSynthesisUtterance(`${user.nickname}, ${g.name} gönderdi!`);
            ut.lang = 'tr-TR'; ut.rate = 1.15; ut.volume = 0.7;
            speechSynthesis.speak(ut);
          }
        } catch {}
      }
      // Süper Dalga Hedef Barı (her hediye doldurur!)
      G.goalAcc[team] += Math.max(1, Math.min(25, count));
      if (G.goalAcc[team] >= 25) {
        G.goalAcc[team] -= 25;
        if (team === 'def') {
          queueSpawn('golem', user, 1); healCastle(G.castle.max * 0.05);
          addSplash('⚡ SÜPER DALGA! ⚡', user, TEAM.def.color, '25 Hediye Doldu ➜ ALTIN GOLEM!');
        } else {
          queueSpawn('troll', user, 1);
          addSplash('🔥 SÜPER DALGA! 🔥', user, TEAM.atk.color, '25 Hediye Doldu ➜ DEV TROL!');
        }
      }
      const fx = team === 'def' ? TIERS[tier].def : TIERS[tier].atk;
      addToast(user, team, `${g.name}${count > 1 ? ' x' + count : ''}${frenzyMul > 1 ? ' (2x!)' : ''} ➜ ${fx}`, g, tier >= 3 ? 5 : 3.6);
      if (tier >= 3 && tier <= 4) addSplash(team === 'def' ? (tier === 3 ? '⚡ YILDIRIM FIRTINASI ⚡' : '🐉 ALTIN EJDERHA 🐉') : (tier === 3 ? '☄ METEOR YAĞMURU ☄' : '🐲 KARA EJDERHA 🐲'), user, TEAM[team].color, `${user.nickname} gönderdi!`);
      if (tier === 2 && team === 'atk') addBanner(`👹 ${user.nickname} DEV TROL gönderdi!`, '#ff6b6b');
      SFX.gift();
      break;
    }
    case 'like': {
      const team = G.teams.get(user.id) || 'def';
      const n = Math.max(1, Math.min(evt.count || 1, 200));
      G.likeAcc[team] += n;
      G.totalLikes = Math.max(G.totalLikes + n, Number(evt.total || 0));
      for (let i = 0; i < Math.min(n, 6); i++) G.hearts.push({ x: rand(790, 840), y: 1230, vx: rand(-35, 25), vy: rand(-260, -160), life: rand(1.4, 2.2), max: 2, size: rand(26, 40), hue: team === 'def' ? rand(330, 360) : rand(0, 20), wob: rand(0, 6) });
      if (G.hearts.length > 60) G.hearts.splice(0, G.hearts.length - 60);
      while (G.likeAcc[team] >= 30) {
        G.likeAcc[team] -= 30;
        if (G.phase !== 'battle') continue;
        if (team === 'def') {
          // beğeni gücü: kulelerden ok yağmuru
          const enemies = G.units.filter((u) => u.team === 'atk' && !u.dead);
          for (let i = 0; i < Math.min(4, enemies.length); i++) fireArrow({ x: 540, y: 1030 }, enemies[randi(0, enemies.length - 1)], 40, user, '#ff9ecf');
          healCastle(G.castle.max * 0.004, false);
          addToast(user, 'def', '30 Beğeni! ➜ Ok Yağmuru ❤️', null, 2.4);
        } else {
          G.projectiles.push({ kind: 'fireball', sx: rand(100, 980), sy: HORIZON, tx: rand(330, 750), ty: rand(1150, 1300), t: 0, dur: 0.9, dmg: G.castle.max * 0.005, size: 14 });
          addToast(user, 'atk', '30 Beğeni! ➜ Ateş Topu ❤️', null, 2.4);
        }
      }
      break;
    }
    case 'follow': {
      const team = G.teams.get(user.id) || 'def';
      addToast(user, team, 'takip etti! ➜ ' + (team === 'def' ? 'Şövalye' : 'Goblin'), null, 3);
      applyGift(team, 0, 1, user, null);
      break;
    }
    case 'share': {
      const team = G.teams.get(user.id) || 'def';
      addToast(user, team, 'yayını paylaştı! ➜ ' + (team === 'def' ? '2 Okçu' : '2 Ork'), null, 3);
      if (team === 'def') queueSpawn('archer', user, 2); else queueSpawn('orc', user, 2);
      break;
    }
    case 'join': break;
    case 'system':
      if (evt.message === 'connected') { G.connected = true; if (evt.username && settings.streamerName === 'YAYINCI') settings.streamerName = '@' + evt.username; }
      break;
  }
}
G.handleEvent = handleEvent;

// ------------------------------------------------------------
//  Sahne ön-çizimleri (arka plan, kale)
// ------------------------------------------------------------
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

const bgCanvas = makeCanvas(W, H);
(function drawBackground() {
  const c = bgCanvas.getContext('2d');
  const R = seeded(7);
  const gy = SCR_HORIZON + 20;
  // gökyüzü (drawOuterBackdrop ile birebir aynı gradyan)
  const sky = c.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, '#070a1f'); sky.addColorStop(0.45, '#1b1446'); sky.addColorStop(0.8, '#55245e'); sky.addColorStop(1, '#a8445a');
  c.fillStyle = sky; c.fillRect(0, 0, W, gy + 2);
  // yıldızlar
  for (let i = 0; i < 240; i++) {
    const x = R() * W, y = R() * (SCR_HORIZON - 30), s = R() * 1.8 + 0.3;
    c.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.7})`; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
  }
  // ay
  const mx = 735, my = 300;
  let g = c.createRadialGradient(mx, my, 18, mx, my, 185);
  g.addColorStop(0, 'rgba(255,240,210,0.55)'); g.addColorStop(1, 'rgba(255,240,210,0)');
  c.fillStyle = g; c.fillRect(mx - 190, my - 190, 380, 380);
  g = c.createRadialGradient(mx - 12, my - 12, 4, mx, my, 50);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f2d9a6');
  c.fillStyle = g; c.beginPath(); c.arc(mx, my, 48, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(200,170,120,0.35)';
  [[-14, -8, 10], [12, 10, 8], [8, -18, 5], [-7, 18, 6]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(mx + dx, my + dy, r, 0, Math.PI * 2); c.fill(); });
  // dağ katmanları (kenarlarda yumuşakça gy çizgisine iner, PC görünümünde kesik oluşturmaz)
  const layers = [
    { amp: 135, col1: '#2a1f4f', col2: '#3b2560', seed: 3 },
    { amp: 95, col1: '#1d163b', col2: '#2a1d4a', seed: 11 },
    { amp: 60, col1: '#151230', col2: '#1d1838', seed: 19 },
  ];
  for (const L of layers) {
    const r = seeded(L.seed);
    c.beginPath(); c.moveTo(0, gy + 2);
    let h = 0;
    for (let x = 0; x <= W; x += 36) {
      const env = Math.sin(Math.PI * clamp(x / W, 0, 1));
      h = clamp(h + (r() - 0.5) * L.amp * 0.7, 0, L.amp);
      c.lineTo(x, gy - h * env);
    }
    c.lineTo(W, gy + 2); c.closePath();
    const lg = c.createLinearGradient(0, gy - L.amp, 0, gy);
    lg.addColorStop(0, L.col2); lg.addColorStop(1, L.col1);
    c.fillStyle = lg; c.fill();
  }
  // savaş alanı zemini (düz yatay ufuk çizgisi, drawOuterBackdrop ile birebir hizalı)
  const ground = c.createLinearGradient(0, gy, 0, 1310);
  ground.addColorStop(0, '#2b3a2a'); ground.addColorStop(0.35, '#3c5233'); ground.addColorStop(0.75, '#4a6338'); ground.addColorStop(1, '#3a4d2c');
  c.fillStyle = ground; c.fillRect(0, gy, W, 1310 - gy);
  // yol (portal -> kale kapısı, tam simetrik orta eksende)
  c.save();
  const road = c.createLinearGradient(0, gy, 0, 1215);
  road.addColorStop(0, 'rgba(120,100,75,0.25)'); road.addColorStop(1, 'rgba(150,125,90,0.55)');
  c.fillStyle = road;
  c.beginPath(); c.moveTo(FIELD_CX - 34, gy); c.lineTo(FIELD_CX + 34, gy); c.lineTo(FIELD_CX + 230, 1225); c.lineTo(FIELD_CX - 230, 1225); c.closePath(); c.fill();
  c.restore();
  // çimen dokusu
  for (let i = 0; i < 1800; i++) {
    const y = gy + 4 + Math.pow(R(), 0.85) * (1245 - gy), x = R() * W;
    const s = 0.55 + 0.5 * (y - gy) / (1250 - gy);
    c.strokeStyle = `rgba(${R() < 0.5 ? '120,160,80' : '40,70,35'},${0.25 + R() * 0.35})`;
    c.lineWidth = 1.4 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 6 * s, y - (4 + R() * 7) * s); c.stroke();
  }
  // taşlar
  for (let i = 0; i < 30; i++) {
    const y = gy + 25 + R() * (1180 - gy), x = 220 + R() * 640, s = (0.55 + 0.45 * (y - gy) / 800) * (5 + R() * 9);
    c.fillStyle = 'rgba(30,35,40,0.35)'; c.beginPath(); c.ellipse(x + 2, y + 2, s * 1.2, s * 0.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = `rgb(${110 + R() * 30},${110 + R() * 30},${115 + R() * 30})`; c.beginPath(); c.ellipse(x, y - s * 0.3, s, s * 0.6, 0, 0, Math.PI * 2); c.fill();
  }
  // ağaçlar (sol ve sağ kenarlarda simetrik)
  const trees = [];
  for (let i = 0; i < 20; i++) {
    const side = i % 2 ? 1 : 0;
    const x = side ? (865 + R() * 195) : (20 + R() * 195);
    trees.push({ x, y: gy + 25 + R() * (1220 - gy) });
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    const s = (0.5 + 0.48 * (t.y - gy) / (1220 - gy)) * (0.85 + R() * 0.35);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(t.x, t.y, 26 * s, 8 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3d2a1c'; c.fillRect(t.x - 4.5 * s, t.y - 26 * s, 9 * s, 26 * s);
    for (let k = 0; k < 3; k++) {
      const ty = t.y - 22 * s - k * 24 * s, tw = (38 - k * 9) * s;
      const tg = c.createLinearGradient(t.x - tw, 0, t.x + tw, 0);
      tg.addColorStop(0, '#1d3a24'); tg.addColorStop(0.6, '#2c5a32'); tg.addColorStop(1, '#173020');
      c.fillStyle = tg; c.beginPath(); c.moveTo(t.x - tw, ty); c.lineTo(t.x, ty - 48 * s); c.lineTo(t.x + tw, ty); c.closePath(); c.fill();
    }
  }
  // alt koyu geçiş (drawOuterBackdrop ile birebir aynı hizada)
  const bot = c.createLinearGradient(0, 1235, 0, 1310);
  bot.addColorStop(0, 'rgba(10,9,24,0)'); bot.addColorStop(1, '#0a0918');
  c.fillStyle = bot; c.fillRect(0, 1235, W, 76);
  const botSolid = c.createLinearGradient(0, 1310, 0, H);
  botSolid.addColorStop(0, '#0a0918'); botSolid.addColorStop(1, '#060610');
  c.fillStyle = botSolid; c.fillRect(0, 1310, W, H - 1310);
})();

// Kale
const castleCanvas = makeCanvas(CASTLE_W, CASTLE_H);
const castleFlashCanvas = makeCanvas(CASTLE_W, CASTLE_H);
const castleDarkCanvas = makeCanvas(CASTLE_W, CASTLE_H);
const crackCanvas = makeCanvas(CASTLE_W, CASTLE_H);
const castleWindows = [];
const castleTorches = [];
(function drawCastle() {
  const c = castleCanvas.getContext('2d');
  const R = seeded(42);
  function stone(pathFn, x, y, w, h, base) {
    c.save(); pathFn(); c.clip();
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, shade(base, -28)); g.addColorStop(0.35, shade(base, 8)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -38));
    c.fillStyle = g; c.fillRect(x, y, w, h);
    const bh = 22;
    for (let row = 0; row * bh < h; row++) {
      const off = (row % 2) * 19;
      for (let bx = x - off; bx < x + w; bx += 38) {
        const l = (R() - 0.5) * 22;
        c.fillStyle = `rgba(${l > 0 ? '255,255,255' : '0,0,0'},${Math.abs(l) / 140})`;
        c.fillRect(bx + 1.5, y + row * bh + 1.5, 35, bh - 3);
      }
      c.fillStyle = 'rgba(20,18,30,0.35)'; c.fillRect(x, y + row * bh, w, 2);
      for (let bx = x - off; bx < x + w; bx += 38) c.fillRect(bx, y + row * bh, 2, bh);
    }
    // alt gölge
    const sg = c.createLinearGradient(0, y + h - 80, 0, y + h);
    sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.35)');
    c.fillStyle = sg; c.fillRect(x, y + h - 80, w, 80);
    c.restore();
    c.save(); pathFn(); c.lineWidth = 3; c.strokeStyle = 'rgba(15,12,25,0.85)'; c.stroke(); c.restore();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  function crenels(x, y, w, h, n) {
    c.beginPath();
    const cw = w / (n * 2 - 1);
    c.moveTo(x, y + h);
    for (let i = 0; i < n; i++) { const cx = x + i * cw * 2; c.lineTo(cx, y); c.lineTo(cx + cw, y); c.lineTo(cx + cw, y + h); if (i < n - 1) c.lineTo(cx + cw * 2, y + h); }
    c.lineTo(x + w, y + h + 30); c.lineTo(x, y + h + 30); c.closePath();
  }
  const base = '#8d8aa0';
  // Sur duvarı
  stone(() => { c.beginPath(); crenels(150, 200, 340, 30, 7); c.rect(150, 230, 340, 330); }, 150, 200, 340, 360, '#837f96');
  // Kuleler
  for (const tx of [40, 470]) {
    stone(() => { c.beginPath(); crenels(tx - 8, 95, 146, 26, 5); c.rect(tx, 120, 130, 440); }, tx - 8, 95, 146, 465, base);
    // çatı
    const rg = c.createLinearGradient(tx - 15, 0, tx + 145, 0);
    rg.addColorStop(0, '#5b1a2a'); rg.addColorStop(0.45, '#a8324a'); rg.addColorStop(1, '#4a1422');
    c.fillStyle = rg; c.beginPath(); c.moveTo(tx - 16, 98); c.lineTo(tx + 65, -10 + 30); c.lineTo(tx + 146, 98); c.closePath(); c.fill();
    c.lineWidth = 3; c.strokeStyle = '#2a0b14'; c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(tx - 16 + i * 8, 98 - i * 3); c.lineTo(tx + 146 - i * 8, 98 - i * 3); c.stroke(); }
    // pencereler
    for (const wy of [190, 300]) castleWindows.push({ x: tx + 65, y: wy, w: 22, h: 40 });
  }
  // Ana kule (keep)
  stone(() => { c.beginPath(); crenels(222, 60, 196, 28, 6); c.rect(230, 88, 180, 472); }, 222, 60, 196, 500, '#9895ab');
  castleWindows.push({ x: 290, y: 150, w: 24, h: 46 }, { x: 350, y: 150, w: 24, h: 46 }, { x: 320, y: 255, w: 30, h: 56 });
  // Kapı
  c.save();
  c.beginPath(); c.moveTo(270, 560); c.lineTo(270, 440); c.arc(320, 440, 50, Math.PI, 0); c.lineTo(370, 560); c.closePath();
  c.fillStyle = '#1a1116'; c.fill();
  c.clip();
  const dg = c.createLinearGradient(270, 0, 370, 0);
  dg.addColorStop(0, '#4a2c1a'); dg.addColorStop(0.5, '#7a4a2a'); dg.addColorStop(1, '#3d2414');
  c.fillStyle = dg; c.fillRect(275, 395, 90, 170);
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2;
  for (let x = 285; x < 370; x += 15) { c.beginPath(); c.moveTo(x, 390); c.lineTo(x, 560); c.stroke(); }
  c.fillStyle = '#2b2b33'; c.fillRect(270, 455, 100, 8); c.fillRect(270, 515, 100, 8);
  c.fillStyle = '#c9a54a'; c.beginPath(); c.arc(335, 490, 5, 0, Math.PI * 2); c.fill();
  c.restore();
  c.lineWidth = 6; c.strokeStyle = '#4b4860';
  c.beginPath(); c.arc(320, 440, 53, Math.PI, 0); c.stroke();
  // pencereleri çiz
  for (const w of castleWindows) {
    c.save();
    c.beginPath(); c.moveTo(w.x - w.w / 2, w.y + w.h / 2); c.lineTo(w.x - w.w / 2, w.y - w.h / 2 + w.w / 2); c.arc(w.x, w.y - w.h / 2 + w.w / 2, w.w / 2, Math.PI, 0); c.lineTo(w.x + w.w / 2, w.y + w.h / 2); c.closePath();
    const wg = c.createLinearGradient(0, w.y - w.h / 2, 0, w.y + w.h / 2);
    wg.addColorStop(0, '#ffe7a0'); wg.addColorStop(1, '#ff9a3c');
    c.fillStyle = wg; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a2233'; c.stroke();
    c.beginPath(); c.moveTo(w.x, w.y - w.h / 2 + 2); c.lineTo(w.x, w.y + w.h / 2); c.moveTo(w.x - w.w / 2, w.y + 2); c.lineTo(w.x + w.w / 2, w.y + 2); c.lineWidth = 2; c.stroke();
    c.restore();
  }
  // sancak kalkanı
  c.save(); c.translate(320, 360);
  c.beginPath(); c.moveTo(-30, -28); c.lineTo(30, -28); c.lineTo(30, 4); c.quadraticCurveTo(30, 28, 0, 40); c.quadraticCurveTo(-30, 28, -30, 4); c.closePath();
  const sg = c.createLinearGradient(-30, 0, 30, 0); sg.addColorStop(0, '#1a4fb8'); sg.addColorStop(0.5, '#3f8cff'); sg.addColorStop(1, '#14398a');
  c.fillStyle = sg; c.fill(); c.lineWidth = 4; c.strokeStyle = '#e9c45a'; c.stroke();
  c.fillStyle = '#ffe28a'; c.font = `900 34px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('👑', 0, 4);
  c.restore();
  // meşaleler
  castleTorches.push({ x: 175, y: 290 }, { x: 465, y: 290 }, { x: 255, y: 430 }, { x: 385, y: 430 });
  for (const t of castleTorches) { c.fillStyle = '#3a2a1a'; c.fillRect(t.x - 3, t.y, 6, 22); c.fillStyle = '#5a4026'; c.fillRect(t.x - 6, t.y - 4, 12, 7); }

  // vuruş flaşı için siluet
  const f = castleFlashCanvas.getContext('2d');
  f.drawImage(castleCanvas, 0, 0); f.globalCompositeOperation = 'source-atop'; f.fillStyle = '#ffffff'; f.fillRect(0, 0, CASTLE_W, CASTLE_H);
  const d = castleDarkCanvas.getContext('2d');
  d.drawImage(castleCanvas, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = '#1a0c0c'; d.fillRect(0, 0, CASTLE_W, CASTLE_H);
})();
// çatlaklar (koyu çizgiler kale alanıyla sınırlı)
(function drawCracks() {
  const k = crackCanvas.getContext('2d');
  k.clearRect(0, 0, CASTLE_W, CASTLE_H);
  const RC = seeded(99);
  k.strokeStyle = 'rgba(15,10,15,0.9)'; k.lineCap = 'round'; k.lineJoin = 'round';
  for (let i = 0; i < 30; i++) {
    let x = 60 + RC() * 520, y = 120 + RC() * 400;
    k.lineWidth = 2 + RC() * 3.5; k.beginPath(); k.moveTo(x, y);
    for (let j = 0; j < 6; j++) { x += (RC() - 0.5) * 50; y += RC() * 35; k.lineTo(x, y); }
    k.stroke();
  }
  k.globalCompositeOperation = 'destination-in'; k.drawImage(castleCanvas, 0, 0);
  k.globalCompositeOperation = 'source-over';
})();

// ------------------------------------------------------------
//  Birim çizimleri
// ------------------------------------------------------------
function drawHumanoid(c, u, o) {
  const k = KINDS[u.kind];
  const walk = Math.sin(u.walk);
  const bob = Math.abs(Math.cos(u.walk)) * 2.2;
  const swing = u.atkAnim > 0 ? Math.sin((1 - u.atkAnim) * Math.PI) : 0;
  c.save();
  c.translate(0, -bob);
  // bacaklar
  c.fillStyle = o.legs; c.strokeStyle = '#120d18'; c.lineWidth = 2.5;
  rr(c, -10 + walk * 4, -22, 8, 22, 3); c.fill(); c.stroke();
  rr(c, 2 - walk * 4, -22, 8, 22, 3); c.fill(); c.stroke();
  // pelerin
  if (o.cape) {
    c.fillStyle = o.cape; c.beginPath(); c.moveTo(-12, -44); c.quadraticCurveTo(-20 - walk * 3, -18, -16, -10); c.lineTo(12, -10); c.quadraticCurveTo(14, -30, 12, -44); c.closePath(); c.fill(); c.stroke();
  }
  // gövde
  const bg = c.createLinearGradient(-14, 0, 14, 0);
  bg.addColorStop(0, o.body2); bg.addColorStop(0.5, o.body); bg.addColorStop(1, o.body2);
  c.fillStyle = bg; rr(c, -14, -48, 28, 30, 8); c.fill(); c.stroke();
  if (o.belt) { c.fillStyle = o.belt; c.fillRect(-14, -26, 28, 5); c.strokeRect(-14, -26, 28, 5); }
  // arka kol
  c.fillStyle = o.skin; c.beginPath(); c.arc(-14, -34 + walk * 2, 5, 0, Math.PI * 2); c.fill(); c.stroke();
  // kafa
  const hy = -60;
  if (o.ears) {
    c.fillStyle = o.skin;
    c.beginPath(); c.moveTo(-9, hy - 2); c.lineTo(-24, hy - 12); c.lineTo(-8, hy + 5); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(9, hy - 2); c.lineTo(24, hy - 12); c.lineTo(8, hy + 5); c.closePath(); c.fill(); c.stroke();
  }
  const hg = c.createRadialGradient(-3, hy - 4, 2, 0, hy, 14);
  hg.addColorStop(0, o.skinHi || o.skin); hg.addColorStop(1, o.skin);
  c.fillStyle = hg; c.beginPath(); c.arc(0, hy, 12.5, 0, Math.PI * 2); c.fill(); c.stroke();
  // gözler
  c.fillStyle = o.eye || '#1a1a1a';
  if (o.glowEyes) { c.shadowColor = o.eye; c.shadowBlur = 8; }
  c.beginPath(); c.arc(4, hy - 1, 2.4, 0, Math.PI * 2); c.arc(9, hy - 1, 2.1, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  if (o.tusks) { c.fillStyle = '#fffbe6'; c.beginPath(); c.moveTo(3, hy + 6); c.lineTo(5, hy + 1); c.lineTo(7, hy + 6); c.fill(); c.beginPath(); c.moveTo(9, hy + 6); c.lineTo(11, hy + 1); c.lineTo(12, hy + 6); c.fill(); }
  // başlık
  if (o.helmet === 'knight') {
    const mg = c.createLinearGradient(-13, 0, 13, 0); mg.addColorStop(0, '#8f9bb0'); mg.addColorStop(0.5, '#e8eef7'); mg.addColorStop(1, '#7a8599');
    c.fillStyle = mg; c.beginPath(); c.arc(0, hy - 1, 13.5, Math.PI, 0); c.lineTo(13.5, hy + 3); c.lineTo(-13.5, hy + 3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#1b2333'; c.fillRect(1, hy - 3, 12, 3);
    c.fillStyle = o.plume; c.beginPath(); c.moveTo(0, hy - 13); c.quadraticCurveTo(-18, hy - 26, -20, hy - 8); c.quadraticCurveTo(-10, hy - 14, 0, hy - 10); c.fill(); c.stroke();
  } else if (o.helmet === 'hood') {
    c.fillStyle = o.hood; c.beginPath(); c.arc(0, hy - 1, 14.5, Math.PI * 0.9, Math.PI * 2.1); c.quadraticCurveTo(10, hy - 22, -4, hy - 24); c.closePath(); c.fill(); c.stroke();
  } else if (o.helmet === 'spike') {
    c.fillStyle = '#4a4e57'; c.beginPath(); c.arc(0, hy - 2, 13, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#9aa0ab'; c.beginPath(); c.moveTo(-4, hy - 13); c.lineTo(0, hy - 27); c.lineTo(4, hy - 13); c.closePath(); c.fill(); c.stroke();
  } else if (o.helmet === 'horns') {
    c.fillStyle = '#e8dcc0';
    c.beginPath(); c.moveTo(-8, hy - 9); c.quadraticCurveTo(-24, hy - 14, -20, hy - 30); c.quadraticCurveTo(-16, hy - 16, -3, hy - 12); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(8, hy - 9); c.quadraticCurveTo(24, hy - 14, 20, hy - 30); c.quadraticCurveTo(16, hy - 16, 3, hy - 12); c.closePath(); c.fill(); c.stroke();
  }
  // ön kol + silah
  c.save();
  c.translate(13, -36 - walk * 2);
  c.rotate(o.weapon === 'bow' ? -0.2 : (-0.9 + swing * 2.2));
  if (o.weapon === 'sword') {
    c.fillStyle = '#c9a54a'; c.fillRect(-2, -6, 4, 10);
    const sw = c.createLinearGradient(-3, 0, 3, 0); sw.addColorStop(0, '#b9c4d6'); sw.addColorStop(0.5, '#ffffff'); sw.addColorStop(1, '#8e9ab0');
    c.fillStyle = sw; c.beginPath(); c.moveTo(-3, -6); c.lineTo(-3, -34); c.lineTo(0, -40); c.lineTo(3, -34); c.lineTo(3, -6); c.closePath(); c.fill(); c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#c9a54a'; c.fillRect(-8, -8, 16, 4);
  } else if (o.weapon === 'club') {
    c.fillStyle = '#6b4423'; c.beginPath(); c.moveTo(-3, 2); c.lineTo(-6, -32); c.quadraticCurveTo(0, -42, 6, -32); c.lineTo(3, 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#cfc8b8'; for (const sy of [-30, -22]) { c.beginPath(); c.moveTo(5, sy); c.lineTo(11, sy - 3); c.lineTo(5, sy - 6); c.fill(); }
  } else if (o.weapon === 'axe') {
    c.fillStyle = '#5a3a1e'; c.fillRect(-2, -38, 4, 42); c.strokeRect(-2, -38, 4, 42);
    const ag = c.createLinearGradient(0, -40, 16, -20); ag.addColorStop(0, '#d7dde6'); ag.addColorStop(1, '#7c8696');
    c.fillStyle = ag; c.beginPath(); c.moveTo(2, -38); c.quadraticCurveTo(22, -40, 20, -22); c.quadraticCurveTo(12, -26, 2, -24); c.closePath(); c.fill(); c.stroke();
  } else if (o.weapon === 'dagger') {
    c.fillStyle = '#d0d6df'; c.beginPath(); c.moveTo(-2, -4); c.lineTo(0, -20); c.lineTo(2, -4); c.closePath(); c.fill(); c.stroke();
  } else if (o.weapon === 'bow') {
    c.strokeStyle = '#7a4a22'; c.lineWidth = 4; c.beginPath(); c.arc(4, -10, 20, -1.3, 1.3); c.stroke();
    c.strokeStyle = '#eee'; c.lineWidth = 1; c.beginPath(); c.moveTo(4 + Math.cos(-1.3) * 20, -10 + Math.sin(-1.3) * 20); c.lineTo(4 - swing * 8, -10); c.lineTo(4 + Math.cos(1.3) * 20, -10 + Math.sin(1.3) * 20); c.stroke();
    c.strokeStyle = '#120d18';
  }
  c.fillStyle = o.skin; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
  if (o.shield) {
    c.save(); c.translate(-12, -34);
    c.beginPath(); c.moveTo(-9, -12); c.lineTo(9, -12); c.lineTo(9, 2); c.quadraticCurveTo(9, 12, 0, 16); c.quadraticCurveTo(-9, 12, -9, 2); c.closePath();
    c.fillStyle = o.shield; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#e9c45a'; c.stroke();
    c.restore();
  }
  c.restore();
}

const LOOKS = {
  knight: { skin: '#f2c9a0', skinHi: '#ffe0c2', body: '#5aa2ff', body2: '#2a5fc0', legs: '#3b4660', belt: '#c9a54a', helmet: 'knight', plume: '#ff4060', weapon: 'sword', shield: '#2f6ee0', cape: '#1e3f8a' },
  archer: { skin: '#f2c9a0', skinHi: '#ffe0c2', body: '#4caf6a', body2: '#2d6b3e', legs: '#4a3a2a', belt: '#7a4a22', helmet: 'hood', hood: '#2f7d47', weapon: 'bow' },
  goblin: { skin: '#7ccf4a', skinHi: '#a6ef72', body: '#8a5a3a', body2: '#5a3820', legs: '#4a3020', ears: true, eye: '#ffe600', glowEyes: true, weapon: 'dagger' },
  orc: { skin: '#5c9a3e', skinHi: '#79b958', body: '#6b5a52', body2: '#3c322d', legs: '#2d2a30', belt: '#8a6a3a', helmet: 'spike', tusks: true, eye: '#ff3b3b', glowEyes: true, weapon: 'axe' },
  troll: { skin: '#7a8fa3', skinHi: '#9db2c6', body: '#5b4a6e', body2: '#382c47', legs: '#2c2433', belt: '#6b4a2a', helmet: 'horns', tusks: true, eye: '#ff6a00', glowEyes: true, weapon: 'club' },
};

function drawGolem(c, u) {
  const walk = Math.sin(u.walk), swing = u.atkAnim > 0 ? Math.sin((1 - u.atkAnim) * Math.PI) : 0;
  c.save();
  const rock = (x, y, w, h) => { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#c9b98f'); g.addColorStop(1, '#7d6f4f'); c.fillStyle = g; rr(c, x, y, w, h, 7); c.fill(); c.stroke(); };
  c.strokeStyle = '#2a2216'; c.lineWidth = 2.5;
  rock(-16 + walk * 4, -24, 13, 24); rock(4 - walk * 4, -24, 13, 24);
  rock(-22, -60, 44, 40);
  c.fillStyle = '#ffe27a'; c.shadowColor = '#ffd23f'; c.shadowBlur = 14;
  c.beginPath(); c.arc(0, -42, 6, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  rock(-12, -80, 24, 20);
  c.fillStyle = '#ffe27a'; c.fillRect(-7, -73, 5, 4); c.fillRect(3, -73, 5, 4);
  c.save(); c.translate(22, -54); c.rotate(-0.4 + swing * 1.6); rock(-6, 0, 13, 30); c.restore();
  c.save(); c.translate(-22, -54); c.rotate(0.3 - walk * 0.2); rock(-7, 0, 13, 28); c.restore();
  c.restore();
}

function drawBoss(c, u) {
  const walk = Math.sin(u.walk), swing = u.atkAnim > 0 ? Math.sin((1 - u.atkAnim) * Math.PI) : 0;
  const t = G.time;
  c.save();
  // aura
  c.globalCompositeOperation = 'lighter';
  const ag = c.createRadialGradient(0, -45, 5, 0, -45, 70);
  ag.addColorStop(0, 'rgba(255,40,80,0.35)'); ag.addColorStop(1, 'rgba(255,0,60,0)');
  c.fillStyle = ag; c.beginPath(); c.arc(0, -45, 70, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#12020a'; c.lineWidth = 2.5;
  // kanatlar
  c.fillStyle = '#3a0a1c';
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * 10, -55); c.quadraticCurveTo(s * 55, -95 - Math.sin(t * 3) * 6, s * 62, -45); c.lineTo(s * 48, -52); c.lineTo(s * 40, -38); c.lineTo(s * 28, -46); c.closePath(); c.fill(); c.stroke();
  }
  c.fillStyle = '#4a1020'; rr(c, -12 + walk * 4, -24, 10, 24, 3); c.fill(); c.stroke(); rr(c, 2 - walk * 4, -24, 10, 24, 3); c.fill(); c.stroke();
  const bg = c.createLinearGradient(-18, 0, 18, 0); bg.addColorStop(0, '#5a0c22'); bg.addColorStop(0.5, '#a3173c'); bg.addColorStop(1, '#4a0a1c');
  c.fillStyle = bg; rr(c, -18, -56, 36, 36, 10); c.fill(); c.stroke();
  c.fillStyle = '#ff8a3c'; c.shadowColor = '#ff5a00'; c.shadowBlur = 12; c.beginPath(); c.arc(0, -40, 5, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  c.fillStyle = '#8f1530'; c.beginPath(); c.arc(0, -68, 14, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#1a0a0a';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 7, -78); c.quadraticCurveTo(s * 22, -88, s * 18, -104); c.quadraticCurveTo(s * 15, -88, s * 2, -80); c.closePath(); c.fill(); }
  c.fillStyle = '#ffee00'; c.shadowColor = '#ffcc00'; c.shadowBlur = 10;
  c.beginPath(); c.moveTo(-9, -71); c.lineTo(-2, -68); c.lineTo(-9, -66); c.fill(); c.beginPath(); c.moveTo(9, -71); c.lineTo(2, -68); c.lineTo(9, -66); c.fill();
  c.shadowBlur = 0;
  // tırpan
  c.save(); c.translate(18, -46); c.rotate(-0.6 + swing * 2);
  c.fillStyle = '#2a1a1a'; c.fillRect(-2, -50, 4, 62);
  c.fillStyle = '#c4c9d4'; c.beginPath(); c.moveTo(0, -50); c.quadraticCurveTo(30, -56, 34, -30); c.quadraticCurveTo(22, -44, 0, -42); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
}

function drawDragon(c, u, gold) {
  const flap = Math.sin(u.walk);
  const body = gold ? ['#ffe27a', '#e0a21c', '#9a6a08'] : ['#5b2a86', '#33124f', '#1a0629'];
  const wing = gold ? ['rgba(255,214,102,0.9)', 'rgba(204,140,20,0.9)'] : ['rgba(120,40,170,0.9)', 'rgba(50,10,80,0.9)'];
  c.save();
  c.strokeStyle = gold ? '#5a3a00' : '#0d0216'; c.lineWidth = 2.5;
  // arka kanat
  c.save(); c.rotate(-0.2 + flap * 0.5);
  let wg = c.createLinearGradient(0, 0, -20, -90); wg.addColorStop(0, wing[1]); wg.addColorStop(1, wing[0]);
  c.fillStyle = wg; c.beginPath(); c.moveTo(-5, -10); c.quadraticCurveTo(-20, -95, -75, -80); c.lineTo(-55, -55); c.lineTo(-60, -35); c.lineTo(-38, -28); c.closePath(); c.fill(); c.stroke();
  c.restore();
  // kuyruk
  c.fillStyle = body[1];
  c.beginPath(); c.moveTo(-30, -6); c.quadraticCurveTo(-80, 10 + flap * 8, -110, -10); c.lineTo(-100, -2); c.quadraticCurveTo(-75, 20, -28, 8); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-110, -10); c.lineTo(-128, -22); c.lineTo(-118, -2); c.closePath(); c.fill(); c.stroke();
  // gövde
  const bg = c.createLinearGradient(0, -30, 0, 20); bg.addColorStop(0, body[0]); bg.addColorStop(1, body[2]);
  c.fillStyle = bg; c.beginPath(); c.ellipse(0, 0, 44, 22, -0.1, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = gold ? '#fff2b0' : '#8a5ab0'; c.beginPath(); c.ellipse(4, 8, 30, 10, -0.1, 0, Math.PI); c.fill();
  // boyun & kafa
  c.fillStyle = body[1];
  c.beginPath(); c.moveTo(28, -10); c.quadraticCurveTo(50, -30, 62, -30); c.lineTo(66, -14); c.quadraticCurveTo(50, -12, 38, 8); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = body[0]; c.beginPath(); c.moveTo(56, -38); c.lineTo(92, -28); c.lineTo(94, -18); c.lineTo(62, -10); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = gold ? '#fff' : '#1a0a20';
  c.beginPath(); c.moveTo(60, -38); c.lineTo(52, -54); c.lineTo(68, -38); c.fill(); c.stroke();
  c.fillStyle = gold ? '#1a7aff' : '#ff2a2a'; c.shadowColor = c.fillStyle; c.shadowBlur = 10;
  c.beginPath(); c.arc(74, -29, 3.5, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  // ön kanat
  c.save(); c.rotate(0.15 - flap * 0.6);
  wg = c.createLinearGradient(0, 0, 10, -100); wg.addColorStop(0, wing[1]); wg.addColorStop(1, wing[0]);
  c.fillStyle = wg; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(10, -110, 70, -100); c.lineTo(50, -70); c.lineTo(58, -48); c.lineTo(30, -40); c.lineTo(28, -20); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
}

function drawUnit(c, u) {
  const k = KINDS[u.kind];
  const ds = depthScale(u.y);
  const s = k.size * ds;
  const sy = u.y - u.alt;
  // gölge
  c.save();
  c.fillStyle = `rgba(0,0,0,${k.flying ? 0.22 : 0.35})`;
  c.beginPath(); c.ellipse(u.x, u.y, 20 * s * (k.flying ? 2 : 1), 6.5 * s * (k.flying ? 1.6 : 1), 0, 0, Math.PI * 2); c.fill();
  // takım halkası
  if (u.owner && !k.flying) {
    c.strokeStyle = TEAM[u.team].glow + '0.8)'; c.lineWidth = 3 * ds;
    c.beginPath(); c.ellipse(u.x, u.y, 22 * s, 7.5 * s, 0, 0, Math.PI * 2); c.stroke();
  }
  c.restore();

  c.save();
  let dropOff = 0;
  if (u.drop > 0) dropOff = -Math.pow(u.drop, 2) * 160;
  const pop = u.spawnT < 0.25 ? easeOutBack(u.spawnT / 0.25) : 1;
  c.translate(u.x, sy + dropOff);
  c.scale(s * u.face * pop, s * pop);
  if (u.kind === 'gdragon' || u.kind === 'ddragon') drawDragon(c, u, u.kind === 'gdragon');
  else if (u.kind === 'golem') drawGolem(c, u);
  else if (u.kind === 'boss') drawBoss(c, u);
  else drawHumanoid(c, u, LOOKS[u.kind]);
  c.restore();

  // vuruş izi (slash trail)
  if (u.atkAnim > 0.25 && !k.flying && u.kind !== 'archer') {
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(u.x + u.face * 24 * s, sy - 38 * s);
    c.scale(u.face, 1);
    c.strokeStyle = u.team === 'def' ? `rgba(120,210,255,${u.atkAnim * 0.85})` : `rgba(255,95,110,${u.atkAnim * 0.85})`;
    c.lineWidth = 7 * s; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 32 * s, -0.9, 0.8); c.stroke();
    c.restore();
  }
  // vuruş flaşı
  if (u.hitFlash > 0.05) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = u.hitFlash * 0.6;
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(u.x, sy - 35 * s, 18 * s, 32 * s, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  // can barı
  const top = sy - (k.flying ? 70 : u.kind === 'boss' ? 110 : 82) * s;
  if (u.hp < u.maxHp || k.size >= 1.6) {
    const bw = clamp(44 * s, 30, 140), bh = Math.max(5, 7 * ds);
    c.fillStyle = 'rgba(0,0,0,0.6)'; rr(c, u.x - bw / 2 - 2, top - 2, bw + 4, bh + 4, 3); c.fill();
    const pct = clamp(u.hp / u.maxHp, 0, 1);
    c.fillStyle = u.team === 'def' ? '#4ade80' : '#ff4757'; rr(c, u.x - bw / 2, top, bw * pct, bh, 2); c.fill();
  }
  // isim etiketi
  if (u.owner) {
    const fs = Math.round(clamp(19 * ds, 14, 22));
    c.font = `800 ${fs}px ${FONT}`;
    const name = fitText(c, u.owner.nickname, 150);
    const tw = c.measureText(name).width, ar = fs * 0.62;
    const w = tw + ar * 2 + 14, h = fs + 8, x = u.x - w / 2, y = top - h - 6;
    c.fillStyle = 'rgba(8,10,25,0.72)'; rr(c, x, y, w, h, h / 2); c.fill();
    c.strokeStyle = TEAM[u.team].color; c.lineWidth = 2; c.stroke();
    drawAvatar(c, u.owner, x + ar + 4, y + h / 2, ar, null);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(name, x + ar * 2 + 9, y + h / 2 + 1);
  }
}

// ------------------------------------------------------------
//  Sahne çizimi
// ------------------------------------------------------------
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: rand(0, W), y: rand(60, SCR_HORIZON - 70), s: rand(0.6, 1.4), v: rand(6, 18) }));
const twinkles = Array.from({ length: 40 }, () => ({ x: rand(0, W), y: rand(0, SCR_HORIZON - 40), p: rand(0, 6), s: rand(1, 2.4) }));

function drawWorld(c) {
  c.drawImage(bgCanvas, 0, 0);
  // parıldayan yıldızlar
  for (const t of twinkles) {
    const a = 0.3 + 0.7 * Math.abs(Math.sin(G.time * 1.5 + t.p));
    c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.arc(t.x, t.y, t.s, 0, Math.PI * 2); c.fill();
  }
  // bulutlar
  for (const cl of clouds) {
    cl.x += cl.v * (1 / 60); if (cl.x > W + 200) cl.x = -200;
    c.save(); c.globalAlpha = 0.18; c.fillStyle = '#c9b6e8';
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(cl.x + i * 40 * cl.s, cl.y + Math.sin(i * 1.7) * 8 * cl.s, 60 * cl.s, 22 * cl.s, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  // ufuk sisi
  const fg = c.createLinearGradient(0, SCR_HORIZON - 50, 0, SCR_HORIZON + 110);
  fg.addColorStop(0, 'rgba(160,90,140,0)'); fg.addColorStop(0.5, 'rgba(150,90,140,0.22)'); fg.addColorStop(1, 'rgba(150,90,140,0)');
  c.fillStyle = fg; c.fillRect(0, SCR_HORIZON - 50, W, 160);
}

function drawPortal(c) {
  const x = 540, y = HORIZON + 8, t = G.time;
  const pulse = 1 + Math.sin(t * 3) * 0.05 + Math.min(0.3, teamCount('atk') * 0.004);
  c.save();
  c.translate(x, y); c.scale(pulse, pulse * 0.55);
  c.globalCompositeOperation = 'lighter';
  let g = c.createRadialGradient(0, 0, 10, 0, 0, 170);
  g.addColorStop(0, 'rgba(200,80,255,0.55)'); g.addColorStop(0.5, 'rgba(120,20,200,0.25)'); g.addColorStop(1, 'rgba(80,0,150,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 170, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = `rgba(${200 - i * 20},${90 + i * 30},255,${0.55 - i * 0.1})`; c.lineWidth = 6 - i;
    c.beginPath(); c.arc(0, 0, 70 + i * 16, t * (1.5 + i * 0.4) + i, t * (1.5 + i * 0.4) + i + Math.PI * 1.3); c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  g = c.createRadialGradient(0, 0, 0, 0, 0, 72);
  g.addColorStop(0, '#05000a'); g.addColorStop(0.75, '#1f0533'); g.addColorStop(1, 'rgba(90,20,160,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 72, 0, Math.PI * 2); c.fill();
  c.restore();
  if (Math.random() < 0.4) addParticle({ x: x + rand(-90, 90), y: y + rand(-30, 20), vx: rand(-20, 20), vy: rand(-60, -20), life: rand(0.6, 1.2), size: rand(3, 6), color: '#d68bff', add: true });
}

function drawCastle(c) {
  const cx = CASTLE_X, cy = CASTLE_Y, cs = G.castle;
  const pct = cs.hp / cs.max;
  // kale ışık halesi
  c.save(); c.globalCompositeOperation = 'lighter';
  const lg = c.createRadialGradient(540, 1250, 50, 540, 1250, 420);
  lg.addColorStop(0, 'rgba(255,170,80,0.18)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
  c.fillStyle = lg; c.fillRect(120, 830, 840, 840);
  c.restore();
  c.drawImage(castleCanvas, cx, cy);
  if (pct < 0.8) { c.save(); c.globalAlpha = clamp((0.8 - pct) / 0.6, 0, 1); c.drawImage(crackCanvas, cx, cy); c.restore(); }
  if (pct < 0.45) { c.save(); c.globalAlpha = clamp((0.45 - pct) * 1.2, 0, 0.45); c.drawImage(castleDarkCanvas, cx, cy); c.restore(); }
  if (cs.flash > 0) { c.save(); c.globalAlpha = cs.flash * 0.55; c.drawImage(castleFlashCanvas, cx, cy); c.restore(); }
  // pencere parıltısı
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const w of castleWindows) {
    const f = 0.25 + 0.1 * Math.sin(G.time * 7 + w.x);
    const g = c.createRadialGradient(cx + w.x, cy + w.y, 2, cx + w.x, cy + w.y, 40);
    g.addColorStop(0, `rgba(255,190,90,${f})`); g.addColorStop(1, 'rgba(255,190,90,0)');
    c.fillStyle = g; c.fillRect(cx + w.x - 40, cy + w.y - 40, 80, 80);
  }
  // meşaleler
  for (const t of castleTorches) {
    const fx = cx + t.x, fy = cy + t.y - 8;
    const fl = 1 + Math.sin(G.time * 13 + t.x) * 0.15 + Math.random() * 0.1;
    const g = c.createRadialGradient(fx, fy, 1, fx, fy, 60 * fl);
    g.addColorStop(0, 'rgba(255,200,90,0.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(fx, fy, 60 * fl, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd56b'; c.beginPath(); c.ellipse(fx, fy, 5 * fl, 10 * fl, 0, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  // bayraklar
  drawFlag(c, cx + 105, cy + 20, 60, TEAM.def.color);
  drawFlag(c, cx + 535, cy + 20, 60, TEAM.def.color);
  drawFlag(c, cx + 320, cy - 5, 80, '#ffd23f');
  // yangın / duman
  if (pct < 0.5 && G.phase !== 'intro') {
    const spots = [[105, 150], [535, 160], [320, 110], [220, 260], [430, 280]];
    const n = pct < 0.25 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const [sx, sy] = spots[i];
      if (Math.random() < 0.6) addParticle({ x: cx + sx + rand(-14, 14), y: cy + sy, vx: rand(-15, 15), vy: rand(-140, -60), life: rand(0.4, 0.8), size: rand(10, 20), color: ['#ff9f1c', '#ffd23f', '#ff4d00'][randi(0, 2)], add: true });
      if (Math.random() < 0.15) addParticle({ x: cx + sx, y: cy + sy - 20, vx: rand(-10, 25), vy: rand(-70, -40), life: rand(1.5, 2.5), size: rand(20, 35), color: 'rgba(40,35,45,0.4)', shape: 'smoke' });
    }
  }
}

function drawFlag(c, x, y, h, color) {
  c.save();
  c.strokeStyle = '#2a2233'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
  c.fillStyle = '#e9c45a'; c.beginPath(); c.arc(x, y - h, 4, 0, Math.PI * 2); c.fill();
  c.fillStyle = color; c.beginPath();
  const t = G.time * 5;
  c.moveTo(x, y - h + 4);
  for (let i = 0; i <= 10; i++) c.lineTo(x + i * 5, y - h + 4 + Math.sin(t + i * 0.6) * 4 * (i / 10));
  for (let i = 10; i >= 0; i--) c.lineTo(x + i * 5, y - h + 30 + Math.sin(t + i * 0.6) * 4 * (i / 10));
  c.closePath(); c.fill(); c.lineWidth = 2; c.stroke();
  c.restore();
}

function drawShield(c) {
  const cs = G.castle;
  const holy = cs.holyT > 0, on = holy || cs.shieldT > 0;
  if (!on) return;
  const remain = holy ? cs.holyT : cs.shieldT;
  const blink = remain < 2 ? (Math.sin(G.time * 20) > 0 ? 1 : 0.3) : 1;
  const col = holy ? [255, 216, 107] : [110, 200, 255];
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = blink;
  const x = 540, y = 1500, rx = 420, ry = 560;
  const g = c.createRadialGradient(x, y - 200, 100, x, y - 200, 600);
  g.addColorStop(0, `rgba(${col},0.02)`); g.addColorStop(0.75, `rgba(${col},0.10)`); g.addColorStop(1, `rgba(${col},0.35)`);
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = `rgba(${col},0.85)`; c.lineWidth = 5; c.shadowColor = `rgb(${col})`; c.shadowBlur = 25;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.stroke();
  c.shadowBlur = 0;
  // altıgen desen şeritleri
  c.strokeStyle = `rgba(${col},0.18)`; c.lineWidth = 2;
  for (let i = 1; i < 6; i++) { c.beginPath(); c.ellipse(x, y, rx * i / 6, ry, 0, Math.PI, 0); c.stroke(); }
  for (let i = 1; i < 5; i++) { const yy = y - ry * i / 5; const w = rx * Math.sqrt(1 - Math.pow(i / 5, 2)); c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x + w, yy); c.stroke(); }
  // tarama ışığı
  const sweep = (G.time * 0.8) % 1;
  c.strokeStyle = `rgba(${col},0.5)`; c.lineWidth = 8;
  c.beginPath(); c.ellipse(x, y, rx * sweep, ry, 0, Math.PI, 0); c.stroke();
  c.restore();
  // süre etiketi
  c.save();
  c.font = `900 30px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const label = `${holy ? '✨ ÖLÜMSÜZ' : '🛡️ KALKAN'} ${Math.ceil(remain)}s`;
  c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.strokeText(label, 540, 920);
  c.fillStyle = `rgb(${col})`; c.fillText(label, 540, 920);
  c.restore();
}

function drawProjectiles(c) {
  for (const p of G.projectiles) {
    const pos = projPos(p);
    if (p.kind === 'arrow') {
      const t2 = Math.min(1, p.t + 0.03), p2 = projPos({ ...p, t: t2 });
      const a = Math.atan2(p2.y - pos.y, p2.x - pos.x);
      c.save(); c.translate(pos.x, pos.y); c.rotate(a);
      c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.moveTo(-22, 0); c.lineTo(8, 0); c.stroke();
      c.fillStyle = '#e8e8e8'; c.beginPath(); c.moveTo(14, 0); c.lineTo(6, -4); c.lineTo(6, 4); c.closePath(); c.fill();
      c.fillStyle = '#ff5a6e'; c.fillRect(-24, -3, 6, 6);
      c.restore();
    } else {
      c.save(); c.globalCompositeOperation = 'lighter';
      const meteor = p.kind === 'meteor';
      const g = c.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, p.size * 2.4);
      g.addColorStop(0, meteor ? 'rgba(255,250,220,1)' : 'rgba(255,220,255,1)');
      g.addColorStop(0.3, meteor ? 'rgba(255,160,40,0.9)' : 'rgba(200,80,255,0.9)');
      g.addColorStop(1, meteor ? 'rgba(255,60,0,0)' : 'rgba(120,0,200,0)');
      c.fillStyle = g; c.beginPath(); c.arc(pos.x, pos.y, p.size * 2.4, 0, Math.PI * 2); c.fill();
      c.restore();
      if (meteor) { c.fillStyle = '#5a3a2a'; c.beginPath(); c.arc(pos.x, pos.y, p.size * 0.55, 0, Math.PI * 2); c.fill(); }
      // hedef işareti
      if (meteor) {
        c.save(); c.strokeStyle = `rgba(255,80,40,${0.3 + 0.5 * p.t})`; c.lineWidth = 3;
        c.beginPath(); c.ellipse(p.tx, p.ty, 50 * (1.4 - p.t * 0.4), 18 * (1.4 - p.t * 0.4), 0, 0, Math.PI * 2); c.stroke(); c.restore();
      }
    }
  }
}

function drawParticles(c, dt) {
  const ps = G.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
    p.vy += p.grav * dt; p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60);
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  // normal
  c.save();
  for (const p of ps) {
    if (p.add) continue;
    const a = p.life / p.max;
    if (p.shape === 'smoke') {
      c.globalAlpha = a * 0.9; c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); c.fill();
    } else if (p.shape === 'rock') {
      c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.color;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8); c.restore();
    } else {
      c.globalAlpha = a; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
  // ışıltılı
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const p of ps) {
    if (!p.add) continue;
    const a = p.life / p.max;
    c.globalAlpha = a;
    c.fillStyle = p.color;
    if (p.shape === 'plus') {
      const s = p.size;
      c.fillRect(p.x - s / 2, p.y - s * 1.5, s, s * 3); c.fillRect(p.x - s * 1.5, p.y - s / 2, s * 3, s);
    } else {
      c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + a * 0.6)), 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

function drawBolts(c, dt) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i];
    b.life -= dt; if (b.life <= 0) { G.bolts.splice(i, 1); continue; }
    const a = b.life / b.max;
    const path = (pts) => { c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (const p of pts) c.lineTo(p.x, p.y); c.stroke(); };
    c.strokeStyle = `rgba(120,180,255,${0.35 * a})`; c.lineWidth = 26; path(b.pts);
    c.strokeStyle = `rgba(170,210,255,${0.7 * a})`; c.lineWidth = 10; path(b.pts);
    c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 4; path(b.pts);
    c.lineWidth = 2; for (const br of b.branches) { c.strokeStyle = `rgba(200,230,255,${0.8 * a})`; path(br); }
  }
  c.restore();
}

function drawRings(c, dt) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i];
    r.life -= dt; if (r.life <= 0) { G.rings.splice(i, 1); continue; }
    const t = 1 - r.life / r.maxLife;
    c.globalAlpha = 1 - t; c.strokeStyle = r.color; c.lineWidth = r.w * (1 - t) + 1;
    c.beginPath(); c.ellipse(r.x, r.y, r.r + (r.max - r.r) * t, (r.r + (r.max - r.r) * t) * 0.45, 0, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}

function drawFloaters(c, dt) {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.life -= dt; if (f.life <= 0) { G.floaters.splice(i, 1); continue; }
    const t = 1 - f.life / f.max;
    const y = f.y - t * 70, sc = t < 0.15 ? easeOutBack(t / 0.15) : 1;
    c.globalAlpha = Math.min(1, f.life * 2);
    c.font = `900 ${Math.round(f.size * sc)}px ${FONT}`;
    c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(f.text, f.x, y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, y);
  }
  c.restore();
}

function drawHearts(c, dt) {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = G.hearts.length - 1; i >= 0; i--) {
    const h = G.hearts[i];
    h.life -= dt; if (h.life <= 0) { G.hearts.splice(i, 1); continue; }
    h.x += (h.vx + Math.sin(G.time * 4 + h.wob) * 40) * dt; h.y += h.vy * dt;
    c.globalAlpha = Math.min(1, h.life);
    c.fillStyle = `hsl(${h.hue},90%,62%)`;
    const s = h.size / 30;
    c.save(); c.translate(h.x, h.y); c.scale(s, s);
    c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-26, -8, -12, -26, 0, -12); c.bezierCurveTo(12, -26, 26, -8, 0, 10); c.fill();
    c.restore();
  }
  c.restore();
}

// ------------------------------------------------------------
//  Arayüz (HUD)
// ------------------------------------------------------------
function glassPanel(c, x, y, w, h, r, border) {
  c.save();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(22,20,48,0.86)'); g.addColorStop(1, 'rgba(10,10,26,0.9)');
  c.fillStyle = g; rr(c, x, y, w, h, r); c.fill();
  c.lineWidth = 2.5; c.strokeStyle = border || 'rgba(233,196,90,0.65)'; c.stroke();
  c.restore();
}

function drawHUD(c) {
  // ---- Başlık (TikTok üst çubuğu bölgesinde süs başlığı; tüm kritik veriler y>=224 güvenli alanda)
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 54px ${FONT_B}`;
  const tg = c.createLinearGradient(0, 152, 0, 210);
  tg.addColorStop(0, '#fff6c8'); tg.addColorStop(0.5, '#ffd23f'); tg.addColorStop(1, '#e08a00');
  c.lineWidth = 8; c.strokeStyle = '#2a1405'; c.strokeText('KALE KUŞATMASI', 540, 184);
  c.fillStyle = tg; c.fillText('KALE KUŞATMASI', 540, 184);
  c.font = `32px ${EMOJI}`; c.fillText('⚔️', 225, 184); c.fillText('⚔️', 855, 184);
  c.restore();

  // ---- Bilgi satırı (Güvenli alan üst sınırı y=224)
  const rowY = 224;
  const curLike = Math.max(G.likeAcc.def, G.likeAcc.atk);
  const curGoal = Math.max(G.goalAcc.def, G.goalAcc.atk);
  glassPanel(c, 24, rowY, 250, 46, 23);
  glassPanel(c, 286, rowY, 220, 46, 23, G.timeLeft < 30 && G.phase === 'battle' ? '#ff5a5a' : null);
  glassPanel(c, 518, rowY, 274, 46, 23, 'rgba(255,110,160,0.65)');
  glassPanel(c, 804, rowY, 252, 46, 23);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ffe28a'; c.font = `900 22px ${FONT}`; c.fillText(`SEVİYE ${G.level} • ⚡${curGoal}/25`, 149, rowY + 24);
  const tl = Math.max(0, Math.ceil(G.timeLeft));
  const mm = String(Math.floor(tl / 60)).padStart(2, '0'), ss = String(tl % 60).padStart(2, '0');
  c.fillStyle = G.timeLeft < 30 && G.phase === 'battle' ? (Math.sin(G.time * 8) > 0 ? '#ff6b6b' : '#fff') : '#ffffff';
  c.font = `900 30px ${FONT}`; c.fillText(`⏳ ${mm}:${ss}`, 396, rowY + 24);
  c.fillStyle = '#ffb3d1'; c.font = `900 22px ${FONT}`; c.fillText(`❤️ ${fmt(G.totalLikes)} (${curLike}/30)`, 655, rowY + 24);
  c.font = `900 24px ${FONT}`;
  c.fillStyle = TEAM.def.color; c.fillText(`🛡️${G.wins.def}`, 885, rowY + 24);
  c.fillStyle = '#fff'; c.fillText('-', 930, rowY + 24);
  c.fillStyle = TEAM.atk.color; c.fillText(`${G.wins.atk}💀`, 975, rowY + 24);
  c.restore();

  // ---- Kale can barı (y=278..334)
  const bx = 24, by = 278, bw = 1032, bh = 56;
  const cs = G.castle, pct = clamp(cs.hp / cs.max, 0, 1);
  G.hpVis = G.hpVis == null ? pct : lerp(G.hpVis, pct, 0.06);
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.68)'; rr(c, bx - 5, by - 5, bw + 10, bh + 10, 20); c.fill();
  c.strokeStyle = '#e9c45a'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#2a0d14'; rr(c, bx, by, bw, bh, 16); c.fill();
  if (G.hpVis > pct) { c.fillStyle = '#ffdf7a'; rr(c, bx, by, bw * G.hpVis, bh, 16); c.fill(); }
  const hg = c.createLinearGradient(0, by, 0, by + bh);
  const col = pct > 0.5 ? ['#7dffa8', '#1fbf5a', '#0f7a37'] : pct > 0.25 ? ['#ffe27a', '#f0a81c', '#a86a00'] : ['#ff8a8a', '#e8283c', '#8a0d1c'];
  hg.addColorStop(0, col[0]); hg.addColorStop(0.5, col[1]); hg.addColorStop(1, col[2]);
  if (pct > 0) { c.fillStyle = hg; rr(c, bx, by, Math.max(32, bw * pct), bh, 16); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.22)'; rr(c, bx + 8, by + 5, Math.max(0, bw * pct - 16), bh * 0.32, 10); c.fill();
  if (cs.shieldT > 0 || cs.holyT > 0) { c.strokeStyle = cs.holyT > 0 ? '#ffd86b' : '#7cd4ff'; c.lineWidth = 5; c.shadowColor = c.strokeStyle; c.shadowBlur = 16; rr(c, bx - 2, by - 2, bw + 4, bh + 4, 18); c.stroke(); c.shadowBlur = 0; }
  c.textBaseline = 'middle';
  c.font = `34px ${EMOJI}`; c.textAlign = 'left'; c.fillText('🏰', bx + 14, by + bh / 2 + 2);
  c.font = `900 30px ${FONT}`; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.75)';
  const nm = fitText(c, `${settings.streamerName}'IN KALESİ`, 560);
  c.strokeText(nm, bx + 64, by + bh / 2 + 1); c.fillStyle = '#fff'; c.fillText(nm, bx + 64, by + bh / 2 + 1);
  c.textAlign = 'right';
  const hpText = `${fmt(cs.hp)} / ${fmt(cs.max)}`;
  c.strokeText(hpText, bx + bw - 18, by + bh / 2 + 1); c.fillText(hpText, bx + bw - 18, by + bh / 2 + 1);
  c.restore();

  // ---- Takım güç barı (halat çekme, y=342..384)
  const ty = 342, tw = 1032, th = 42, tx = 24;
  const tot = G.power.def + G.power.atk;
  const ratio = tot > 0 ? G.power.def / tot : 0.5;
  G.tugVis = G.tugVis == null ? ratio : lerp(G.tugVis, ratio, 0.08);
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.58)'; rr(c, tx - 4, ty - 4, tw + 8, th + 8, 25); c.fill();
  c.save(); rr(c, tx, ty, tw, th, 21); c.clip();
  let g = c.createLinearGradient(tx, 0, tx + tw * G.tugVis, 0); g.addColorStop(0, TEAM.def.color2); g.addColorStop(1, TEAM.def.color);
  c.fillStyle = g; c.fillRect(tx, ty, tw * G.tugVis, th);
  g = c.createLinearGradient(tx + tw * G.tugVis, 0, tx + tw, 0); g.addColorStop(0, TEAM.atk.color); g.addColorStop(1, TEAM.atk.color2);
  c.fillStyle = g; c.fillRect(tx + tw * G.tugVis, ty, tw * (1 - G.tugVis), th);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(tx, ty + 3, tw, th * 0.35);
  c.restore();
  const mx = tx + tw * G.tugVis;
  c.save(); c.translate(mx, ty + th / 2);
  c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 16; c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  c.font = `20px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⚔️', 0, 1);
  c.restore();
  c.font = `900 22px ${FONT}`; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.65)';
  c.textAlign = 'left'; let txt = `🛡️ KORU (${G.members.def}) ${fmt(G.power.def)}💎`;
  c.strokeText(txt, tx + 16, ty + th / 2 + 1); c.fillStyle = '#fff'; c.fillText(txt, tx + 16, ty + th / 2 + 1);
  c.textAlign = 'right'; txt = `${fmt(G.power.atk)}💎 (${G.members.atk}) YIK 💀`;
  c.strokeText(txt, tx + tw - 16, ty + th / 2 + 1); c.fillText(txt, tx + tw - 16, ty + th / 2 + 1);
  c.restore();

  drawBottomPanel(c);
  if (settings.showRightGuide) drawGiftColumns(c);
  // Dinamik Kombo / Boss / Şampiyon çubuğu (y=390..422, savaş alanı üzerinde)
  const barX = FIELD_CX;
  if (G.combo.timer > 0 && G.combo.count >= 2) {
    const pct = clamp(G.combo.timer / G.combo.maxT, 0, 1);
    const mult = G.combo.count >= 20 ? '3x GÜÇ!' : G.combo.count >= 8 ? '2x GÜÇ!' : 'KOMBO!';
    c.save();
    c.fillStyle = 'rgba(15,10,30,0.9)'; rr(c, barX - 210, 390, 420, 32, 16); c.fill();
    c.fillStyle = G.combo.count >= 8 ? '#ff9f1c' : '#ffd23f'; rr(c, barX - 206, 393, Math.max(24, 412 * pct), 26, 13); c.fill();
    c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = '#000';
    const ct = `🔥 ${G.combo.count}x HEDİYE KOMBO • ${mult}`;
    c.strokeText(ct, barX, 407); c.fillStyle = '#fff'; c.fillText(ct, barX, 407);
    c.restore();
  } else {
    const activeBoss = G.units.find((u) => !u.dead && u.kind === 'boss');
    if (activeBoss) {
      const bp = clamp(activeBoss.hp / activeBoss.maxHp, 0, 1);
      c.save();
      c.fillStyle = 'rgba(20,0,10,0.9)'; rr(c, barX - 230, 390, 460, 32, 16); c.fill();
      c.fillStyle = '#e11d48'; rr(c, barX - 226, 393, Math.max(20, 452 * bp), 26, 13); c.fill();
      c.strokeStyle = '#fda4af'; c.lineWidth = 2; rr(c, barX - 230, 390, 460, 32, 16); c.stroke();
      c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#fff'; c.fillText(`👹 İBLİS LORDU: ${fmt(activeBoss.hp)} / ${fmt(activeBoss.maxHp)}`, barX, 407);
      c.restore();
    } else if (G.lastChamp && G.lastChamp.user) {
      c.save();
      c.font = `800 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const ctxt = `👑 SON TURUN ŞAMPİYONU: ${fitText(c, G.lastChamp.user.nickname, 260)}`;
      const w = Math.min(460, c.measureText(ctxt).width + 38);
      c.fillStyle = 'rgba(20,16,42,0.88)'; rr(c, barX - w / 2, 391, w, 30, 15); c.fill();
      c.strokeStyle = '#ffd23f'; c.lineWidth = 1.8; c.stroke();
      c.fillStyle = '#ffe28a'; c.fillText(ctxt, barX, 407);
      c.restore();
    }
  }
  drawToasts(c);
  drawBanner(c);
}

function drawGiftColumns(c) {
  const gy = 446, gw = COL_W, rowH = 144, gap = 10, startY = gy + 42;
  const cols = [
    { gx: COL_LX, title: '🎁 HEDİYELER', start: 0, count: 3, bg: 'rgba(12,10,32,0.94)', brd: 'rgba(233,196,90,0.88)' },
    { gx: COL_RX, title: '🔥 BÜYÜK GÜÇ', start: 3, count: 3, bg: 'rgba(28,12,26,0.94)', brd: 'rgba(255,180,70,0.90)' },
  ];
  c.save();
  for (const col of cols) {
    const gx = col.gx;
    c.fillStyle = col.bg; rr(c, gx, gy, gw, 34, 11); c.fill();
    c.strokeStyle = col.brd; c.lineWidth = 2.5; c.stroke();
    c.font = `900 20px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe28a'; c.fillText(col.title, gx + gw / 2, gy + 18);

    for (let k = 0; k < col.count; k++) {
      const i = col.start + k;
      const t = TIERS[i];
      const y = startY + k * (rowH + gap);
      const hot = G.tierPulse && G.tierPulse[i] > 0 ? G.tierPulse[i] : 0;
      const g = c.createLinearGradient(gx, y, gx, y + rowH);
      g.addColorStop(0, i >= 4 ? 'rgba(72,46,14,0.94)' : 'rgba(18,18,48,0.92)');
      g.addColorStop(1, 'rgba(8,8,24,0.96)');
      c.fillStyle = g; rr(c, gx, y, gw, rowH, 15); c.fill();
      c.lineWidth = 2.5 + hot * 3.5;
      c.strokeStyle = hot > 0 ? `rgba(255,225,110,${0.72 + hot * 0.28})` : (i >= 4 ? 'rgba(255,210,80,0.7)' : 'rgba(140,150,230,0.55)');
      if (hot > 0) { c.shadowColor = '#ffd23f'; c.shadowBlur = 20 * hot; }
      c.stroke(); c.shadowBlur = 0;

      // 60x60 HD hediye ikonu + isim ve jeton
      drawTierIcon(c, i, gx + 8, y + 8, 60);
      c.textAlign = 'left';
      c.font = `900 18px ${FONT}`; c.fillStyle = '#fff'; c.fillText(fitText(c, t.name, gw - 82), gx + 74, y + 26);
      c.font = `900 19px ${FONT}`; c.fillStyle = '#ffe28a'; c.fillText(`${t.label} 💎`, gx + 74, y + 52);

      // Geniş, mobilden bile rahat okunan KORU / YIK satırları
      c.font = `800 17px ${FONT}`;
      c.fillStyle = 'rgba(63,169,255,0.28)'; rr(c, gx + 8, y + 76, gw - 16, 28, 8); c.fill();
      c.fillStyle = '#bce3ff'; c.fillText(fitText(c, '🛡 ' + t.def, gw - 28), gx + 14, y + 90);
      c.fillStyle = 'rgba(255,74,90,0.28)'; rr(c, gx + 8, y + 109, gw - 16, 28, 8); c.fill();
      c.fillStyle = '#ffbac2'; c.fillText(fitText(c, '💀 ' + t.atk, gw - 28), gx + 14, y + 123);
    }
  }
  c.restore();
}

function drawBottomPanel(c) {
  c.save();
  // Yorum CTA barı (y=1256..1310, TikTok alt sohbet kutusunun hemen üstünde)
  const ctaY = 1256;
  glassPanel(c, 24, ctaY, 1032, 54, 16, 'rgba(233,196,90,0.75)');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 32px ${FONT}`;
  const blink = 0.8 + 0.2 * Math.sin(G.time * 4);
  c.globalAlpha = blink;
  c.fillStyle = '#fff'; c.fillText('💬 YORUMA YAZ:', 205, ctaY + 28);
  c.fillStyle = TEAM.def.color; c.fillText('1 = KORU 🛡️', 530, ctaY + 28);
  c.fillStyle = '#ffffff66'; c.fillText('|', 700, ctaY + 28);
  c.fillStyle = TEAM.atk.color; c.fillText('2 = YIK 💀', 875, ctaY + 28);
  c.globalAlpha = 1;

  // Liderlik tabloları (y=1320..1475, tekrar eden küçük hediye kartları yok)
  const ly = 1320;
  drawLeaderboard(c, 24, ly, 508, 155, 'def');
  drawLeaderboard(c, 548, ly, 508, 155, 'atk');

  // Alt sessiz not (y=1504, TikTok yorum alanı temiz bırakılır)
  c.font = `700 20px ${FONT}`; c.fillStyle = 'rgba(212,206,240,0.55)';
  c.fillText('🎯 Ekrana tıkla = Ok at  •  Takımsız hediyeler = KORU', 540, 1504);
  c.restore();
}

function topOf(team, n) {
  return [...G.roundScore[team].entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, pts]) => ({ user: G.users.get(id) || { nickname: '?' }, pts }));
}

function drawLeaderboard(c, x, y, w, h, team) {
  const T = TEAM[team];
  c.save();
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, team === 'def' ? 'rgba(30,80,170,0.45)' : 'rgba(150,20,40,0.45)'); g.addColorStop(1, 'rgba(15,14,35,0.6)');
  c.fillStyle = g; rr(c, x, y, w, h, 14); c.fill();
  c.strokeStyle = T.color; c.lineWidth = 2; c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = `900 21px ${FONT}`; c.fillStyle = T.color;
  c.fillText(fitText(c, `${T.icon} EN İYİ ${T.name}`, w - 26), x + 14, y + 20);
  const list = topOf(team, 3);
  const rowH = (h - 40) / 3;
  const medals = ['🥇', '🥈', '🥉'];
  for (let i = 0; i < 3; i++) {
    const ry = y + 40 + i * rowH + rowH / 2;
    c.font = `24px ${EMOJI}`; c.fillText(medals[i], x + 10, ry);
    if (list[i]) {
      drawAvatar(c, list[i].user, x + 64, ry, 16, T.color);
      c.font = `800 20px ${FONT}`; c.fillStyle = '#fff';
      c.fillText(fitText(c, list[i].user.nickname, Math.max(90, w - 175)), x + 88, ry + 1);
      c.textAlign = 'right'; c.fillStyle = '#ffe28a'; c.fillText(`${fmt(list[i].pts)} 💎`, x + w - 14, ry + 1); c.textAlign = 'left';
    } else {
      c.font = `italic 600 18px ${FONT}`; c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillText(fitText(c, 'Burası senin olabilir!', w - 65), x + 50, ry + 1);
    }
  }
  c.restore();
}

function drawToasts(c) {
  let y = 954;
  for (let i = 0; i < G.toasts.length; i++) {
    const t = G.toasts[i];
    const T = TEAM[t.team];
    const inT = Math.min(1, t.t / 0.25), outT = Math.min(1, t.life / 0.4);
    const slide = (1 - easeOutBack(inT)) * -320;
    c.save();
    c.globalAlpha = outT;
    const gi = t.gift && giftImage(t.gift.image);
    const textMax = gi ? 155 : 196;
    c.font = `800 17px ${FONT}`;
    const nameW = Math.min(textMax, c.measureText(t.user.nickname).width);
    c.font = `700 16px ${FONT}`;
    const text = fitText(c, t.text, textMax);
    const w = Math.min(266, Math.max(nameW, c.measureText(text).width) + 68 + (gi ? 46 : 12)), h = 66, x = 14 + slide;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, team2rgba(t.team, 0.92)); g.addColorStop(1, 'rgba(12,12,30,0.82)');
    c.fillStyle = g; rr(c, x, y, w, h, 24); c.fill();
    c.strokeStyle = T.color; c.lineWidth = 2; c.stroke();
    drawAvatar(c, t.user, x + 28, y + 33, 20, '#fff');
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `800 17px ${FONT}`; c.fillStyle = '#fff';
    c.fillText(fitText(c, t.user.nickname, textMax), x + 56, y + 21);
    c.font = `700 16px ${FONT}`; c.fillStyle = '#ffe9a8'; c.fillText(text, x + 56, y + 45);
    if (gi) c.drawImage(gi, x + w - 48, y + 11, 44, 44);
    c.restore();
    y += h + 8;
  }
}
function team2rgba(team, a) { return team === 'def' ? `rgba(26,95,214,${a})` : `rgba(179,18,42,${a})`; }

function drawBanner(c) {
  if (G.splashes.length > 0) return;
  let text = null, color = null;
  const pct = G.castle.hp / G.castle.max;
  if (banner && banner.life > 0) { text = banner.text; color = banner.color; }
  else if (G.phase === 'battle' && G.timeLeft <= 30) { text = '🔥 SON 30 SANİYE: TÜM HEDİYELER 2x GÜÇLÜ! 🔥'; color = '#ffd23f'; }
  else if (G.phase === 'battle' && pct < 0.3) { text = '⚠️ KALE TEHLİKEDE! Hediye at, kaleyi kurtar! ⚠️'; color = '#ff4757'; }
  if (!text) return;
  const cx = FIELD_CX;
  const maxW = settings.showRightGuide ? 580 : 1000;
  const a = banner && banner.life > 0 ? Math.min(1, banner.life * 2, (banner.max - banner.life) * 4) : 0.75 + 0.25 * Math.sin(G.time * 6);
  c.save(); c.globalAlpha = a;
  c.font = `900 26px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.min(maxW, c.measureText(text).width + 50);
  c.fillStyle = 'rgba(0,0,0,0.68)'; rr(c, cx - w / 2, 745 - 26, w, 52, 26); c.fill();
  c.strokeStyle = color; c.lineWidth = 3; c.stroke();
  c.fillStyle = color; c.fillText(fitText(c, text, maxW - 36), cx, 746);
  c.restore();
}

function drawSplashes(c, dt) {
  for (let i = G.splashes.length - 1; i >= 0; i--) {
    const s = G.splashes[i];
    s.life -= dt; if (s.life <= 0) { G.splashes.splice(i, 1); continue; }
  }
  const s = G.splashes[0];
  if (!s) return;
  const t = 1 - s.life / s.max;
  const sc = (t < 0.12 ? easeOutBack(t / 0.12) : 1) * (settings.showRightGuide ? 0.78 : 1);
  const a = Math.min(1, s.life / 0.4);
  const cx = FIELD_CX;
  c.save(); c.globalAlpha = a;
  c.translate(cx, 690); c.scale(sc, sc);
  const g = c.createRadialGradient(0, 0, 10, 0, 0, 440);
  g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(-480, -240, 960, 480);
  if (s.user) drawAvatar(c, s.user, 0, -95, 58, s.color);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 66px ${FONT_B}`;
  c.lineWidth = 11; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(s.title, 0, 18);
  c.fillStyle = s.color; c.shadowColor = s.color; c.shadowBlur = 28; c.fillText(s.title, 0, 18); c.shadowBlur = 0;
  c.font = `800 32px ${FONT}`; c.lineWidth = 7; c.strokeText(s.sub || '', 0, 88); c.fillStyle = '#fff'; c.fillText(s.sub || '', 0, 88);
  c.restore();
}

function drawPhaseOverlay(c) {
  const cx = FIELD_CX;
  if (G.phase === 'intro') {
    const n = Math.max(1, 3 - Math.floor(G.phaseT));
    const t = G.phaseT % 1;
    c.save();
    c.fillStyle = 'rgba(0,0,10,0.34)'; c.fillRect(0, 420, W, 830);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 50px ${FONT_B}`; c.lineWidth = 9; c.strokeStyle = '#000';
    const title = `${G.round}. TUR`;
    c.strokeText(title, cx, 610); c.fillStyle = '#ffe28a'; c.fillText(title, cx, 610);
    c.font = `900 ${Math.round(190 * (1.3 - t * 0.3))}px ${FONT_B}`; c.globalAlpha = 1 - t * 0.6;
    c.strokeText(String(n), cx, 770); c.fillStyle = '#fff'; c.fillText(String(n), cx, 770);
    c.globalAlpha = 1;
    c.font = `800 30px ${FONT}`; c.lineWidth = 6;
    const sub = `Kaleyi ${Math.floor(settings.roundSeconds / 60)} dk koruyun ya da yıkın!`;
    c.strokeText(sub, cx, 930); c.fillStyle = '#fff'; c.fillText(sub, cx, 930);
    c.restore();
  } else if (G.phase === 'end') {
    const win = G.lastWinner === 'def';
    const T = TEAM[G.lastWinner];
    const t = Math.min(1, G.phaseT / 0.5);
    c.save();
    c.fillStyle = `rgba(0,0,10,${0.62 * t})`; c.fillRect(0, 0, W, 1254);
    c.translate(540, 800); c.scale(easeOutBack(t), easeOutBack(t));
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `104px ${EMOJI}`; c.fillText(win ? '🏰' : '💥', 0, -255);
    c.font = `900 76px ${FONT_B}`; c.lineWidth = 11; c.strokeStyle = '#000';
    const title = win ? 'KALE AYAKTA!' : 'KALE DÜŞTÜ!';
    c.strokeText(title, 0, -145); c.fillStyle = win ? '#7dffa8' : '#ff5a6a'; c.shadowColor = c.fillStyle; c.shadowBlur = 28; c.fillText(title, 0, -145); c.shadowBlur = 0;
    c.font = `900 42px ${FONT}`; c.lineWidth = 8;
    const sub = `${T.icon} ${T.name} KAZANDI! ${T.icon}`;
    c.strokeText(sub, 0, -70); c.fillStyle = T.color; c.fillText(sub, 0, -70);
    if (G.mvp && G.mvp.user) {
      glassPanel(c, -290, -15, 580, 215, 28, T.color);
      c.font = `900 30px ${FONT}`; c.fillStyle = '#ffe28a'; c.fillText('⭐ TURUN YILDIZI ⭐', 0, 22);
      drawAvatar(c, G.mvp.user, 0, 96, 48, '#ffd23f');
      c.font = `800 32px ${FONT}`; c.fillStyle = '#fff'; c.fillText(fitText(c, G.mvp.user.nickname, 500), 0, 170);
    }
    c.font = `800 30px ${FONT}`; c.lineWidth = 6; c.strokeStyle = '#000';
    const nx = `Sonraki tur ${Math.max(0, Math.ceil(9 - G.phaseT))} sn içinde • Seviye ${G.level}`;
    c.strokeText(nx, 0, 260); c.fillStyle = '#fff'; c.fillText(nx, 0, 260);
    c.restore();
  }
}

function drawSafeZoneGuide(c) {
  c.save();
  c.fillStyle = 'rgba(255,40,60,0.22)';
  c.fillRect(0, 0, W, 220);
  c.fillRect(0, 1255, W, H - 1255);
  c.font = `900 26px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ff9aa8';
  c.fillText('⚠️ TikTok Üst Bar Alanı (Mobilde Kapanır)', 540, 110);
  c.fillText('⚠️ TikTok Yorumlar & Hediye Alanı (Mobilde Kapanır)', 540, 1580);
  c.strokeStyle = '#4ade80'; c.lineWidth = 4; c.setLineDash([16, 10]);
  c.strokeRect(4, 220, W - 8, 1035);
  c.setLineDash([]);
  c.fillStyle = 'rgba(74,222,128,0.9)'; c.font = `900 20px ${FONT}`;
  c.fillText('✅ GÜVENLİ YAYIN ALANI (1080×1920)', 230, 206);
  c.restore();
}

function drawVignette(c) {
  const pct = G.castle.hp / G.castle.max;
  const g = c.createRadialGradient(540, 960, 500, 540, 960, 1150);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (G.phase === 'battle' && pct < 0.3) {
    const a = (0.3 - pct) * 1.4 * (0.6 + 0.4 * Math.sin(G.time * 5));
    const rg = c.createRadialGradient(540, 960, 400, 540, 960, 1100);
    rg.addColorStop(0, 'rgba(255,0,30,0)'); rg.addColorStop(1, `rgba(255,0,30,${a})`);
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
  }
  if (G.flash && G.flash.a > 0.01) {
    c.save(); c.globalAlpha = G.flash.a; c.fillStyle = G.flash.color; c.fillRect(0, 0, W, H); c.restore();
  }
}

function drawConnBadge(c) {
  if (!socketOk) {
    c.save(); c.font = `700 20px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,0.7)'; rr(c, FIELD_CX - 180, 392, 360, 30, 15); c.fill();
    c.fillStyle = '#ff9a9a'; c.textBaseline = 'middle'; c.fillText('Sunucuya bağlanılıyor...', FIELD_CX, 407); c.restore();
  }
}

// ------------------------------------------------------------
//  Ana döngü
// ------------------------------------------------------------
G.tierPulse = [0, 0, 0, 0, 0, 0];
let last = performance.now();
let fpsAcc = 0, fpsN = 0; G.fps = 60;

function update(dt) {
  G.time += dt;
  G.phaseT += dt;
  updateTimers(dt);
  if (banner) banner.life -= dt;
  for (const t of G.toasts) { t.t += dt; t.life -= dt; }
  G.toasts = G.toasts.filter((t) => t.life > 0);
  if (G.combo.timer > 0) { G.combo.timer -= dt; if (G.combo.timer <= 0) G.combo.count = 0; }
  for (let i = G.clickMarkers.length - 1; i >= 0; i--) {
    G.clickMarkers[i].life -= dt;
    if (G.clickMarkers[i].life <= 0) G.clickMarkers.splice(i, 1);
  }
  for (let i = 0; i < 6; i++) G.tierPulse[i] = Math.max(0, G.tierPulse[i] - dt * 1.2);
  G.castle.flash = Math.max(0, G.castle.flash - dt * 4);
  if (G.flash) G.flash.a = Math.max(0, G.flash.a - dt * 1.8);
  G.shake = Math.max(0, G.shake - dt * 30);

  if (G.phase === 'intro') {
    if (G.phaseT >= 3) beginBattle();
  } else if (G.phase === 'battle') {
    G.timeLeft -= dt;
    if (G.castle.shieldT > 0) G.castle.shieldT -= dt;
    if (G.castle.holyT > 0) G.castle.holyT -= dt;
    if (G.timeLeft <= 10 && Math.ceil(G.timeLeft) !== Math.ceil(G.timeLeft + dt)) SFX.tick();
    if (G.timeLeft <= 0) { G.timeLeft = 0; endRound('def'); }
    if (G.castle.hp / G.castle.max < 0.3) SFX.alarm();
    updatePassive(dt);
    updateTowers(dt);
  } else if (G.phase === 'end') {
    if (G.phaseT >= 9) { G.round++; startRound(); }
  }
  processSpawnQueue(dt);
  processEffects(dt);
  if (G.phase !== 'end') updateUnits(dt);
  updateProjectiles(dt);
}

function drawOuterBackdrop(c) {
  // Tüm ekranı (9:18 mobil veya 16:9 PC) siyah boşluksuz dolduran kesintisiz arka plan
  c.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  const hy = stageY + (SCR_HORIZON + 20) * stageScale;
  const by1 = stageY + 1235 * stageScale;
  const by2 = stageY + 1310 * stageScale;
  const sky = c.createLinearGradient(0, stageY, 0, hy);
  sky.addColorStop(0, '#070a1f'); sky.addColorStop(0.45, '#1b1446'); sky.addColorStop(0.8, '#55245e'); sky.addColorStop(1, '#a8445a');
  c.fillStyle = sky; c.fillRect(0, 0, vw, hy + 1);
  const gr = c.createLinearGradient(0, hy, 0, by2);
  gr.addColorStop(0, '#2b3a2a'); gr.addColorStop(0.35, '#3c5233'); gr.addColorStop(0.75, '#4a6338'); gr.addColorStop(1, '#3a4d2c');
  c.fillStyle = gr; c.fillRect(0, hy, vw, by2 - hy + 1);
  const fade = c.createLinearGradient(0, by1, 0, by2);
  fade.addColorStop(0, 'rgba(10,9,24,0)'); fade.addColorStop(1, '#0a0918');
  c.fillStyle = fade; c.fillRect(0, by1, vw, by2 - by1 + 1);
  const bot = c.createLinearGradient(0, by2, 0, Math.max(by2 + 1, Math.min(vh, stageY + H * stageScale)));
  bot.addColorStop(0, '#0a0918'); bot.addColorStop(1, '#060610');
  c.fillStyle = bot; c.fillRect(0, by2, vw, Math.max(0, vh - by2));
}

function drawWideSidebars(c) {
  // PC / 16:9 geniş ekranlarda sol ve sağ boşluklara net bilgi kartları (tekrarsız)
  if (stageX < 180) return;
  c.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
  const pad = 20, lw = Math.min(340, stageX - pad * 2);
  const sc = lw / 320;
  // Sol yan panel: Nasıl Oynanır + Canlı Takım & Beğeni Durumu
  c.save();
  c.translate(Math.max(pad, (stageX - lw) / 2), Math.max(24, vh * 0.14));
  c.scale(sc, sc);
  glassPanel(c, 0, 0, 320, 480, 20, 'rgba(233,196,90,0.65)');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 24px ${FONT}`; c.fillStyle = '#ffe28a'; c.fillText('⚔️ NASIL OYNANIR?', 160, 36);
  c.font = `800 19px ${FONT}`;
  c.fillStyle = 'rgba(63,169,255,0.2)'; rr(c, 18, 66, 284, 50, 12); c.fill();
  c.fillStyle = '#9fd4ff'; c.fillText('💬 Yoruma 1 yaz = KORU 🛡️', 160, 91);
  c.fillStyle = 'rgba(255,74,90,0.2)'; rr(c, 18, 126, 284, 50, 12); c.fill();
  c.fillStyle = '#ffb3bb'; c.fillText('💬 Yoruma 2 yaz = YIK 💀', 160, 151);
  c.font = `700 16px ${FONT}`; c.fillStyle = '#d4cef0';
  c.fillText('🎯 Ekrana tıkla = Kaleden ok at!', 160, 198);
  c.fillText('❤️ Her 30 beğeni ekstra saldırı!', 160, 224);
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(24, 248, 272, 2);
  c.font = `900 20px ${FONT}`; c.fillStyle = '#fff'; c.fillText('CANLI TAKIM DURUMU', 160, 276);
  c.font = `800 21px ${FONT}`;
  c.fillStyle = TEAM.def.color; c.fillText(`🛡️ KORU: ${G.members.def} kişi • ${fmt(G.power.def)}💎`, 160, 314);
  c.fillStyle = TEAM.atk.color; c.fillText(`💀 YIK: ${G.members.atk} kişi • ${fmt(G.power.atk)}💎`, 160, 350);
  c.font = `800 18px ${FONT}`; c.fillStyle = '#ffb3d1';
  c.fillText(`❤️ Toplam Beğeni: ${fmt(G.totalLikes)}`, 160, 392);
  c.fillStyle = '#ffe28a';
  c.fillText(`⚡ Süper Dalga: ${Math.max(G.goalAcc.def, G.goalAcc.atk)}/25 🎁`, 160, 424);
  c.fillText(`🏰 Kale: ${fmt(G.castle.hp)} / ${fmt(G.castle.max)}`, 160, 456);
  c.restore();

  // Sağ yan panel: En İyi Oyuncular (PC izleyicileri için büyütülmüş liderlik)
  const rx = stageX + W * stageScale + Math.max(pad, (stageX - lw) / 2);
  c.save();
  c.translate(rx, Math.max(24, vh * 0.14));
  c.scale(sc, sc);
  glassPanel(c, 0, 0, 320, 480, 20, 'rgba(233,196,90,0.65)');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 23px ${FONT}`; c.fillStyle = '#ffe28a'; c.fillText('🏆 EN İYİ OYUNCULAR', 160, 34);
  drawLeaderboard(c, 14, 62, 292, 194, 'def');
  drawLeaderboard(c, 14, 270, 292, 194, 'atk');
  c.restore();
}

function render(dt) {
  const c = ctx;
  drawOuterBackdrop(c);
  c.setTransform(stageScale * pixelScale, 0, 0, stageScale * pixelScale, stageX * pixelScale, stageY * pixelScale);
  drawWorld(c);

  // Savaş dünyası (TikTok güvenli alanına göre ölçekli ve hizalı)
  c.save();
  if (G.shake > 0.5) c.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  c.translate(WORLD_OX, WORLD_OY);
  c.scale(WORLD_S, WORLD_S);
  drawPortal(c);
  drawCastle(c);
  const sorted = G.units.slice().sort((a, b) => (a.y + (KINDS[a.kind].flying ? 2000 : 0)) - (b.y + (KINDS[b.kind].flying ? 2000 : 0)));
  for (const u of sorted) drawUnit(c, u);
  drawShield(c);
  drawProjectiles(c);
  for (const m of G.clickMarkers) {
    const a = m.life / 0.45;
    c.save(); c.globalAlpha = a; c.strokeStyle = '#ffe28a'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(m.x, m.y, 20 * (1.4 - a * 0.4), 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(m.x - 12, m.y); c.lineTo(m.x + 12, m.y); c.moveTo(m.x, m.y - 12); c.lineTo(m.x, m.y + 12); c.stroke();
    c.restore();
  }
  drawRings(c, dt);
  drawParticles(c, dt);
  drawBolts(c, dt);
  drawFloaters(c, dt);
  c.restore();

  drawVignette(c);
  drawHUD(c);
  drawHearts(c, dt);
  drawSplashes(c, dt);
  drawPhaseOverlay(c);
  drawConnBadge(c);
  if (settings.showSafeZone) drawSafeZoneGuide(c);
  if (G.paused) {
    c.save(); c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, W, H);
    c.font = `900 90px ${FONT_B}`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText('DURAKLATILDI', 540, 820); c.restore();
  }
  drawWideSidebars(c);
}

function frame(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  try {
    if (!G.paused) update(dt);
    render(G.paused ? 0 : dt);
  } catch (e) { console.error('Döngü hatası:', e); G.lastError = String(e && e.stack || e); }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------
//  Ağ bağlantısı
// ------------------------------------------------------------
let socketOk = false, socket = null;
function setupSocket() {
  if (typeof io === 'undefined') return;
  socket = io({ reconnection: true, reconnectionDelay: 1000 });
  socket.on('connect', () => { socketOk = true; });
  socket.on('disconnect', () => { socketOk = false; });
  socket.on('game-event', (evt) => {
    try {
      handleEvent(evt);
      if (evt.type === 'gift' && evt.gift) G.tierPulse[tierOf(evt.gift.diamonds)] = 1;
    } catch (e) { console.error('Olay hatası', e, evt); G.lastError = String(e && e.stack || e); }
  });
  socket.on('status', (st) => { G.connected = st.state === 'connected'; if (st.state === 'connected' && st.username && (settings.streamerName === 'YAYINCI' || settings.streamerName.startsWith('@'))) settings.streamerName = '@' + st.username; });
  socket.on('config', (cfg) => { if (cfg && cfg.game) applySettings(cfg.game); });
  socket.on('game-settings', (g) => applySettings(g));
  socket.on('game-control', (cmd) => {
    if (!cmd) return;
    if (cmd.action === 'reset') { G.level = 1; G.round = 1; G.wins = { def: 0, atk: 0 }; G.sessionScore.clear(); startRound(); }
    else if (cmd.action === 'pause') G.paused = !G.paused;
    else if (cmd.action === 'next') { if (G.phase === 'battle') endRound(G.castle.hp / G.castle.max > 0.5 ? 'def' : 'atk'); else { G.round++; startRound(); } }
    else if (cmd.action === 'heal') healCastle(G.castle.max);
    else if (cmd.action === 'clearTeams') { G.teams.clear(); G.members = { def: 0, atk: 0 }; }
  });
  setInterval(() => {
    if (!socketOk) return;
    socket.emit('game-state', {
      phase: G.phase, level: G.level, round: G.round, timeLeft: Math.round(G.timeLeft),
      hp: Math.round(G.castle.hp), max: G.castle.max, units: { def: teamCount('def'), atk: teamCount('atk') },
      power: G.power, members: G.members, wins: G.wins, fps: G.fps, particles: G.particles.length,
      queue: G.spawnQueue.length, error: G.lastError || null,
    });
  }, 1000);
}
function applySettings(g) {
  if (!g) return;
  if (g.roundSeconds) settings.roundSeconds = clamp(Number(g.roundSeconds), 30, 1800);
  if (g.castleHpMul) { settings.castleHpMul = clamp(Number(g.castleHpMul), 0.2, 20); const p = G.castle.hp / G.castle.max; G.castle.max = castleMax(); G.castle.hp = G.castle.max * p; }
  if (g.defaultTeam) settings.defaultTeam = g.defaultTeam;
  if (typeof g.streamerName === 'string' && g.streamerName.trim()) settings.streamerName = g.streamerName.trim().slice(0, 24).toLocaleUpperCase('tr');
  if (typeof g.sound === 'boolean') { settings.sound = g.sound; SFX.setEnabled(g.sound); }
  if (typeof g.passiveEnemies === 'boolean') settings.passiveEnemies = g.passiveEnemies;
  if (typeof g.showRightGuide === 'boolean') settings.showRightGuide = g.showRightGuide;
  if (typeof g.tts === 'boolean') settings.tts = g.tts;
  if (typeof g.showSafeZone === 'boolean') settings.showSafeZone = g.showSafeZone;
}

// Yayıncı tıklayarak ok atma (ekran koordinatını dünya koordinatına çevirip ok fırlatır)
let lastClickShot = 0;
function shootAtPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left - stageX) / stageScale;
  const sy = (clientY - rect.top - stageY) / stageScale;
  if (sx < 0 || sx > W || sy < 410 || sy > 1250) return;
  const wx = (sx - WORLD_OX) / WORLD_S;
  const wy = (sy - WORLD_OY) / WORLD_S;
  const now = performance.now();
  if (now - lastClickShot < 90) return;
  lastClickShot = now;
  G.stats.clicks++;
  G.clickMarkers.push({ x: wx, y: wy, life: 0.45 });
  let best = null, bd = 110 * 110;
  for (const u of G.units) {
    if (u.dead || u.team !== 'atk') continue;
    const d = (u.x - wx) ** 2 + (u.y - u.alt - wy) ** 2;
    if (d < bd) { bd = d; best = u; }
  }
  const from = { x: wx < 540 ? CASTLE_X + 105 : CASTLE_X + 535, y: CASTLE_Y + 110 };
  if (best) {
    fireArrow(from, best, 38, { id: 'streamer', nickname: settings.streamerName, avatar: '' }, '#ffd23f');
  } else {
    G.projectiles.push({ kind: 'arrow', sx: from.x, sy: from.y, target: null, tx: wx, ty: wy, t: 0, dur: 0.32, dmg: 0, arc: 45, color: '#ffd23f' });
    SFX.arrow();
  }
}

// Ses kilidi & yayıncı ok atışı
const hint = document.getElementById('soundHint');
function unlock() { SFX.unlock(); setTimeout(() => { if (!SFX.isLocked()) hint.style.display = 'none'; }, 200); }
window.addEventListener('pointerdown', (e) => {
  unlock();
  if (e.target === canvas) shootAtPointer(e.clientX, e.clientY);
});
window.addEventListener('keydown', (e) => {
  unlock();
  // Yerel test kısayolları (yalnızca ?debug=1 iken)
  if (!/debug=1/.test(location.search)) return;
  const me = { id: 'local', nickname: 'Test', avatar: '' };
  const map = { '1': 1, '2': 5, '3': 30, '4': 100, '5': 500, '6': 1000 };
  if (map[e.key]) handleEvent({ type: 'gift', user: me, gift: { name: 'Test', diamonds: map[e.key] }, count: 1 });
  if (e.key === 'q') handleEvent({ type: 'chat', user: me, comment: '1' });
  if (e.key === 'w') handleEvent({ type: 'chat', user: me, comment: '2' });
});
setTimeout(() => { SFX.unlock(); if (SFX.isLocked()) hint.style.display = 'block'; }, 1200);

startRound();
setupSocket();
requestAnimationFrame(frame);
})();
