// ============================================================
//  KALE KUŞATMASI 3D - El Yapımı Orta Çağ Arayüzü (HUD)
//  Dövme bronz/barut grisi plakalar, vektörel hanedan ikonları,
//  3D projeksiyonlu birim can barları ve TikTok 9:16 güvenli alan düzeni.
// ============================================================

const W = 1080, H = 1920;
const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
const FONT_DISP = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
function hashColor(str) { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) | 0; return `hsl(${Math.abs(h) % 360},55%,44%)`; }
export function fmt(n) { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(1) + 'B' : String(n); }

function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function fitText(c, text, maxW) {
  if (c.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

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
    img.onerror = () => { a.ok = false; };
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
    c.fillStyle = hashColor(user ? user.nickname : '?');
    c.fill();
    c.fillStyle = '#f6eed7';
    c.font = `900 ${Math.round(r * 1.05)}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(((user && user.nickname) || '?').charAt(0).toUpperCase(), x, y + r * 0.05);
  }
  if (ring) {
    c.lineWidth = Math.max(2, r * 0.16);
    c.strokeStyle = ring;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}

// ---------------- Özel Vektörel Hanedan İkonları ----------------
function drawIcon(c, kind, x, y, s, col = '#e6be67') {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (kind === 'shield') {
    c.beginPath();
    c.moveTo(-8, -9); c.lineTo(8, -9); c.lineTo(8, -1);
    c.quadraticCurveTo(8, 7, 0, 11); c.quadraticCurveTo(-8, 7, -8, -1); c.closePath();
    c.fillStyle = col; c.fill();
    c.lineWidth = 1.8; c.strokeStyle = '#101420'; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 7); c.moveTo(-4, -2); c.lineTo(4, -2); c.stroke();
  } else if (kind === 'skull') {
    c.fillStyle = col; c.strokeStyle = '#1a0a0d'; c.lineWidth = 1.7;
    c.beginPath();
    c.arc(0, -2, 7.5, Math.PI, 0);
    c.lineTo(7, 4); c.lineTo(4, 6); c.lineTo(4, 9); c.lineTo(-4, 9); c.lineTo(-4, 6); c.lineTo(-7, 4); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#18090c';
    c.beginPath(); c.arc(-2.8, 0, 1.8, 0, Math.PI * 2); c.arc(2.8, 0, 1.8, 0, Math.PI * 2); c.fill();
    c.fillRect(-1, 5.5, 2, 3);
  } else if (kind === 'swords') {
    c.strokeStyle = '#d8e0ef'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-8, 8); c.lineTo(8, -8); c.moveTo(8, 8); c.lineTo(-8, -8); c.stroke();
    c.strokeStyle = col; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-7, 3); c.lineTo(-3, 7); c.moveTo(7, 3); c.lineTo(3, 7); c.stroke();
  } else if (kind === 'castle') {
    c.fillStyle = col; c.strokeStyle = '#1d1408'; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-8, 8); c.lineTo(-8, -4); c.lineTo(-5, -4); c.lineTo(-5, -8); c.lineTo(-2, -8); c.lineTo(-2, -4);
    c.lineTo(2, -4); c.lineTo(2, -8); c.lineTo(5, -8); c.lineTo(5, -4); c.lineTo(8, -4); c.lineTo(8, 8); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#24160b'; c.fillRect(-2, 2, 4, 6);
  } else if (kind === 'hourglass') {
    c.strokeStyle = col; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-6, -8); c.lineTo(6, -8); c.moveTo(-6, 8); c.lineTo(6, 8); c.stroke();
    c.fillStyle = 'rgba(245,212,130,0.8)';
    c.beginPath(); c.moveTo(-5, -7); c.lineTo(5, -7); c.lineTo(0, 0); c.lineTo(5, 7); c.lineTo(-5, 7); c.lineTo(0, 0); c.closePath();
    c.fill(); c.stroke();
  } else if (kind === 'heart') {
    c.fillStyle = col; c.strokeStyle = '#2a0812'; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, 8);
    c.bezierCurveTo(-11, 1, -9, -8, -4, -8);
    c.bezierCurveTo(-1, -8, 0, -5, 0, -4);
    c.bezierCurveTo(0, -5, 1, -8, 4, -8);
    c.bezierCurveTo(9, -8, 11, 1, 0, 8);
    c.fill(); c.stroke();
  } else if (kind === 'diamond') {
    c.fillStyle = col; c.strokeStyle = '#0e1d36'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-5, -7); c.lineTo(5, -7); c.lineTo(9, -1); c.lineTo(0, 9); c.lineTo(-9, -1); c.closePath();
    c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-9, -1); c.lineTo(9, -1); c.moveTo(-5, -7); c.lineTo(0, 9); c.lineTo(5, -7); c.stroke();
  } else if (kind === 'bolt') {
    c.fillStyle = col; c.strokeStyle = '#291a04'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(2, -9); c.lineTo(-6, 1); c.lineTo(0, 1); c.lineTo(-2, 9); c.lineTo(6, -1); c.lineTo(0, -1); c.closePath();
    c.fill(); c.stroke();
  } else if (kind === 'crown') {
    c.fillStyle = col; c.strokeStyle = '#2b1b05'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-9, 6); c.lineTo(-9, -5); c.lineTo(-4, 0); c.lineTo(0, -7); c.lineTo(4, 0); c.lineTo(9, -5); c.lineTo(9, 6); c.closePath();
    c.fill(); c.stroke();
  }
  c.restore();
}

// Dövme bronz & arduvaz orta çağ plakası
function forgedPanel(c, x, y, w, h, r, borderCol, rivets = false) {
  c.save();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(27,31,42,0.92)');
  g.addColorStop(1, 'rgba(13,15,23,0.95)');
  c.fillStyle = g;
  rr(c, x, y, w, h, r);
  c.fill();

  c.lineWidth = 2.4;
  c.strokeStyle = borderCol || '#b89448';
  c.stroke();

  c.lineWidth = 1;
  c.strokeStyle = 'rgba(255,244,210,0.14)';
  rr(c, x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 2));
  c.stroke();

  if (rivets) {
    c.fillStyle = borderCol || '#cfa858';
    for (const [rx, ry] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
      c.beginPath(); c.arc(rx, ry, 2.3, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

export function createHUD(canvas2d) {
  const ctx = canvas2d.getContext('2d');
  let banner = null;

  function addBanner(text, color) { banner = { text, color, life: 3, max: 3 }; }

  function drawOuterMargins(c, vw, vh, pixelScale, stageX, stageY, stageScale) {
    c.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    c.clearRect(0, 0, vw, vh);
    const sw = W * stageScale;
    const sh = H * stageScale;

    c.fillStyle = '#090b12';
    if (stageX > 0.5) {
      c.fillRect(0, 0, Math.ceil(stageX), vh);
      c.fillRect(Math.floor(stageX + sw), 0, Math.ceil(vw - (stageX + sw)), vh);
    }
    if (stageY > 0.5) {
      c.fillRect(0, 0, vw, Math.ceil(stageY));
      c.fillRect(0, Math.floor(stageY + sh), vw, Math.ceil(vh - (stageY + sh)));
    }
    // İnce altın çerçeve (PC geniş ekranda temiz sınır)
    if (stageX > 2 || stageY > 2) {
      c.strokeStyle = 'rgba(184,148,72,0.45)';
      c.lineWidth = 2;
      c.strokeRect(stageX, stageY, sw, sh);
    }
  }

  function drawHeader(c, G, settings, socketOk) {
    // ---- Başlık Arması (y = 104..158)
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 58px ${FONT_DISP}`;
    const tg = c.createLinearGradient(0, 96, 0, 158);
    tg.addColorStop(0, '#fff7dc'); tg.addColorStop(0.5, '#e8be5e'); tg.addColorStop(1, '#a9701b');
    c.lineWidth = 9; c.strokeStyle = '#1b1106';
    c.strokeText('KALE KUŞATMASI', 540, 130);
    c.fillStyle = tg;
    c.fillText('KALE KUŞATMASI', 540, 130);
    drawIcon(c, 'swords', 176, 130, 1.55, '#d6ad52');
    drawIcon(c, 'swords', 904, 130, 1.55, '#d6ad52');
    c.restore();

    // ---- Bilgi Satırı (y = 172..224)
    const rowY = 172;
    const curGoal = Math.max(G.goalAcc.def, G.goalAcc.atk);
    const goalPct = clamp(curGoal / 25, 0, 1);
    forgedPanel(c, 20, rowY, 258, 52, 12, curGoal >= 20 ? '#ffd05c' : '#a88744');
    if (goalPct > 0.01) {
      c.save(); rr(c, 23, rowY + 3, 252, 46, 10); c.clip();
      const pulse = curGoal >= 20 ? 0.52 + 0.25 * Math.sin(G.time * 8) : 0.38;
      const gg = c.createLinearGradient(23, 0, 275, 0);
      gg.addColorStop(0, `rgba(184,122,22,${pulse})`);
      gg.addColorStop(1, `rgba(245,200,72,${pulse + 0.14})`);
      c.fillStyle = gg; c.fillRect(23, rowY + 3, Math.max(8, 252 * goalPct), 46);
      c.restore();
    }
    forgedPanel(c, 288, rowY, 224, 52, 12, (G.timeLeft < 30 || G.overtime) && G.phase === 'battle' ? '#d94854' : '#a88744');
    forgedPanel(c, 522, rowY, 278, 52, 12, '#a8647c');
    forgedPanel(c, 810, rowY, 250, 52, 12, '#a88744');

    c.save(); c.textBaseline = 'middle';
    // Seviye & Süper Dalga
    drawIcon(c, 'bolt', 44, rowY + 26, 0.95, '#ecc15e');
    c.textAlign = 'center'; c.fillStyle = curGoal >= 20 ? '#fff7d6' : '#f3dfab'; c.font = `900 22px ${FONT}`;
    c.fillText(`SEVİYE ${G.level} • ${curGoal}/25`, 158, rowY + 27);

    // Kalan Süre
    const tl = Math.max(0, Math.ceil(G.timeLeft));
    const mm = String(Math.floor(tl / 60)).padStart(2, '0');
    const ss = String(tl % 60).padStart(2, '0');
    drawIcon(c, 'hourglass', 318, rowY + 26, 0.9, '#e0b862');
    c.fillStyle = (G.timeLeft < 30 || G.overtime) && G.phase === 'battle' ? (Math.sin(G.time * 8) > 0 ? (G.overtime ? '#ff9f1c' : '#ff6f7a') : '#fff5e4') : '#f7f2e6';
    c.font = `900 30px ${FONT}`;
    c.fillText(`${mm}:${ss}`, 416, rowY + 27);

    // Beğeni Dağılımı
    drawIcon(c, 'heart', 546, rowY + 26, 0.95, '#ff6896');
    c.fillStyle = '#f7c5d6'; c.font = `800 21px ${FONT}`;
    c.fillText(`${fmt(G.totalLikes)} (${G.likeAcc.def}K / ${G.likeAcc.atk}Y)`, 674, rowY + 27);

    // Tur Skorları
    drawIcon(c, 'shield', 842, rowY + 26, 0.95, '#4da3ff');
    c.font = `900 25px ${FONT}`;
    c.fillStyle = '#73b8ff'; c.fillText(String(G.wins.def), 886, rowY + 27);
    c.fillStyle = '#b4b8c8'; c.fillText('-', 935, rowY + 27);
    c.fillStyle = '#ff6b78'; c.fillText(String(G.wins.atk), 984, rowY + 27);
    drawIcon(c, 'skull', 1026, rowY + 26, 0.95, '#ff5c6b');
    c.restore();

    // ---- Kale Can Barı (y = 234..298)
    const bx = 20, by = 234, bw = 1040, bh = 62;
    const cs = G.castle;
    const pct = clamp(cs.hp / cs.max, 0, 1);
    G.hpVis = G.hpVis == null ? pct : lerp(G.hpVis, pct, 0.06);

    c.save();
    forgedPanel(c, bx - 4, by - 4, bw + 8, bh + 8, 16, '#c59e4c', true);
    c.fillStyle = '#1c0c11'; rr(c, bx, by, bw, bh, 12); c.fill();
    if (G.hpVis > pct) {
      c.fillStyle = '#d49a35'; rr(c, bx, by, bw * G.hpVis, bh, 12); c.fill();
    }
    const hg = c.createLinearGradient(0, by, 0, by + bh);
    const col = pct > 0.5 ? ['#6de898', '#23a153', '#106230'] : pct > 0.25 ? ['#f2cb5c', '#d18a18', '#8a5005'] : ['#ff7b82', '#cf2538', '#780b18'];
    hg.addColorStop(0, col[0]); hg.addColorStop(0.55, col[1]); hg.addColorStop(1, col[2]);
    if (pct > 0) {
      c.fillStyle = hg; rr(c, bx, by, Math.max(28, bw * pct), bh, 12); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.18)'; rr(c, bx + 6, by + 4, Math.max(0, bw * pct - 12), bh * 0.28, 7); c.fill();
    if (cs.shieldT > 0 || cs.holyT > 0) {
      c.strokeStyle = cs.holyT > 0 ? '#ffd86b' : '#70c4ff';
      c.lineWidth = 4;
      c.shadowColor = c.strokeStyle; c.shadowBlur = 14;
      rr(c, bx - 2, by - 2, bw + 4, bh + 4, 14); c.stroke();
      c.shadowBlur = 0;
    }
    drawIcon(c, 'castle', bx + 34, by + bh / 2, 1.35, '#f2cf78');
    c.textBaseline = 'middle';
    c.font = `900 32px ${FONT_DISP}`;
    c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,0.82)';
    const nm = fitText(c, `${settings.streamerName}'IN KALESİ`, 580);
    c.textAlign = 'left';
    c.strokeText(nm, bx + 66, by + bh / 2 + 1); c.fillStyle = '#fff9ec'; c.fillText(nm, bx + 66, by + bh / 2 + 1);
    c.font = `900 30px ${FONT}`;
    c.textAlign = 'right';
    const hpText = `${fmt(cs.hp)} / ${fmt(cs.max)}`;
    c.strokeText(hpText, bx + bw - 18, by + bh / 2 + 1); c.fillStyle = '#fff'; c.fillText(hpText, bx + bw - 18, by + bh / 2 + 1);
    c.restore();

    // ---- Takım Güç Barı (Halat Çekme, y = 306..352)
    const ty = 306, tw = 1040, th = 46, tx = 20;
    const tot = G.power.def + G.power.atk;
    const ratio = tot > 0 ? G.power.def / tot : 0.5;
    G.tugVis = G.tugVis == null ? ratio : lerp(G.tugVis, ratio, 0.08);

    c.save();
    forgedPanel(c, tx - 3, ty - 3, tw + 6, th + 6, 14, '#8c7239');
    c.save(); rr(c, tx, ty, tw, th, 11); c.clip();
    let g = c.createLinearGradient(tx, 0, tx + tw * G.tugVis, 0);
    g.addColorStop(0, '#184696'); g.addColorStop(1, '#3b84e8');
    c.fillStyle = g; c.fillRect(tx, ty, tw * G.tugVis, th);
    g = c.createLinearGradient(tx + tw * G.tugVis, 0, tx + tw, 0);
    g.addColorStop(0, '#d93f4b'); g.addColorStop(1, '#851624');
    c.fillStyle = g; c.fillRect(tx + tw * G.tugVis, ty, tw * (1 - G.tugVis), th);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(tx, ty + 2, tw, th * 0.3);
    c.restore();

    const mx = clamp(tx + tw * G.tugVis, tx + 265, tx + tw - 265);
    c.save(); c.translate(mx, ty + th / 2);
    c.fillStyle = '#1b1e29'; c.strokeStyle = '#dfb55c'; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 19, 0, Math.PI * 2); c.fill(); c.stroke();
    drawIcon(c, 'swords', 0, 0, 1.0, '#efd082');
    c.restore();

    c.font = `900 24px ${FONT}`; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.75)';
    drawIcon(c, 'shield', tx + 24, ty + th / 2, 1.0, '#72bcff');
    c.textAlign = 'left';
    const defTxt = `KORU (${G.members.def}) ${fmt(G.power.def)}`;
    c.strokeText(defTxt, tx + 44, ty + th / 2 + 1); c.fillStyle = '#f2f7ff'; c.fillText(defTxt, tx + 44, ty + th / 2 + 1);
    const dw1 = c.measureText(defTxt).width;
    drawIcon(c, 'diamond', tx + 56 + dw1, ty + th / 2, 0.78, '#7ad7ff');

    c.textAlign = 'right';
    const atkTxt = `${fmt(G.power.atk)} (${G.members.atk}) YIK`;
    drawIcon(c, 'skull', tx + tw - 24, ty + th / 2, 1.0, '#ff6e7c');
    c.strokeText(atkTxt, tx + tw - 44, ty + th / 2 + 1); c.fillStyle = '#fff0f2'; c.fillText(atkTxt, tx + tw - 44, ty + th / 2 + 1);
    const dw2 = c.measureText(atkTxt).width;
    drawIcon(c, 'diamond', tx + tw - 56 - dw2, ty + th / 2, 0.78, '#ff9aa3');
    c.restore();

    // ---- Kombo / Boss / Şampiyon Şeridi (y = 362..394)
    const barX = 540;
    if (!socketOk) {
      forgedPanel(c, barX - 175, 362, 350, 32, 12, '#b84e58');
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `800 18px ${FONT}`; c.fillStyle = '#ffb5bc';
      c.fillText('Sunucuya bağlanılıyor...', barX, 379); c.restore();
    } else if (G.overtime && G.phase === 'battle') {
      forgedPanel(c, barX - 245, 362, 490, 32, 14, '#ff9f1c');
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 18px ${FONT}`; c.fillStyle = Math.sin(G.time * 9) > 0 ? '#ffd26b' : '#ffffff';
      c.fillText('UZATMA TURU! 2x GÜÇ • SON ŞANS!', barX, 379); c.restore();
    } else if (G.combo.timer > 0 && G.combo.count >= 2) {
      const pct = clamp(G.combo.timer / G.combo.maxT, 0, 1);
      const mult = G.combo.count >= 20 ? '3x GÜÇ!' : G.combo.count >= 8 ? '2x GÜÇ!' : 'KOMBO!';
      c.save();
      forgedPanel(c, barX - 220, 362, 440, 32, 14, '#cfa246');
      c.fillStyle = G.combo.count >= 8 ? '#de7c1a' : '#cfa02a';
      rr(c, barX - 216, 365, Math.max(22, 432 * pct), 26, 11); c.fill();
      c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3.5; c.strokeStyle = '#000';
      const ct = `${G.combo.count}x KOMBO • ${mult}`;
      c.strokeText(ct, barX, 379); c.fillStyle = '#fff9eb'; c.fillText(ct, barX, 379);
      c.restore();
    } else {
      const activeBoss = G.units.find((u) => !u.dead && u.kind === 'boss');
      const hpPct = G.castle.hp / G.castle.max;
      if (activeBoss) {
        const bp = clamp(activeBoss.hp / activeBoss.maxHp, 0, 1);
        c.save();
        forgedPanel(c, barX - 240, 362, 480, 32, 14, '#d94854');
        c.fillStyle = '#b91c2c'; rr(c, barX - 236, 365, Math.max(20, 472 * bp), 26, 11); c.fill();
        c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#fff'; c.fillText(`İBLİS LORDU: ${fmt(activeBoss.hp)} / ${fmt(activeBoss.maxHp)}`, barX, 379);
        c.restore();
      } else if (G.phase === 'battle' && hpPct < 0.35) {
        forgedPanel(c, barX - 260, 362, 520, 32, 14, '#e04856');
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `900 17px ${FONT}`; c.fillStyle = Math.sin(G.time * 7) > 0 ? '#ffb5be' : '#ffffff';
        c.fillText('SON SAVUNMA! Parfüm=Kalkan • Buket=Son Darbe!', barX, 379); c.restore();
      } else if (G.phase === 'battle' && G.nextBossT > 0 && G.nextBossT <= 15) {
        forgedPanel(c, barX - 210, 362, 420, 32, 14, '#ff8b4a');
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        drawIcon(c, 'swords', barX - 184, 378, 0.85, '#ffb067');
        c.font = `900 18px ${FONT}`; c.fillStyle = '#ffe0b8';
        c.fillText(`DEV DALGA GELİYOR: ${Math.ceil(G.nextBossT)} sn`, barX + 10, 379); c.restore();
      } else if (G.streak && G.streak.count >= 2) {
        const sTeam = G.streak.team === 'def';
        forgedPanel(c, barX - 235, 362, 470, 32, 14, sTeam ? '#4da3ff' : '#ff5c6b');
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        drawIcon(c, sTeam ? 'shield' : 'skull', barX - 208, 378, 0.85, sTeam ? '#7bc2ff' : '#ff8a95');
        c.font = `900 18px ${FONT}`; c.fillStyle = '#f8efd4';
        const stTxt = G.phase === 'battle'
          ? `${G.streak.count} TUR SERİSİ • Dev Dalga: ${Math.max(1, Math.ceil(G.nextBossT))} sn`
          : `${sTeam ? 'KORUYUCULAR' : 'YIKICILAR'} ${G.streak.count} TUR SERİSİ!`;
        c.fillText(stTxt, barX + 10, 379); c.restore();
      } else if (G.phase === 'battle' && G.nextBossT > 0) {
        forgedPanel(c, barX - 175, 362, 350, 32, 14, '#9b6f42');
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        drawIcon(c, 'hourglass', barX - 148, 378, 0.78, '#ecc15e');
        c.font = `800 18px ${FONT}`; c.fillStyle = '#f3dfab';
        c.fillText(`DEV DALGA: ${Math.ceil(G.nextBossT)} sn`, barX + 10, 379); c.restore();
      } else if (G.lastChamp && G.lastChamp.user) {
        c.save();
        c.font = `800 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const ctxt = `SON TURUN ŞAMPİYONU: ${fitText(c, G.lastChamp.user.nickname, 260)}`;
        const w = Math.min(480, c.measureText(ctxt).width + 64);
        forgedPanel(c, barX - w / 2, 362, w, 32, 12, '#c59e4c');
        drawIcon(c, 'crown', barX - w / 2 + 22, 378, 0.85, '#e8bf5e');
        c.fillStyle = '#f6dfb0'; c.fillText(ctxt, barX + 10, 379);
        c.restore();
      }
    }

    // ---- Taht Mücadelesi Rozetleri (y = 404..446)
    if (G.throne && (G.throne.def || G.throne.atk)) {
      const thrones = [
        { item: G.throne.def, x: 20, w: 340, col: '#4da3ff', brd: '#4da3ff', label: 'KRAL' },
        { item: G.throne.atk, x: 720, w: 340, col: '#ff6e7c', brd: '#d94854', label: 'LORD' },
      ];
      for (const th of thrones) {
        if (!th.item || !th.item.user) continue;
        forgedPanel(c, th.x, 404, th.w, 42, 12, th.brd);
        drawAvatar(c, th.item.user, th.x + 24, 425, 15, '#ecc15a');
        drawIcon(c, 'crown', th.x + 48, 425, 0.78, '#ecc15a');
        c.save(); c.textBaseline = 'middle'; c.textAlign = 'left';
        c.font = `900 17px ${FONT}`; c.fillStyle = th.col;
        c.fillText(`${th.label}:`, th.x + 62, 426);
        c.fillStyle = '#fff9eb';
        c.fillText(fitText(c, th.item.user.nickname, 150), th.x + 118, 426);
        c.textAlign = 'right'; c.fillStyle = '#ecc15a';
        c.fillText(`${fmt(th.item.pts)}`, th.x + th.w - 30, 426);
        drawIcon(c, 'diamond', th.x + th.w - 16, 425, 0.68, '#7fd6ff');
        c.restore();
      }
    }
  }

  function drawUnitOverlays(c, G, scene3d, KINDS) {
    if (!scene3d || !scene3d.ok) return;
    // Görünür projeksiyonlar
    const projected = [];
    for (const u of G.units) {
      if (u.dead) continue;
      const p3 = scene3d.unitPos3D(u);
      const vis = scene3d.unitVisuals.get(u.id);
      const hOff = vis ? vis.height + 0.35 : 2.1;
      const sc = scene3d.project(p3.x, p3.y + hOff, p3.z);
      if (!sc.visible || sc.y < 402 || sc.y > 1445) continue;
      projected.push({ u, sc, size: KINDS[u.kind].size });
    }
    projected.sort((a, b) => a.sc.y - b.sc.y);

    // Can barları
    for (const { u, sc, size } of projected) {
      if (u.hp < u.maxHp || size >= 1.6) {
        const bw = clamp(34 * size, 32, 118);
        const bh = size >= 1.8 ? 7 : 5;
        c.fillStyle = 'rgba(8,10,16,0.78)';
        rr(c, sc.x - bw / 2 - 1.5, sc.y - 1.5, bw + 3, bh + 3, 2);
        c.fill();
        const pct = clamp(u.hp / u.maxHp, 0, 1);
        c.fillStyle = u.team === 'def' ? '#4cde88' : '#e84858';
        rr(c, sc.x - bw / 2, sc.y, bw * pct, bh, 2);
        c.fill();
      }
    }

    // İsim etiketleri (büyük birimler & son doğanlar öncelikli, üst üste binmeden ve Taht rozetlerine değmeden temiz kalır)
    const ownerTags = projected.filter((it) => it.u.owner).sort((a, b) => (b.size - a.size) || (b.u.id - a.u.id));
    const placed = [];
    if (G.throne && G.throne.def && G.throne.def.user) placed.push({ cx: 190, cy: 425, w: 356, h: 48 });
    if (G.throne && G.throne.atk && G.throne.atk.user) placed.push({ cx: 890, cy: 425, w: 356, h: 48 });
    for (const { u, sc, size } of ownerTags) {
      if (placed.length >= 14) break;
      const elite = size >= 1.6;
      const fs = Math.round(clamp((elite ? 18 : 16) + size * 2.5, 16, 24));
      c.font = `800 ${fs}px ${FONT}`;
      const name = fitText(c, u.owner.nickname, elite ? 150 : 130);
      const ar = fs * (elite ? 0.68 : 0.56);
      const w = c.measureText(name).width + ar * 2 + 14;
      const h = fs + (elite ? 10 : 6);
      const x = sc.x - w / 2;
      const y = sc.y - h - 6;

      let overlap = false;
      for (const box of placed) {
        const minDy = box.h ? (box.h + h) * 0.52 : 24;
        if (Math.abs(box.cx - sc.x) < (box.w + w) * 0.48 && Math.abs(box.cy - (y + h / 2)) < minDy) {
          overlap = true; break;
        }
      }
      if (overlap) continue;
      placed.push({ cx: sc.x, cy: y + h / 2, w, h });

      c.save();
      c.fillStyle = elite ? 'rgba(22,18,12,0.9)' : 'rgba(13,16,24,0.82)';
      rr(c, x, y, w, h, 8); c.fill();
      c.strokeStyle = elite ? '#ecc15a' : (u.team === 'def' ? '#4a98f0' : '#df4b58');
      c.lineWidth = elite ? 2.4 : 1.6; c.stroke();
      drawAvatar(c, u.owner, x + ar + 3, y + h / 2, ar, elite ? '#ecc15a' : null);
      c.fillStyle = elite ? '#fff5d4' : '#f5f2ea';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(name, x + ar * 2 + 7, y + h / 2 + 1);
      c.restore();
    }
  }

  function drawFloaters3D(c, G, scene3d, dt) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = G.floaters.length - 1; i >= 0; i--) {
      const f = G.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { G.floaters.splice(i, 1); continue; }
      const t = 1 - f.life / f.max;
      let sx = f.x, sy = f.y;
      if (scene3d && scene3d.ok) {
        const p3 = scene3d.worldTo3D(f.x, f.y, (f.alt || 55) + 35);
        const p = scene3d.project(p3.x, p3.y, p3.z);
        sx = p.x; sy = p.y;
      }
      const y = sy - t * 66;
      const sc = t < 0.15 ? easeOutBack(t / 0.15) : 1;
      c.globalAlpha = Math.min(1, f.life * 2);
      c.font = `900 ${Math.round(f.size * sc)}px ${FONT}`;
      c.lineWidth = 5; c.strokeStyle = 'rgba(8,8,12,0.85)';
      c.strokeText(f.text, sx, y);
      c.fillStyle = f.color; c.fillText(f.text, sx, y);
    }
    c.restore();
  }

  function drawBottomPanel(c, G, LIKE_STEP, LIKE_MEGA) {
    c.save();
    const ctaY = 1468, lw = 512, ch = 64;
    const bars = [
      {
        x: 20, acc: G.likeAcc.def, mega: G.likeMega.def, team: 'def',
        brd: '#3e84db', c1: 'rgba(35,105,210,0.48)', c2: 'rgba(220,85,155,0.46)',
        titleCol: '#a6d2ff', title: '1 YAZ + BEĞEN (KORU)',
        sub: `${G.likeAcc.def}/${LIKE_STEP} (Şövalye) • ${G.likeMega.def}/${LIKE_MEGA} (Kalkan)`,
      },
      {
        x: 548, acc: G.likeAcc.atk, mega: G.likeMega.atk, team: 'atk',
        brd: '#d64552', c1: 'rgba(205,45,65,0.48)', c2: 'rgba(230,135,45,0.46)',
        titleCol: '#ffb8be', title: '2 YAZ + BEĞEN (YIK)',
        sub: `${G.likeAcc.atk}/${LIKE_STEP} (2 Goblin) • ${G.likeMega.atk}/${LIKE_MEGA} (3 Ork)`,
      },
    ];
    for (const b of bars) {
      forgedPanel(c, b.x, ctaY, lw, ch, 14, b.brd);
      const pct = clamp(b.acc / LIKE_STEP, 0, 1);
      if (pct > 0.01) {
        c.save(); rr(c, b.x + 3, ctaY + 3, lw - 6, ch - 6, 11); c.clip();
        const lg = c.createLinearGradient(b.x, 0, b.x + lw, 0);
        lg.addColorStop(0, b.c1); lg.addColorStop(1, b.c2);
        c.fillStyle = lg; c.fillRect(b.x + 3, ctaY + 3, (lw - 6) * pct, ch - 6);
        c.restore();
      }
      drawIcon(c, b.team === 'def' ? 'shield' : 'skull', b.x + 28, ctaY + 21, 0.9, b.team === 'def' ? '#63b4ff' : '#ff6876');
      drawIcon(c, 'heart', b.x + lw - 28, ctaY + 21, 0.9, b.team === 'def' ? '#ff6ea8' : '#ff8a48');
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.82)';
      c.font = `900 22px ${FONT}`;
      const tTxt = fitText(c, b.title, 420);
      c.strokeText(tTxt, b.x + lw / 2, ctaY + 21);
      c.fillStyle = b.titleCol; c.fillText(tTxt, b.x + lw / 2, ctaY + 21);
      c.font = `800 19px ${FONT}`;
      const sTxt = fitText(c, b.sub, 480);
      c.strokeText(sTxt, b.x + lw / 2, ctaY + 46);
      c.fillStyle = '#f8f5ec'; c.fillText(sTxt, b.x + lw / 2, ctaY + 46);
    }

    drawLeaderboard(c, G, 20, 1544, 512, 172, 'def');
    drawLeaderboard(c, G, 548, 1544, 512, 172, 'atk');

    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 20px ${FONT}`; c.fillStyle = 'rgba(220,210,185,0.72)';
    c.fillText('12 Hediye doğrudan çalışır  •  Beğeni tarafı: 1 = KORU | 2 = YIK', 540, 1740);
    c.restore();
  }

  function topOf(G, team, n) {
    return [...G.roundScore[team].entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, pts]) => ({ user: G.users.get(id) || { nickname: '?' }, pts }));
  }

  function drawLeaderboard(c, G, x, y, w, h, team) {
    const isDef = team === 'def';
    const col = isDef ? '#4da3ff' : '#ff5c6b';
    const title = isDef ? 'EN İYİ KORUYUCULAR' : 'EN İYİ YIKICILAR';
    c.save();
    forgedPanel(c, x, y, w, h, 14, isDef ? '#326ec2' : '#b33240', true);
    drawIcon(c, isDef ? 'shield' : 'skull', x + 26, y + 22, 0.95, col);
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = `900 21px ${FONT_DISP}`; c.fillStyle = col;
    c.fillText(fitText(c, title, w - 54), x + 44, y + 22);

    const list = topOf(G, team, 3);
    const rowH = (h - 44) / 3;
    const rankColors = [['#ecc15a', '#402904'], ['#cfd7e3', '#232934'], ['#cc8852', '#351c08']];
    for (let i = 0; i < 3; i++) {
      const ry = y + 44 + i * rowH + rowH / 2;
      const [bgC, txtC] = rankColors[i];
      c.fillStyle = bgC;
      c.beginPath(); c.arc(x + 26, ry, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = txtC; c.font = `900 16px ${FONT}`; c.textAlign = 'center';
      c.fillText(String(i + 1), x + 26, ry + 1);
      c.textAlign = 'left';

      if (list[i]) {
        drawAvatar(c, list[i].user, x + 64, ry, 16, col);
        c.font = `800 20px ${FONT}`; c.fillStyle = '#f4f1e8';
        c.fillText(fitText(c, list[i].user.nickname, Math.max(90, w - 184)), x + 90, ry + 1);
        c.textAlign = 'right'; c.fillStyle = '#f2cc70';
        c.fillText(fmt(list[i].pts), x + w - 34, ry + 1);
        drawIcon(c, 'diamond', x + w - 20, ry, 0.72, '#7fd6ff');
        c.textAlign = 'left';
      } else {
        c.font = `italic 600 18px ${FONT}`; c.fillStyle = 'rgba(255,248,232,0.34)';
        c.fillText(fitText(c, 'Burası senin olabilir!', w - 70), x + 52, ry + 1);
      }
    }
    c.restore();
  }

  function drawToasts(c, G) {
    let y = (G.throne && (G.throne.def || G.throne.atk)) ? 458 : 410;
    for (let i = 0; i < G.toasts.length; i++) {
      const t = G.toasts[i];
      const isDef = t.team === 'def';
      const brd = isDef ? '#438ee8' : '#d64552';
      const inT = Math.min(1, t.t / 0.25), outT = Math.min(1, t.life / 0.4);
      const slide = (1 - easeOutBack(inT)) * -420;
      c.save();
      c.globalAlpha = outT;
      const textMax = 295;
      c.font = `800 19px ${FONT}`;
      const nameW = Math.min(textMax, c.measureText(t.user.nickname).width);
      c.font = `700 17px ${FONT}`;
      const text = fitText(c, t.text, textMax);
      const w = Math.min(388, Math.max(nameW, c.measureText(text).width) + 78);
      const h = 60, x = 18 + slide;
      forgedPanel(c, x, y, w, h, 14, brd);
      drawAvatar(c, t.user, x + 30, y + 30, 21, brd);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = `800 19px ${FONT}`; c.fillStyle = '#fff';
      c.fillText(fitText(c, t.user.nickname, textMax), x + 60, y + 20);
      c.font = `700 17px ${FONT}`; c.fillStyle = '#f2d38a';
      c.fillText(text, x + 60, y + 42);
      c.restore();
      y += h + 8;
    }
  }

  function drawHearts(c, G, dt) {
    c.save();
    for (let i = G.hearts.length - 1; i >= 0; i--) {
      const h = G.hearts[i];
      h.life -= dt; if (h.life <= 0) { G.hearts.splice(i, 1); continue; }
      h.x += (h.vx + Math.sin(G.time * 4 + h.wob) * 40) * dt;
      h.y += h.vy * dt;
      c.globalAlpha = Math.min(1, h.life);
      drawIcon(c, 'heart', h.x, h.y, h.size / 18, `hsl(${h.hue},85%,58%)`);
    }
    c.restore();
  }

  function drawBanner(c, G) {
    if (G.splashes.length > 0) return;
    let text = null, color = null;
    const pct = G.castle.hp / G.castle.max;
    if (banner && banner.life > 0) { text = banner.text; color = banner.color; }
    else if (G.phase === 'battle' && G.overtime) { text = 'UZATMA: SON 15 SANİYE • TÜM HEDİYELER 2x GÜÇLÜ!'; color = '#ff9f1c'; }
    else if (G.phase === 'battle' && G.timeLeft <= 30) { text = 'SON 30 SANİYE: TÜM HEDİYELER 2x GÜÇLÜ!'; color = '#f5cb5c'; }
    else if (G.phase === 'battle' && pct < 0.3) { text = 'KALE TEHLİKEDE! Hediye at, kaleyi kurtar!'; color = '#ff5a66'; }
    if (!text) return;
    const cx = 540, maxW = 920;
    const a = banner && banner.life > 0 ? Math.min(1, banner.life * 2, (banner.max - banner.life) * 4) : 0.78 + 0.22 * Math.sin(G.time * 6);
    c.save(); c.globalAlpha = a;
    c.font = `900 26px ${FONT_DISP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.min(maxW, c.measureText(text).width + 58);
    forgedPanel(c, cx - w / 2, 748, w, 52, 16, color);
    c.fillStyle = color; c.fillText(fitText(c, text, maxW - 36), cx, 775);
    c.restore();
  }

  function drawSplashes(c, G, dt) {
    for (let i = G.splashes.length - 1; i >= 0; i--) {
      G.splashes[i].life -= dt;
      if (G.splashes[i].life <= 0) G.splashes.splice(i, 1);
    }
    const s = G.splashes[0];
    if (!s) return;
    const t = 1 - s.life / s.max;
    const sc = t < 0.12 ? easeOutBack(t / 0.12) : 1;
    const a = Math.min(1, s.life / 0.4);
    c.save(); c.globalAlpha = a;
    c.translate(540, 740); c.scale(sc, sc);
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 440);
    g.addColorStop(0, 'rgba(9,11,18,0.75)'); g.addColorStop(1, 'rgba(9,11,18,0)');
    c.fillStyle = g; c.fillRect(-480, -240, 960, 480);
    if (s.user) drawAvatar(c, s.user, 0, -94, 54, s.color);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 62px ${FONT_DISP}`;
    c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.9)'; c.strokeText(s.title, 0, 18);
    c.fillStyle = s.color; c.shadowColor = s.color; c.shadowBlur = 22; c.fillText(s.title, 0, 18); c.shadowBlur = 0;
    c.font = `800 30px ${FONT}`; c.lineWidth = 6; c.strokeText(s.sub || '', 0, 86); c.fillStyle = '#fff'; c.fillText(s.sub || '', 0, 86);
    c.restore();
  }

  function drawPhaseOverlay(c, G, settings) {
    const cx = 540;
    if (G.phase === 'intro') {
      const n = Math.max(1, 3 - Math.floor(G.phaseT));
      const t = G.phaseT % 1;
      c.save();
      c.fillStyle = 'rgba(6,8,14,0.34)'; c.fillRect(0, 400, W, 1065);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 52px ${FONT_DISP}`; c.lineWidth = 9; c.strokeStyle = '#0e0a05';
      const title = `${G.round}. TUR`;
      c.strokeText(title, cx, 660); c.fillStyle = '#ecc86e'; c.fillText(title, cx, 660);
      c.font = `900 ${Math.round(205 * (1.3 - t * 0.3))}px ${FONT_DISP}`; c.globalAlpha = 1 - t * 0.6;
      c.strokeText(String(n), cx, 845); c.fillStyle = '#fff9ec'; c.fillText(String(n), cx, 845);
      c.globalAlpha = 1;
      c.font = `800 30px ${FONT}`; c.lineWidth = 6;
      const sub = `Kaleyi ${Math.floor(settings.roundSeconds / 60)} dk koruyun ya da yıkın!`;
      c.strokeText(sub, cx, 1030); c.fillStyle = '#f5f0e2'; c.fillText(sub, cx, 1030);
      c.restore();
    } else if (G.phase === 'end') {
      const win = G.lastWinner === 'def';
      const t = Math.min(1, G.phaseT / 0.5);
      const col = win ? '#68e898' : '#ff5c6b';
      const tName = win ? 'KORUYUCULAR' : 'YIKICILAR';
      c.save();
      c.fillStyle = `rgba(6,8,14,${0.64 * t})`; c.fillRect(0, 0, W, 1465);
      c.translate(540, 880); c.scale(easeOutBack(t), easeOutBack(t));
      drawIcon(c, win ? 'castle' : 'skull', 0, -245, 5.2, win ? '#e8bf5e' : '#ff5c6b');
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 72px ${FONT_DISP}`; c.lineWidth = 10; c.strokeStyle = '#0a0806';
      const title = win ? 'KALE AYAKTA!' : 'KALE DÜŞTÜ!';
      c.strokeText(title, 0, -135); c.fillStyle = col; c.fillText(title, 0, -135);
      c.font = `900 38px ${FONT_DISP}`; c.lineWidth = 7;
      const sub = `${tName} KAZANDI!`;
      c.strokeText(sub, 0, -65); c.fillStyle = col; c.fillText(sub, 0, -65);
      if (G.mvp && G.mvp.user) {
        forgedPanel(c, -290, -15, 580, 215, 22, win ? '#4da3ff' : '#ff5c6b', true);
        drawIcon(c, 'crown', -160, 24, 1.3, '#e8bf5e');
        drawIcon(c, 'crown', 160, 24, 1.3, '#e8bf5e');
        c.font = `900 28px ${FONT_DISP}`; c.fillStyle = '#f2cf78'; c.fillText('TURUN YILDIZI', 0, 24);
        drawAvatar(c, G.mvp.user, 0, 96, 48, '#e8bf5e');
        c.font = `800 32px ${FONT}`; c.fillStyle = '#fff'; c.fillText(fitText(c, G.mvp.user.nickname, 500), 0, 170);
      }
      c.font = `800 28px ${FONT}`; c.lineWidth = 6; c.strokeStyle = '#000';
      const nx = `Sonraki tur ${Math.max(0, Math.ceil(9 - G.phaseT))} sn içinde • Seviye ${G.level}`;
      c.strokeText(nx, 0, 260); c.fillStyle = '#f5f0e2'; c.fillText(nx, 0, 260);
      c.restore();
    }
  }

  function drawSafeZoneGuide(c) {
    c.save();
    c.fillStyle = 'rgba(255,40,60,0.22)';
    c.fillRect(0, 0, W, 165);
    c.fillRect(0, 1755, W, H - 1755);
    c.font = `900 25px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffa2ae';
    c.fillText('TikTok Üst Bar Alanı', 540, 50);
    c.fillText('TikTok Alt Yorum / Hediye Çubuğu', 540, 1838);
    c.strokeStyle = '#4ade80'; c.lineWidth = 4; c.setLineDash([16, 10]);
    c.strokeRect(4, 165, W - 8, 1590);
    c.strokeStyle = 'rgba(235,195,95,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(4, 1465); c.lineTo(W - 4, 1465); c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(74,222,128,0.95)'; c.font = `900 20px ${FONT}`;
    c.fillText('MOBİL TIKTOK YAYIN ALANI (1080×1920)', 255, 152);
    c.restore();
  }

  function render({ G, settings, KINDS, LIKE_STEP, LIKE_MEGA, scene3d, socketOk, viewport, dt }) {
    const c = ctx;
    const { vw, vh, pixelScale, stageScale, stageX, stageY } = viewport;

    drawOuterMargins(c, vw, vh, pixelScale, stageX, stageY, stageScale);

    c.save();
    c.setTransform(stageScale * pixelScale, 0, 0, stageScale * pixelScale, stageX * pixelScale, stageY * pixelScale);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();

    // Kenar vinyet + kale düşük can alarmı
    const pct = G.castle.hp / G.castle.max;
    const vg = c.createRadialGradient(540, 960, 520, 540, 960, 1180);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,7,14,0.45)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (G.phase === 'battle' && pct < 0.3) {
      const a = (0.3 - pct) * 1.4 * (0.6 + 0.4 * Math.sin(G.time * 5));
      const rg = c.createRadialGradient(540, 960, 420, 540, 960, 1120);
      rg.addColorStop(0, 'rgba(220,10,30,0)'); rg.addColorStop(1, `rgba(220,10,30,${a})`);
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
    }

    drawUnitOverlays(c, G, scene3d, KINDS);
    drawFloaters3D(c, G, scene3d, dt);
    drawHeader(c, G, settings, socketOk);
    drawBottomPanel(c, G, LIKE_STEP, LIKE_MEGA);
    drawToasts(c, G);
    if (banner) banner.life -= dt;
    drawBanner(c, G);
    drawHearts(c, G, dt);
    drawSplashes(c, G, dt);
    drawPhaseOverlay(c, G, settings);
    if (settings.showSafeZone) drawSafeZoneGuide(c);
    if (G.paused) {
      c.save(); c.fillStyle = 'rgba(6,8,14,0.58)'; c.fillRect(0, 0, W, H);
      c.font = `900 84px ${FONT_DISP}`; c.textAlign = 'center'; c.fillStyle = '#f2cf78';
      c.fillText('DURAKLATILDI', 540, 920); c.restore();
    }
    c.restore();
  }

  return { render, addBanner };
}
