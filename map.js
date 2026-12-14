'use strict';
// ===== big scrollable star map =====
const ZOOMS = [0.5, 0.75, 1, 1.5, 2];
const MapScene = {
  cam: { x: 600, y: 860 }, zi: 1, z: 0.75, sel: null, selShip: null, follow: null, tab: 'contracts', scroll: 0, ptrs: new Map(), pinch: null, fx: [],
  init(){
    this.neb = Art.nebula(WORLD.w, WORLD.h, 7); this.stars = Art.stars(3); this.pimg = {};
    PLANETS.forEach(p => { if (p.type !== 'station') this.pimg[p.id] = Art.planet(p.type, p.r, p.seed || 1, 16); });
    this.rocks = []; const r = rng(99); HAZARDS.forEach(h => { if (h.type === 'rocks') for (let i = 0; i < h.r / 4; i++){ const a = r() * 6.28, d = Math.sqrt(r()) * h.r; this.rocks.push({ x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d * 0.7, s: 1 + Math.floor(r() * 3), c: r() }); } });
  },
  enter(){ this.zi = 1; this.z = 0.75; this.cam.x = PL.juno.x + 280; this.cam.y = PL.juno.y + 10; this.sel = null; this.follow = null; },
  panelW(){ return Math.min(190, Math.floor(G.W * 0.46)); },
  w2s(x, y){ return [(x - this.cam.x) * this.z + G.W / 2, (y - this.cam.y) * this.z + G.H / 2]; },
  s2w(x, y){ return [(x - G.W / 2) / this.z + this.cam.x, (y - G.H / 2) / this.z + this.cam.y]; },
  clampCam(){ const hw = G.W / 2 / this.z, hh = G.H / 2 / this.z; this.cam.x = clamp(this.cam.x, Math.min(hw - 120, WORLD.w / 2), Math.max(WORLD.w - hw + 120, WORLD.w / 2)); this.cam.y = clamp(this.cam.y, Math.min(hh - 80, WORLD.h / 2), Math.max(WORLD.h - hh + 80, WORLD.h / 2)); },
  setZoom(zi, sx = G.W / 2, sy = G.H / 2){ zi = clamp(zi, 0, ZOOMS.length - 1); if (zi === this.zi) return; const [wx, wy] = this.s2w(sx, sy); this.zi = zi; this.z = ZOOMS[zi]; this.cam.x = wx - (sx - G.W / 2) / this.z; this.cam.y = wy - (sy - G.H / 2) / this.z; this.clampCam(); },
  update(dt){
    this.autoT = (this.autoT || 0) + dt; if (this.autoT > 8){ this.autoT = 0; saveGame(); }
    const busy = G.overlays.length > 0 || G.hidden;
    if (!busy && !Game.paused) Game.tick(dt * Game.speed);
    if (!G.overlays.length && Game.pending.length){ const sh = Game.pending.shift(); if (sh.state === 'event') Game.openEvent(sh); }
    // keyboard pan
    const k = I.keys, sp = 260 / this.z * dt; let mx = 0, my = 0;
    if (!G.overlays.length){ if (k.KeyA || k.ArrowLeft) mx -= sp; if (k.KeyD || k.ArrowRight) mx += sp; if (k.KeyW || k.ArrowUp) my -= sp; if (k.KeyS || k.ArrowDown) my += sp;
      if (I.kp.Equal || I.kp.NumpadAdd) this.setZoom(this.zi + 1); if (I.kp.Minus || I.kp.NumpadSubtract) this.setZoom(this.zi - 1); if (I.kp.Space) Game.paused = !Game.paused; }
    if (mx || my){ this.cam.x += mx; this.cam.y += my; this.follow = null; this.clampCam(); }
    if (this.follow){ const sh = Game.S.ships.find(s => s.id === this.follow); if (sh){ const p = Game.shipPos(sh); this.cam.x = lerp(this.cam.x, p.x + (this.sel ? this.panelW() / 2 / this.z : 0), 0.08); this.cam.y = lerp(this.cam.y, p.y, 0.08); } else this.follow = null; }
    // engine particles
    for (const sh of Game.S.ships){ if (sh.state !== 'transit') continue; const p = Game.shipPos(sh); if (R() < 0.6) this.fx.push({ x: p.x - Math.cos(p.ang) * 10, y: p.y - Math.sin(p.ang) * 10, vx: -Math.cos(p.ang) * 8 + rr(-3, 3), vy: -Math.sin(p.ang) * 8 + rr(-3, 3), l: rr(0.5, 1.2), c: R() < 0.5 ? PAL.blu : PAL.w }); }
    for (let i = this.fx.length - 1; i >= 0; i--){ const f = this.fx[i]; f.x += f.vx * dt; f.y += f.vy * dt; f.l -= dt; if (f.l <= 0) this.fx.splice(i, 1); }
  },
  // ---------- input ----------
  onDown(p){ this.ptrs.set(p.id, p); if (this.ptrs.size === 2){ const [a, b] = [...this.ptrs.values()]; this.pinch = { d: dist(a.x, a.y, b.x, b.y), zi: this.zi }; } p.cam0 = { x: this.cam.x, y: this.cam.y }; },
  onMove(p){
    if (this.ptrs.size >= 2 && this.pinch){ const [a, b] = [...this.ptrs.values()]; const d = dist(a.x, a.y, b.x, b.y); const steps = Math.round(Math.log(d / this.pinch.d) / Math.log(1.45)); this.setZoom(this.pinch.zi + steps, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
    if (p.moved){ this.follow = null; this.cam.x = p.cam0.x - (p.x - p.sx) / this.z; this.cam.y = p.cam0.y - (p.y - p.sy) / this.z; this.clampCam(); }
  },
  onUp(p, cancel){ const wasPinch = this.ptrs.size >= 2; this.ptrs.delete(p.id); if (this.ptrs.size < 2) this.pinch = null; if (cancel || p.moved || wasPinch) return; this.tap(p.x, p.y); },
  onWheel(dy, p){ this.setZoom(this.zi + (dy < 0 ? 1 : -1), p.x, p.y); },
  tap(sx, sy){
    const [wx, wy] = this.s2w(sx, sy);
    for (const sh of Game.S.ships){ const p = Game.shipPos(sh); if (dist(p.x, p.y, wx, wy) < 12 / this.z + 4){ this.selectShip(sh); return; } }
    for (const pl of PLANETS){ if (dist(pl.x, pl.y, wx, wy) < pl.r + 10 / this.z){ this.selectPlanet(pl); return; } }
    this.sel = null;
  },
  selectPlanet(pl){ this.sel = pl.id; this.tab = 'contracts'; this.scroll = 0; Snd.click(); const pw = this.panelW(); const [sx] = this.w2s(pl.x, pl.y); if (sx > G.W - pw - 30){ this.cam.x += (sx - (G.W - pw) / 2) / this.z; this.clampCam(); } },
  selectShip(sh){ this.selShip = sh.id; this.follow = sh.id; Snd.click(); if (sh.state === 'docked'){ this.sel = sh.at; this.tab = 'contracts'; this.scroll = 0; } },
  // ---------- draw ----------
  draw(dt){
    const z = this.z, W = G.W, H = G.H;
    // nebula
    const [nx, ny] = this.w2s(0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.neb, Math.round(nx), Math.round(ny), Math.round(this.neb.width * 6 * z), Math.round(this.neb.height * 6 * z)); ctx.imageSmoothingEnabled = false;
    // stars (parallax, tiled)
    [0.15, 0.35, 0.6].forEach((pf, L) => { for (const s of this.stars[L]){ const x = ((s.x - this.cam.x * pf * z) % 640 + 640) % 640, y = ((s.y - this.cam.y * pf * z) % 640 + 640) % 640;
      for (let ox = x; ox < W; ox += 640) for (let oy = y; oy < H; oy += 640){ const tw = Math.sin(G.t * 2 + s.tw) > 0.6; const c = L === 2 ? (tw ? PAL.w : PAL.g3) : L === 1 ? PAL.g2 : PAL.g1; px(ox, oy, c); if (L === 2 && s.b > 0.9){ px(ox - 1, oy, PAL.g1); px(ox + 1, oy, PAL.g1); px(ox, oy - 1, PAL.g1); px(ox, oy + 1, PAL.g1); } } } });
    // world border
    const [bx0, by0] = this.w2s(0, 0), [bx1, by1] = this.w2s(WORLD.w, WORLD.h); frame(bx0, by0, bx1 - bx0, by1 - by0, 'rgba(240,170,60,0.15)');
    // hazards
    for (const h of HAZARDS){ const [hx, hy] = this.w2s(h.x, h.y); if (hx < -h.r * z - 50 || hx > W + h.r * z + 50 || hy < -h.r * z - 50 || hy > H + h.r * z + 50) continue;
      if (h.type === 'storm'){ for (let i = 0; i < 40; i++){ const a = i * 2.4 + G.t * 0.1, d = (i * 37 % 100) / 100 * h.r; const x = hx + Math.cos(a) * d * z, y = hy + Math.sin(a) * d * 0.7 * z; if (Math.sin(G.t * 7 + i * 3) > 0.92){ pline(x, y, x + rr(-12, 12) * z, y + rr(4, 16) * z, PAL.blu); } else px(x, y, PAL.blu2); }
        ring(hx, hy, h.r * z, 'rgba(92,182,216,0.25)'); }
      else ring(hx, hy, h.r * z, 'rgba(240,170,60,0.12)');
      if (z >= 0.75) text(h.name, hx, hy - h.r * 0.7 * z, h.type === 'storm' ? PAL.blu2 : PAL.amb2, 1, 'center'); }
    for (const r of this.rocks){ const [x, y] = this.w2s(r.x, r.y); if (x < -5 || y < -5 || x > W + 5 || y > H + 5) continue; const s = Math.max(1, Math.round(r.s * z)); rect(x, y, s + 1, s, PAL.d3); rect(x, y, s, 1, r.c > 0.5 ? PAL.g1 : PAL.amb2); }
    // routes
    for (const sh of Game.S.ships){ if (sh.state === 'lost' || !sh.route) continue; const r = sh.route, a = PL[r.from], b = PL[r.to]; const p = Game.shipPos(sh); const N = 40;
      for (let i = 0; i <= N; i++){ const t = r.t + (1 - r.t) * i / N; const mx = p.mx, my = p.my; const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * mx + t * t * b.x, y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * my + t * t * b.y; if ((i + Math.floor(G.t * 6)) % 3 === 0) continue; const [sx, sy] = this.w2s(x, y); px(sx, sy, sh.state === 'event' ? PAL.red : (sh.sealed ? PAL.red2 : PAL.amb2)); } }
    // planets
    for (const pl of PLANETS){ this.drawPlanet(pl); }
    // particles
    for (const f of this.fx){ const [x, y] = this.w2s(f.x, f.y); ctx.globalAlpha = clamp(f.l, 0, 1); px(x, y, f.c); } ctx.globalAlpha = 1;
    // ships
    for (const sh of Game.S.ships) this.drawShip(sh);
    // UI
    this.drawTop(); this.drawBottom(); this.drawMinimap(); if (this.sel) this.drawPanel();
    if (Game.paused && !G.overlays.length){ textSh('PAUSED', W / 2, H / 2 - 20, PAL.gold, 2, 'center'); }
  },
  drawPlanet(pl){
    const z = this.z; const [x, y] = this.w2s(pl.x, pl.y); const R_ = pl.r * z; if (x < -R_ * 2 - 60 || x > G.W + R_ * 2 + 60 || y < -R_ * 2 - 40 || y > G.H + R_ * 2 + 40) return;
    const locked = !Game.isUnlocked(pl.id);
    if (pl.type === 'station'){ Art.station(ctx, Math.round(x), Math.round(y), Game.S.port, G.t, z); }
    else { const fr = this.pimg[pl.id]; const img = fr[Math.floor(G.t / 2.2) % fr.length]; const w = img.width * z; if (locked) ctx.globalAlpha = 0.45; ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - w / 2), Math.round(w), Math.round(w)); ctx.globalAlpha = 1; }
    const sel = this.sel === pl.id, hv = dist(...this.s2w(I.x, I.y), pl.x, pl.y) < pl.r + 8;
    if (sel || hv){ const s = R_ + 6, c = sel ? PAL.amb : PAL.g3, l = 4; [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a, b]) => { const cx = x + a * s, cy = y + b * s; rect(cx - (a > 0 ? l - 1 : 0), cy, l, 1, c); rect(cx, cy - (b > 0 ? l - 1 : 0), 1, l, c); }); }
    const ly = y + R_ + 6; const nm = locked ? 'UNCHARTED' : pl.name; textSh(nm, x, ly, locked ? PAL.g2 : (pl.restricted ? PAL.red : PAL.w), 1, 'center');
    if (!locked && z >= 0.75) text(pl.role, x, ly + 9, pl.id === 'hollow' ? PAL.red : PAL.g3, 1, 'center');
    // badges
    if (!locked){ const story = Game.S.contracts.some(c => c.story && c.from === pl.id && !c.taken); const n = Game.S.contracts.filter(c => c.from === pl.id && !c.taken).length;
      if (story){ const by = y - R_ - 12 + Math.sin(G.t * 4) * 2; rect(x - 4, by, 9, 10, PAL.gold); text('!', x - 2, by + 2, PAL.k); }
      else if (n && z >= 0.75){ rect(x + R_ - 2, y - R_ - 4, 9, 9, PAL.amb2); text(String(n), x + R_, y - R_ - 3, PAL.w); } }
  },
  drawShip(sh){
    const p = Game.shipPos(sh); const [x, y] = this.w2s(p.x, p.y); if (x < -30 || y < -30 || x > G.W + 30 || y > G.H + 30) return;
    if (!sh._spr) sh._spr = Art.shipSprite(sh); const img = sh._spr; const z = Math.max(1, Math.round(this.z));
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(Math.round(p.ang / (Math.PI / 8)) * (Math.PI / 8)); ctx.drawImage(img, -img.width * z / 2, -img.height * z / 2, img.width * z, img.height * z); ctx.restore();
    const sel = this.selShip === sh.id;
    if (sel) ring(x, y, 12 + Math.sin(G.t * 5), PAL.amb);
    if (sh.state === 'event' && Math.sin(G.t * 10) > 0){ ring(x, y, 14, PAL.red); text('!', x - 2, y - 22, PAL.red); }
    if (sh.state !== 'docked'){ const r = sh.route; const eta = r ? (1 - r.t) * r.dur / Game.speed : 0; const lab = sh.name + (sh.state === 'event' ? ' BIOHAZARD' : ' ' + fmtTime(eta)); textSh(lab, x, y - 16, sh.state === 'event' ? PAL.red : PAL.grn, 1, 'center');
      if (sh.ev && !sh.ev.done && (Game.S.port.scanner) && sh.infect > 0.05){ bar(x - 12, y + 9, 24, 2, sh.infect, PAL.acid, PAL.red3); } }
  },
  drawTop(){
    const W = G.W; rect(0, 0, W, 14, 'rgba(6,6,10,0.92)'); rect(0, 14, W, 1, PAL.d3);
    text('VOIDHAUL', 4, 4, PAL.gold); if (W > 380) text('CH.1 CHEAP FREIGHT', 56, 4, PAL.g2);
    const cx = W > 380 ? Math.round(W * 0.47) : 56; text(credits(Game.S.credits), cx, 4, PAL.gold);
    let x = W - 4; const B = (lab, cb, on, w = 16) => { x -= w; button(x, 1, w, 12, lab, cb, { key: 'top' + lab, col: on ? PAL.amb2 : PAL.d2, tc: on ? PAL.w : PAL.g3 }); x -= 2; };
    B('?', () => Help.open(), false, 12); B(G.muted ? 'M' : 'S', () => Snd.setMute(!G.muted), false, 12);
    B('4X', () => { Game.speed = 4; Game.paused = false; }, Game.speed === 4 && !Game.paused); B('2X', () => { Game.speed = 2; Game.paused = false; }, Game.speed === 2 && !Game.paused); B('1X', () => { Game.speed = 1; Game.paused = false; }, Game.speed === 1 && !Game.paused); B('II', () => Game.paused = !Game.paused, Game.paused, 14);
    text(fmtTime(Game.S.time), x - 2, 4, PAL.g3, 1, 'right');
    // objective
    if (Game.S.objective){ const o = '> ' + Game.S.objective; const maxw = W - (this.sel ? this.panelW() : 0) - 10; const ln = wrap(o, maxw); rect(0, 15, Math.min(maxw + 8, textW(ln[0]) + 8), ln.length * 9 + 3, 'rgba(6,6,10,0.7)'); ln.forEach((l, i) => text(l, 4, 17 + i * 9, PAL.grn)); }
  },
  drawBottom(){
    const W = G.W, H = G.H, y = H - 22; rect(0, y, W, 22, 'rgba(6,6,10,0.92)'); rect(0, y, W, 1, PAL.d3); block(0, y, W, 22);
    let x = 3; for (const sh of Game.S.ships){ const w = 108; const sel = this.selShip === sh.id; const st = sh.state === 'docked' ? 'DOCKED ' + PL[sh.at].name : sh.state === 'event' ? '!! BIOHAZARD' : '> ' + PL[sh.route.to].name;
      button(x, y + 2, w, 19, '', () => this.selectShip(sh), { key: 'chip' + sh.id, col: sel ? PAL.d3 : PAL.d1, edge: sh.state === 'event' ? PAL.red : sel ? PAL.amb : PAL.g1 });
      if (!sh._spr) sh._spr = Art.shipSprite(sh); ctx.drawImage(sh._spr, x + 3, y + 5); text(sh.name, x + sh._spr.width + 6, y + 3, PAL.w); text(st.slice(0, 17), x + 4, y + 11, sh.state === 'event' ? PAL.red : PAL.g3);
      if (sh.route){ bar(x + w - 22, y + 5, 18, 3, sh.route.t, PAL.grn); } x += w + 3; }
    const zx = W - 90 - 30; button(zx, y + 3, 13, 16, '-', () => this.setZoom(this.zi - 1), { key: 'zm' }); button(zx + 14, y + 3, 13, 16, '+', () => this.setZoom(this.zi + 1), { key: 'zp' });
  },
  drawMinimap(){
    const W = G.W, H = G.H, mw = 88, mh = Math.round(mw * WORLD.h / WORLD.w), x0 = W - mw - 3, y0 = H - 25 - mh; const s = mw / WORLD.w;
    rect(x0 - 1, y0 - 1, mw + 2, mh + 2, PAL.g1); rect(x0, y0, mw, mh, 'rgba(6,6,10,0.95)');
    for (const h of HAZARDS) ring(x0 + h.x * s, y0 + h.y * s, h.r * s, h.type === 'storm' ? PAL.blu2 : PAL.amb2);
    for (const p of PLANETS){ const c = !Game.isUnlocked(p.id) ? PAL.g1 : p.id === 'juno' ? PAL.gold : p.id === 'hollow' ? PAL.red : PAL.g3; rect(x0 + p.x * s - 1, y0 + p.y * s - 1, 3, 3, c); if (Game.S.contracts.some(c2 => c2.story && c2.from === p.id && !c2.taken) && Math.sin(G.t * 6) > 0) ring(x0 + p.x * s, y0 + p.y * s, 3, PAL.gold); }
    for (const sh of Game.S.ships){ const p = Game.shipPos(sh); px(x0 + p.x * s, y0 + p.y * s, sh.state === 'event' ? PAL.red : PAL.grn); }
    const vw = G.W / this.z * s, vh = G.H / this.z * s; frame(x0 + (this.cam.x * s - vw / 2), y0 + (this.cam.y * s - vh / 2), vw, vh, PAL.amb);
    const mm = (p) => { this.follow = null; this.cam.x = clamp((p.x - x0) / s, 0, WORLD.w); this.cam.y = clamp((p.y - y0) / s, 0, WORLD.h); this.clampCam(); };
    hitbox(x0, y0, mw, mh, null, { key: 'minimap', onDown: mm, onDrag: mm, onUp: () => {} });
  },
  // ---------- side panel ----------
  drawPanel(){
    const pl = PL[this.sel]; if (!pl) return; const pw = this.panelW(), x = G.W - pw - 2, y = 17, h = G.H - 22 - 19; const locked = !Game.isUnlocked(pl.id);
    panel(x, y, pw, h, locked ? 'UNCHARTED' : pl.name, pl.id === 'hollow' ? PAL.red2 : PAL.d3);
    button(x + pw - 13, y + 1, 12, 11, 'X', () => this.sel = null, { key: 'pclose', col: PAL.d2 });
    let cy = y + 15; const ix = x + 5, iw = pw - 10;
    if (locked){ wrap('NO CHART DATA. FOLLOW THE STORY TO OPEN THIS ROUTE.', iw).forEach(l => { text(l, ix, cy, PAL.g3); cy += 9; }); return; }
    text(pl.role, ix, cy, pl.id === 'hollow' ? PAL.red : PAL.amb); cy += 10;
    if (pl.restricted){ wrap(pl.desc + ' HALCYON SECURITY WILL FIRE ON UNAUTHORIZED SHIPS. (CHAPTER 2)', iw).forEach(l => { text(l, ix, cy, PAL.g3); cy += 9; }); return; }
    const isJuno = pl.id === 'juno';
    if (isJuno){ const tabs = ['contracts', 'port', 'hangar']; const tw = Math.floor(iw / 3); tabs.forEach((t, i) => button(ix + i * tw, cy, tw - 2, 12, t === 'contracts' ? 'JOBS' : t.toUpperCase(), () => { this.tab = t; this.scroll = 0; }, { key: 'tab' + t, col: this.tab === t ? PAL.amb2 : PAL.d2 })); cy += 15; }
    if (!isJuno || this.tab === 'contracts'){ const dl = wrap(pl.desc, iw); dl.slice(0, 3).forEach(l => { text(l, ix, cy, PAL.g3); cy += 9; }); cy += 2; }
    const docked = Game.S.ships.filter(s => s.at === pl.id && s.state === 'docked');
    const selShip = Game.S.ships.find(s => s.id === this.selShip);
    if (!isJuno || this.tab === 'contracts'){
      text('DOCKED: ' + (docked.length ? docked.map(s => s.name).join(', ') : 'NONE'), ix, cy, docked.length ? PAL.grn : PAL.g2); cy += 10;
      if (selShip && selShip.state === 'docked' && selShip.at !== pl.id){ button(ix, cy, iw, 14, 'SEND ' + selShip.name + ' HERE (EMPTY)', () => { Game.depart(selShip, pl.id, null); this.follow = selShip.id; }, { key: 'sendempty' }); cy += 17; }
      else if (!docked.length && Game.S.ships.some(s => s.state === 'docked')){ wrap('TIP: SELECT A DOCKED SHIP BELOW, THEN COME BACK HERE TO SEND IT.', iw).forEach(l => { text(l, ix, cy, PAL.g2); cy += 9; }); cy += 2; }
      const list = Game.S.contracts.filter(c => c.from === pl.id && !c.taken).sort((a, b) => (b.story ? 1 : 0) - (a.story ? 1 : 0));
      this.drawList(list, ix, cy, iw, y + h - cy - 4, (c, cx, cy2, cw) => this.contractCard(c, cx, cy2, cw, docked, selShip), 38);
    } else if (this.tab === 'port'){
      this.drawList(PORT_BUILD, ix, cy, iw, y + h - cy - 4, (b, cx, cy2, cw) => { const built = Game.S.port[b.id]; rect(cx, cy2, cw, 34, built ? 'rgba(44,106,72,0.25)' : PAL.d1); frame(cx, cy2, cw, 34, built ? PAL.grn2 : PAL.d3);
        text(b.name, cx + 3, cy2 + 3, built ? PAL.grn : PAL.w); wrap(b.desc, cw - 6).slice(0, 2).forEach((l, i) => text(l, cx + 3, cy2 + 12 + i * 8, PAL.g3));
        if (built) text('BUILT', cx + cw - 3, cy2 + 3, PAL.grn, 1, 'right'); else button(cx + cw - 54, cy2 + 1, 52, 10, credits(b.cost), () => Game.build(b.id), { key: 'bd' + b.id, disabled: Game.S.credits < b.cost, col: PAL.amb2 }); }, 36);
    } else {
      const items = []; docked.forEach(sh => SHIP_MODS.forEach(m => items.push({ sh, m })));
      if (Game.S.ships.length < 2) items.push({ buy: true });
      if (!docked.length && !items.length) { text('NO SHIPS DOCKED AT JUNO.', ix, cy, PAL.g2); return; }
      if (!docked.length){ text('NO SHIPS DOCKED HERE.', ix, cy, PAL.g2); cy += 10; }
      this.drawList(items, ix, cy, iw, y + h - cy - 4, (it, cx, cy2, cw) => {
        rect(cx, cy2, cw, 34, PAL.d1); frame(cx, cy2, cw, 34, PAL.d3);
        if (it.buy){ text('BUY FREIGHTER: HERON', cx + 3, cy2 + 3, PAL.w); wrap(Game.S.port.bay2 ? 'Bigger hold. Comes with a hired gun.' : 'Needs DOCKING BAY II at the port.', cw - 6).slice(0, 2).forEach((l, i) => text(l, cx + 3, cy2 + 12 + i * 8, PAL.g3)); button(cx + cw - 54, cy2 + 1, 52, 10, credits(HERON_COST), () => Game.buyHeron(), { key: 'buyheron', disabled: !Game.S.port.bay2 || Game.S.credits < HERON_COST, col: PAL.amb2 }); return; }
        const has = it.sh.mods[it.m.id]; text(it.sh.name + ': ' + it.m.name, cx + 3, cy2 + 3, has ? PAL.grn : PAL.w); wrap(it.m.desc, cw - 6).slice(0, 2).forEach((l, i) => text(l, cx + 3, cy2 + 12 + i * 8, PAL.g3));
        if (has) text('OK', cx + cw - 3, cy2 + 3, PAL.grn, 1, 'right'); else button(cx + cw - 54, cy2 + 1, 52, 10, credits(it.m.cost), () => Game.mod(it.sh, it.m.id), { key: 'md' + it.sh.id + it.m.id, disabled: Game.S.credits < it.m.cost, col: PAL.amb2 });
      }, 36);
    }
  },
  drawList(items, x, y, w, h, drawItem, ih){
    const per = Math.max(1, Math.floor((h - 12) / ih)); const maxS = Math.max(0, items.length - per); this.scroll = clamp(this.scroll, 0, maxS);
    if (!items.length){ text('NOTHING HERE RIGHT NOW.', x, y + 2, PAL.g2); return; }
    items.slice(this.scroll, this.scroll + per).forEach((it, i) => drawItem(it, x, y + i * ih, w));
    if (items.length > per){ const by = y + per * ih; text((this.scroll + 1) + '-' + Math.min(items.length, this.scroll + per) + ' / ' + items.length, x, by + 3, PAL.g2);
      button(x + w - 40, by, 19, 11, '^', () => this.scroll--, { key: 'sup', disabled: this.scroll <= 0 }); button(x + w - 19, by, 19, 11, 'V', () => this.scroll++, { key: 'sdn', disabled: this.scroll >= maxS }); }
  },
  contractCard(c, x, y, w, docked, selShip){
    const story = c.story; rect(x, y, w, 35, story ? 'rgba(160,100,20,0.18)' : PAL.d1); frame(x, y, w, 35, story ? PAL.amb : c.sealed ? PAL.red2 : PAL.d3);
    text((story ? '* ' : '') + c.title, x + 3, y + 3, story ? PAL.gold : PAL.w);
    const to = PL[c.to]; const d = dist(PL[c.from].x, PL[c.from].y, to.x, to.y); text('> ' + to.name, x + 3, y + 12, PAL.g3);
    text(credits(c.reward), x + w - 3, y + 12, PAL.gold, 1, 'right');
    let tx = x + 3; const tag = (t, col) => { const tw = textW(t) + 4; rect(tx, y + 22, tw, 9, col); text(t, tx + 2, y + 23, PAL.w); tx += tw + 2; };
    if (c.sealed) tag('SEALED', PAL.red2); if (c.cold) tag('COLD', PAL.blu2); const risk = Game.routeRisk(PL[c.from], to); if (risk) tag('RISK ' + '!'.repeat(risk), PAL.amb2);
    const ship = (selShip && selShip.at === c.from && selShip.state === 'docked') ? selShip : docked[0];
    button(x + w - 40, y + 21, 38, 12, ship ? 'LOAD' : 'NO SHIP', () => CargoScene.open(c, ship), { key: 'ld' + c.id, disabled: !ship, col: PAL.amb2 });
  }
};
