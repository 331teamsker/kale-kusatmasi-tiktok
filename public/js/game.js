// ============================================================
//  KALE KUŞATMASI 3D - TikTok Canlı Yayın Oyunu (Ana Orkestra)
//  Three.js 3D sahne + Orta Çağ HUD + TikTok LIVE mekanikleri
// ============================================================
import * as THREE from 'three';
import { createScene3D } from './scene3d.js?v=12';
import { createHUD } from './hud.js?v=12';

// ------------------------------------------------------------
//  Sabitler & Kurallar
// ------------------------------------------------------------
const W = 1080, H = 1920;
const HORIZON = 520;           // portal / ufuk dünya Z referansı
const WALL_Y = 1170;           // sur hattı dünya Y
const SIEGE_Y = 1150;          // düşmanların sura dayandığı çizgi
const CASTLE_X = 220, CASTLE_Y = 940;
const MAX_UNITS_PER_TEAM = 85;

const settings = {
  roundSeconds: 180,
  castleHpMul: 1,
  defaultTeam: 'def',      // 'def' | 'atk' | 'balance'
  streamerName: 'YAYINCI',
  sound: true,
  passiveEnemies: true,
  tts: true,
  showSafeZone: /safe=1/.test(location.search),
  quality: 'high',
};

const LIKE_STEP = 50;
const LIKE_MEGA = 500;

const TIERS = [
  { min: 1,   key: 't0', def: '2 Şövalye',             atk: '3 Goblin' },
  { min: 5,   key: 't1', def: '3 Okçu',                atk: '3 Ork' },
  { min: 20,  key: 't2', def: '8 sn Kule Kalkanı',     atk: '1 Dev Trol' },
  { min: 99,  key: 't3', def: '14 Yıldırım Fırtınası', atk: '8 Kuleye Meteor' },
  { min: 199, key: 't4', def: 'Altın Ejderha (32 sn)', atk: 'Kara Ejderha (40 sn)' },
  { min: 300, key: 't5', def: 'KUTSAL KALKAN',         atk: 'KIYAMET' },
];

// 12 Doğrudan Hediye Kuralı (chate 1/2 yazmadan her hediye kendi etkisini tetikler)
const GIFT_RULES = [
  { team: 'atk', tier: 2, coins: 20,  ids: ['14115', '17456'], rx: /(bouquet|s\s*flowers?|flowers?|buket|çiçek|cicek|demet)/i },
  { team: 'def', tier: 2, coins: 20,  ids: ['5658'],           rx: /(perfume|parf[üu]m|scent)/i },
  { team: 'def', tier: 1, coins: 5,   ids: ['5487', '5338'],   rx: /(finger\s*heart|hand\s*heart|parmak\s*kalp|\bkalp\b)/i },
  { team: 'atk', tier: 1, coins: 5,   ids: [],                 rx: /(nazar|evil\s*eye|blue\s*eye|amulet|boncu[kğ])/i },
  { team: 'atk', tier: 3, coins: 99,  ids: [],                 rx: /(tik\s*tok\s*[şs]apka|\bcap\b|\bkep\b|baseball)/i },
  { team: 'def', tier: 3, coins: 99,  ids: [],                 rx: /(hat|cowboy|kovboy|mustache|bıyık|biyik|explorer|şapka|sapka)/i },
  { team: 'def', tier: 4, coins: 199, ids: [],                 rx: /(sunglass|glasses|goggles|shades|gözlük|gozluk)/i },
  { team: 'atk', tier: 4, coins: 199, ids: [],                 rx: /(crown|taç|tac|king|kral)/i },
  { team: 'def', tier: 5, coins: 300, ids: [],                 rx: /(diamond\s*ring|wedding|\bring\b|yüzük|yuzuk|tektaş|tektas|evlilik)/i },
  { team: 'atk', tier: 5, coins: 300, ids: [],                 rx: /(feather|wing|kanat|tüy|tuy|melek|angel|mask|garland|wreath|laurel|çelenk|celenk)/i },
  { team: 'def', tier: 0, coins: 1,   ids: ['5655'],           rx: /\b(rose|gül|gul)\b/i },
  { team: 'atk', tier: 0, coins: 1,   ids: ['5269'],           rx: /\b(tiktok|tik\s*tok)\b/i },
];

function tierOf(diamonds) {
  let t = 0;
  for (let i = 0; i < TIERS.length; i++) if (diamonds >= TIERS[i].min) t = i;
  return t;
}

function resolveGiftAction(gift, user) {
  const gid = String(gift?.id || '');
  const name = String(gift?.name || '').trim();
  const diamonds = Math.max(1, Number(gift?.diamonds || 1));
  if (gid) {
    for (const r of GIFT_RULES) if (r.ids.includes(gid)) return { team: r.team, tier: r.tier, matched: true };
  }
  if (name) {
    for (const r of GIFT_RULES) if (r.coins === diamonds && r.rx.test(name)) return { team: r.team, tier: r.tier, matched: true };
    for (const r of GIFT_RULES) if (r.rx.test(name)) return { team: r.team, tier: r.tier, matched: true };
  }
  const picked = user && G.likeTeams.get(user.id);
  const team = picked || (settings.defaultTeam === 'balance'
    ? (G.power.def <= G.power.atk ? 'def' : 'atk')
    : (settings.defaultTeam === 'atk' ? 'atk' : 'def'));
  return { team, tier: tierOf(diamonds), matched: false };
}

const TEAM = {
  def: { name: 'KORUYUCULAR', short: 'KORU', color: '#4da3ff', icon: '🛡️' },
  atk: { name: 'YIKICILAR', short: 'YIK', color: '#ff5c6b', icon: '💀' },
};

const KINDS = {
  knight:  { team: 'def', hp: 240,  dmg: 30,  cd: 0.8,  speed: 120, range: 38,  size: 1.0,  castleDmg: 0,   value: 1 },
  archer:  { team: 'def', hp: 100,  dmg: 24,  cd: 1.1,  speed: 0,   range: 620, size: 0.95, ranged: true,   value: 1 },
  golem:   { team: 'def', hp: 1800, dmg: 95,  cd: 1.1,  speed: 70,  range: 60,  size: 1.9,  castleDmg: 0,   value: 8 },
  gdragon: { team: 'def', hp: 2200, dmg: 80,  cd: 0.45, speed: 260, range: 260, size: 1.6,  flying: true, life: 32, value: 25 },
  goblin:  { team: 'atk', hp: 70,   dmg: 9,   cd: 0.9,  speed: 135, range: 34,  size: 0.82, castleDmg: 8,   value: 1 },
  orc:     { team: 'atk', hp: 260,  dmg: 20,  cd: 1.0,  speed: 95,  range: 42,  size: 1.2,  castleDmg: 18,  value: 3 },
  troll:   { team: 'atk', hp: 1100, dmg: 55,  cd: 1.4,  speed: 55,  range: 70,  size: 2.1,  castleDmg: 55,  value: 10 },
  ddragon: { team: 'atk', hp: 1600, dmg: 0,   cd: 2.0,  speed: 220, range: 0,   size: 1.6,  flying: true, life: 40, castleDmg: 85, value: 25 },
  boss:    { team: 'atk', hp: 5000, dmg: 160, cd: 1.6,  speed: 38,  range: 95,  size: 3.0,  castleDmg: 170, value: 60 },
};

// ------------------------------------------------------------
//  Tuvaller, 3D Sahne & HUD
// ------------------------------------------------------------
const canvas3d = document.getElementById('game3d');
const canvas = document.getElementById('game');
const scene3d = createScene3D(canvas3d, THREE);
const hud = createHUD(canvas);

const viewport = { vw: window.innerWidth, vh: window.innerHeight, pixelScale: 1, stageScale: 1, stageX: 0, stageY: 0 };
function resize() {
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const minScale = vw >= vh ? Math.max(1, 1080 / vh) : Math.max(1, 1080 / vw);
  const pixelScale = Math.min(2.5, Math.max(dpr, minScale));
  canvas.width = Math.round(vw * pixelScale);
  canvas.height = Math.round(vh * pixelScale);
  const stageScale = Math.min(vw / W, vh / H);
  const stageX = (vw - W * stageScale) / 2;
  const stageY = (vh - H * stageScale) / 2;
  viewport.vw = vw; viewport.vh = vh;
  viewport.pixelScale = pixelScale;
  viewport.stageScale = stageScale;
  viewport.stageX = stageX; viewport.stageY = stageY;
  scene3d.resize(stageX, stageY, W * stageScale, H * stageScale, pixelScale, settings.quality);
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
const depthScale = (y) => clamp(0.74 + 0.56 * (y - HORIZON) / (WALL_Y - HORIZON), 0.72, 1.32);

// ------------------------------------------------------------
//  Oyun Durumu
// ------------------------------------------------------------
const G = {
  phase: 'intro', phaseT: 0, time: 0,
  level: 1, round: 1, timeLeft: 180,
  castle: { hp: 2500, max: 2500, shieldT: 0, holyT: 0, flash: 0, lastHit: 0 },
  units: [], projectiles: [], floaters: [],
  spawnQueue: [], effectQueue: [], effectCd: 0, pending: [],
  toasts: [], splashes: [], hearts: [],
  supporters: { def: new Set(), atk: new Set() },
  likeTeams: new Map(),
  users: new Map(),
  roundScore: { def: new Map(), atk: new Map() },
  sessionScore: new Map(),
  power: { def: 0, atk: 0 },
  members: { def: 0, atk: 0 },
  likeAcc: { def: 0, atk: 0 },
  likeMega: { def: 0, atk: 0 },
  goalAcc: { def: 0, atk: 0 },
  throne: { def: null, atk: null },
  streak: { team: null, count: 0 },
  nextBossT: 40, bossWarned: false, frenzyDone: false, overtime: false,
  combo: { count: 0, timer: 0, maxT: 8 },
  totalLikes: 0,
  wins: { def: 0, atk: 0 },
  shake: 0, flash: null, paused: false,
  passiveT: 3, waveT: 14, towerT: [0.5, 1.1],
  lastWinner: null, mvp: null, lastChamp: null, lastAlarm: 0,
  clickMarkers: [],
  stats: { gifts: 0, spawned: 0, events: 0, clicks: 0 },
  connected: false,
  renderer3d: scene3d.getInfo(),
  sample3d: () => scene3d.samplePixels(),
};
window.GAME = G;

function castleMax() { return Math.round(2500 * settings.castleHpMul * (1 + 0.22 * (G.level - 1))); }

function startRound() {
  G.units.length = 0; G.projectiles.length = 0;
  G.spawnQueue.length = 0; G.effectQueue.length = 0;
  G.castle.max = castleMax(); G.castle.hp = G.castle.max;
  G.castle.shieldT = 0; G.castle.holyT = 0;
  G.supporters = { def: new Set(), atk: new Set() };
  G.members = { def: 0, atk: 0 };
  G.roundScore = { def: new Map(), atk: new Map() };
  G.power = { def: 0, atk: 0 };
  G.timeLeft = settings.roundSeconds;
  G.phase = 'intro'; G.phaseT = 0;
  G.passiveT = 4; G.waveT = 16;
  G.goalAcc = { def: 0, atk: 0 };
  G.throne = { def: null, atk: null };
  G.nextBossT = 40; G.bossWarned = false; G.frenzyDone = false; G.overtime = false;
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
  if (G.streak.team === winner) G.streak.count++;
  else G.streak = { team: winner, count: 1 };
  let best = null;
  for (const [id, pts] of G.roundScore[winner]) if (!best || pts > best.pts) best = { id, pts };
  G.mvp = best ? { user: G.users.get(best.id), pts: best.pts, team: winner } : null;
  if (G.mvp) G.lastChamp = G.mvp;
  if (winner === 'def') { SFX.win(); G.level++; }
  else {
    SFX.lose(); G.shake = 30;
    for (let i = 0; i < 36; i++) scene3d.spawnDebris(rand(300, 780), rand(1050, 1280));
  }
}

// ------------------------------------------------------------
//  Takım & Puan
// ------------------------------------------------------------
function addScore(user, team, pts) {
  G.users.set(user.id, user);
  G.supporters[team].add(user.id);
  G.members.def = G.supporters.def.size;
  G.members.atk = G.supporters.atk.size;
  const m = G.roundScore[team];
  const newPts = (m.get(user.id) || 0) + pts;
  m.set(user.id, newPts);
  G.sessionScore.set(user.id, (G.sessionScore.get(user.id) || 0) + pts);
  G.power[team] += pts;

  const prev = G.throne[team];
  if (!prev || newPts > prev.pts) {
    G.throne[team] = { user, pts: newPts };
    if (prev && prev.user && prev.user.id !== user.id) {
      const role = team === 'def' ? 'KALE KRALI' : 'KUŞATMA LORDU';
      SFX.throneSteal();
      addToast(user, team, `TAHTI ELE GEÇİRDİ! (${role})`, null, 4.5);
      addBanner(`TAHT EL DEĞİŞTİRDİ! ${user.nickname} -> ${role}`, TEAM[team].color);
      scene3d.addRing(540, team === 'def' ? WALL_Y : HORIZON + 40, 0.4, 4.5, TEAM[team].color, 0.8);
    }
  }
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
    x: 0, y: 0, face: 1, walk: rand(0, 6), atkAnim: 0, hitFlash: 0, spawnT: 0,
    state: 'move', moving: false, target: null, life: k.life || 0, alt: 0, drop: 0, dead: false,
    tx: rand(340, 740),
  };
  if (u.team === 'atk') {
    if (k.flying) { u.x = Math.random() < 0.5 ? -80 : W + 80; u.y = rand(620, 760); u.alt = 0; }
    else { const a = rand(-1, 1); u.x = 540 + a * 200 + rand(-40, 40); u.y = HORIZON + rand(0, 30); }
    u.face = u.x < 540 ? 1 : -1;
  } else {
    if (kind === 'archer') { u.x = opts.x ?? rand(340, 740); u.y = WALL_Y; u.drop = 0; }
    else if (k.flying) { u.x = 540; u.y = 1100; u.alt = 0; }
    else { u.x = rand(360, 720); u.y = WALL_Y - 12; u.drop = 1; }
  }
  if (opts.x != null && kind !== 'archer') u.x = opts.x;
  if (opts.y != null) u.y = opts.y;
  G.units.push(u);
  G.stats.spawned++;

  const p3 = scene3d.worldTo3D(u.x, u.y, kind === 'archer' ? 112 : 18);
  const col = u.team === 'def' ? '#6bbcff' : '#c06eff';
  for (let i = 0; i < 6; i++) {
    scene3d.spawnParticle3D(p3.x, p3.y + 0.3, p3.z, {
      vx: rand(-2, 2), vy: rand(1.2, 3.8), vz: rand(-2, 2),
      life: 0.45, size: 0.42, color: col, spark: true,
    });
  }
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
      if (k.team === 'def') { healCastle(G.castle.max * 0.004 * k.value, false); buffTeam('def', k.value); }
      else { damageCastle(k.castleDmg * 1.5, 540 + rand(-200, 200), WALL_Y); buffTeam('atk', k.value); }
      continue;
    }
    createUnit(s.kind, s.owner, s.opts);
  }
}

function buffTeam(team, v) {
  const list = G.units.filter((u) => u.team === team && !u.dead);
  if (!list.length) return;
  const u = list[randi(0, list.length - 1)];
  u.hp = Math.min(u.maxHp * 1.5, u.hp + u.maxHp * 0.2 * v);
  u.dmg *= 1.02;
  addFloater(u.x, u.y, 'GÜÇ+', team === 'def' ? '#8fd3ff' : '#ff8f9a', 22, u.alt + 40);
}

// ------------------------------------------------------------
//  Kale Hasar / İyileştirme
// ------------------------------------------------------------
function damageCastle(amount, x, y) {
  if (G.phase !== 'battle') return;
  const c = G.castle;
  if (c.holyT > 0 || c.shieldT > 0) {
    scene3d.triggerShieldRipple();
    scene3d.addRing(x ?? 540, y ?? WALL_Y, 0.2, 2.6, c.holyT > 0 ? '#ffd86b' : '#7cd4ff', 0.4);
    return;
  }
  c.hp -= amount; c.flash = 1; c.lastHit = G.time;
  addFloater(x ?? rand(380, 700), y ?? WALL_Y, '-' + Math.round(amount), '#ff5a5a', 26 + Math.min(28, amount / 8), 80);
  for (let i = 0; i < 4; i++) scene3d.spawnDebris(x ?? rand(340, 740), y ?? WALL_Y);
  SFX.castleHit();
  if (c.hp <= 0) { c.hp = 0; endRound('atk'); }
}

function healCastle(amount, fx = true) {
  const c = G.castle;
  const before = c.hp;
  c.hp = Math.min(c.max, c.hp + amount);
  const got = c.hp - before;
  if (fx && got > 0) {
    addFloater(540, WALL_Y, '+' + Math.round(got), '#6dff9e', 38, 130);
    scene3d.spawnHealMotes(26);
  }
}

function addFloater(x, y, text, color, size = 28, alt = 55) {
  if (G.floaters.length > 80) G.floaters.shift();
  G.floaters.push({ x: x + rand(-18, 18), y, text, color, size, alt: alt + rand(-10, 16), life: 1.3, max: 1.3 });
}

function explosion(x, y, scale = 1, color = '#ffb347', alt = 15) {
  scene3d.spawnExplosion(x, y, scale, color, alt);
  G.shake = Math.max(G.shake, 10 * scale);
  SFX.explosion();
}

// ------------------------------------------------------------
//  Hediye Etkileri
// ------------------------------------------------------------
function applyGift(team, tier, count, user) {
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
      let tx, ty;
      if (enemies.length) {
        enemies.sort((a, b) => b.hp - a.hp);
        const target = enemies[Math.min(enemies.length - 1, randi(0, Math.min(3, enemies.length - 1)))];
        tx = target.x; ty = target.y;
      } else { tx = rand(220, 860); ty = rand(600, 1100); }
      scene3d.addBolt(tx, ty);
      scene3d.addRing(tx, ty, 0.15, 2.1, '#a8d8ff', 0.35);
      const p3 = scene3d.worldTo3D(tx, ty, 12);
      for (let k = 0; k < 10; k++) {
        scene3d.spawnParticle3D(p3.x, p3.y + 0.3, p3.z, {
          vx: rand(-4.5, 4.5), vy: rand(2, 6), vz: rand(-4.5, 4.5),
          life: 0.38, size: 0.45, color: '#bfe3ff', spark: true, grav: -8,
        });
      }
      G.flash = { color: '#dff0ff', a: 0.35 };
      G.shake = Math.max(G.shake, 8);
      SFX.thunder();
      for (const u of G.units) if (u.team === 'atk' && !u.dead && dist2(u, { x: tx, y: ty }) < 120 * 120) hurt(u, 420, null);
    });
  }
}

function startMeteors(owner, n, spacing) {
  G.flash = { color: '#ff7a3c', a: 0.3 };
  const per = G.castle.max * 0.15 / n;
  for (let i = 0; i < n; i++) {
    after(i * spacing, () => {
      const tx = rand(320, 760), ty = rand(1100, WALL_Y);
      G.projectiles.push({ kind: 'meteor', sx: tx + rand(180, 380), sy: ty - 520, tx, ty, t: 0, dur: rand(0.75, 0.95), dmg: per, size: rand(26, 40) });
    });
  }
}

function startHoly(owner) {
  SFX.holy();
  G.flash = { color: '#fff4c2', a: 0.8 };
  addSplash('KUTSAL KALKAN', owner, '#ffd86b', 'Kale tamamen onarıldı + 20 sn ölümsüzlük!');
  G.castle.holyT = Math.max(G.castle.holyT, 20);
  healCastle(G.castle.max, true);
  for (let i = 0; i < 4; i++) after(0.3 + i * 0.25, () => createUnit('golem', owner, { x: 360 + i * 120 }));
  after(0.4, () => startLightning(owner));
  scene3d.addRing(540, WALL_Y, 0.5, 9.5, '#ffe9a3', 1.0);
  scene3d.triggerShieldRipple();
}

function startDoom(owner) {
  SFX.doom();
  G.flash = { color: '#3a0010', a: 0.75 };
  if (G.castle.shieldT > 0 && G.castle.holyT <= 0) G.castle.shieldT = 0;
  addSplash('KIYAMET', owner, '#ff4757', 'İblis Lordu uyandı! Kale -%30');
  after(0.6, () => createUnit('boss', owner, { x: 540 }));
  after(0.8, () => startMeteors(owner, 12, 0.12));
  after(1.2, () => damageCastle(G.castle.max * 0.12, 540, WALL_Y));
}

// ------------------------------------------------------------
//  Savaş Mantığı
// ------------------------------------------------------------
function hurt(u, dmg, src) {
  if (u.dead) return;
  u.hp -= dmg; u.hitFlash = 1;
  if (src && src.owner) u.lastHitBy = src.owner;
  if (dmg >= 25) addFloater(u.x + rand(-10, 10), u.y, Math.round(dmg), '#fff', 18 + Math.min(16, dmg / 30), u.alt + 75);
  const p3 = scene3d.worldTo3D(u.x, u.y, (u.alt || 0) + 30);
  for (let i = 0; i < 3; i++) {
    scene3d.spawnParticle3D(p3.x, p3.y, p3.z, {
      vx: rand(-2.5, 2.5), vy: rand(1, 3.5), vz: rand(-2.5, 2.5),
      life: 0.3, size: 0.3, color: u.team === 'atk' ? '#b8ff6b' : '#ffffff', spark: true,
    });
  }
  if (u.hp <= 0) killUnit(u);
}

function killUnit(u) {
  u.dead = true;
  const k = KINDS[u.kind];
  const big = k.size > 1.5;
  const col = u.team === 'atk' ? '#a855f7' : '#60a5fa';
  if (big) explosion(u.x, u.y, 1.15, col, u.alt);
  else {
    const p3 = scene3d.worldTo3D(u.x, u.y, (u.alt || 0) + 25);
    for (let i = 0; i < 6; i++) {
      scene3d.spawnParticle3D(p3.x, p3.y, p3.z, {
        vx: rand(-3, 3), vy: rand(1.5, 4), vz: rand(-3, 3),
        life: 0.5, size: 0.45, color: i % 2 ? col : '#ffffff', grav: -6,
      });
    }
    SFX.hit();
  }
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
  G.projectiles.push({
    kind: 'arrow', sx: from.x, sy: from.y, target,
    tx: target.x, ty: target.y, t: 0,
    dur: clamp(Math.sqrt(dist2(from, target)) / 1100, 0.25, 0.8),
    dmg, owner, arc: rand(40, 90), color: color || '#ffe299',
  });
  SFX.arrow();
}

function updateUnits(dt) {
  const units = G.units;
  for (const u of units) {
    if (u.dead) continue;
    const k = KINDS[u.kind];
    u.spawnT += dt; u.cd -= dt;
    u.atkAnim = Math.max(0, u.atkAnim - dt * 3.5);
    u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
    let moving = false;

    if (u.drop > 0) {
      u.drop = Math.max(0, u.drop - dt * 2.2);
      if (u.drop === 0) {
        const p3 = scene3d.worldTo3D(u.x, u.y, 4);
        for (let i = 0; i < 4; i++) {
          scene3d.spawnParticle3D(p3.x, 0.2, p3.z, { vx: rand(-1.5, 1.5), vy: rand(0.5, 1.2), vz: rand(-1.5, 1.5), life: 0.5, size: 0.6, color: '#9c9282', smoke: true, add: false });
        }
      }
      u.moving = false;
      continue;
    }

    if (k.life) { u.life -= dt; if (u.life <= 0) u.leaving = true; }
    if (u.kind === 'gdragon') { updateGoldDragon(u, dt); continue; }
    if (u.kind === 'ddragon') { updateDarkDragon(u, dt); continue; }

    if (u.kind === 'archer') {
      const t = nearestEnemy(u, k.range);
      if (t) {
        u.face = t.x > u.x ? 1 : -1;
        if (u.cd <= 0) { u.cd = k.cd; u.atkAnim = 1; fireArrow({ x: u.x, y: WALL_Y }, t, u.dmg, u.owner); }
      }
      u.moving = false;
      continue;
    }

    if (u.team === 'def') {
      const t = nearestEnemy(u, 1400, { groundOnly: true });
      if (t) {
        const reach = (k.range + KINDS[t.kind].range * 0.3) * depthScale(u.y) + 10 * KINDS[t.kind].size;
        const d = Math.sqrt(dist2(u, t));
        u.face = t.x > u.x ? 1 : -1;
        if (d > reach) { moveTo(u, t.x, t.y, dt); moving = true; }
        else if (u.cd <= 0) {
          u.cd = k.cd; u.atkAnim = 1; hurt(t, u.dmg, u); SFX.sword();
          if (u.kind === 'golem') {
            G.shake = Math.max(G.shake, 4);
            for (const o of units) if (!o.dead && o.team === 'atk' && o !== t && dist2(o, t) < 90 * 90) hurt(o, u.dmg * 0.5, u);
          }
        }
      } else {
        const px = u.tx, py = 1040 + (u.id % 5) * 12;
        if (Math.abs(u.x - px) + Math.abs(u.y - py) > 12) { moveTo(u, px, py, dt * 0.6); moving = true; }
      }
    } else {
      const blocker = nearestEnemy(u, 90 * k.size * depthScale(u.y) + 30, { groundOnly: true });
      if ((blocker && blocker.kind !== 'archer') || (blocker && u.y > SIEGE_Y - 30)) {
        const reach = (k.range * depthScale(u.y)) + 12 * KINDS[blocker.kind].size;
        const d = Math.sqrt(dist2(u, blocker));
        u.face = blocker.x > u.x ? 1 : -1;
        if (d > reach) { moveTo(u, blocker.x, blocker.y, dt); moving = true; }
        else if (u.cd <= 0) {
          u.cd = k.cd; u.atkAnim = 1; hurt(blocker, u.dmg, u); SFX.hit();
          if (u.kind === 'boss' || u.kind === 'troll') {
            G.shake = Math.max(G.shake, 5);
            for (const o of units) if (!o.dead && o.team === 'def' && o !== blocker && dist2(o, blocker) < 80 * 80) hurt(o, u.dmg * 0.4, u);
          }
        }
      } else {
        const tx = clamp(u.tx, 340, 740), ty = SIEGE_Y + (u.id % 4) * 4;
        if (u.y < ty - 4) { moveTo(u, tx, ty, dt); moving = true; u.face = tx > u.x ? 1 : -1; }
        else if (u.cd <= 0) {
          u.cd = k.cd; u.atkAnim = 1;
          damageCastle(k.castleDmg * (1 + 0.1 * (G.level - 1)), u.x, WALL_Y);
          if (u.kind === 'boss' || u.kind === 'troll') G.shake = Math.max(G.shake, 7);
        }
      }
    }
    u.moving = moving;
    if (moving) u.walk += dt * (u.speed / 14);
  }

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
    a.x = clamp(a.x, 85, 995);
    a.y = clamp(a.y, HORIZON - 10, WALL_Y + 10);
  }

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
  u.alt = lerp(u.alt, 260, dt * 1.5);
  const t = nearestEnemy(u, 1600);
  let tx, ty;
  if (t) { tx = t.x - u.face * 130; ty = t.y; }
  else { const a = G.time * 0.6 + u.id; tx = 540 + Math.cos(a) * 300; ty = 850 + Math.sin(a * 2) * 120; }
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d > 30) { u.x += dx / d * u.speed * dt; u.y += dy / d * u.speed * dt * 0.8; }
  if (Math.abs(dx) > 20) u.face = dx > 0 ? 1 : -1;
  if (t) {
    u.face = t.x > u.x ? 1 : -1;
    if (Math.hypot(t.x - u.x, t.y - u.y) < k.range + 60) {
      u.breath = 0.28;
      if (u.cd <= 0) {
        u.cd = k.cd;
        for (const o of G.units) if (!o.dead && o.team === 'atk' && dist2(o, t) < 120 * 120) hurt(o, u.dmg, u);
      }
    }
  }
  u.breath = Math.max(0, (u.breath || 0) - dt);
}

function updateDarkDragon(u, dt) {
  const k = KINDS.ddragon;
  u.walk += dt * 8;
  if (u.leaving) { u.x += 420 * dt * (u.face || 1); u.alt = lerp(u.alt, 420, dt); return; }
  u.alt = lerp(u.alt, 290, dt * 1.5);
  const a = G.time * 0.8 + u.id;
  const tx = 540 + Math.sin(a) * 260, ty = 880 + Math.cos(a * 1.3) * 60;
  const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
  if (d > 10) { u.x += dx / d * Math.min(u.speed, d * 2) * dt; u.y += dy / d * Math.min(u.speed, d * 2) * dt; }
  u.face = (540 - u.x) > 0 ? 1 : -1;
  if (u.cd <= 0 && G.phase === 'battle' && d < 300) {
    u.cd = k.cd; u.atkAnim = 1;
    G.projectiles.push({ kind: 'fireball', sx: u.x + u.face * 50, sy: u.y, tx: rand(340, 740), ty: rand(1100, WALL_Y), t: 0, dur: 0.7, dmg: k.castleDmg * (1 + 0.1 * (G.level - 1)), size: 22 });
  }
}

function updateTowers(dt) {
  const towers = [{ x: CASTLE_X + 60, y: WALL_Y + 40 }, { x: CASTLE_X + 580, y: WALL_Y + 40 }];
  const rate = Math.max(1.0, 1.7 - G.level * 0.03);
  for (let i = 0; i < 2; i++) {
    G.towerT[i] -= dt;
    if (G.towerT[i] > 0) continue;
    const tw = towers[i];
    let best = null, bd = 560 * 560;
    for (const o of G.units) {
      if (o.dead || o.team !== 'atk') continue;
      const d = dist2(tw, o);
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
    if (p.kind === 'arrow' && p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
    if (p.t >= 1) {
      if (p.kind === 'arrow') {
        if (p.target && !p.target.dead) hurt(p.target, p.dmg, { owner: p.owner });
      } else if (p.kind === 'meteor') {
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
    addBanner('Karanlık ordu saldırıyor!', '#c084fc');
  }
}

function triggerBossWave() {
  if (G.phase === 'end') return;
  SFX.bossHorn();
  addSplash('DEV DALGA BAŞLADI!', null, '#ff5c6b', 'Dev Trol, Orklar ve Goblinler saldırıyor!');
  createUnit('troll', null);
  for (let i = 0; i < 2; i++) after(0.2 + i * 0.25, () => createUnit('orc', null));
  for (let i = 0; i < 3; i++) after(0.35 + i * 0.2, () => createUnit('goblin', null));
  if (G.level >= 3) {
    after(0.8, () => createUnit('orc', null));
    after(1.0, () => createUnit('goblin', null));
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
function addBanner(text, color) { hud.addBanner(text, color); }

// ------------------------------------------------------------
//  TikTok Olaylarını İşleme
// ------------------------------------------------------------
const DEF_WORDS = ['1', 'koru', 'k', 'defend', '🛡', '🛡️', 'koruyucu', 'savun'];
const ATK_WORDS = ['2', 'yık', 'yik', 'y', 'attack', '💀', 'yıkıcı', 'yikici', 'saldır', 'saldir'];
function parseLikeTeam(raw) {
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
      const picked = parseLikeTeam(evt.comment);
      if (picked) {
        const prev = G.likeTeams.get(user.id);
        G.likeTeams.set(user.id, picked);
        G.users.set(user.id, user);
        if (prev !== picked) {
          addToast(user, picked, `Beğeni tarafı: ${TEAM[picked].short}`, null, 2.4);
          SFX.join();
        }
      }
      break;
    }
    case 'gift': {
      const g = evt.gift || { diamonds: 1, name: 'Hediye' };
      const count = Math.max(1, Math.min(500, evt.count || 1));
      const { team, tier } = resolveGiftAction(g, user);
      const prevCombo = G.combo.count;
      G.combo.count += count;
      G.combo.timer = G.combo.maxT;
      const comboMul = G.combo.count >= 20 ? 3 : G.combo.count >= 8 ? 2 : 1;
      const frenzyMul = G.phase === 'battle' && (G.timeLeft <= 30 || G.overtime) ? 2 : 1;
      if ((prevCombo < 8 && G.combo.count >= 8) || (prevCombo < 20 && G.combo.count >= 20)) SFX.milestone();
      const effCount = Math.min(500, count * frenzyMul * (tier <= 1 ? comboMul : 1));
      G.stats.gifts += count;
      addScore(user, team, g.diamonds * count);
      applyGift(team, tier, effCount, user);
      if (settings.tts && g.diamonds >= 20 && typeof speechSynthesis !== 'undefined') {
        try {
          if (!speechSynthesis.speaking) {
            const ut = new SpeechSynthesisUtterance(`${user.nickname}, ${g.name} gönderdi!`);
            ut.lang = 'tr-TR'; ut.rate = 1.15; ut.volume = 0.7;
            speechSynthesis.speak(ut);
          }
        } catch {}
      }
      G.goalAcc[team] += Math.max(1, Math.min(25, count));
      if (G.goalAcc[team] >= 25) {
        G.goalAcc[team] -= 25;
        SFX.milestone();
        if (team === 'def') {
          queueSpawn('golem', user, 1); healCastle(G.castle.max * 0.05);
          addSplash('SÜPER DALGA!', user, TEAM.def.color, '25 Hediye Doldu -> ALTIN GOLEM!');
        } else {
          queueSpawn('troll', user, 1);
          addSplash('SÜPER DALGA!', user, TEAM.atk.color, '25 Hediye Doldu -> DEV TROL!');
        }
      }
      const fx = team === 'def' ? TIERS[tier].def : TIERS[tier].atk;
      addToast(user, team, `${g.name}${count > 1 ? ' x' + count : ''}${frenzyMul > 1 ? ' (2x!)' : ''} -> ${fx}`, null, tier >= 3 ? 5 : 3.6);
      if (tier >= 3 && tier <= 4) addSplash(team === 'def' ? (tier === 3 ? 'YILDIRIM FIRTINASI' : 'ALTIN EJDERHA') : (tier === 3 ? 'METEOR YAĞMURU' : 'KARA EJDERHA'), user, TEAM[team].color, `${user.nickname} gönderdi!`);
      if (tier === 2 && team === 'atk') addBanner(`${user.nickname} DEV TROL gönderdi!`, '#ff6b6b');
      SFX.gift();
      break;
    }
    case 'like': {
      const team = G.likeTeams.get(user.id) || 'def';
      const n = Math.max(1, Math.min(evt.count || 1, 500));
      G.likeAcc[team] += n;
      G.likeMega[team] += n;
      G.totalLikes = Math.max(G.totalLikes + n, Number(evt.total || 0));
      for (let i = 0; i < Math.min(n, 8); i++) {
        const hx = team === 'def' ? rand(40, 145) : rand(935, 1040);
        const hue = team === 'def' ? rand(325, 355) : rand(0, 22);
        G.hearts.push({ x: hx, y: 1445, vx: rand(-30, 30), vy: rand(-260, -160), life: rand(1.4, 2.2), max: 2, size: rand(24, 36), hue, wob: rand(0, 6) });
      }
      if (G.hearts.length > 60) G.hearts.splice(0, G.hearts.length - 60);
      while (G.likeAcc[team] >= LIKE_STEP) {
        G.likeAcc[team] -= LIKE_STEP;
        if (G.phase !== 'battle') continue;
        if (team === 'def') {
          const enemies = G.units.filter((u) => u.team === 'atk' && !u.dead);
          for (let i = 0; i < Math.min(5, enemies.length); i++) {
            fireArrow({ x: 540, y: WALL_Y }, enemies[randi(0, enemies.length - 1)], 45, user, '#ff9ecf');
          }
          queueSpawn('knight', user, 1);
          healCastle(G.castle.max * 0.005, false);
          addToast(user, 'def', '50 Beğeni! -> 1 Şövalye + Ok', null, 2.6);
        } else {
          queueSpawn('goblin', user, 2);
          G.projectiles.push({ kind: 'fireball', sx: rand(160, 920), sy: HORIZON, tx: rand(340, 740), ty: rand(1110, WALL_Y), t: 0, dur: 0.85, dmg: G.castle.max * 0.005, size: 15 });
          addToast(user, 'atk', '50 Beğeni! -> 2 Goblin + Ateş Topu', null, 2.6);
        }
      }
      while (G.likeMega[team] >= LIKE_MEGA) {
        G.likeMega[team] -= LIKE_MEGA;
        if (G.phase !== 'battle') continue;
        if (team === 'def') {
          queueSpawn('archer', user, 3);
          G.castle.shieldT = Math.min(60, Math.max(G.castle.shieldT, 0) + 3);
          healCastle(G.castle.max * 0.03, true);
          SFX.shield();
          addSplash('500 BEĞENİ PATLAMASI!', user, '#4da3ff', '3 Okçu + 3 sn Kalkan!');
        } else {
          queueSpawn('orc', user, 3);
          for (let k = 0; k < 3; k++) {
            after(k * 0.25, () => G.projectiles.push({ kind: 'fireball', sx: rand(140, 940), sy: HORIZON, tx: rand(330, 750), ty: rand(1100, WALL_Y), t: 0, dur: 0.8, dmg: G.castle.max * 0.01, size: 20 }));
          }
          SFX.roar();
          addSplash('500 BEĞENİ BASKINI!', user, '#ff5c6b', '3 Ork + 3 Ateş Topu!');
        }
      }
      break;
    }
    case 'follow': {
      const team = G.likeTeams.get(user.id) || 'def';
      if (team === 'def') {
        queueSpawn('knight', user, 1);
        if (G.phase === 'battle') {
          const enemies = G.units.filter((u) => u.team === 'atk' && !u.dead);
          for (let i = 0; i < Math.min(3, enemies.length); i++) fireArrow({ x: 540, y: WALL_Y }, enemies[randi(0, enemies.length - 1)], 40, user, '#7cc8ff');
        }
        addToast(user, 'def', 'takip etti! -> 1 Şövalye + Ok', null, 3);
      } else {
        queueSpawn('goblin', user, 2);
        if (G.phase === 'battle') G.projectiles.push({ kind: 'fireball', sx: rand(160, 920), sy: HORIZON, tx: rand(350, 730), ty: rand(1110, WALL_Y), t: 0, dur: 0.85, dmg: G.castle.max * 0.005, size: 14 });
        addToast(user, 'atk', 'takip etti! -> 2 Goblin + Ateş Topu', null, 3);
      }
      break;
    }
    case 'share': {
      const team = G.likeTeams.get(user.id) || 'def';
      if (team === 'def') { queueSpawn('archer', user, 2); addToast(user, 'def', 'yayını paylaştı! -> 2 Okçu', null, 3); }
      else { queueSpawn('orc', user, 2); addToast(user, 'atk', 'yayını paylaştı! -> 2 Ork', null, 3); }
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
//  Ana Döngü
// ------------------------------------------------------------
let last = performance.now();
let fpsAcc = 0, fpsN = 0; G.fps = 60;

function update(dt, rawDt = dt) {
  G.time += dt;
  G.phaseT += G.phase === 'intro' ? Math.min(0.5, rawDt) : dt;
  updateTimers(dt);
  for (const t of G.toasts) { t.t += dt; t.life -= dt; }
  G.toasts = G.toasts.filter((t) => t.life > 0);
  if (G.combo.timer > 0) { G.combo.timer -= dt; if (G.combo.timer <= 0) G.combo.count = 0; }
  G.castle.flash = Math.max(0, G.castle.flash - dt * 4);
  if (G.flash) G.flash.a = Math.max(0, G.flash.a - dt * 1.8);
  G.shake = Math.max(0, G.shake - dt * 30);

  if (G.phase === 'intro') {
    if (G.phaseT >= 3) beginBattle();
  } else if (G.phase === 'battle') {
    G.timeLeft -= dt;
    if (G.castle.shieldT > 0) G.castle.shieldT -= dt;
    if (G.castle.holyT > 0) G.castle.holyT -= dt;
    if (!G.frenzyDone && G.timeLeft <= 30) {
      G.frenzyDone = true;
      SFX.frenzy();
      addSplash('SON 30 SANİYE!', null, '#f5cb5c', 'Tüm hediyeler artık 2x GÜÇLÜ!');
    }
    G.nextBossT -= dt;
    if (G.nextBossT <= 5 && !G.bossWarned) {
      G.bossWarned = true;
      addBanner('DEV DALGA GELİYOR! Savunmaya geçin!', '#ff8b4a');
    }
    if (G.nextBossT <= 0) {
      G.nextBossT = 45; G.bossWarned = false;
      triggerBossWave();
    }
    if (G.timeLeft <= 10 && Math.ceil(G.timeLeft) !== Math.ceil(G.timeLeft + dt)) SFX.tick();
    if (G.timeLeft <= 0) {
      if (!G.overtime && G.castle.hp / G.castle.max < 0.22) {
        G.overtime = true; G.timeLeft = 15;
        SFX.frenzy();
        addSplash('UZATMA! SON 15 SANİYE', null, '#ff9f1c', 'Son darbe şansı — 2x GÜÇ AKTİF!');
      } else {
        G.timeLeft = 0;
        endRound('def');
      }
    }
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

function frame(now) {
  const rawDt = Math.max(0.001, (now - last) / 1000);
  last = now;
  const dt = Math.min(rawDt, 0.1);
  fpsAcc += rawDt; fpsN++;
  if (fpsAcc >= 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  try {
    if (!G.paused) update(dt, rawDt);
    const stepDt = G.paused ? 0 : dt;
    scene3d.syncAndRender(G, settings, stepDt);
    G.renderer3d = scene3d.getInfo();
    hud.render({ G, settings, KINDS, LIKE_STEP, LIKE_MEGA, scene3d, socketOk, viewport, dt: stepDt });
  } catch (e) {
    console.error('Döngü hatası:', e);
    G.lastError = String(e && e.stack || e);
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------
//  Ağ Bağlantısı
// ------------------------------------------------------------
let socketOk = false, socket = null;
function setupSocket() {
  if (typeof io === 'undefined') return;
  socket = io({ reconnection: true, reconnectionDelay: 1000 });
  socket.on('connect', () => { socketOk = true; });
  socket.on('disconnect', () => { socketOk = false; });
  socket.on('game-event', (evt) => {
    try { handleEvent(evt); }
    catch (e) { console.error('Olay hatası', e, evt); G.lastError = String(e && e.stack || e); }
  });
  socket.on('status', (st) => {
    G.connected = st.state === 'connected';
    if (st.state === 'connected' && st.username && (settings.streamerName === 'YAYINCI' || settings.streamerName.startsWith('@'))) settings.streamerName = '@' + st.username;
  });
  socket.on('config', (cfg) => { if (cfg && cfg.game) applySettings(cfg.game); });
  socket.on('game-settings', (g) => applySettings(g));
  socket.on('game-control', (cmd) => {
    if (!cmd) return;
    if (cmd.action === 'reset') { G.level = 1; G.round = 1; G.wins = { def: 0, atk: 0 }; G.streak = { team: null, count: 0 }; G.sessionScore.clear(); startRound(); }
    else if (cmd.action === 'pause') G.paused = !G.paused;
    else if (cmd.action === 'next') { if (G.phase === 'battle') endRound(G.castle.hp / G.castle.max > 0.5 ? 'def' : 'atk'); else { G.round++; startRound(); } }
    else if (cmd.action === 'heal') healCastle(G.castle.max);
    else if (cmd.action === 'clearTeams') { G.supporters.def.clear(); G.supporters.atk.clear(); G.likeTeams.clear(); G.members = { def: 0, atk: 0 }; }
    else if (cmd.action === 'bossWave') triggerBossWave();
    else if (cmd.action === 'frenzy') { if (G.phase === 'battle') G.timeLeft = Math.min(G.timeLeft, 30); }
  });
  setInterval(() => {
    if (!socketOk) return;
    socket.emit('game-state', {
      phase: G.phase, level: G.level, round: G.round, timeLeft: Math.round(G.timeLeft),
      hp: Math.round(G.castle.hp), max: G.castle.max, units: { def: teamCount('def'), atk: teamCount('atk') },
      power: G.power, members: G.members, wins: G.wins, fps: G.fps, particles: 0,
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
  if (typeof g.tts === 'boolean') settings.tts = g.tts;
  if (typeof g.showSafeZone === 'boolean') settings.showSafeZone = g.showSafeZone;
  if (g.quality === 'high' || g.quality === 'medium') { settings.quality = g.quality; resize(); }
}

// ------------------------------------------------------------
//  Yayıncı Tıklama ile 3D Ok Atışı (Raycaster)
// ------------------------------------------------------------
let lastClickShot = 0;
function shootAtPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left - viewport.stageX) / viewport.stageScale;
  const sy = (clientY - rect.top - viewport.stageY) / viewport.stageScale;
  if (sx < 0 || sx > W || sy < 400 || sy > 1465) return;

  const now = performance.now();
  if (now - lastClickShot < 90) return;
  lastClickShot = now;
  G.stats.clicks++;

  const hit = scene3d.pickTarget(sx, sy, G.units);
  scene3d.addClickMarker(hit.wx, hit.wy);
  const from = { x: hit.wx < 540 ? CASTLE_X + 60 : CASTLE_X + 580, y: WALL_Y + 40 };

  if (hit.unit) {
    fireArrow(from, hit.unit, 38, { id: 'streamer', nickname: settings.streamerName, avatar: '' }, '#ffd23f');
  } else {
    G.projectiles.push({ kind: 'arrow', sx: from.x, sy: from.y, target: null, tx: hit.wx, ty: hit.wy, t: 0, dur: 0.32, dmg: 0, arc: 45, color: '#ffd23f' });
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
  if (!/debug=1/.test(location.search)) return;
  const me = { id: 'local', nickname: 'Test', avatar: '' };
  const map = {
    '1': { id: '5655', name: 'Rose', diamonds: 1 },
    '2': { id: '5487', name: 'Finger Heart', diamonds: 5 },
    '3': { id: '5658', name: 'Perfume', diamonds: 20 },
    '4': { id: 'hat', name: 'Hat and Mustache', diamonds: 99 },
    '5': { id: 'glass', name: 'Sunglasses', diamonds: 199 },
    '6': { id: 'ring', name: 'Diamond Ring', diamonds: 300 },
    'q': { id: '5269', name: 'TikTok', diamonds: 1 },
    'w': { id: 'nazar', name: 'Nazar', diamonds: 5 },
    'e': { id: '17456', name: 'Rose Bouquet', diamonds: 20 },
    'r': { id: 'cap', name: 'TikTok Cap', diamonds: 99 },
    't': { id: 'crown', name: 'The Crown', diamonds: 199 },
    'y': { id: 'wing', name: 'Feather Mask', diamonds: 300 },
  };
  if (map[e.key]) handleEvent({ type: 'gift', user: me, gift: map[e.key], count: 1 });
  if (e.key === 'l') handleEvent({ type: 'like', user: me, count: 50 });
});
setTimeout(() => { SFX.unlock(); if (SFX.isLocked()) hint.style.display = 'block'; }, 1200);

startRound();
setupSocket();
requestAnimationFrame(frame);
