'use strict';
// ===== art: planets, nebula, stars, ships, station, portraits, crates, aliens, player =====
const Art = {};

// periodic value noise (period P in x) for seamless planet rotation
function vnoiseP(x, y, s, P){ const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const m = k => ((k % P) + P) % P;
  const a = hash2(m(xi), yi, s), b = hash2(m(xi + 1), yi, s), c = hash2(m(xi), yi + 1, s), d = hash2(m(xi + 1), yi + 1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v); }
function fbmP(x, y, s, P, o = 4){ let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++){ v += a * vnoiseP(x * f, y * f, s + i * 31, P * f); n += a; a *= 0.5; f *= 2; } return v / n; }

const PLANET_RAMPS = {
  rock:  ['#140a08','#3a1b12','#6d311b','#a5552c','#d8894a','#f0b77a'],
  gas:   ['#120f18','#33242c','#5f4536','#8f6a48','#c39a66','#ead0a0'],
  ice:   ['#0a121c','#1b3349','#3a6683','#6f9fbb','#b2d6e6','#eef8fb'],
  ocean: ['#050c18','#0b2138','#14405e','#21627c'],
  land:  ['#0f1a0c','#233a16','#43621f','#71873a','#a5a75a'],
  moon:  ['#0c0c11','#22222b','#3e3e4a','#62626f','#90909c','#c4c4cc'],
  flesh: ['#0e0307','#2e0814','#571326','#88283a','#b9505a','#e08a86'],
  corp:  ['#0d0c10','#2c2820','#5e5338','#9c8a58','#d6c28a','#fff1c8']
};
function pickRamp(ramp, v, x, y){ const n = ramp.length; const i = clamp(Math.floor(v * n + bayer(x, y) - 0.5), 0, n - 1); return ramp[i]; }

Art.planet = function(type, r, seed, frames = 16){
  const ring = type === 'gas'; const pad = ring ? Math.ceil(r * 0.9) : 3; const S = r * 2 + pad * 2 + 1; const out = [];
  const L = [-0.62, -0.48, 0.62]; const ll = Math.hypot(...L); L[0] /= ll; L[1] /= ll; L[2] /= ll;
  for (let f = 0; f < frames; f++){
    const [c, x] = mkCanvas(S, S); const img = x.createImageData(S, S); const D = img.data; const cx = Math.floor(S / 2), cy = cx;
    const put = (X, Y, hex, a = 255) => { if (X < 0 || Y < 0 || X >= S || Y >= S) return; const [R_, G_, B_] = hexRgb(hex); const k = (Y * S + X) * 4; D[k] = R_; D[k + 1] = G_; D[k + 2] = B_; D[k + 3] = a; };
    const rot = f / frames;
    const ringPx = (front) => { if (!ring) return; const rx = r * 1.75, ry = r * 0.42, tilt = -0.28;
      for (let a = 0; a < 720; a++){ const t = a / 720 * Math.PI * 2; for (let w = 0; w < 4; w++){ const k = 1 - w * 0.06; const X = Math.cos(t) * rx * k, Y = Math.sin(t) * ry * k; const XX = X * Math.cos(tilt) - Y * Math.sin(tilt), YY = X * Math.sin(tilt) + Y * Math.cos(tilt);
        const isFront = Math.sin(t) > 0; if (isFront !== front) continue; const sh = (XX < 0 ? 0.8 : 0.5) - w * 0.1; put(Math.round(cx + XX), Math.round(cy + YY), pickRamp(PLANET_RAMPS.gas, sh + 0.1, a, w)); } } };
    ringPx(false);
    for (let y = -r; y <= r; y++) for (let xx = -r; xx <= r; xx++){
      const d2 = xx * xx + y * y; if (d2 > r * r + r * 0.5) continue;
      const nx = xx / r, ny = y / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lit = clamp(nx * L[0] + ny * L[1] + nz * L[2], 0, 1);
      const lon = Math.atan2(nx, nz) / (Math.PI * 2) + rot, lat = Math.asin(clamp(ny, -1, 1)) / Math.PI + 0.5;
      const P = 8; const u = lon * P, v = lat * P * 0.5;
      const X = cx + xx, Y = cy + y; let col;
      const shade = lit * 0.95 + 0.05;
      if (type === 'terran'){
        const h = fbmP(u, v, seed, P); const cl = fbmP(u * 1.3 + 3, v * 1.6, seed + 99, P * 1.3 | 0 || 10);
        if (cl > 0.6 && lit > 0.05) col = pickRamp(['#2a3440','#6a7a88','#b8c4cc','#eef2f4'], shade * (cl - 0.35) * 1.6, X, Y);
        else if (h > 0.53) col = pickRamp(PLANET_RAMPS.land, shade * (0.55 + (h - 0.53) * 2), X, Y);
        else col = pickRamp(PLANET_RAMPS.ocean, shade * (0.6 + h * 0.6), X, Y);
      } else if (type === 'gas'){
        const n = fbmP(u * 0.5, v * 2, seed, P / 2 | 0 || 4); const band = 0.5 + 0.5 * Math.sin(lat * 26 + n * 5);
        col = pickRamp(PLANET_RAMPS.gas, shade * (0.35 + band * 0.55), X, Y);
      } else if (type === 'flesh'){
        const n = fbmP(u, v, seed, P); const vein = 1 - Math.abs(fbmP(u * 2, v * 2, seed + 7, P * 2) * 2 - 1);
        if (vein > 0.93) col = lit > 0.1 ? '#1a0308' : '#0a0104';
        else if (n < 0.38) col = pickRamp(['#050407','#141018','#2a2430','#463a4a'], shade * 0.9, X, Y);
        else col = pickRamp(PLANET_RAMPS.flesh, shade * (0.45 + n * 0.6), X, Y);
        if (lit < 0.12 && hash2(X, Y, f) > 0.985) col = '#cfe64c';
      } else if (type === 'corp'){
        const n = fbmP(u, v, seed, P); const grid = (Math.abs(Math.sin(lon * Math.PI * 24)) < 0.12 || Math.abs(Math.sin(lat * Math.PI * 14)) < 0.12);
        col = pickRamp(PLANET_RAMPS.corp, shade * (0.4 + n * 0.5), X, Y);
        if (lit < 0.22 && grid && hash2(X, Y, 3) > 0.35) col = hash2(X, Y, 5) > 0.5 ? '#f5d46b' : '#f2a93b';
      } else {
        const ramp = PLANET_RAMPS[type] || PLANET_RAMPS.moon; const n = fbmP(u, v, seed, P); const ridge = 1 - Math.abs(fbmP(u * 1.7, v * 1.7, seed + 5, P * 2) * 2 - 1);
        let val = shade * (0.35 + n * 0.55) - (ridge > 0.9 ? 0.18 : 0);
        col = pickRamp(ramp, val, X, Y);
        if (type === 'rock' && lit < 0.2 && ridge > 0.88 && hash2(X, Y, 2) > 0.6) col = '#f2a93b';
        if (type === 'moon' && ridge > 0.95 && hash2(X, Y, 11) > 0.7) col = '#c8132f';
      }
      put(X, Y, col);
    }
    // rim light
    if (type === 'terran' || type === 'ice' || type === 'corp'){ const rc = type === 'corp' ? '#f5d46b' : '#5cb6d8';
      for (let a = 0; a < 360; a++){ const t = a / 180 * Math.PI; const lx = Math.cos(t), ly = Math.sin(t); const li = lx * L[0] + ly * L[1]; if (li > 0.2) put(Math.round(cx + lx * (r + 1)), Math.round(cy + ly * (r + 1)), rc, Math.round(80 + li * 120)); } }
    if (type === 'flesh'){ for (let a = 0; a < 360; a++){ const t = a / 180 * Math.PI; if (hash2(a, 1, 9) > 0.8) put(Math.round(cx + Math.cos(t) * (r + 1)), Math.round(cy + Math.sin(t) * (r + 1)), '#2e0814', 200); } }
    x.putImageData(img, 0, 0);
    if (ring){ // front ring drawn after planet via second pass on top
      const img2 = x.getImageData(0, 0, S, S); const D2 = img2.data; const put2 = (X, Y, hex) => { const [R_, G_, B_] = hexRgb(hex); const k = (Y * S + X) * 4; D2[k] = R_; D2[k + 1] = G_; D2[k + 2] = B_; D2[k + 3] = 255; };
      const rx = r * 1.75, ry = r * 0.42, tilt = -0.28;
      for (let a = 0; a < 720; a++){ const t = a / 720 * Math.PI * 2; if (Math.sin(t) <= 0) continue; for (let w = 0; w < 4; w++){ const k = 1 - w * 0.06; const X = Math.cos(t) * rx * k, Y = Math.sin(t) * ry * k; const XX = X * Math.cos(tilt) - Y * Math.sin(tilt), YY = X * Math.sin(tilt) + Y * Math.cos(tilt); const sh = (XX < 0 ? 0.85 : 0.55) - w * 0.1; const PX = Math.round(cx + XX), PY = Math.round(cy + YY); if (PX >= 0 && PY >= 0 && PX < S && PY < S) put2(PX, PY, pickRamp(PLANET_RAMPS.gas, sh + 0.1, a, w)); } }
      x.putImageData(img2, 0, 0);
    }
    out.push(c);
  }
  return out;
};

// ---------- nebula (world-locked, 1/4 res) ----------
Art.nebula = function(ww, wh, seed){
  const s = 6, W = Math.ceil(ww / s), H = Math.ceil(wh / s); const [c, x] = mkCanvas(W, H); const img = x.createImageData(W, H); const D = img.data;
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++){
    const wx = X * s / ww;
    const p = Math.max(0, fbm(X / 40, y / 40, seed, 5) - 0.42) * 2.2;
    const t = Math.max(0, fbm(X / 32 + 40, y / 32, seed + 3, 5) - 0.45) * 2.4 * clamp(1.3 - wx * 1.4, 0, 1);
    const r = Math.max(0, fbm(X / 35, y / 35 + 20, seed + 8, 5) - 0.42) * 2.6 * clamp((wx - 0.55) * 3, 0, 1);
    const k = (y * W + X) * 4;
    D[k] = 6 + p * 38 + t * 6 + r * 70; D[k + 1] = 6 + p * 16 + t * 44 + r * 10; D[k + 2] = 10 + p * 62 + t * 48 + r * 22; D[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
};
Art.stars = function(seed){ const r = rng(seed); const layers = []; for (let L = 0; L < 3; L++){ const arr = []; const n = [420, 200, 70][L]; for (let i = 0; i < n; i++) arr.push({ x: r() * 640, y: r() * 640, b: r(), tw: r() * 6 }); layers.push(arr); } return layers; };

// ---------- map ship sprite (side view facing +x) ----------
Art.shipSprite = function(ship){
  const hold = ship.mods.hold || 0, armor = ship.mods.armor || 0, heavy = ship.hull === 'heron';
  const pods = 2 + hold + (heavy ? 1 : 0); const W = 14 + pods * 5, H = heavy ? 13 : 11; const [c, x] = mkCanvas(W + 4, H + 2);
  const oy = 1, mid = Math.floor(H / 2) + oy;
  // engines
  rect(0, mid - 3, 3, 2, PAL.g1, x); rect(0, mid + 1, 3, 2, PAL.g1, x); px(0, mid - 3, PAL.blu, x); px(0, mid + 2, PAL.blu, x);
  // spine
  rect(3, mid - 1, W - 6, 3, PAL.g2, x); rect(3, mid - 1, W - 6, 1, PAL.g3, x);
  // pods
  for (let i = 0; i < pods; i++){ const px_ = 5 + i * 5; const col = i === pods - 1 && ship.sealed ? PAL.red2 : (i % 2 ? PAL.amb2 : PAL.g1); rect(px_, mid - 4, 4, 3, col, x); rect(px_, mid + 2, 4, 3, col, x); rect(px_, mid - 4, 4, 1, i % 2 ? PAL.amb : PAL.g2, x); }
  if (armor){ rect(5, mid - 5, pods * 5 - 1, 1, PAL.g3, x); rect(5, mid + 5, pods * 5 - 1, 1, PAL.g3, x); }
  // cockpit
  const cx = 5 + pods * 5; rect(cx, mid - 2, 6, 5, PAL.g2, x); rect(cx + 6, mid - 1, 2, 3, PAL.g2, x); rect(cx + 2, mid - 1, 3, 2, PAL.amb, x); px(cx + 8, mid, PAL.g3, x);
  if (ship.mods.sentry) { px(cx + 1, mid - 3, PAL.red, x); px(cx + 1, mid + 3, PAL.red, x); }
  return c;
};

// ---------- home station (Port Juno) drawn live ----------
Art.station = function(c2, X, Y, port, t, z){
  const s = z * 1.4; const P = (lx, ly, w, h, col) => rect(X + lx * s, Y + ly * s, Math.max(1, w * s), Math.max(1, h * s), col, c2);
  // spokes & ring
  for (let a = 0; a < 64; a++){ const tt = a / 64 * Math.PI * 2 + t * 0.05; const rx = Math.cos(tt) * 26, ry = Math.sin(tt) * 26; P(rx - 1, ry - 1, 3, 3, a % 8 === 0 ? PAL.amb : (Math.cos(tt + 0.8) > 0 ? PAL.g3 : PAL.g1)); }
  for (let k = 0; k < 4; k++){ const tt = k / 4 * Math.PI * 2 + t * 0.05; for (let d = 6; d < 25; d += 2) P(Math.cos(tt) * d, Math.sin(tt) * d, 1, 1, PAL.g2); }
  // core
  P(-6, -6, 12, 12, PAL.g1); P(-5, -5, 10, 10, PAL.g2); P(-5, -5, 10, 2, PAL.g3); P(-2, -2, 4, 4, PAL.amb2); P(-1, -1, 2, 2, (Math.sin(t * 3) > 0) ? PAL.amb : PAL.gold);
  // dock arm 1 (always)
  P(6, -1, 14, 3, PAL.g2); P(20, -4, 4, 9, PAL.g1);
  if (port.bay2){ P(-20, -1, 14, 3, PAL.g2); P(-24, -4, 4, 9, PAL.g1); P(-23, 6, 2, 2, PAL.grn); }
  if (port.workshop){ P(-4, 8, 8, 10, PAL.g1); P(-3, 9, 6, 3, PAL.amb2); if (Math.sin(t * 9) > 0.3) P(-1, 13, 2, 2, PAL.amb); }
  if (port.scanner){ P(-1, -22, 2, 12, PAL.g2); const sw = Math.sin(t * 1.4) * 6; P(-4 + sw * 0.2, -26, 8, 2, PAL.g3); P(sw, -30, 1, 3, PAL.grn); }
  if (port.med){ P(8, -14, 8, 8, PAL.w2); P(11, -13, 2, 6, PAL.grn2); P(9, -11, 6, 2, PAL.grn2); }
  if (port.armory){ P(8, 7, 9, 7, PAL.d3); P(9, 8, 7, 1, PAL.red); }
  // blinking lights
  if (Math.sin(t * 2) > 0.6){ P(23, -5, 1, 1, PAL.red); P(-24, -5, 1, 1, PAL.red); }
};

// ---------- portraits 32x32 ----------
const portCache = {};
Art.portrait = function(who, expr = 'n'){
  const key = who + expr; if (portCache[key]) return portCache[key];
  const [c, x] = mkCanvas(32, 32); const P = (a, b, w, h, col) => rect(a, b, w, h, col, x);
  const CH = {
    margo: { skin: '#c4936c', skin2: '#93664a', hair: '#a7a7ad', hair2: '#6e6e76', cloth: '#4a5232', bg: '#1a1d14', style: 'short' },
    teo:   { skin: '#8a5a3c', skin2: '#653f28', hair: '#1a1412', hair2: '#2c2420', cloth: '#b8652a', bg: '#23160c', style: 'messy' },
    ada:   { skin: '#d6a586', skin2: '#a87a5e', hair: '#1f4e52', hair2: '#143436', cloth: '#d8d4c6', bg: '#0c1a1b', style: 'hijab' },
    rhee:  { skin: '#e2c4a4', skin2: '#b8987a', hair: '#141214', hair2: '#2a272c', cloth: '#1b1e2c', bg: '#0b1810', style: 'slick' },
    dex:   { skin: '#b88462', skin2: '#8a5e44', hair: '#3a2a20', hair2: '#2a1e16', cloth: '#3b4056', bg: '#121420', style: 'bald' },
    voss:  { skin: '#9a8a7a', skin2: '#6a5c50', hair: '#4a4a4a', hair2: '#333', cloth: '#5d6378', bg: '#101014', style: 'short' }
  };
  if (who === 'ship'){ P(0, 0, 32, 32, '#0a0f08'); for (let i = 0; i < 32; i += 2) P(0, i, 32, 1, '#0f170c'); frame(6, 6, 20, 20, PAL.grn2, x); P(10, 10, 12, 12, PAL.grn2); P(12, 12, 8, 8, '#0a0f08'); P(14, 14, 4, 4, expr === 'a' ? PAL.red : PAL.grn); return portCache[key] = c; }
  if (who === 'thing'){ P(0, 0, 32, 32, '#050305'); ell(16, 14, 11, 7, -0.2, '#141016', x); ell(18, 12, 9, 4, -0.2, '#2a2430', x); for (let i = 0; i < 6; i++) P(10 + i * 3, 20, 1, 3 + (i % 2) * 2, PAL.w2); P(9, 19, 16, 1, PAL.red2); ell(16, 26, 8, 3, 0, PAL.red3, x); for (let i = 0; i < 12; i++) px(6 + i * 2, 28 + (i % 3), PAL.acid2, x); return portCache[key] = c; }
  const C = CH[who] || CH.voss;
  P(0, 0, 32, 32, C.bg); for (let i = 0; i < 32; i += 3) P(0, i, 32, 1, 'rgba(255,255,255,0.03)');
  // shoulders
  ell(16, 31, 13, 7, 0, C.cloth, x); P(4, 29, 24, 3, C.cloth);
  if (who === 'rhee'){ P(14, 25, 4, 7, '#e8e4da'); P(15, 26, 2, 6, PAL.gold); }
  if (who === 'ada'){ pline(10, 26, 13, 31, PAL.g2, x); pline(22, 26, 19, 31, PAL.g2, x); }
  if (who === 'margo'){ P(7, 27, 3, 2, PAL.amb2); }
  // neck
  P(13, 21, 6, 5, C.skin2);
  if (C.style === 'hijab'){ ell(16, 15, 10, 12, 0, C.hair, x); P(6, 20, 20, 9, C.hair); ell(16, 26, 10, 4, 0, C.hair2, x); }
  // head
  ell(16, 14, 6.5, 8, 0, C.skin, x); P(10, 16, 2, 4, C.skin2); P(21, 15, 1, 5, C.skin2);
  // hair
  if (C.style === 'short'){ ell(16, 8, 7, 4, 0, C.hair, x); P(9, 7, 2, 6, C.hair); P(22, 7, 2, 5, C.hair2); }
  if (C.style === 'messy'){ ell(16, 8, 7.5, 4.5, 0, C.hair, x); for (let i = 0; i < 7; i++) P(9 + i * 2, 3 + (i % 3), 2, 3, C.hair2); P(10, 9, 12, 2, PAL.amb2); P(11, 9, 3, 2, PAL.amb); P(18, 9, 3, 2, PAL.amb); }
  if (C.style === 'slick'){ ell(16, 8, 7, 4, 0, C.hair, x); P(9, 7, 3, 5, C.hair); P(16, 5, 6, 2, C.hair2); }
  if (C.style === 'hijab'){ P(9, 6, 14, 4, C.hair); P(9, 6, 3, 14, C.hair); P(20, 6, 3, 14, C.hair); P(10, 9, 12, 1, C.hair2); }
  if (C.style === 'bald'){ P(12, 7, 8, 1, C.skin2); ell(16, 19, 5, 3, 0, C.hair, x); }
  // eyes & brows by expression
  const ey = 13; const eyeCol = who === 'rhee' ? '#2a2a2a' : PAL.k;
  if (expr === 's'){ P(12, ey - 1, 3, 3, PAL.w); P(18, ey - 1, 3, 3, PAL.w); P(13, ey, 1, 1, eyeCol); P(19, ey, 1, 1, eyeCol); P(12, ey - 3, 3, 1, C.hair2); P(18, ey - 3, 3, 1, C.hair2); }
  else if (expr === 'a'){ P(12, ey, 3, 1, eyeCol); P(18, ey, 3, 1, eyeCol); pline(11, ey - 3, 14, ey - 1, C.hair2, x); pline(21, ey - 3, 18, ey - 1, C.hair2, x); }
  else { P(12, ey, 3, 2, PAL.w2); P(18, ey, 3, 2, PAL.w2); P(13, ey, 2, 2, eyeCol); P(19, ey, 2, 2, eyeCol); P(12, ey - 2, 3, 1, C.hair2); P(18, ey - 2, 3, 1, C.hair2); }
  // nose & mouth
  P(16, 14, 1, 3, C.skin2);
  if (expr === 's') { P(14, 18, 4, 2, '#3a1010'); } else if (expr === 'a') { P(13, 19, 6, 1, '#5a2a2a'); P(13, 18, 1, 1, '#5a2a2a'); } else if (who === 'rhee'){ P(13, 18, 6, 1, '#7a3a3a'); P(12, 17, 1, 1, '#7a3a3a'); P(19, 17, 1, 1, '#7a3a3a'); } else P(14, 19, 4, 1, '#6a3a32');
  if (who === 'margo'){ pline(20, 10, 22, 17, '#8a4a3a', x); }
  if (expr === 'h'){ for (let i = 0; i < 14; i++) px(10 + ((i * 7) % 13), 8 + ((i * 5) % 16), i % 3 ? PAL.red : PAL.red2, x); P(18, 12, 3, 4, PAL.red2); }
  if (expr === 's'){ P(9, 11, 1, 2, PAL.blu); }
  // comms tint for rhee
  if (who === 'rhee'){ x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(60,200,120,0.18)'; x.fillRect(0, 0, 32, 32); x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 32; i += 2) P(0, i, 32, 1, 'rgba(0,0,0,0.22)'); }
  frame(0, 0, 32, 32, PAL.g1, x);
  return portCache[key] = c;
};

// ---------- crates ----------
const CRATE_COL = {
  ore:   [PAL.amb2, PAL.amb, '#5a3510'], parts: [PAL.g1, PAL.g3, PAL.d2], med: [PAL.w2, PAL.w, '#6e6856'],
  cryo:  [PAL.blu2, PAL.blu, '#0e2a3c'], sealed: [PAL.red2, PAL.red, PAL.red3], prop: ['#1b1220', PAL.pur, '#0a060c'], food: [PAL.grn2, PAL.grn, '#14301f']
};
Art.crate = function(c2, X, Y, cells, cs, kind, t, twitch){
  const [b, h, d] = CRATE_COL[kind] || CRATE_COL.parts; const ox = twitch ? Math.round((R() - 0.5) * 3) : 0; const has = (x, y) => cells.some(c => c[0] === x && c[1] === y);
  for (const [cx, cy] of cells){ const x0 = X + cx * cs + ox, y0 = Y + cy * cs; rect(x0, y0, cs, cs, b, c2);
    // planks / ribs
    for (let i = 3; i < cs - 2; i += 4) rect(x0, y0 + i, cs, 1, d, c2);
    rect(x0, y0, cs, 1, has(cx, cy - 1) ? b : h, c2); if (!has(cx, cy - 1)) rect(x0, y0 + 1, cs, 1, h, c2);
    if (!has(cx - 1, cy)) rect(x0, y0, 2, cs, d, c2); if (!has(cx + 1, cy)) rect(x0 + cs - 2, y0, 2, cs, d, c2); if (!has(cx, cy + 1)) rect(x0, y0 + cs - 2, cs, 2, d, c2);
    if (!has(cx - 1, cy) && !has(cx, cy - 1)) { px(x0 + 2, y0 + 2, PAL.k, c2); }
    if (kind === 'cryo'){ px(x0 + 4, y0 + 5, PAL.w, c2); px(x0 + cs - 5, y0 + cs - 6, PAL.w, c2); }
    if (kind === 'sealed' || kind === 'prop'){ for (let i = 2; i < cs - 2; i += 3) px(x0 + i, y0 + cs - 4, PAL.amb, c2); }
  }
  const [fx, fy] = cells[0]; const lx = X + fx * cs + ox, ly = Y + fy * cs; const m = Math.floor(cs / 2);
  if (kind === 'med'){ rect(lx + m - 1, ly + 4, 3, cs - 8, PAL.grn2, c2); rect(lx + 4, ly + m - 1, cs - 8, 3, PAL.grn2, c2); }
  if (kind === 'ore'){ for (let i = 0; i < 4; i++) px(lx + 4 + (i * 5) % (cs - 6), ly + 4 + (i * 3) % (cs - 6), PAL.gold, c2); }
  if (kind === 'parts'){ disc(lx + m, ly + m, Math.max(2, cs / 5), PAL.g2, c2); px(lx + m, ly + m, PAL.k, c2); }
  if (kind === 'sealed'){ rect(lx + 3, ly + 3, cs - 6, cs - 6, PAL.k, c2); text('HM', lx + m, ly + m - 3, PAL.red, 1, 'center', c2); px(lx + cs - 5, ly + 4, (Math.sin(t * 5) > 0) ? PAL.acid : PAL.red, c2); }
  if (kind === 'prop'){ for (let i = 0; i < 4; i++) pline(lx + 3, ly + 4 + i * 4, lx + cs * 3 - 4, ly + 6 + i * 6 + Math.sin(t * 3 + i) * 2, PAL.flesh, c2); text('PROPERTY OF H.M.', lx + cs * 1.5, ly + cs * 3 - 10, PAL.red, 1, 'center', c2); }
};

// ---------- aliens (top-down, facing +x), cached by type/angle/frame ----------
const alienCache = {};
function rotP(cx, cy, ca, sa){ return (lx, ly) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca]; }
Art.alien = function(type, ang, frame, flag){
  const ai = ((Math.round(ang / (Math.PI * 2) * 16) % 16) + 16) % 16; const key = type + ai + '_' + frame + (flag ? 'f' : '');
  if (alienCache[key]) return alienCache[key];
  const S = type === 'brute' ? 40 : 28; const [c, x] = mkCanvas(S, S); const cx = S / 2, cy = S / 2; const a = ai / 16 * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a); const T = rotP(cx, cy, ca, sa);
  const L = (x0, y0, x1, y1, col) => { const [p, q] = T(x0, y0), [r_, s_] = T(x1, y1); pline(p, q, r_, s_, col, x); };
  const E = (lx, ly, rx, ry, col, da = 0) => { const [p, q] = T(lx, ly); ell(p, q, rx, ry, a + da, col, x); };
  const D = (lx, ly, col) => { const [p, q] = T(lx, ly); px(p, q, col, x); };
  const sw = frame ? 1.6 : -1.6;
  if (type === 'crawler'){
    for (let i = 0; i < 3; i++){ const bx = -2 + i * 3; const s = (i % 2 ? sw : -sw); L(bx, -1, bx + s, -5, PAL.g1); L(bx + s, -5, bx + s + 1, -7, PAL.k); L(bx, 1, bx - s, 5, PAL.g1); L(bx - s, 5, bx - s + 1, 7, PAL.k); }
    L(-4, 0, -8, sw * 0.6, PAL.k); L(-8, sw * 0.6, -11, -sw * 0.3, PAL.g1);
    E(0, 0, 5, 2.6, PAL.k); L(-4, -1, 3, -1, PAL.g1); E(6, 0, 3.4, 1.9, PAL.w2); L(4, -1, 8, -1, PAL.w); D(9, 0, PAL.red); D(9, 1, PAL.red2); D(2, 2, PAL.g2);
  } else if (type === 'spitter'){
    for (let i = 0; i < 2; i++){ const bx = -1 + i * 4; L(bx, -3, bx + sw, -8, PAL.g2); L(bx, 3, bx - sw, 8, PAL.g2); }
    const sc = flag ? 1.25 : 1; E(-1, 0, 5.5 * sc, 5 * sc, flag ? PAL.acid2 : PAL.pur); E(-2, -1, 3.5 * sc, 3 * sc, flag ? PAL.acid : PAL.pur2);
    L(-5, -2, 1, 2, PAL.red2); L(-3, 3, 2, -3, PAL.red2); D(-2, -3, PAL.flesh); E(5, 0, 2.6, 2, PAL.g1); D(7, 0, PAL.acid); D(7, -1, PAL.acid2);
  } else if (type === 'brute'){
    const s2 = sw * 1.2; L(4, -7, 11 + s2, -9, PAL.g2); L(11 + s2, -9, 14 + s2, -6, PAL.w2); L(4, 7, 11 - s2, 9, PAL.g2); L(11 - s2, 9, 14 - s2, 6, PAL.w2);
    L(-6, -6, -10 - s2, -11, PAL.g1); L(-6, 6, -10 + s2, 11, PAL.g1);
    E(-4, 0, 8, 7, PAL.flesh); E(-5, 0, 5, 4.5, PAL.red2); for (let i = -2; i <= 2; i++) L(-9, i * 2.5, -2, i * 2.2, PAL.w2);
    E(4, 0, 6, 9, PAL.k); for (let i = 0; i < 4; i++) L(1 + i * 2, -7 + i, 1 + i * 2, 7 - i, PAL.g1); E(9, 0, 3.2, 3.6, PAL.w2); D(11, -1, flag ? PAL.red : PAL.red2); D(11, 1, flag ? PAL.red : PAL.red2); if (flag){ D(12, -1, PAL.amb); D(12, 1, PAL.amb); }
  }
  return alienCache[key] = c;
};

// ---------- player / crew (top-down, facing +x) ----------
const crewCache = {};
Art.crew = function(who, ang, frame, weapon){
  const ai = ((Math.round(ang / (Math.PI * 2) * 16) % 16) + 16) % 16; const key = who + ai + frame + weapon; if (crewCache[key]) return crewCache[key];
  const [c, x] = mkCanvas(20, 20); const a = ai / 16 * Math.PI * 2; const T = rotP(10, 10, Math.cos(a), Math.sin(a));
  const L = (x0, y0, x1, y1, col) => { const [p, q] = T(x0, y0), [r_, s_] = T(x1, y1); pline(p, q, r_, s_, col, x); };
  const E = (lx, ly, rx, ry, col) => { const [p, q] = T(lx, ly); ell(p, q, rx, ry, a, col, x); };
  const body = { margo: '#4a5232', teo: '#b8652a', ada: '#d8d4c6', dex: '#3b4056' }[who] || '#5d6378';
  const st = frame ? 1.5 : -1.5; L(-1, -2, -1 + st, -2, PAL.d3); L(-1, 2, -1 - st, 2, PAL.d3);
  E(0, 0, 2.6, 4.2, body); L(0, -3, 0, 3, 'rgba(0,0,0,0.35)');
  if (weapon === 'flame'){ L(1, 2, 7, 2, PAL.g2); L(-2, 2, -3, 3, PAL.amb2); D2(T, x, 7, 2, PAL.amb); }
  else { L(1, 2, 8, 2, PAL.g1); L(5, 2, 8, 2, PAL.g3); }
  const [hx, hy] = T(0.5, 0); disc(hx, hy, 2, PAL.g3, x); const [vx, vy] = T(2, 0); px(vx, vy, PAL.amb, x); const [vx2, vy2] = T(1.6, -1); px(vx2, vy2, PAL.gold, x);
  return crewCache[key] = c;
};
function D2(T, x, lx, ly, col){ const [p, q] = T(lx, ly); px(p, q, col, x); }

// ---------- gear icons (16x12, cached) ----------
Art._icons = {};
Art.icon = function(name){
  if (Art._icons[name]) return Art._icons[name];
  const [c, x] = mkCanvas(16, 12); const o = PAL.k;
  if (name === 'rifle'){
    rect(0, 3, 14, 5, o, x); rect(13, 4, 3, 3, o, x); rect(4, 7, 4, 5, o, x); rect(8, 7, 3, 5, o, x);
    rect(1, 4, 12, 3, PAL.g2, x); rect(1, 4, 12, 1, PAL.g3, x); rect(13, 5, 3, 1, PAL.g3, x); rect(0, 5, 2, 2, PAL.amb2, x);
    rect(5, 7, 2, 4, PAL.amb2, x); rect(9, 7, 1, 4, PAL.gold, x); rect(5, 2, 4, 2, o, x); rect(6, 2, 2, 1, PAL.red, x);
  } else if (name === 'flame'){
    disc(4, 6, 4, o, x); disc(4, 6, 3, PAL.amb2, x); disc(3, 5, 1, PAL.amb, x); rect(7, 4, 6, 4, o, x); rect(7, 5, 6, 2, PAL.g2, x);
    rect(13, 3, 3, 6, PAL.red, x); rect(14, 4, 2, 4, PAL.amb, x); px(15, 5, PAL.gold, x); px(15, 6, PAL.w, x); px(12, 2, PAL.amb, x); px(13, 9, PAL.red, x);
  } else if (name === 'sentry'){
    pline(7, 7, 3, 11, PAL.g2, x); pline(8, 7, 12, 11, PAL.g2, x); pline(8, 7, 8, 11, PAL.g2, x);
    rect(3, 2, 8, 6, o, x); rect(4, 3, 6, 4, PAL.g3, x); rect(4, 3, 6, 1, PAL.w2, x); rect(10, 4, 6, 2, o, x); rect(11, 4, 5, 1, PAL.g3, x); px(5, 5, PAL.red, x); px(6, 5, PAL.red, x);
  } else if (name === 'med'){
    rect(2, 1, 12, 10, o, x); rect(3, 2, 10, 8, PAL.w, x); rect(3, 2, 10, 1, '#fff', x); rect(7, 3, 2, 6, PAL.grn2, x); rect(5, 5, 6, 2, PAL.grn2, x); rect(6, 0, 4, 2, PAL.g2, x);
  } else if (name === 'armor'){
    rect(3, 1, 10, 6, o, x); rect(4, 7, 8, 2, o, x); rect(6, 9, 4, 2, o, x); rect(4, 2, 8, 5, PAL.blu2, x); rect(5, 7, 6, 2, PAL.blu2, x); rect(7, 9, 2, 1, PAL.blu2, x); rect(4, 2, 8, 1, PAL.blu, x); rect(7, 3, 2, 5, PAL.blu, x);
  } else if (name === 'dmg'){
    rect(6, 1, 4, 10, o, x); rect(3, 4, 10, 3, o, x); rect(7, 2, 2, 8, PAL.gold, x); rect(4, 5, 8, 1, PAL.gold, x); px(7, 2, PAL.w, x);
  } else if (name === 'heart'){
    rect(2, 2, 5, 5, o, x); rect(9, 2, 5, 5, o, x); rect(3, 6, 10, 3, o, x); rect(5, 9, 6, 2, o, x);
    rect(3, 3, 4, 4, PAL.red, x); rect(9, 3, 4, 4, PAL.red, x); rect(4, 6, 8, 3, PAL.red, x); rect(6, 9, 4, 1, PAL.red, x); px(4, 3, PAL.w, x);
  }
  Art._icons[name] = c; return c;
};
