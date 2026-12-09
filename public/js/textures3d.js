// ============================================================
//  KALE KUŞATMASI 3D - Prosedürel PBR Doku Üreticisi
//  Harici resim bağımlılığı olmadan el boyaması / stilize taş,
//  ahşap, çatı kiremidi, çimen, ejderha pulu ve efekt dokuları.
// ============================================================

function makeSeeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function adjustHex(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + d, 0, 255);
  const g = clamp(((n >> 8) & 255) + d, 0, 255);
  const b = clamp((n & 255) + d, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function createTextureAtlas(THREE) {
  function toTex(canvas, { srgb = true, repeat = [1, 1], clampEdge = false } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // 1) Kale Kesme Taş Duvarı (Albedo + Bump + Roughness)
  function buildStoneWall() {
    const S = 512;
    const albedo = makeCanvas(S, S);
    const bump = makeCanvas(S, S);
    const rough = makeCanvas(S, S);
    const ca = albedo.getContext('2d');
    const cb = bump.getContext('2d');
    const cr = rough.getContext('2d');
    const R = makeSeeded(101);

    ca.fillStyle = '#252328';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#202020';
    cb.fillRect(0, 0, S, S);
    cr.fillStyle = '#f2f2f2';
    cr.fillRect(0, 0, S, S);

    const rows = 8;
    const rowH = S / rows;
    const palette = ['#9d978c', '#88837b', '#a89f90', '#7c7872', '#938b7d'];
    const gap = 4.5;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const cols = 4 + (r % 2);
      const offset = (r % 2) * (S / cols * 0.5);
      for (let i = -1; i <= cols; i++) {
        const bw = S / cols;
        const x = i * bw + offset;
        const base = palette[Math.floor(R() * palette.length)];
        const jitter = Math.round((R() - 0.5) * 24);

        // Taş gövdesi
        ca.fillStyle = adjustHex(base, jitter);
        ca.fillRect(x + gap, y + gap, bw - gap * 2, rowH - gap * 2);

        // Üst/sol güneş ışığı pahı & alt/sağ derin gölge pahı
        ca.fillStyle = 'rgba(255,248,228,0.22)';
        ca.fillRect(x + gap, y + gap, bw - gap * 2, 5);
        ca.fillRect(x + gap, y + gap, 5, rowH - gap * 2);
        ca.fillStyle = 'rgba(14,12,18,0.36)';
        ca.fillRect(x + gap, y + rowH - gap - 5, bw - gap * 2, 5);
        ca.fillRect(x + bw - gap - 5, y + gap, 5, rowH - gap * 2);

        // Yüzey mineral dokusu
        for (let d = 0; d < 28; d++) {
          const px = x + gap + 4 + R() * (bw - gap * 2 - 8);
          const py = y + gap + 4 + R() * (rowH - gap * 2 - 8);
          const rad = 1 + R() * 4;
          ca.fillStyle = R() < 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(25,22,28,0.12)';
          ca.beginPath();
          ca.arc(px, py, rad, 0, Math.PI * 2);
          ca.fill();
        }

        // Bump
        const bv = Math.round(180 + R() * 55);
        cb.fillStyle = `rgb(${bv},${bv},${bv})`;
        cb.fillRect(x + gap + 2, y + gap + 2, bw - gap * 2 - 4, rowH - gap * 2 - 4);
        cb.fillStyle = `rgb(${bv - 45},${bv - 45},${bv - 45})`;
        cb.strokeStyle = '#707070';
        cb.lineWidth = 3;
        cb.strokeRect(x + gap + 1, y + gap + 1, bw - gap * 2 - 2, rowH - gap * 2 - 2);

        // Roughness
        const rv = Math.round(185 + R() * 35);
        cr.fillStyle = `rgb(${rv},${rv},${rv})`;
        cr.fillRect(x + gap, y + gap, bw - gap * 2, rowH - gap * 2);
      }
    }

    // Dikey yağmur / yosun lekesi (hafif doğal eskitme)
    for (let s = 0; s < 35; s++) {
      const sx = R() * S;
      const sy = R() * S * 0.7;
      const sh = 40 + R() * 140;
      const g = ca.createLinearGradient(0, sy, 0, sy + sh);
      g.addColorStop(0, 'rgba(30,36,24,0.14)');
      g.addColorStop(1, 'rgba(30,36,24,0)');
      ca.fillStyle = g;
      ca.fillRect(sx, sy, 4 + R() * 10, sh);
    }

    return {
      map: toTex(albedo, { srgb: true }),
      bumpMap: toTex(bump, { srgb: false }),
      roughnessMap: toTex(rough, { srgb: false }),
    };
  }

  // 2) Kule Hasar / Çatlak Dekali
  function buildStoneDamaged() {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const R = makeSeeded(202);
    ctx.clearRect(0, 0, S, S);
    for (let i = 0; i < 18; i++) {
      let x = 40 + R() * (S - 80);
      let y = 30 + R() * (S - 60);
      // İs halesi
      const sg = ctx.createRadialGradient(x, y, 4, x, y, 36);
      sg.addColorStop(0, 'rgba(18,12,10,0.65)');
      sg.addColorStop(1, 'rgba(18,12,10,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(16,12,14,0.92)';
      ctx.lineWidth = 2.5 + R() * 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 7; j++) {
        x += (R() - 0.5) * 44;
        y += 10 + R() * 28;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return { map: toTex(c, { srgb: true, clampEdge: true }) };
  }

  // 3) Kule Külah Çatısı (Bordo / Pişmiş Toprak Kiremit)
  function buildRoofShingles() {
    const S = 512;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(303);

    ca.fillStyle = '#531b24';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#383838';
    cb.fillRect(0, 0, S, S);

    const rows = 10;
    const rh = S / rows;
    const cols = 10;
    const cw = S / cols;
    const tones = ['#7d2935', '#6b212d', '#8e353f', '#722633', '#964044'];

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const col = adjustHex(tones[Math.floor(R() * tones.length)], Math.round((R() - 0.5) * 14));
        ca.fillStyle = col;
        ca.beginPath();
        ca.moveTo(x + 2, y);
        ca.lineTo(x + cw - 2, y);
        ca.lineTo(x + cw - 2, y + rh * 0.65);
        ca.quadraticCurveTo(x + cw / 2, y + rh * 1.1, x + 2, y + rh * 0.65);
        ca.closePath();
        ca.fill();
        ca.strokeStyle = 'rgba(22,8,12,0.55)';
        ca.lineWidth = 2.5;
        ca.stroke();
        // Üst kenar parlaması
        ca.strokeStyle = 'rgba(255,215,200,0.16)';
        ca.lineWidth = 1.5;
        ca.beginPath();
        ca.moveTo(x + 4, y + 3);
        ca.lineTo(x + cw - 4, y + 3);
        ca.stroke();

        const bv = Math.round(170 + R() * 60);
        cb.fillStyle = `rgb(${bv},${bv},${bv})`;
        cb.beginPath();
        cb.moveTo(x + 3, y + 2);
        cb.lineTo(x + cw - 3, y + 2);
        cb.lineTo(x + cw - 3, y + rh * 0.62);
        cb.quadraticCurveTo(x + cw / 2, y + rh * 1.05, x + 3, y + rh * 0.62);
        cb.closePath();
        cb.fill();
      }
    }
    return {
      map: toTex(a, { srgb: true }),
      bumpMap: toTex(b, { srgb: false }),
    };
  }

  // 4) Meşe Kerestesi + Dövme Demir Kuşaklar (Kale Kapısı / Silahlar)
  function buildOakWood(withIronBands = true) {
    const S = 512;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(404);

    const planks = 6;
    const pw = S / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      const g = ca.createLinearGradient(x, 0, x + pw, 0);
      const base = adjustHex('#5f3c22', Math.round((R() - 0.5) * 16));
      g.addColorStop(0, '#3e2514');
      g.addColorStop(0.25, base);
      g.addColorStop(0.8, adjustHex(base, -8));
      g.addColorStop(1, '#362011');
      ca.fillStyle = g;
      ca.fillRect(x, 0, pw, S);

      cb.fillStyle = '#c8c8c8';
      cb.fillRect(x + 3, 0, pw - 6, S);
      cb.fillStyle = '#303030';
      cb.fillRect(x, 0, 3, S);
      cb.fillRect(x + pw - 3, 0, 3, S);

      // Ahşap damarları
      ca.strokeStyle = 'rgba(28,15,6,0.32)';
      cb.strokeStyle = 'rgba(90,90,90,0.45)';
      for (let d = 0; d < 18; d++) {
        const dx = x + 6 + R() * (pw - 12);
        ca.lineWidth = 1 + R() * 1.5;
        ca.beginPath();
        ca.moveTo(dx, 0);
        ca.bezierCurveTo(dx + (R() - 0.5) * 14, S * 0.33, dx + (R() - 0.5) * 14, S * 0.66, dx, S);
        ca.stroke();
        cb.lineWidth = 1.5;
        cb.beginPath();
        cb.moveTo(dx, 0);
        cb.lineTo(dx, S);
        cb.stroke();
      }
    }

    if (withIronBands) {
      for (const by of [S * 0.28, S * 0.72]) {
        const bh = 42;
        const ig = ca.createLinearGradient(0, by, 0, by + bh);
        ig.addColorStop(0, '#454a57');
        ig.addColorStop(0.5, '#2a2e38');
        ig.addColorStop(1, '#1a1d24');
        ca.fillStyle = ig;
        ca.fillRect(0, by, S, bh);
        cb.fillStyle = '#f2f2f2';
        cb.fillRect(0, by + 2, S, bh - 4);
        for (let rx = 28; rx < S; rx += 64) {
          ca.fillStyle = '#737988';
          ca.beginPath();
          ca.arc(rx, by + bh / 2, 7, 0, Math.PI * 2);
          ca.fill();
          ca.strokeStyle = '#14161c';
          ca.lineWidth = 2;
          ca.stroke();
          cb.fillStyle = '#ffffff';
          cb.beginPath();
          cb.arc(rx, by + bh / 2, 7, 0, Math.PI * 2);
          cb.fill();
        }
      }
    }

    return {
      map: toTex(a, { srgb: true }),
      bumpMap: toTex(b, { srgb: false }),
    };
  }

  // 5) Arnavut Kaldırımı Taş Yol & Köprü
  function buildCobblestone() {
    const S = 512;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(505);

    ca.fillStyle = '#403d34';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#303030';
    cb.fillRect(0, 0, S, S);

    const rows = 9;
    const rh = S / rows;
    const cols = 7;
    const cw = S / cols;
    const tones = ['#7d7669', '#6e675d', '#8a8275', '#767065', '#68635a'];

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (cw * 0.45);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const jitterW = (R() - 0.5) * 6;
        const col = adjustHex(tones[Math.floor(R() * tones.length)], Math.round((R() - 0.5) * 16));
        const px = x + 3;
        const py = y + 3;
        const pw = cw - 6 + jitterW;
        const ph = rh - 6;

        ca.fillStyle = col;
        ca.beginPath();
        ca.roundRect(px, py, Math.max(16, pw), ph, 9);
        ca.fill();
        ca.strokeStyle = 'rgba(26,24,20,0.5)';
        ca.lineWidth = 2;
        ca.stroke();
        ca.fillStyle = 'rgba(255,245,220,0.12)';
        ca.beginPath();
        ca.roundRect(px + 3, py + 2, Math.max(10, pw - 8), ph * 0.35, 6);
        ca.fill();

        const bv = Math.round(175 + R() * 60);
        cb.fillStyle = `rgb(${bv},${bv},${bv})`;
        cb.beginPath();
        cb.roundRect(px + 2, py + 2, Math.max(12, pw - 4), ph - 4, 8);
        cb.fill();
      }
    }

    return {
      map: toTex(a, { srgb: true }),
      bumpMap: toTex(b, { srgb: false }),
    };
  }

  // 6) Doğal Yayla Çimeni (Highland Grass)
  function buildHighlandGrass() {
    const S = 512;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(606);

    ca.fillStyle = '#4a683a';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#808080';
    cb.fillRect(0, 0, S, S);

    // Geniş yosun, sıcak güneş & toprak lekeleri
    for (let i = 0; i < 190; i++) {
      const x = R() * S;
      const y = R() * S;
      const rad = 18 + R() * 52;
      const tone = R() < 0.3 ? 'rgba(50,72,40,0.34)' : R() < 0.68 ? 'rgba(92,122,64,0.28)' : 'rgba(108,96,62,0.20)';
      const g = ca.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ca.fillStyle = g;
      ca.beginPath();
      ca.arc(x, y, rad, 0, Math.PI * 2);
      ca.fill();
    }

    // İnce boyanmış çimen darbeleri & küçük yayla çiçekleri
    for (let i = 0; i < 2000; i++) {
      const x = R() * S;
      const y = R() * S;
      const h = 4 + R() * 9;
      ca.strokeStyle = R() < 0.55 ? 'rgba(126,154,82,0.44)' : 'rgba(42,60,30,0.42)';
      ca.lineWidth = 1 + R() * 1.4;
      ca.beginPath();
      ca.moveTo(x, y);
      ca.lineTo(x + (R() - 0.5) * 6, y - h);
      ca.stroke();

      const bv = Math.round(125 + R() * 80);
      cb.strokeStyle = `rgb(${bv},${bv},${bv})`;
      cb.lineWidth = 1.3;
      cb.beginPath();
      cb.moveTo(x, y);
      cb.lineTo(x + (R() - 0.5) * 4, y - h * 0.8);
      cb.stroke();
    }
    for (let f = 0; f < 42; f++) {
      const fx = R() * S, fy = R() * S;
      ca.fillStyle = R() < 0.65 ? 'rgba(245,232,165,0.65)' : 'rgba(255,250,235,0.6)';
      ca.beginPath(); ca.arc(fx, fy, 1.5 + R() * 1.5, 0, Math.PI * 2); ca.fill();
    }

    return {
      map: toTex(a, { srgb: true, repeat: [14, 16] }),
      bumpMap: toTex(b, { srgb: false, repeat: [14, 16] }),
    };
  }

  // 7) Kanyon Kayalığı / Dağ Taşı
  function buildCliffRock() {
    const S = 512;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(707);

    ca.fillStyle = '#3b3e47';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#606060';
    cb.fillRect(0, 0, S, S);

    for (let i = 0; i < 90; i++) {
      const x = R() * S;
      const y = R() * S;
      const w = 36 + R() * 95;
      const h = 24 + R() * 64;
      const shade = Math.round((R() - 0.5) * 28);
      ca.fillStyle = adjustHex('#464a54', shade);
      ca.beginPath();
      ca.moveTo(x, y);
      ca.lineTo(x + w * 0.7, y + h * 0.15);
      ca.lineTo(x + w, y + h * 0.75);
      ca.lineTo(x + w * 0.3, y + h);
      ca.closePath();
      ca.fill();
      ca.strokeStyle = 'rgba(18,20,26,0.45)';
      ca.lineWidth = 2;
      ca.stroke();

      const bv = clamp(150 + shade * 2, 70, 235);
      cb.fillStyle = `rgb(${bv},${bv},${bv})`;
      cb.fill();
    }
    return {
      map: toTex(a, { srgb: true, repeat: [4, 4] }),
      bumpMap: toTex(b, { srgb: false, repeat: [4, 4] }),
    };
  }

  // 8) Hendek Suyu Normal / Dalga Dokusu
  function buildWaterRipple() {
    const S = 256;
    const b = makeCanvas(S, S);
    const cb = b.getContext('2d');
    cb.fillStyle = '#808080';
    cb.fillRect(0, 0, S, S);
    const R = makeSeeded(808);
    for (let i = 0; i < 180; i++) {
      const x = R() * S;
      const y = R() * S;
      const rx = 14 + R() * 28;
      const ry = 4 + R() * 8;
      const g = cb.createRadialGradient(x, y, 1, x, y, rx);
      const val = R() < 0.5 ? 215 : 55;
      g.addColorStop(0, `rgba(${val},${val},${val},0.45)`);
      g.addColorStop(1, 'rgba(128,128,128,0)');
      cb.fillStyle = g;
      cb.save();
      cb.translate(x, y);
      cb.scale(1, ry / rx);
      cb.beginPath();
      cb.arc(0, 0, rx, 0, Math.PI * 2);
      cb.fill();
      cb.restore();
    }
    return { bumpMap: toTex(b, { srgb: false, repeat: [3, 1.5] }) };
  }

  // 9) Ejderha Pulları (Altın & Karanlık)
  function buildDragonScales(gold) {
    const S = 256;
    const a = makeCanvas(S, S);
    const b = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const cb = b.getContext('2d');
    const R = makeSeeded(gold ? 909 : 910);

    ca.fillStyle = gold ? '#9a6414' : '#180e24';
    ca.fillRect(0, 0, S, S);
    cb.fillStyle = '#383838';
    cb.fillRect(0, 0, S, S);

    const rows = 10;
    const cols = 10;
    const rw = S / cols;
    const rh = S / rows;

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const off = (r % 2) * (rw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * rw + off;
        const j = Math.round((R() - 0.5) * 18);
        ca.fillStyle = gold ? adjustHex('#dba12c', j) : adjustHex('#2c1c3d', j);
        ca.beginPath();
        ca.arc(x + rw / 2, y + rh * 0.45, rw * 0.52, 0, Math.PI);
        ca.lineTo(x + rw / 2, y - rh * 0.15);
        ca.closePath();
        ca.fill();
        ca.strokeStyle = gold ? 'rgba(92,52,6,0.55)' : 'rgba(130,45,175,0.4)';
        ca.lineWidth = 1.8;
        ca.stroke();

        const bv = Math.round(170 + R() * 70);
        cb.fillStyle = `rgb(${bv},${bv},${bv})`;
        cb.beginPath();
        cb.arc(x + rw / 2, y + rh * 0.45, rw * 0.46, 0, Math.PI * 2);
        cb.fill();
      }
    }

    return {
      map: toTex(a, { srgb: true, repeat: [2, 2] }),
      bumpMap: toTex(b, { srgb: false, repeat: [2, 2] }),
    };
  }

  // 10) Rünlü Taş (Golem & Portal Monolitleri)
  function buildRuneStone(emissiveHex = '#ffbe3d') {
    const S = 256;
    const a = makeCanvas(S, S);
    const e = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const ce = e.getContext('2d');
    const R = makeSeeded(1010);

    ca.fillStyle = '#6f6653';
    ca.fillRect(0, 0, S, S);
    ce.fillStyle = '#000000';
    ce.fillRect(0, 0, S, S);

    for (let i = 0; i < 65; i++) {
      ca.fillStyle = R() < 0.5 ? 'rgba(255,245,215,0.08)' : 'rgba(25,20,15,0.16)';
      ca.fillRect(R() * S, R() * S, 12 + R() * 28, 10 + R() * 24);
    }

    ce.strokeStyle = emissiveHex;
    ce.lineWidth = 4;
    ce.lineCap = 'round';
    ca.strokeStyle = '#332b20';
    ca.lineWidth = 5;

    for (let g = 0; g < 6; g++) {
      const gx = 44 + (g % 3) * 84;
      const gy = 64 + Math.floor(g / 3) * 124;
      const drawGlyph = (ctx) => {
        ctx.beginPath();
        ctx.moveTo(gx, gy - 26);
        ctx.lineTo(gx, gy + 26);
        ctx.moveTo(gx - 16, gy - 8);
        ctx.lineTo(gx, gy - 24);
        ctx.lineTo(gx + 16, gy - 8);
        ctx.moveTo(gx - 14, gy + 12);
        ctx.lineTo(gx + 14, gy + 12);
        ctx.stroke();
      };
      drawGlyph(ca);
      drawGlyph(ce);
    }

    return {
      map: toTex(a, { srgb: true }),
      emissiveMap: toTex(e, { srgb: true }),
    };
  }

  // 11) Parçacık Spriteları
  function buildSoftGlow() {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return toTex(c, { srgb: true, clampEdge: true });
  }

  function buildSmokePuff() {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const R = makeSeeded(1111);
    for (let i = 0; i < 9; i++) {
      const px = S * 0.5 + (R() - 0.5) * 34;
      const py = S * 0.5 + (R() - 0.5) * 34;
      const r = 24 + R() * 20;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, 'rgba(235,235,240,0.45)');
      g.addColorStop(1, 'rgba(235,235,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, { srgb: true, clampEdge: true });
  }

  function buildSpark() {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const mid = S / 2;
    const g = ctx.createRadialGradient(mid, mid, 1, mid, mid, mid * 0.65);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(mid, 10);
    ctx.lineTo(mid + 6, mid - 6);
    ctx.lineTo(S - 10, mid);
    ctx.lineTo(mid + 6, mid + 6);
    ctx.lineTo(mid, S - 10);
    ctx.lineTo(mid - 6, mid + 6);
    ctx.lineTo(10, mid);
    ctx.lineTo(mid - 6, mid - 6);
    ctx.closePath();
    ctx.fill();
    return toTex(c, { srgb: true, clampEdge: true });
  }

  // 12) Dikey Hanedan Kumaş Sancağı (Kale kuleleri & sur duvarları için)
  function buildTapestry(primary, accent) {
    const W = 256, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const R = makeSeeded(primary === '#1d4da6' ? 1201 : 1202);

    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, adjustHex(primary, -28));
    bg.addColorStop(0.5, primary);
    bg.addColorStop(1, adjustHex(primary, -34));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Kumaş dokuma çizgileri
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let y = 0; y < H; y += 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let x = 0; x < W; x += 12) {
      ctx.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    // Altın bordür çerçevesi
    ctx.strokeStyle = accent;
    ctx.lineWidth = 12;
    ctx.strokeRect(14, 14, W - 28, H - 54);

    // Orta kalkan / kraliyet tacı amblemi
    ctx.save();
    ctx.translate(W / 2, H * 0.38);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-48, -42); ctx.lineTo(48, -42); ctx.lineTo(48, 8);
    ctx.quadraticCurveTo(44, 54, 0, 74); ctx.quadraticCurveTo(-44, 54, -48, 8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-36, -30); ctx.lineTo(36, -30); ctx.lineTo(36, 6);
    ctx.quadraticCurveTo(32, 42, 0, 58); ctx.quadraticCurveTo(-32, 42, -36, 6); ctx.closePath();
    ctx.fill();
    // Taç motifi
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-26, 20); ctx.lineTo(-28, -12); ctx.lineTo(-10, 4);
    ctx.lineTo(0, -18); ctx.lineTo(10, 4); ctx.lineTo(28, -12); ctx.lineTo(26, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Alt kırlangıç kuyruğu şeridi (V kesim süsü)
    ctx.fillStyle = accent;
    ctx.fillRect(14, H - 86, W - 28, 14);

    return toTex(c, { srgb: true, clampEdge: true });
  }

  // 13) Volkanik Lav Çatlağı (İblis Lordu & Karanlık Geçit kaidesi için)
  function buildLavaCrack() {
    const S = 256;
    const a = makeCanvas(S, S);
    const e = makeCanvas(S, S);
    const ca = a.getContext('2d');
    const ce = e.getContext('2d');
    const R = makeSeeded(1313);

    ca.fillStyle = '#1b1116'; ca.fillRect(0, 0, S, S);
    ce.fillStyle = '#000000'; ce.fillRect(0, 0, S, S);

    for (let i = 0; i < 16; i++) {
      let x = R() * S, y = R() * S;
      ce.strokeStyle = R() < 0.45 ? '#ffae38' : '#ff4518';
      ce.lineWidth = 2.5 + R() * 3.5;
      ce.lineCap = 'round';
      ca.strokeStyle = '#ff6520';
      ca.lineWidth = ce.lineWidth;
      const draw = (c) => {
        c.beginPath(); c.moveTo(x, y);
        let cx = x, cy = y;
        for (let k = 0; k < 5; k++) {
          cx += (R() - 0.5) * 48; cy += (R() - 0.5) * 48;
          c.lineTo(cx, cy);
        }
        c.stroke();
      };
      draw(ca); draw(ce);
    }
    return {
      map: toTex(a, { srgb: true }),
      emissiveMap: toTex(e, { srgb: true }),
    };
  }

  return {
    stoneWall: buildStoneWall(),
    stoneDamaged: buildStoneDamaged(),
    roofShingles: buildRoofShingles(),
    oakWood: buildOakWood(true),
    oakPlain: buildOakWood(false),
    cobblestone: buildCobblestone(),
    highlandGrass: buildHighlandGrass(),
    cliffRock: buildCliffRock(),
    waterNormal: buildWaterRipple(),
    dragonScalesGold: buildDragonScales(true),
    dragonScalesDark: buildDragonScales(false),
    runeStone: buildRuneStone('#ffbe3d'),
    portalRune: buildRuneStone('#b558ff'),
    tapestryBlue: buildTapestry('#1d4da6', '#e0b85a'),
    tapestryGold: buildTapestry('#8c2030', '#e5bd60'),
    lavaCrack: buildLavaCrack(),
    softGlow: buildSoftGlow(),
    smokePuff: buildSmokePuff(),
    spark: buildSpark(),
  };
}
