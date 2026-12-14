'use strict';
// ===== VOIDHAUL (Claude cut) — core engine: buffer, input, font, pixel helpers, audio, UI =====
const PAL = {
  k:'#06060a', d0:'#0b0c13', d1:'#12141f', d2:'#1b1e2c', d3:'#272b3e', g1:'#3b4056', g2:'#5d6378', g3:'#8e93a3',
  w:'#ded8c6', w2:'#b0a892', amb:'#f2a93b', amb2:'#a4621b', grn:'#8ae3a6', grn2:'#2c6a48',
  sick:'#a9c23c', sick2:'#53641a', red:'#c8132f', red2:'#660b1d', red3:'#2e0610', blu:'#5cb6d8', blu2:'#21506e',
  pur:'#6e4482', pur2:'#371f45', acid:'#cfe64c', acid2:'#6f8a1c', gold:'#f5d46b', flesh:'#b5536a'
};
const G = { W:480, H:270, S:2, dpr:1, t:0, scene:null, overlays:[], muted:false, gore:'full', shake:0 };
const scr = document.getElementById('c');
const sctx = scr.getContext('2d');
const buf = document.createElement('canvas');
let ctx = buf.getContext('2d');

function resize(){
  const iw = innerWidth, ih = innerHeight;
  let S = ih < 520 ? 2 : Math.max(2, Math.round(ih / 340));
  while (S > 1 && iw / S < 380) S--;
  G.S = S; G.W = Math.ceil(iw / S); G.H = Math.ceil(ih / S);
  buf.width = G.W; buf.height = G.H;
  const dpr = Math.min(3, window.devicePixelRatio || 1); G.dpr = dpr;
  scr.width = Math.round(iw * dpr); scr.height = Math.round(ih * dpr);
  scr.style.width = iw + 'px'; scr.style.height = ih + 'px';
  ctx.imageSmoothingEnabled = false;
  if (G.scene && G.scene.resize) G.scene.resize();
}
addEventListener('resize', resize);

// ---------- RNG & noise ----------
function rng(seed){ let a = seed >>> 0; return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = Math.random;
const rr = (a, b) => a + R() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function hash2(x, y, s){ let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s){ const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v); }
function fbm(x, y, s, o = 4){ let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++){ v += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2; } return v / n; }
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
function hexRgb(h){ const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

// ---------- bitmap font 5x7 ----------
const GLY = {
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],
 F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,2,18,12],
 K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,17,25,21,19,17,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
 U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],
 Z:[31,1,2,4,8,16,31],'0':[14,17,19,21,25,17,14],'1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],'3':[31,2,4,2,1,17,14],
 '4':[2,6,10,18,31,2,2],'5':[31,16,30,1,1,17,14],'6':[6,8,16,30,17,17,14],'7':[31,1,2,4,8,8,8],'8':[14,17,17,14,17,17,14],
 '9':[14,17,17,15,1,2,12],' ':[0,0,0,0,0,0,0],'.':[0,0,0,0,0,12,12],',':[0,0,0,0,12,4,8],'!':[4,4,4,4,4,0,4],
 '?':[14,17,1,2,4,0,4],':':[0,12,12,0,12,12,0],'-':[0,0,0,14,0,0,0],'+':[0,4,4,31,4,4,0],'/':[1,1,2,4,8,16,16],
 "'":[4,4,8,0,0,0,0],'"':[10,10,0,0,0,0,0],'(':[2,4,8,8,8,4,2],')':[8,4,2,2,2,4,8],'%':[24,25,2,4,8,19,3],
 '>':[8,4,2,1,2,4,8],'<':[2,4,8,16,8,4,2],'=':[0,0,31,0,31,0,0],'#':[10,10,31,10,31,10,10],'*':[0,4,21,14,21,4,0],
 '_':[0,0,0,0,0,0,31],'[':[14,8,8,8,8,8,14],']':[14,2,2,2,2,2,14],'&':[12,18,20,8,21,18,13],';':[0,12,12,0,12,4,8],
 '^':[4,10,17,0,0,0,0],'~':[0,0,8,21,2,0,0],'|':[4,4,4,4,4,4,4]
};
const FONT_CH = Object.keys(GLY);
const fontCache = {};
function fontAtlas(col){
  if (fontCache[col]) return fontCache[col];
  const c = document.createElement('canvas'); c.width = FONT_CH.length * 6; c.height = 7;
  const x = c.getContext('2d'); x.fillStyle = col;
  FONT_CH.forEach((ch, i) => { const g = GLY[ch]; for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) if (g[r] & (16 >> b)) x.fillRect(i * 6 + b, r, 1, 1); });
  return fontCache[col] = c;
}
const FIDX = {}; FONT_CH.forEach((c, i) => FIDX[c] = i);
function normText(s){ return String(s).toUpperCase().replace(/[—–]/g, '-').replace(/…/g, '...').replace(/[‘’]/g, "'").replace(/[“”]/g, '"'); }
function textW(s, sc = 1){ s = normText(s); return s.length ? (s.length * 6 - 1) * sc : 0; }
function text(s, x, y, col = PAL.w, sc = 1, align = 'left', c2 = ctx){
  s = normText(s); const at = fontAtlas(col); const w = textW(s, sc);
  let px = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y);
  for (const ch of s){ const i = FIDX[ch]; if (i !== undefined && ch !== ' ') c2.drawImage(at, i * 6, 0, 5, 7, px, y, 5 * sc, 7 * sc); px += 6 * sc; }
  return w;
}
function textSh(s, x, y, col, sc = 1, align = 'left'){ text(s, x + sc, y + sc, PAL.k, sc, align); return text(s, x, y, col, sc, align); }
function wrap(s, maxW, sc = 1){
  const words = normText(s).split(' '); const lines = []; let cur = '';
  for (const w of words){ const t = cur ? cur + ' ' + w : w; if (textW(t, sc) > maxW && cur){ lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

// ---------- pixel helpers ----------
function rect(x, y, w, h, col, c2 = ctx){ c2.fillStyle = col; c2.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function px(x, y, col, c2 = ctx){ c2.fillStyle = col; c2.fillRect(Math.round(x), Math.round(y), 1, 1); }
function frame(x, y, w, h, col, c2 = ctx){ x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); c2.fillStyle = col; c2.fillRect(x, y, w, 1); c2.fillRect(x, y + h - 1, w, 1); c2.fillRect(x, y, 1, h); c2.fillRect(x + w - 1, y, 1, h); }
function pline(x0, y0, x1, y1, col, c2 = ctx){ x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; c2.fillStyle = col;
  for (let n = 0; n < 400; n++){ c2.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy){ e += dy; x0 += sx; } if (e2 <= dx){ e += dx; y0 += sy; } } }
function disc(cx, cy, r, col, c2 = ctx){ c2.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); const rr2 = r * r + r * 0.8;
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++){ const w = Math.floor(Math.sqrt(Math.max(0, rr2 - y * y))); if (y * y <= rr2) c2.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
function ring(cx, cy, r, col, c2 = ctx){ const n = Math.max(12, Math.floor(r * 6)); c2.fillStyle = col; for (let i = 0; i < n; i++){ const a = i / n * Math.PI * 2; c2.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1); } }
// rotated ellipse fill
function ell(cx, cy, rx, ry, ang, col, c2 = ctx){ c2.fillStyle = col; const m = Math.ceil(Math.max(rx, ry)) + 1, ca = Math.cos(ang), sa = Math.sin(ang);
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++){ const lx = (x * ca + y * sa) / rx, ly = (-x * sa + y * ca) / ry; if (lx * lx + ly * ly <= 1) c2.fillRect(Math.round(cx) + x, Math.round(cy) + y, 1, 1); } }
function mkCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }

// ---------- audio ----------
const Snd = {
  ac: null, master: null, loops: {},
  init(){ if (this.ac) return; try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ac.createGain(); this.master.gain.value = G.muted ? 0 : 0.5; this.master.connect(this.ac.destination);
    const len = this.ac.sampleRate; this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; } catch (e) { this.ac = null; } },
  setMute(m){ G.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; },
  tone(f, dur, type = 'square', vol = 0.15, slide = 0, delay = 0){ if (!this.ac) return; const t = this.ac.currentTime + delay; const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02); },
  noise(dur, vol = 0.2, freq = 1200, q = 1, type = 'lowpass', delay = 0, fslide = 0){ if (!this.ac) return; const t = this.ac.currentTime + delay; const s = this.ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = this.ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (fslide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + fslide), t + dur); f.Q.value = q; const g = this.ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.02); },
  loop(name, on, make){ if (!this.ac) return; const L = this.loops[name]; if (on && !L){ this.loops[name] = make(); } else if (!on && L){ try { L.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.05); setTimeout(() => { try { L.stop(); } catch (e) {} }, 300); } catch (e) {} delete this.loops[name]; } },
  noiseLoop(vol, freq, type = 'lowpass', q = 1){ const s = this.ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = this.ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = this.ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { g, f, stop(){ s.stop(); } }; },
  droneLoop(vol){ const o = this.ac.createOscillator(), o2 = this.ac.createOscillator(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 41; o2.type = 'sawtooth'; o2.frequency.value = 41.6; f.type = 'lowpass'; f.frequency.value = 160; g.gain.value = vol; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start(); return { g, f, stop(){ o.stop(); o2.stop(); } }; },
  // named sfx
  click(){ this.tone(880, 0.05, 'square', 0.06); },
  ok(){ this.tone(660, 0.07, 'square', 0.07); this.tone(990, 0.09, 'square', 0.07, 0, 0.07); },
  bad(){ this.tone(200, 0.18, 'square', 0.08, -80); },
  blip(p = 520){ this.tone(p + Math.random() * 40, 0.03, 'square', 0.035); },
  shot(){ this.tone(320, 0.06, 'square', 0.06, -220); this.noise(0.07, 0.1, 3000, 1, 'highpass'); },
  hit(){ this.noise(0.08, 0.18, 700, 2); this.tone(90, 0.08, 'sine', 0.15, -40); },
  squish(){ this.noise(0.25, 0.25, 500, 3, 'lowpass', 0, -300); this.tone(70, 0.2, 'sine', 0.2, -30); },
  screech(p = 1){ this.noise(0.45, 0.16, 2200 * p, 8, 'bandpass', 0, -1200 * p); this.tone(700 * p, 0.4, 'sawtooth', 0.05, -400 * p); },
  roar(){ this.noise(0.9, 0.3, 300, 4, 'bandpass', 0, -150); this.tone(55, 0.9, 'sawtooth', 0.18, -20); },
  ping(f = 1250){ this.tone(f, 0.12, 'sine', 0.06); },
  thump(){ this.tone(60, 0.18, 'sine', 0.3, -20); this.noise(0.1, 0.1, 200); },
  alarm(){ this.tone(740, 0.22, 'square', 0.06); this.tone(520, 0.22, 'square', 0.06, 0, 0.24); },
  coin(){ this.tone(1046, 0.06, 'square', 0.06); this.tone(1568, 0.12, 'square', 0.06, 0, 0.06); },
  boom(){ this.noise(0.8, 0.4, 900, 1, 'lowpass', 0, -800); this.tone(50, 0.7, 'sine', 0.35, -30); },
  build(){ for (let i = 0; i < 4; i++) this.noise(0.05, 0.12, 2500, 3, 'bandpass', i * 0.09); this.tone(440, 0.1, 'square', 0.05, 220, 0.36); }
};

// ---------- input ----------
const I = { x: -99, y: -99, keys: {}, kp: {}, ptrs: new Map(), wheel: 0 };
function toBuf(e){ const r = scr.getBoundingClientRect(); return { x: (e.clientX - r.left) / G.S, y: (e.clientY - r.top) / G.S }; }
const UI = { hits: [], next: [], down: null };
function uiHitAt(x, y){ for (let i = UI.hits.length - 1; i >= 0; i--){ const h = UI.hits[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h; } return null; }
function topHandler(){ return G.overlays.length ? G.overlays[G.overlays.length - 1] : G.scene; }
scr.addEventListener('pointerdown', e => {
  Snd.init(); if (Snd.ac && Snd.ac.state === 'suspended') Snd.ac.resume(); if (e.pointerType === 'touch') G.touch = true;
  scr.setPointerCapture && scr.setPointerCapture(e.pointerId);
  const p = toBuf(e); I.x = p.x; I.y = p.y;
  const ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: G.t, moved: false, ui: null, type: e.pointerType, btn: e.button };
  const h = uiHitAt(p.x, p.y);
  if (h){ ptr.ui = h; I.ptrs.set(e.pointerId, ptr); if (h.onDown) h.onDown(ptr); return; }
  I.ptrs.set(e.pointerId, ptr);
  const th = topHandler(); if (th && th.onDown) th.onDown(ptr);
  e.preventDefault();
});
scr.addEventListener('pointermove', e => {
  const p = toBuf(e); I.x = p.x; I.y = p.y; const ptr = I.ptrs.get(e.pointerId);
  if (!ptr){ const th = topHandler(); if (th && th.onHover) th.onHover(p); return; }
  ptr.x = p.x; ptr.y = p.y; if (dist(ptr.sx, ptr.sy, p.x, p.y) > 4) ptr.moved = true;
  if (ptr.ui){ if (ptr.ui.onDrag) ptr.ui.onDrag(ptr); return; }
  const th = topHandler(); if (th && th.onMove) th.onMove(ptr);
});
function endPtr(e, cancel){
  const ptr = I.ptrs.get(e.pointerId); if (!ptr){ if (!cancel && e.pointerType !== 'touch'){ const q = toBuf(e); const h = uiHitAt(q.x, q.y); if (h && h.cb && !h.onUp){ Snd.init(); Snd.click(); h.cb(); } } return; } const p = toBuf(e); ptr.x = p.x; ptr.y = p.y; I.ptrs.delete(e.pointerId);
  if (ptr.ui){ const h = uiHitAt(p.x, p.y); if (ptr.ui.onUp) ptr.ui.onUp(ptr); else if (!cancel && h && h.id === ptr.ui.id && ptr.ui.cb && !(ptr.moved && ptr.ui.noDrag)){ Snd.click(); ptr.ui.cb(); } return; }
  const th = topHandler(); if (th && th.onUp) th.onUp(ptr, cancel);
}
scr.addEventListener('pointerup', e => endPtr(e, false));
scr.addEventListener('pointercancel', e => endPtr(e, true));
scr.addEventListener('contextmenu', e => e.preventDefault());
scr.addEventListener('wheel', e => { e.preventDefault(); const th = topHandler(); if (th && th.onWheel) th.onWheel(e.deltaY, toBuf(e)); }, { passive: false });
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT'){ if (e.code === 'Enter' && G.scene === EndScene) EndScene.submit(); return; } Snd.init(); if (!I.keys[e.code]) I.kp[e.code] = true; I.keys[e.code] = true; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); const th = topHandler(); if (th && th.onKey) th.onKey(e.code); });
addEventListener('keyup', e => { I.keys[e.code] = false; });
addEventListener('blur', () => { I.keys = {}; });

// ---------- immediate-mode UI ----------
let uiId = 0;
function hitbox(x, y, w, h, cb, extra){ const o = Object.assign({ id: 'h' + (uiId++), x, y, w, h, cb }, extra || {}); if (extra && extra.key) o.id = extra.key; UI.next.push(o); return o; }
function block(x, y, w, h){ hitbox(x, y, w, h, null, { key: 'blk' + x + '_' + y }); }
function hovered(x, y, w, h){ return I.x >= x && I.x < x + w && I.y >= y && I.y < y + h; }
function button(x, y, w, h, label, cb, o = {}){
  x = Math.round(x); y = Math.round(y);
  const dis = !!o.disabled, hv = !dis && hovered(x, y, w, h);
  const pressed = [...I.ptrs.values()].some(p => p.ui && p.ui.id === (o.key || label + x + y));
  const base = dis ? PAL.d2 : (o.col || PAL.d3), edge = dis ? PAL.g1 : (o.edge || (hv ? PAL.amb : PAL.g2));
  rect(x, y + 1, w, h - 1, PAL.k); rect(x, y, w, h - 1, pressed ? PAL.d1 : base); frame(x, y, w, h - 1, edge);
  if (!dis && !pressed) rect(x + 1, y + 1, w - 2, 1, 'rgba(255,255,255,0.08)');
  const tc = dis ? PAL.g2 : (o.tc || (hv ? PAL.gold : PAL.w));
  text(label, x + w / 2, y + Math.floor((h - 8) / 2) + (pressed ? 1 : 0), tc, 1, 'center');
  hitbox(x, y, w, h, dis ? null : cb, { key: o.key || label + x + y });
}
function panel(x, y, w, h, title, col){
  x = Math.round(x); y = Math.round(y);
  rect(x + 2, y + 2, w, h, 'rgba(0,0,0,0.45)');
  rect(x, y, w, h, 'rgba(10,11,18,0.94)'); frame(x, y, w, h, PAL.g1); frame(x + 1, y + 1, w - 2, h - 2, PAL.d2);
  for (let i = 0; i < h; i += 2) rect(x + 1, y + i, w - 2, 1, 'rgba(255,255,255,0.012)');
  if (title){ rect(x + 1, y + 1, w - 2, 11, col || PAL.d3); text(title, x + 5, y + 3, PAL.gold); }
  block(x, y, w, h);
}
function bar(x, y, w, h, v, col, bg = PAL.d2){ rect(x, y, w, h, bg); rect(x, y, Math.round(w * clamp(v, 0, 1)), h, col); }
function credits(n){ return Math.round(n).toLocaleString('en-US') + ' CR'; }
function fmtTime(s){ s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(ss).padStart(2, '0'); }

// floating toasts
const Toasts = [];
function toast(msg, col = PAL.gold){ Toasts.push({ msg, col, t: 3.2 }); if (Toasts.length > 4) Toasts.shift(); }
function drawToasts(dt){ let y = 22; for (let i = Toasts.length - 1; i >= 0; i--){ const t = Toasts[i]; t.t -= dt; if (t.t <= 0){ Toasts.splice(i, 1); continue; } } Toasts.forEach(t => { const w = textW(t.msg) + 10, x = Math.round(G.W / 2 - w / 2); const a = Math.min(1, t.t * 2); ctx.globalAlpha = a; rect(x, y, w, 11, 'rgba(8,8,14,0.92)'); frame(x, y, w, 11, t.col); text(t.msg, G.W / 2, y + 2, t.col, 1, 'center'); ctx.globalAlpha = 1; y += 13; }); }

// ---------- save ----------
const SAVE_KEY = 'voidhaul_claude_v1';
function serialState(S){ return JSON.stringify(S, (k, v) => k && k[0] === '_' ? undefined : v); }
function saveGame(){ if (!Game.S) return; try { const inFight = G.scene === ActionScene && Game.snapshot; localStorage.setItem(SAVE_KEY, inFight ? Game.snapshot : serialState(Game.S)); } catch (e) {} }
addEventListener('pagehide', () => saveGame());
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
function loadGame(){ try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s, (k, v) => k && k[0] === '_' ? undefined : v) : null; } catch (e) { return null; } }
function clearSave(){ try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

// ---------- main loop ----------
let last = performance.now();
function loop(now){
  const dt = Math.min(0.05, (now - last) / 1000); last = now; G.t += dt;
  UI.next = []; uiId = 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  rect(0, 0, G.W, G.H, PAL.k);
  try {
    if (G.scene){ G.scene.update && G.scene.update(dt); G.scene.draw && G.scene.draw(dt); }
    const ovs = G.overlays.slice(); for (const o of ovs){ o.update && o.update(dt); o.draw && o.draw(dt); }
  } catch (err) { console.error(err); text('ERROR: ' + err.message, 4, G.H - 10, PAL.red); }
  drawToasts(dt);
  UI.hits = UI.next; I.kp = {}; I.wheel = 0;
  // present
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.imageSmoothingEnabled = false;
  let ox = 0, oy = 0; if (G.shake > 0){ ox = (R() - 0.5) * G.shake * G.S * G.dpr; oy = (R() - 0.5) * G.shake * G.S * G.dpr; G.shake = Math.max(0, G.shake - dt * 30); }
  sctx.fillStyle = '#000'; sctx.fillRect(0, 0, scr.width, scr.height);
  sctx.drawImage(buf, 0, 0, G.W, G.H, Math.round(ox), Math.round(oy), G.W * G.S * G.dpr, G.H * G.S * G.dpr);
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { G.hidden = document.hidden; });
