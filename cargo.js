'use strict';
// ===== cargo loading: drag & drop grid =====
const CargoScene = {
  open(c, ship){
    this.c = c; this.ship = ship; this.drag = null; this.msg = ''; this.twT = 2; this.tw = null; this.beat = 0;
    const heavy = ship.hull === 'heron'; this.cols = (heavy ? 8 : 7) + (ship.mods.hold ? 2 : 0); this.rows = heavy ? 5 : 4;
    this.cool = c.cold ? [[Math.floor(this.cols / 2), 0], [Math.floor(this.cols / 2), this.rows - 1]] : [];
    this.items = c.crates.map((k, i) => ({ i, cells: SHAPES[k.shape].map(a => a.slice()), kind: k.kind, opt: k.opt, gx: null, gy: null }));
    G.scene = this; this.layout(); Snd.click();
  },
  layout(){ const cs = this.cs = clamp(Math.floor(Math.min((G.H - 110) / this.rows, (G.W * 0.46) / this.cols)), 11, 30); this.gw = this.cols * cs; this.gh = this.rows * cs; this.gx = Math.round(G.W - this.gw - 30); this.gy = Math.round(G.H / 2 - this.gh / 2 + 6); this.trayX = 8; this.trayY = 40; this.trayW = this.gx - 54; this.flowTray(); },
  resize(){ this.layout(); },
  flowTray(){ let x = this.trayX + 4, y = this.trayY + 14, rowH = 0; const cs = this.cs;
    for (const it of this.items){ if (it.gx !== null) continue; const b = this.bbox(it.cells); const w = (b.w) * cs, h = b.h * cs; if (x + w > this.trayX + this.trayW - 4){ x = this.trayX + 4; y += rowH + 8; rowH = 0; } it.tx = x; it.ty = y; x += w + 8; rowH = Math.max(rowH, h + 8); } },
  bbox(cells){ let mx = 0, my = 0; cells.forEach(([x, y]) => { mx = Math.max(mx, x); my = Math.max(my, y); }); return { w: mx + 1, h: my + 1 }; },
  rotate(cells){ const r = cells.map(([x, y]) => [-y, x]); const mnx = Math.min(...r.map(c => c[0])), mny = Math.min(...r.map(c => c[1])); return r.map(([x, y]) => [x - mnx, y - mny]); },
  occupied(except){ const o = {}; this.cool.forEach(([x, y]) => o[x + ',' + y] = 'cool'); for (const it of this.items){ if (it === except || it.gx === null) continue; it.cells.forEach(([x, y]) => o[(it.gx + x) + ',' + (it.gy + y)] = it); } return o; },
  fits(it, gx, gy, cells){ cells = cells || it.cells; const o = this.occupied(it); return cells.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < this.cols && Y < this.rows && !o[X + ',' + Y]; }); },
  pos(it){ if (this.drag && this.drag.it === it) return [this.drag.x, this.drag.y]; return it.gx !== null ? [this.gx + it.gx * this.cs, this.gy + it.gy * this.cs] : [it.tx, it.ty]; },
  itemAt(x, y){ for (let i = this.items.length - 1; i >= 0; i--){ const it = this.items[i]; const [X, Y] = this.pos(it); if (it.cells.some(([cx, cy]) => x >= X + cx * this.cs && x < X + (cx + 1) * this.cs && y >= Y + cy * this.cs && y < Y + (cy + 1) * this.cs)) return it; } return null; },
  onDown(p){ const it = this.itemAt(p.x, p.y); if (!it) return; const [X, Y] = this.pos(it); this.drag = { it, ox: p.x - X, oy: p.y - Y, x: X, y: Y, id: p.id }; this.items.splice(this.items.indexOf(it), 1); this.items.push(it); },
  onMove(p){ if (!this.drag || this.drag.id !== p.id) return; this.drag.x = p.x - this.drag.ox; this.drag.y = p.y - this.drag.oy; },
  onUp(p){
    const d = this.drag; if (!d || d.id !== p.id) return; this.drag = null; const it = d.it;
    if (!p.moved){ // tap = rotate
      const rc = this.rotate(it.cells); if (it.gx !== null){ if (this.fits(it, it.gx, it.gy, rc)) it.cells = rc; else { it.cells = rc; it.gx = it.gy = null; } } else it.cells = rc; Snd.click(); this.flowTray(); return; }
    const gx = Math.round((d.x - this.gx) / this.cs), gy = Math.round((d.y - this.gy) / this.cs);
    if (this.fits(it, gx, gy)){ it.gx = gx; it.gy = gy; Snd.thump(); } else { if (it.gx !== null && d.x < this.gx - 10) { it.gx = it.gy = null; } else if (it.gx === null) {} else { /* stay */ } if (d.x > this.gx - 10) { Snd.bad(); this.msg = 'DOES NOT FIT THERE. TAP A CRATE TO ROTATE IT.'; } }
    this.flowTray();
  },
  onKey(code){ if (code === 'KeyR' && this.drag){ const it = this.drag.it; it.cells = this.rotate(it.cells); Snd.click(); } if (code === 'Escape') this.close(); },
  close(){ G.scene = MapScene; },
  coldOk(){ return this.items.filter(it => it.kind === 'cryo' && it.gx !== null).every(it => it.cells.some(([x, y]) => this.cool.some(([cx, cy]) => Math.abs(cx - (it.gx + x)) + Math.abs(cy - (it.gy + y)) === 1))); },
  ready(){ return this.items.every(it => it.opt || it.gx !== null); },
  bonus(){ return this.items.filter(it => it.opt && it.gx !== null).reduce((s, it) => s + it.cells.length * 45, 0); },
  launch(){ const L = { bonus: this.bonus(), coldOk: this.c.cold ? this.coldOk() : true }; const sh = this.ship; Game.depart(sh, this.c.to, this.c, L); G.scene = MapScene; MapScene.sel = null; MapScene.follow = sh.id; MapScene.selShip = sh.id; },
  refuse(){ const S = Game.S; S.contracts.splice(S.contracts.indexOf(this.c), 1); S.flags.trust--; toast('CONTRACT REFUSED. HALCYON NOTICED.', PAL.red); Game.fillContracts(); this.close(); },
  update(dt){
    const sealed = this.items.find(it => it.kind === 'sealed' || it.kind === 'prop');
    if (sealed){ this.twT -= dt; if (this.twT <= 0){ this.twT = rr(1.8, 4.5); this.tw = { it: sealed, t: 0.35 }; Snd.thump(); if (R() < 0.4) Snd.screech(0.5); } if (this.tw){ this.tw.t -= dt; if (this.tw.t <= 0) this.tw = null; }
      if (Game.S.port.scanner){ this.beat += dt; if (this.beat > 0.75){ this.beat = 0; Snd.tone(70, 0.12, 'sine', 0.2); } } }
  },
  draw(){
    const W = G.W, H = G.H, cs = this.cs, c = this.c, sh = this.ship;
    rect(0, 0, W, H, PAL.d0); for (let y = 0; y < H; y += 4) rect(0, y, W, 1, 'rgba(255,255,255,0.015)');
    // header
    rect(0, 0, W, 30, PAL.d1); rect(0, 30, W, 1, PAL.g1); text('CARGO MANIFEST', 6, 4, PAL.g3); text(c.title + '  >  ' + PL[c.to].name, 6, 13, c.story ? PAL.gold : PAL.w, 1);
    text(credits(c.reward) + (this.bonus() ? ' +' + this.bonus() : ''), W - 6, 4, PAL.gold, 1, 'right'); text(sh.name + '  CREW: ' + Game.crewFor(sh).map(w => CREW[w].short).join(', '), W - 6, 13, PAL.g3, 1, 'right'); text('CLIENT: ' + c.client, 6, 22, PAL.g2);
    // tray
    const ty = this.trayY; frame(this.trayX, ty, this.trayW, H - ty - 30, PAL.d3); text('DOCK FLOOR', this.trayX + 4, ty + 3, PAL.g2);
    // hold (ship interior silhouette)
    const gx = this.gx, gy = this.gy; const hx0 = gx - 14, hx1 = gx + this.gw + 26;
    rect(hx0, gy - 10, hx1 - hx0, this.gh + 20, PAL.d2); for (let i = 0; i < 10; i++) rect(hx1 + i, gy - 10 + i * 1.3, 1, this.gh + 20 - i * 2.6, PAL.d2); frame(hx0, gy - 10, hx1 - hx0, this.gh + 20, PAL.g1);
    rect(hx0 - 6, gy + 2, 6, 6, PAL.g1); rect(hx0 - 6, gy + this.gh - 8, 6, 6, PAL.g1); px(hx0 - 6, gy + 4, PAL.blu); px(hx0 - 6, gy + this.gh - 6, PAL.blu);
    text(sh.name + ' HOLD ' + this.cols + 'X' + this.rows, gx, gy - 8, PAL.g3);
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++){ rect(gx + x * cs, gy + y * cs, cs, cs, (x + y) % 2 ? PAL.d1 : '#10121b'); frame(gx + x * cs, gy + y * cs, cs, cs, '#1e2232'); }
    for (const [x, y] of this.cool){ const X = gx + x * cs, Y = gy + y * cs; rect(X, Y, cs, cs, PAL.blu2); text('*', X + cs / 2 - 2, Y + cs / 2 - 3, PAL.w); }
    // drop preview
    if (this.drag){ const it = this.drag.it; const pgx = Math.round((this.drag.x - gx) / cs), pgy = Math.round((this.drag.y - gy) / cs); if (this.drag.x > gx - cs * 2){ const ok = this.fits(it, pgx, pgy); ctx.globalAlpha = 0.35; it.cells.forEach(([x, y]) => { const X = pgx + x, Y = pgy + y; if (X >= 0 && Y >= 0 && X < this.cols && Y < this.rows) rect(gx + X * cs, gy + Y * cs, cs, cs, ok ? PAL.grn : PAL.red); }); ctx.globalAlpha = 1; } }
    // crates
    for (const it of this.items){ const [X, Y] = this.pos(it); const tw = this.tw && this.tw.it === it; Art.crate(ctx, X, Y, it.cells, cs, it.kind, G.t, tw); if (it.opt){ text('+', X + 2, Y + 2, PAL.gold); } if (this.drag && this.drag.it === it){ frame(X - 1, Y - 1, this.bbox(it.cells).w * cs + 2, this.bbox(it.cells).h * cs + 2, PAL.gold); } }
    if (this.tw){ const [X, Y] = this.pos(this.tw.it); textSh('*THUMP*', X + cs, Y - 8, PAL.red, 1, 'center'); }
    // legend / info
    let ly = H - 27; rect(0, ly - 2, W, 29, PAL.d1); rect(0, ly - 2, W, 1, PAL.g1);
    const tips = ['DRAG CRATES INTO THE HOLD. TAP A CRATE TO ROTATE (R).', c.cold ? 'COLD CARGO (BLUE) MUST TOUCH A COOLING CELL (*), OR YOU LOSE 30%.' : '+ CRATES ARE OPTIONAL. LOAD THEM FOR BONUS PAY.'];
    if (this.msg){ tips[0] = this.msg; } const tl = tips.flatMap((t, i) => wrap(t, W - 200).map(l => [l, i])); tl.slice(0, 3).forEach(([t, i], j) => text(t, 6, ly + 1 + j * 8, i === 0 && this.msg ? PAL.red : PAL.g3));
    if (c.cold && this.items.some(it => it.kind === 'cryo' && it.gx !== null)) text(this.coldOk() ? 'COLD CHAIN OK' : 'COLD CHAIN BROKEN', gx, gy + this.gh + 12, this.coldOk() ? PAL.blu : PAL.red);
    // scanner readout
    const sealed = this.items.find(it => it.kind === 'sealed' || it.kind === 'prop');
    if (sealed){ const bx = this.trayX + 4, by = H - 70; rect(bx, by, 120, 34, '#08100a'); frame(bx, by, 120, 34, Game.S.port.scanner ? PAL.grn2 : PAL.d3);
      if (Game.S.port.scanner){ text('BIO-SIGNAL', bx + 3, by + 3, PAL.grn); let lx = bx + 3, ly2 = by + 22; for (let i = 0; i < 112; i++){ const ph = ((i + G.t * 40) % 40); const v = ph < 3 ? -8 * Math.sin(ph) : ph < 6 ? 5 : 0; const ny = by + 22 + v; pline(lx, ly2, bx + 4 + i, ny, PAL.grn); lx = bx + 4 + i; ly2 = ny; } text(c.fight && c.fight.kind === 'boss' ? 'MASS: OFF SCALE' : 'ALIVE. 80 BPM', bx + 117, by + 3, PAL.red, 1, 'right'); }
      else { text('SEALED: CONTENTS UNKNOWN', bx + 3, by + 3, PAL.g3); wrap('BUILD A SCANNER TOWER TO READ IT.', 114).forEach((l, i) => text(l, bx + 3, by + 13 + i * 8, PAL.g2)); } }
    // buttons
    button(W - 76, H - 24, 70, 18, 'LAUNCH', () => this.launch(), { key: 'launch', disabled: !this.ready(), col: PAL.amb2 });
    button(W - 128, H - 24, 48, 18, 'BACK', () => this.close(), { key: 'cback' });
    if (sealed && !c.story) button(W - 186, H - 24, 54, 18, 'REFUSE', () => this.refuse(), { key: 'crefuse', col: PAL.red2 });
  }
};
