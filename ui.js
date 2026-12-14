'use strict';
// ===== dialogue, modals, title, ending, leaderboard =====
const Dialogue = {
  q: null, cur: null, n: 0, done: null, blipT: 0,
  play(nodes, onDone){ this.q = nodes.slice(); this.done = onDone || null; this.cur = null; if (!G.overlays.includes(this)) G.overlays.push(this); this.next(); },
  needOk(nd){ if (!nd.need) return true; const neg = nd.need[0] === '!', w = neg ? nd.need.slice(1) : nd.need; const alive = !!Game.S.alive[w]; return neg ? !alive : alive; },
  next(){
    while (this.q.length){ const nd = this.q.shift(); if (!this.needOk(nd)) continue; if (nd.fx && !nd.t && !nd.choice){ nd.fx(); continue; } this.cur = nd; this.n = 0; if (nd.choice) this.n = 999; return; }
    this.cur = null; G.overlays = G.overlays.filter(o => o !== this); saveGame(); const d = this.done; this.done = null; if (d) d();
  },
  choose(c){ Snd.ok(); if (c.fx) c.fx(); this.q = (c.then || []).concat(this.q); this.next(); },
  advance(){ const c = this.cur; if (!c || c.choice) return; if (this.n < normText(c.t).length){ this.n = 999; return; } this.next(); },
  skip(){ while (this.cur && !this.cur.choice){ this.next(); } },
  onUp(p){ if (!p.moved) this.advance(); },
  onKey(code){ if (code === 'Space' || code === 'Enter') this.advance(); if (code === 'Escape') this.skip(); },
  update(dt){ const c = this.cur; if (!c || c.choice) return; const L = normText(c.t).length; if (this.n < L){ this.n += dt * 48; this.blipT -= dt; if (this.blipT <= 0){ this.blipT = 0.05; if (normText(c.t)[Math.floor(this.n)] !== ' ') Snd.blip(VOICE[c.w] || 400); } } },
  draw(){
    const W = G.W, H = G.H, c = this.cur; if (!c) return; rect(0, 0, W, H, 'rgba(0,0,0,0.45)');
    const ps = H >= 230 ? 2 : 1, pw = 32 * ps; const bh = Math.max(pw + 10, 62), bw = Math.min(W - 8, 460), bx = Math.round(W / 2 - bw / 2), by = H - bh - 4;
    if (c.choice){ block(0, 0, W, H); const opts = c.choice; const ow = Math.min(bw, 300); opts.forEach((o, i) => { const y = H - 6 - (opts.length - i) * 22; button(W / 2 - ow / 2, y, ow, 19, '> ' + o.t, () => this.choose(o), { key: 'ch' + i, col: PAL.d2, tc: PAL.gold }); });
      textSh('CHOOSE YOUR ANSWER', W / 2, H - 12 - opts.length * 22, PAL.g3, 1, 'center'); return; }
    const who = c.w; rect(bx, by, bw, bh, 'rgba(8,9,14,0.96)'); frame(bx, by, bw, bh, who === 'rhee' ? PAL.grn2 : who === 'ship' ? PAL.grn2 : who === 'thing' ? PAL.red : PAL.g1); rect(bx + 1, by + 1, bw - 2, 1, 'rgba(255,255,255,0.06)');
    const img = Art.portrait(who, c.e || 'n'); const shake = who === 'thing' || c.e === 's' ? Math.round((R() - 0.5) * 2) : 0; ctx.drawImage(img, bx + 5 + shake, by + 5, pw, pw);
    const tx = bx + pw + 12, tw = bw - pw - 18; text(NAMES[who] || who, tx, by + 6, who === 'rhee' ? PAL.grn : who === 'ship' ? PAL.grn : who === 'thing' ? PAL.red : PAL.gold);
    if (who === 'rhee') text('HALCYON MERIDIAN // ENCRYPTED', bx + bw - 6, by + 6, PAL.grn2, 1, 'right');
    const s = normText(c.t).slice(0, Math.floor(this.n)); wrap(s, tw).forEach((l, i) => text(l, tx, by + 18 + i * 9, who === 'ship' ? PAL.grn : PAL.w));
    if (this.n >= normText(c.t).length && Math.sin(G.t * 6) > 0) text('>', bx + bw - 10, by + bh - 10, PAL.gold);
    button(bx + bw - 44, by - 14, 44, 12, 'SKIP', () => this.skip(), { key: 'dskip', col: PAL.d2, tc: PAL.g3 });
    hitbox(0, 0, W, H, () => {}, { key: 'dlgall', onUp: (p) => { if (!p.moved) this.advance(); } });
    // keep skip button on top of the full-screen catcher
    UI.next.push(UI.next.splice(UI.next.findIndex(h => h.id === 'dskip'), 1)[0]);
  }
};

const EventModal = {
  open(sh){ this.sh = sh; G.overlays.push(this); Snd.alarm(); G.shake = 5; },
  close(){ G.overlays = G.overlays.filter(o => o !== this); },
  draw(){
    const W = G.W, H = G.H, sh = this.sh, f = sh.ev.fight; rect(0, 0, W, H, 'rgba(30,0,6,' + (0.45 + Math.sin(G.t * 6) * 0.1) + ')'); block(0, 0, W, H);
    const w = Math.min(W - 16, 300), h = 132, x = W / 2 - w / 2, y = H / 2 - h / 2; panel(x, y, w, h, 'BIOHAZARD: ' + sh.name, PAL.red2);
    const crew = Game.crewFor(sh); let cy = y + 16;
    wrap(f.kind === 'boss' ? 'THE PROPERTY IS AWAKE. CARGO MASS OFF THE SCALE. THE BAY DOORS ARE BUCKLING.' : f.kind === 'nest' ? 'CONTAINMENT BREACH IN THE CARGO BAY. SOMETHING IS BUILDING A NEST.' : 'MOVEMENT IN THE VENTS. SOMETHING GOT ABOARD AT THE LAST PORT.', w - 10).forEach(l => { text(l, x + 5, cy, PAL.w); cy += 9; });
    cy += 2; text('CREW: ' + (crew.map(w => CREW[w].short).join(', ') || 'NONE'), x + 5, cy, PAL.g3); cy += 9;
    if (Game.S.port.scanner){ text('SCAN: ' + f.enemies.map(e => e.toUpperCase()).join(', ') + (f.kind === 'boss' ? ', ???' : ''), x + 5, cy, PAL.grn); cy += 9; } else { text('SCAN: NO SCANNER TOWER. UNKNOWN.', x + 5, cy, PAL.g2); cy += 9; }
    const story = !!f.story; const bw = Math.floor((w - 16) / 3);
    button(x + 5, y + h - 40, bw, 16, 'FIGHT', () => { this.close(); Game.startFight(sh); }, { key: 'evf', col: PAL.red2 });
    button(x + 8 + bw, y + h - 40, bw, 16, 'VENT BAY', () => { this.close(); Game.vent(sh); }, { key: 'evv', disabled: story });
    button(x + 11 + bw * 2, y + h - 40, bw, 16, 'ABANDON', () => { this.close(); Game.abandon(sh); }, { key: 'eva', disabled: story && Game.S.ships.length < 2 });
    wrap(story ? 'THE VENT CONTROLS ARE FUSED. THIS ONE YOU HAVE TO FIGHT.' : 'VENT: LOSE THE CARGO AND THE PAY. ABANDON: LOSE THE SHIP, CREW SURVIVES.', w - 10).forEach((l, i) => text(l, x + 5, y + h - 20 + i * 8, PAL.g2));
  }
};

const ResultModal = {
  open(title, lines, btns, col){ this.title = title; this.lines = lines; this.btns = btns; this.col = col || PAL.d3; G.overlays.push(this); },
  close(){ G.overlays = G.overlays.filter(o => o !== this); },
  draw(){ const W = G.W, H = G.H; rect(0, 0, W, H, 'rgba(0,0,0,0.6)'); block(0, 0, W, H); const w = Math.min(W - 16, 280); const ls = this.lines.flatMap(l => wrap(l, w - 10)); const h = 36 + ls.length * 9 + 20; const x = W / 2 - w / 2, y = H / 2 - h / 2;
    panel(x, y, w, h, this.title, this.col); ls.forEach((l, i) => text(l, x + 5, y + 17 + i * 9, PAL.w)); const bw = Math.floor((w - 10 - (this.btns.length - 1) * 4) / this.btns.length);
    this.btns.forEach((b, i) => button(x + 5 + i * (bw + 4), y + h - 21, bw, 16, b.t, () => { this.close(); b.cb(); }, { key: 'rm' + i })); }
};

const Help = {
  open(){ G.overlays.push(this); }, close(){ G.overlays = G.overlays.filter(o => o !== this); },
  onKey(c){ if (c === 'Escape') this.close(); },
  draw(){ const W = G.W, H = G.H; rect(0, 0, W, H, 'rgba(0,0,0,0.65)'); block(0, 0, W, H); const w = Math.min(W - 16, 340), h = Math.min(H - 16, 200), x = W / 2 - w / 2, y = H / 2 - h / 2; panel(x, y, w, h, 'HOW TO RUN A FREIGHT COMPANY');
    const L = ['STAR MAP: DRAG TO SCROLL, WHEEL OR PINCH TO ZOOM. MINIMAP JUMPS.', 'TAP A PLANET: CONTRACTS. LOAD = DRAG CRATES INTO YOUR HOLD.', 'SHIPS FLY IN REAL TIME. 1X/2X/4X SPEED. II PAUSES.', 'SEALED CARGO PAYS DOUBLE. SEALED CARGO ALSO HATCHES.', 'FIGHTS: WASD + MOUSE, CLICK FIRE, Q SWAP RIFLE/FLAME, R RELOAD, E DEPLOY SENTRY.', 'PHONE: LEFT THUMB MOVES, RIGHT THUMB AIMS AND FIRES.', 'LOSE A FIGHT = LOSE THE SHIP AND EVERYONE ABOARD. FOREVER.', 'PORT JUNO: BUILD UPGRADES (PORT) AND REFIT SHIPS (HANGAR).', 'GOAL: FINISH CHAPTER 1 AS FAST AS YOU CAN. FASTEST TIME TOPS THE BOARD.'];
    let cy = y + 17; L.forEach(l => wrap(l, w - 12).forEach(s => { if (cy < y + h - 24) text(s, x + 6, cy, PAL.w); cy += 9; }));
    button(x + w / 2 - 30, y + h - 20, 60, 15, 'GOT IT', () => this.close(), { key: 'hclose' }); }
};

// ---------- leaderboard ----------
const Board = {
  db: null, uid: null, ready: false, rows: null, err: null,
  async init(){ try { if (!window.claude || !window.claude.use) return; const db = await window.claude.use('db'); if (!db) return; this.db = db; const u = await window.claude.use('user'); if (u && u.id) this.uid = await u.id(); this.ready = true; } catch (e) { this.err = String(e); } },
  local(){ try { return JSON.parse(localStorage.getItem('vh_board') || '[]'); } catch (e) { return []; } },
  async load(){ if (this.db){ try { const snap = await this.db.collection('scores').orderBy('time').limit(10).get(); this.rows = snap.docs.map(d => d.data()); this.online = true; return; } catch (e) { this.err = String(e); } } this.online = false; this.rows = this.local().sort((a, b) => a.time - b.time).slice(0, 10); },
  async submit(row){ const L = this.local(); L.push(row); try { localStorage.setItem('vh_board', JSON.stringify(L)); } catch (e) {}
    if (this.db && this.uid){ try { const ref = this.db.doc('scores/' + this.uid); const cur = await ref.get(); if (!cur.exists || cur.data().time > row.time) await ref.set(row); this.posted = true; } catch (e) { this.err = String(e); this.posted = false; } } await this.load(); if (this.posted === false){ this.online = false; this.rows = this.local().sort((a, b) => a.time - b.time).slice(0, 10); } }
};

const EndScene = {
  open(){ G.overlays = []; G.scene = this; this.fromTitle = false; this.stage = 'ending'; this.t = 0; this.name = ''; Snd.loop('drone', false); const e = ENDINGS[(Game.S && Game.S.flags.ending) || 'expose']; this.e = e; Board.load(); this.input(); },
  input(){ let el = document.getElementById('nm'); if (!el){ el = document.createElement('input'); el.id = 'nm'; el.maxLength = 14; el.placeholder = 'CALLSIGN'; el.autocomplete = 'off'; document.body.appendChild(el); el.addEventListener('input', () => { this.name = el.value.toUpperCase().replace(/[^A-Z0-9 _-]/g, ''); }); } this.el = el; el.value = ''; el.style.display = 'none'; },
  place(x, y, w, h){ const el = this.el; el.style.display = 'block'; el.style.left = (x * G.S) + 'px'; el.style.top = (y * G.S) + 'px'; el.style.width = (w * G.S) + 'px'; el.style.height = (h * G.S) + 'px'; el.style.fontSize = Math.round(h * G.S * 0.55) + 'px'; },
  async submit(){ if (!this.name.trim()) { Snd.bad(); return; } this.el.style.display = 'none'; this.stage = 'posting'; const S = Game.S; await Board.submit({ name: this.name.trim().slice(0, 14), time: Math.round(S.time), ending: S.flags.ending || 'expose', delivered: S.stats.delivered, lost: S.stats.shipsLost, crew: S.stats.crewLost, at: Date.now() }); this.stage = 'board'; Snd.coin(); },
  update(dt){ this.t += dt; },
  draw(){
    const W = G.W, H = G.H, S = Game.S; rect(0, 0, W, H, PAL.k); for (let i = 0; i < 80; i++) px((i * 97) % W, (i * 53 + Math.floor(G.t * 4 * (1 + i % 3))) % H, i % 4 ? PAL.g1 : PAL.g3);
    if (this.stage === 'ending'){ textSh('END OF CHAPTER ONE', W / 2, 14, PAL.g3, 1, 'center'); textSh(this.e.title, W / 2, 28, PAL.gold, W > 380 ? 2 : 1, 'center'); wrap(this.e.text, Math.min(W - 30, 360)).forEach((l, i) => text(l, W / 2, 50 + i * 10, PAL.w, 1, 'center'));
      const st = [['TIME', fmtTime(S.time)], ['DELIVERIES', S.stats.delivered], ['SHIPS LOST', S.stats.shipsLost], ['CREW LOST', S.stats.crewLost], ['KILLS', S.stats.kills]]; st.forEach(([k, v], i) => { const y = 100 + i * 10; text(k, W / 2 - 70, y, PAL.g3); text(String(v), W / 2 + 70, y, PAL.gold, 1, 'right'); });
      text('CHAPTER TWO: THE SPIRE. COMING IF THE CAPTAIN SURVIVES.', W / 2, 156, PAL.red, 1, 'center');
      text('ENTER CALLSIGN FOR THE LEADERBOARD:', W / 2, H - 52, PAL.g3, 1, 'center'); this.place(W / 2 - 70, H - 42, 100, 16); button(W / 2 + 34, H - 42, 40, 16, 'POST', () => this.submit(), { key: 'post', col: PAL.amb2 }); }
    else if (this.stage === 'posting'){ text('TRANSMITTING...', W / 2, H / 2, PAL.grn, 1, 'center'); }
    else { textSh('FASTEST CAPTAINS', W / 2, 14, PAL.gold, 2, 'center'); text(Board.online ? 'SHARED LEADERBOARD' : 'LOCAL LEADERBOARD (THIS DEVICE)', W / 2, 32, Board.online ? PAL.grn : PAL.g3, 1, 'center');
      const rows = Board.rows || []; rows.forEach((r, i) => { const y = 46 + i * 11; const me = r.name === this.name.trim(); text((i + 1) + '.', W / 2 - 110, y, PAL.g3); text(String(r.name || '?').slice(0, 14), W / 2 - 94, y, me ? PAL.gold : PAL.w); text(fmtTime(r.time || 0), W / 2 + 40, y, PAL.gold, 1, 'right'); text(r.ending === 'loyal' ? 'LOYAL' : 'WHISTLE', W / 2 + 110, y, r.ending === 'loyal' ? PAL.amb : PAL.grn, 1, 'right'); });
      if (!rows.length) text('NO SCORES YET.', W / 2, 60, PAL.g2, 1, 'center');
      if (this.fromTitle) button(W / 2 - 50, H - 24, 100, 16, 'BACK', () => { this.el.style.display = 'none'; TitleScene.enter(); }, { key: 'back', col: PAL.amb2 }); else button(W / 2 - 50, H - 24, 100, 16, 'PLAY AGAIN', () => { clearSave(); Game.start(true); }, { key: 'again', col: PAL.amb2 }); }
  }
};

// ---------- title ----------
const TitleScene = {
  enter(){ G.scene = this; this.has = !!loadGame(); this.big = Art.planet('flesh', 70, 67, 16); Board.init(); },
  update(){},
  draw(){
    const W = G.W, H = G.H; rect(0, 0, W, H, PAL.k); const st = MapScene.stars; [0, 1, 2].forEach(L => st[L].forEach(s => { const x = (s.x + G.t * (L + 1) * 3) % 640, y = s.y % 640; if (x < W && y < H) px(x, y, [PAL.g1, PAL.g2, PAL.g3][L]); }));
    const img = this.big[Math.floor(G.t / 1.5) % 16]; ctx.drawImage(img, Math.round(W * 0.72 - img.width / 2), Math.round(H * 0.42 - img.height / 2));
    const sh = Art.shipSprite({ hull: 'kestrel', mods: {} }); const sx = ((G.t * 18) % (W + 80)) - 40; ctx.drawImage(sh, Math.round(sx), Math.round(H * 0.62 + Math.sin(G.t) * 2)); for (let i = 1; i < 6; i++) px(sx - i * 3, H * 0.62 + 6 + Math.sin(G.t) * 2, i % 2 ? PAL.blu : PAL.blu2);
    const sc = W > 420 ? 4 : 3; textSh('VOIDHAUL', 16, H * 0.16, PAL.gold, sc); text('A SPACE CARGO HORROR', 18, H * 0.16 + 9 * sc, PAL.red); text('CHAPTER ONE: CHEAP FREIGHT', 18, H * 0.16 + 9 * sc + 10, PAL.g3);
    let y = Math.round(H * 0.5); const bw = 120;
    if (this.has) { button(16, y, bw, 17, 'CONTINUE', () => Game.start(false), { key: 'tcont', col: PAL.amb2 }); y += 21; }
    button(16, y, bw, 17, this.has ? 'NEW GAME' : 'START', () => { if (this.has && !this.confirm){ this.confirm = 1; return; } clearSave(); Game.start(true); }, { key: 'tnew', col: this.has ? PAL.d3 : PAL.amb2 }); if (this.confirm) text('TAP AGAIN: THIS ERASES YOUR SAVE', 16 + bw + 6, y + 5, PAL.red); y += 21;
    button(16, y, bw, 17, 'GORE: ' + (G.gore === 'full' ? 'FULL' : 'REDUCED'), () => { G.gore = G.gore === 'full' ? 'reduced' : 'full'; try { localStorage.setItem('vh_gore', G.gore); } catch (e) {} }, { key: 'tgore' }); y += 21;
    button(16, y, bw, 17, 'LEADERBOARD', () => { Board.load(); EndScene.open(); EndScene.fromTitle = true; EndScene.stage = 'board'; EndScene.el.style.display = 'none'; }, { key: 'tlb' });
    const cw = Math.min(W - 32, 250); const cl = wrap('CONTENT WARNING: GRAPHIC PIXEL GORE, BODY HORROR, DEATH. GORE CAN BE REDUCED ABOVE.', cw); rect(14, H - 14 - cl.length * 9, cw + 6, cl.length * 9 + 6, 'rgba(60,6,14,0.8)'); cl.forEach((l, i) => text(l, 17, H - 11 - cl.length * 9 + i * 9, PAL.w2));
    text('HEADPHONES RECOMMENDED', W - 6, H - 10, PAL.g2, 1, 'right');
  }
};
