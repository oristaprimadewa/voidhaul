'use strict';
// ===== infestation: top-down action horror =====
const T = 12; // tile size
const MAG = 30;
const HINTS = {
  crawler: 'CRAWLER: FAST, FRAGILE, COMES IN PACKS. THE FLAMETHROWER EATS THEM.',
  spitter: 'SPITTER: KEEPS ITS DISTANCE. WHEN ITS SAC SWELLS GREEN, SIDESTEP. ACID POOLS BURN.',
  brute: 'BRUTE: ARMORED FRONT. DODGE THE CHARGE: IT STUNS ITSELF ON WALLS. SHOOT THE SOFT BACK.',
  matron: 'THE MATRON: POP HER EGG SACS. WHEN SHE SLAMS, HER HEART OPENS. AT 25%: HOLD USE AT THE PURGE CONSOLE.'
};
const ActionScene = {
  start(ship, fight){
    let tutDone = false; try { tutDone = localStorage.getItem('vh_tut') === '1'; } catch (e) {}
    if (fight.kind !== 'tutorial' && !tutDone){ this.afterTut = fight; fight = { kind: 'tutorial', enemies: ['crawler'], tier: 1 }; }
    this.ship = ship; this.fight = fight; this.tier = fight.tier || 1; const S = Game.S;
    this.build(ship); G.scene = this;
    const crew = Game.crewFor(ship); const pref = ['margo', 'dex', 'ada', 'teo']; const who = pref.find(w => crew.includes(w)) || crew[0] || 'dex'; this.who = who;
    const hp = Math.round((CREW[who] ? CREW[who].hp : 100) * 1.4) + (S.port.med ? 30 : 0) + (ship.mods.armor ? 25 : 0);
    this.p = { x: this.start_.x, y: this.start_.y, r: 4, hp, max: hp, ang: 0, inv: 0, anim: 0, w: 'rifle', mag: MAG, heat: 0, over: 0, heatRate: S.port.workshop ? 20 : 28, reload: 0, cd: 0, dead: 0, flaming: false };
    this.dmgMul = S.port.workshop ? 1.3 : 1;
    this.sentries = (ship.mods.sentry ? 2 : 0) + (S.port.armory ? 1 : 0); this.gear = null; this.gearQ = []; this.tut = null;
    this.en = []; this.bul = []; this.parts = []; this.pools = []; this.turrets = []; this.radio = null; this.banner = null; this.hint = null; this.t = 0; this.spawnT = 2.5; this.flowT = 0; this.trackT = 0; this.over = null; this.alarmT = 0;
    this.spawned = 0; this.kills = 0; this.pausedMenu = false; this.joy = null; this.aimStick = null; this.useHeld = false;
    this.huntN = fight.kind === 'hunt' ? 4 + this.tier : 0;
    this.purging = 0; this.banner = null; this.nest = fight.kind === 'nest' ? { x: this.bayC.x, y: this.bayC.y, r: 10, hp: 35 + this.tier * 22, max: 35 + this.tier * 22, t: 0, spawnT: 5 } : null;
    this.boss = fight.kind === 'boss' ? this.mkBoss() : null;
    this.objective = fight.kind === 'nest' ? 'BURN THE NEST IN THE CARGO BAY' : fight.kind === 'boss' ? 'KILL OR PURGE THE MATRON' : 'HUNT DOWN THE STOWAWAYS';
    this.types = fight.enemies.slice(); this.brutes = 0;
    Snd.loop('drone', true, () => Snd.droneLoop(0.12)); Snd.alarm();
    const others = crew.filter(w => w !== who);
    this.say(others[0] || 'ship', fight.kind === 'boss' ? 'It\'s the size of the bay. Don\'t let it reach the corridors!' : fight.kind === 'nest' ? 'Motion everywhere. The source is in the cargo bay. Burn it.' : 'Something got aboard at the last port. It\'s in the vents.', 's');
    if (fight.kind === 'boss') this.showHint('matron');
    if (fight.kind === 'tutorial'){ this.sentries = 0; this.objective = 'TRAINING SIM: NOTHING HERE CAN HURT YOU'; this.radio = null; this.tutGo(0); }
    else this.gearIntro(S, ship);
  },
  // ---------- gear popups ----------
  showGear(key, icon, title, text, once = true){ if (once){ if (Game.S.seen['gear_' + key]) return; Game.S.seen['gear_' + key] = 1; } this.gearQ.push({ icon, title, t: text, life: 6 }); },
  gearIntro(S, ship){
    this.showGear('weapons', 'rifle', 'YOUR WEAPONS', 'RIFLE: UNLIMITED AMMO, RELOAD WHEN EMPTY. FLAMETHROWER (' + (G.touch ? 'SWAP' : 'Q') + '): SHORT RANGE, HUGE DAMAGE, OVERHEATS. LET IT COOL.');
    if (this.sentries > 0) this.showGear('sentry', 'sentry', 'SENTRY TURRETS x' + this.sentries, 'WALK TO A BLINKING RED SOCKET AND HOLD ' + (G.touch ? 'USE' : 'E') + '. IT SHOOTS ANYTHING THAT MOVES.');
    if (S.port.workshop) this.showGear('workshop', 'dmg', 'WORKSHOP UPGRADE', 'RIFLE DAMAGE +30%. FLAMETHROWER HEATS UP SLOWER.');
    if (S.port.med) this.showGear('med', 'heart', 'MED BAY', 'YOUR CREW FIGHTS WITH +30 HP.');
    if (ship.mods.armor) this.showGear('armor', 'armor', 'ARMOR PLATING', '+25 HP IN EVERY FIGHT ON THIS SHIP.');
    this.showGear('medkit', 'med', 'MEDKITS', 'GREEN BOXES ON THE DECK HEAL 45 HP. HP ALSO RECOVERS IF YOU AVOID DAMAGE FOR 3 SECONDS.');
  },
  // ---------- tutorial ----------
  tutGo(i){ const p = this.p, t = this.tut = { i, t: 0, done: false }; const touch = G.touch;
    const steps = [
      touch ? 'MOVE: DRAG ON THE LEFT HALF OF THE SCREEN. GO TO THE GREEN MARKER.' : 'MOVE WITH W A S D. WALK TO THE GREEN MARKER.',
      touch ? 'SHOOT: DRAG ON THE RIGHT HALF TO AIM + FIRE. KILL THE 3 TARGETS.' : 'AIM WITH THE MOUSE, HOLD LEFT CLICK TO FIRE. KILL THE 3 TARGETS.',
      touch ? 'AMMO IS UNLIMITED. TAP RLD TO RELOAD EARLY.' : 'AMMO IS UNLIMITED. PRESS R TO RELOAD EARLY.',
      touch ? 'TAP SWAP FOR THE FLAMETHROWER, THEN BURN THEM. STOP WHEN IT OVERHEATS.' : 'PRESS Q FOR THE FLAMETHROWER, THEN BURN THEM. STOP WHEN IT OVERHEATS.',
      touch ? 'WALK TO THE BLINKING SOCKET AND HOLD USE TO DEPLOY A SENTRY.' : 'WALK TO THE BLINKING SOCKET AND HOLD E TO DEPLOY A SENTRY.',
      'YOU ARE HURT. GRAB THE GREEN MEDKIT.',
      'TRAINING COMPLETE. NOW DO IT FOR REAL.'];
    t.msg = steps[i]; Snd.ok();
    const free = (dx, dy) => { for (let k = 0; k < 12; k++){ const x = p.x + dx * (1 - k / 12), y = p.y + dy * (1 - k / 12); if (!this.hits(x, y, 5)) return { x, y }; } return { x: p.x + 20, y: p.y }; };
    if (i === 0) t.target = free(56, 0);
    if (i === 1){ p.w = 'rifle'; for (let k = 0; k < 3; k++){ const q = free(70, (k - 1) * 18); const e = this.spawn('crawler', q.x, q.y); e.dummy = 1; e.hp = e.max = 3; } }
    if (i === 2){ p.mag = 6; }
    if (i === 3){ for (let k = 0; k < 4; k++){ const q = free(80, (k - 1.5) * 14); const e = this.spawn('crawler', q.x, q.y); e.sp = 14; e.hp = e.max = 6; } }
    if (i === 4){ this.sentries = 1; let best = null, bd = 1e9; for (const s of this.sockets){ const d = dist(s.x, s.y, p.x, p.y); if (d < bd){ bd = d; best = s; } } t.target = best; }
    if (i === 5){ p.hp = Math.round(p.max * 0.45); const q = free(0, 40).y === p.y ? free(-40, 0) : free(0, 40); const mk = { x: q.x, y: q.y, k: 'med', tut: 1 }; this.pickups.push(mk); t.target = mk; }
    if (i === 6){ t.target = null; this.banner = { t: 'TRAINING COMPLETE', life: 2.5 }; try { localStorage.setItem('vh_tut', '1'); } catch (e) {} }
  },
  tutUpdate(dt){ const t = this.tut, p = this.p; if (!t) return; t.t += dt; const alive = this.en.filter(e => !e.dead).length; let ok = false;
    if (t.i === 0) ok = dist(p.x, p.y, t.target.x, t.target.y) < 12;
    if (t.i === 1) ok = t.t > 0.5 && alive === 0;
    if (t.i === 2){ if (p.reload > 0) t.sawReload = 1; ok = t.sawReload && p.reload <= 0; }
    if (t.i === 3) ok = t.t > 0.5 && alive === 0;
    if (t.i === 4) ok = this.turrets.length > 0;
    if (t.i === 5) ok = t.target.taken;
    if (t.i === 6){ if (t.t > 2.6){ this.tut = null; const f = this.afterTut; this.afterTut = null; this.start(this.ship, f); } return; }
    if (ok && !t.done){ t.done = true; t.wait = 0.8; }
    if (t.done){ t.wait -= dt; if (t.wait <= 0) this.tutGo(t.i + 1); }
  },
  skipTut(){ try { localStorage.setItem('vh_tut', '1'); } catch (e) {} this.tut = null; const f = this.afterTut; this.afterTut = null; Snd.loop('flame', false); this.start(this.ship, f); },
  mkBoss(){ const b = { x: this.bayC.x + 10, y: this.bayC.y, r: 24, hp: 260, max: 260, slamT: 3, tele: null, open: 0, volleyT: 6, phase: 1, t: 0, purge: 0, dying: 0, hurt: 0 };
    b.sacs = [[-36, -40], [-36, 40], [24, -46], [24, 46]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy, hp: 18, max: 18, spawnT: rr(5, 8), r: 6 })); return b; },
  build(ship){
    const ext = ship.mods.hold ? 4 : 0; const bw = 10 + ext; const MW = 34 + bw + 2, MH = 24; this.MW = MW; this.MH = MH;
    const g = []; for (let y = 0; y < MH; y++) g.push(new Array(MW).fill('#'));
    const room = (x, y, w, h, ch = '.') => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < MW - 1 && j < MH - 1) g[j][i] = ch; };
    room(2, 8, 8, 8); room(10, 11, 24, 2, ','); room(13, 2, 8, 7); room(16, 9, 2, 2, ','); room(13, 15, 8, 7); room(16, 13, 2, 2, ',');
    room(24, 2, 8, 7); room(27, 9, 2, 2, ','); room(24, 15, 8, 7); room(27, 13, 2, 2, ','); room(34, 3, bw, 18, 'b');
    this.g = g; this.bay = { x: 34, y: 3, w: bw, h: 18 }; this.bayC = { x: (34 + bw / 2) * T, y: 12 * T };
    this.start_ = { x: 5.5 * T, y: 12 * T };
    const ctr = (tx, ty) => ({ x: tx * T + T / 2, y: ty * T + T / 2 });
    this.vents = [[14, 3], [30, 3], [14, 20], [30, 20], [36, 4], [36, 19], [34 + bw - 2, 8], [34 + bw - 2, 16], [3, 9]].map(([x, y]) => ctr(x, y));
    this.sockets = [[11, 12], [22, 11], [32, 12], [17, 5], [28, 18]].map(([x, y]) => Object.assign(ctr(x, y), { used: false }));
    this.lamps = [[5, 11], [16, 5], [16, 18], [27, 5], [27, 18], [20, 11], [36 + Math.floor(bw / 2), 6], [36 + Math.floor(bw / 2), 17]].map(([x, y], i) => Object.assign(ctr(x, y), { f: R(), broken: i % 3 === 1 }));
    this.pickups = [{ ...ctr(29, 5), k: 'sentry' }, { ...ctr(26, 19), k: 'med' }, { ...ctr(15, 19), k: 'med' }, { ...ctr(19, 4), k: 'sentry' }];
    this.purgeAt = ctr(34 + bw - 2, 4);
    this.renderDeck();
  },
  solid(tx, ty){ return tx < 0 || ty < 0 || tx >= this.MW || ty >= this.MH || this.g[ty][tx] === '#'; },
  solidAt(x, y){ return this.solid(Math.floor(x / T), Math.floor(y / T)); },
  hits(x, y, r){ return this.solidAt(x - r, y - r) || this.solidAt(x + r, y - r) || this.solidAt(x - r, y + r) || this.solidAt(x + r, y + r); },
  move(e, dx, dy){ let hit = false; if (!this.hits(e.x + dx, e.y, e.r)) e.x += dx; else hit = true; if (!this.hits(e.x, e.y + dy, e.r)) e.y += dy; else hit = true; return hit; },
  los(ax, ay, bx, by){ const d = dist(ax, ay, bx, by), n = Math.ceil(d / 4); for (let i = 1; i < n; i++){ if (this.solidAt(lerp(ax, bx, i / n), lerp(ay, by, i / n))) return false; } return true; },
  renderDeck(){
    const [c, x] = mkCanvas(this.MW * T, this.MH * T); this.deck = c; const [d, dx] = mkCanvas(this.MW * T, this.MH * T); this.decal = d; this.dctx = dx;
    const r = rng(5);
    for (let ty = 0; ty < this.MH; ty++) for (let tx = 0; tx < this.MW; tx++){
      const ch = this.g[ty][tx], X = tx * T, Y = ty * T;
      if (ch === '#'){ rect(X, Y, T, T, '#07080c', x); const nb = [[0,-1],[0,1],[-1,0],[1,0]].map(([a, b]) => !this.solid(tx + a, ty + b));
        if (nb.some(v => v)){ rect(X, Y, T, T, PAL.d2, x); rect(X + 1, Y + 1, T - 2, T - 2, '#161925', x); if (nb[1]){ rect(X, Y + T - 3, T, 3, PAL.g1, x); rect(X, Y + T - 3, T, 1, PAL.g2, x); } if (nb[0]) rect(X, Y, T, 1, PAL.g1, x);
          if ((tx * 7 + ty * 3) % 5 === 0){ rect(X + 2, Y + 3, T - 4, 2, PAL.g1, x); px(X + 5, Y + 3, PAL.amb2, x); } if ((tx + ty) % 7 === 0) { rect(X + 3, Y + 6, 2, 2, PAL.red2, x); } }
        continue; }
      const bay = ch === 'b', cor = ch === ',';
      rect(X, Y, T, T, bay ? '#101219' : PAL.d1, x); rect(X, Y, T, 1, '#1a1d2a', x); rect(X, Y, 1, T, '#1a1d2a', x);
      if (!bay && (tx + ty) % 2 === 0){ px(X + 2, Y + 2, PAL.d3, x); px(X + T - 3, Y + T - 3, PAL.d3, x); }
      if (cor){ for (let i = 0; i < T; i += 2) px(X + i, Y + T / 2, '#191c28', x); }
      if (bay){ if (tx === this.bay.x || tx === this.bay.x + this.bay.w - 1 || ty === this.bay.y || ty === this.bay.y + this.bay.h - 1) for (let i = 0; i < T; i++) for (let j = 0; j < T; j++) if (((i + j + tx * T + ty * T) >> 2) % 2 === 0) px(X + i, Y + j, '#3a2d0e', x); }
    }
    // airlock door on bay's right wall
    const ax = (this.bay.x + this.bay.w) * T, ay0 = (this.bay.y + 6) * T; rect(ax, ay0, T, T * 6, PAL.g1, x); for (let i = 0; i < T * 6; i += 4) rect(ax + 2, ay0 + i, T - 4, 2, i % 8 ? PAL.amb2 : PAL.k, x); text('AIRLOCK', ax + 3, ay0 - 9, PAL.amb2, 1, 'left', x);
    // vents
    for (const v of this.vents){ rect(v.x - 5, v.y - 4, 10, 8, PAL.k, x); for (let i = -4; i < 5; i += 2) rect(v.x + i, v.y - 3, 1, 6, PAL.g1, x); }
    for (const s of this.sockets){ frame(s.x - 5, s.y - 5, 10, 10, PAL.red2, x); px(s.x, s.y, PAL.red, x); }
    // resin growth (biomechanical) around bay & vents
    const resin = (cx, cy, rad, n) => { for (let i = 0; i < n; i++){ const a = r() * 6.28, d = Math.sqrt(r()) * rad; const X = cx + Math.cos(a) * d, Y = cy + Math.sin(a) * d; if (this.solidAt(X, Y) && r() < 0.6) continue; ell(X, Y, 1 + r() * 3, 1 + r() * 2, r() * 3, r() < 0.5 ? '#1a1220' : '#0e0a12', x); if (r() < 0.25) pline(X, Y, X + rr(-8, 8), Y + rr(-8, 8), PAL.red3, x); if (r() < 0.08) px(X, Y, PAL.acid2, x); } };
    resin(this.bayC.x, this.bayC.y, 70, 260); this.vents.forEach(v => resin(v.x, v.y, 14, 18));
    for (let i = 0; i < 18; i++){ const X = this.bayC.x + rr(-60, 60), Y = (this.bay.y) * T + 2; for (let k = 0; k < 6; k++) px(X + k, Y + Math.sin(k) * 2, '#2a2030', x); }
    // cocooned victims
    for (let i = 0; i < 3; i++){ const X = (this.bay.x + 1 + i * 3) * T, Y = (this.bay.y + this.bay.h - 1) * T - 2; ell(X + 5, Y, 4, 6, 0, '#1a1220', x); disc(X + 5, Y - 3, 2, PAL.w2, x); px(X + 4, Y - 3, PAL.k, x); px(X + 6, Y - 3, PAL.k, x); rect(X + 3, Y + 1, 5, 2, PAL.red2, x); for (let k = 0; k < 3; k++) px(X + 3 + k * 2, Y + 2, PAL.w2, x); }
  },
  // ---------- helpers ----------
  say(who, t, e = 'n'){ if (who === this.who) return; this.radio = { who, t, e, life: 5, n: 0 }; },
  showHint(type){ if (this.fight && this.fight.kind === 'tutorial') return; const k = 'hint_' + type; if (Game.S.seen[k]) return; Game.S.seen[k] = 1; this.hint = { type, t: HINTS[type], life: 7 }; },
  spawn(type, x, y){ const tr = this.tier; const base = { crawler: { r: 4, hp: 3 + tr, sp: 60 + tr * 6 }, spitter: { r: 5, hp: 8 + tr * 2, sp: 34 }, brute: { r: 8, hp: 45 + tr * 12, sp: 26 } }[type];
    const e = { type, x, y, r: base.r, hp: base.hp, max: base.hp, sp: base.sp, ang: R() * 6, t: rr(0, 2), anim: 0, st: 'move', cd: rr(1, 2), vx: 0, vy: 0, hurt: 0 }; this.en.push(e); this.spawned++; this.showHint(type); if (type === 'brute'){ this.brutes++; Snd.roar(); G.shake = 4; } return e; },
  spawnFromVent(){ const p = this.p; const vs = this.vents.filter(v => dist(v.x, v.y, p.x, p.y) > 70); const v = pick(vs.length ? vs : this.vents);
    let pool = this.types.slice(); if (this.brutes >= (this.tier >= 3 ? 2 : 1)) pool = pool.filter(t => t !== 'brute'); const w = pool.flatMap(t => t === 'crawler' ? [t, t, t, t] : t === 'spitter' ? [t, t] : [t]);
    const type = pick(w); const n = type === 'crawler' ? ri(1, 2 + this.tier) : 1; for (let i = 0; i < n; i++) this.spawn(type, v.x + rr(-3, 3), v.y + rr(-3, 3));
    for (let i = 0; i < 6; i++) this.parts.push({ x: v.x, y: v.y, z: 2, vx: rr(-40, 40), vy: rr(-40, 40), vz: rr(20, 60), c: PAL.g1, s: 1, l: 1, gib: 0 }); if (dist(v.x, v.y, p.x, p.y) < 160) Snd.screech(type === 'crawler' ? 1.2 : 0.8); },
  blood(x, y, n, alien, power = 60, gibs = 0){
    const full = G.gore === 'full'; n = full ? n : Math.ceil(n / 3); if (!full) gibs = 0;
    const cols = alien ? [PAL.acid, PAL.acid2, PAL.sick, '#3a4a10'] : [PAL.red, PAL.red2, PAL.red, '#8a0a20'];
    for (let i = 0; i < n; i++){ const a = R() * 6.28, s = rr(10, power); this.parts.push({ x, y, z: rr(1, 5), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rr(10, 70), c: pick(cols), s: R() < 0.2 ? 2 : 1, l: 3, gib: 0, stamp: 1 }); }
    for (let i = 0; i < gibs; i++){ const a = R() * 6.28, s = rr(30, power * 1.2); this.parts.push({ x, y, z: 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rr(40, 90), c: alien ? pick([PAL.k, PAL.g1, PAL.w2]) : pick([PAL.w2, PAL.red2, PAL.flesh]), s: 2, l: 4, gib: 1, stamp: 1, spin: rr(-9, 9) }); }
  },
  stamp(pt){ const x = this.dctx; x.fillStyle = pt.c; const s = pt.s + (pt.gib ? 1 : 0); x.fillRect(Math.round(pt.x), Math.round(pt.y), s, s); if (!pt.gib && R() < 0.3){ x.fillRect(Math.round(pt.x + rr(-2, 2)), Math.round(pt.y + rr(-2, 2)), 1, 1); } },
  pool(x, y, r, t = 4){ this.pools.push({ x, y, r, t, max: t }); },
  hurtPlayer(d, fx, fy){ const p = this.p; if (p.inv > 0 || p.dead || this.fight.kind === 'tutorial') return; d = Math.max(1, Math.round(d * 0.6)); p.hp -= d; p.inv = 0.7; p.calm = 0; G.shake = Math.max(G.shake, 4 + d / 6); Snd.hit(); this.blood(p.x, p.y, 8 + d / 2, false, 50); this.hurtFlash = 0.35;
    if (fx !== undefined){ const a = Math.atan2(p.y - fy, p.x - fx); this.move(p, Math.cos(a) * 6, Math.sin(a) * 6); }
    if (p.hp < p.max * 0.3 && !this.lowSaid){ this.lowSaid = 1; const o = Game.crewFor(this.ship).find(w => w !== this.who); this.say(o === 'ada' ? 'ada' : (o || 'ship'), o === 'ada' ? 'Your vitals are crashing! There\'s a medkit in the med bay, bottom left!' : 'VITALS CRITICAL. RECOMMEND: DO NOT DIE.', 's'); }
    if (p.hp <= 0) this.die(); },
  die(){ const p = this.p; p.dead = 0.001; p.hp = 0; Snd.squish(); Snd.screech(0.6); G.shake = 12; this.blood(p.x, p.y, 90, false, 110, 10); const e = this.spawn('crawler', p.x, p.y); e.hp = 99; this.over = { lost: true, t: 3.2 }; },
  damageEnemy(e, d, dirx, diry, flame){
    let m = 1;
    if (e.type === 'crawler' && flame) m = 2.2;
    if (e.type === 'brute'){ const fx = Math.cos(e.ang), fy = Math.sin(e.ang); const front = dirx * fx + diry * fy < -0.3; if (e.st === 'stun') m = flame ? 1.5 : 2.2; else if (front && !flame){ m = 0.12; if (R() < 0.3){ Snd.tone(1800, 0.04, 'square', 0.04); this.parts.push({ x: e.x + fx * 7, y: e.y + fy * 7, z: 3, vx: rr(-40, 40), vy: rr(-40, 40), vz: 30, c: PAL.gold, s: 1, l: 0.3, gib: 0 }); } } else m = flame ? 0.6 : 1.4; }
    e.hp -= d * m; e.hurt = 0.1; if (!flame && R() < 0.5) this.blood(e.x, e.y, 3, true, 40);
    if (e.hp <= 0 && !e.dead) this.killEnemy(e);
  },
  killEnemy(e){ e.dead = 1; this.kills++; Game.S.stats.kills++; const big = e.type === 'brute'; Snd.squish(); if (big) { Snd.roar(); G.shake = 8; }
    this.blood(e.x, e.y, big ? 60 : e.type === 'spitter' ? 30 : 16, true, big ? 90 : 60, big ? 8 : 3);
    const spr = Art.alien(e.type, e.ang, 0, false); this.dctx.globalAlpha = 0.55; this.dctx.drawImage(spr, Math.round(e.x - spr.width / 2), Math.round(e.y - spr.height / 2)); this.dctx.globalAlpha = 1;
    if (e.type === 'spitter') this.pool(e.x, e.y, 9, 5); },
  // ---------- input ----------
  isTouch(){ return G.touch; },
  btns(){ const W = G.W, H = G.H; const s = 26; return [ { k: 'swap', x: W - s - 6, y: H - s * 2 - 40, w: s, h: s, l: 'SWAP' }, { k: 'reload', x: W - s * 2 - 10, y: H - s - 36, w: s, h: s, l: 'RLD' }, { k: 'use', x: W - s - 6, y: H - s - 36, w: s, h: s, l: 'USE' } ]; },
  onDown(p){ if (p.type === 'touch') G.touch = true; if (this.over && !this.over.lost && this.over.t <= 0) return;
    if (p.type === 'touch' || G.touch){ for (const b of this.btns()){ if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h){ p.btn_ = b.k; this.press(b.k, true); return; } }
      if (p.x < G.W * 0.45){ this.joy = { id: p.id, bx: p.x, by: p.y, x: p.x, y: p.y }; } else { this.aimStick = { id: p.id, bx: p.x, by: p.y, x: p.x, y: p.y }; } return; }
    if (p.btn === 0) this.mouseFire = true; },
  onMove(p){ if (this.joy && this.joy.id === p.id){ this.joy.x = p.x; this.joy.y = p.y; } if (this.aimStick && this.aimStick.id === p.id){ this.aimStick.x = p.x; this.aimStick.y = p.y; } },
  onUp(p){ if (p.btn_) this.press(p.btn_, false); if (this.joy && this.joy.id === p.id) this.joy = null; if (this.aimStick && this.aimStick.id === p.id) this.aimStick = null; this.mouseFire = false; },
  press(k, down){ if (k === 'use') this.useHeld = down; if (!down) return; if (k === 'swap') this.swap(); if (k === 'reload') this.doReload(); },
  onKey(code){ if (code === 'KeyQ') this.swap(); if (code === 'Digit1' && this.p.w !== 'rifle') this.swap(); if (code === 'Digit2' && this.p.w !== 'flame') this.swap(); if (code === 'KeyR') this.doReload(); if (code === 'Escape' || code === 'KeyP') this.pausedMenu = !this.pausedMenu; },
  swap(){ const p = this.p; p.w = p.w === 'rifle' ? 'flame' : 'rifle'; Snd.click(); },
  doReload(){ const p = this.p; if (p.w !== 'rifle' || p.reload > 0 || p.mag >= MAG) return; p.reload = p.reloadT = Game.S.port.armory ? 0.5 : 1.0; Snd.tone(300, 0.08, 'square', 0.05); Snd.tone(500, 0.06, 'square', 0.05, 0, 1.2); },
  // ---------- update ----------
  update(dt){
    if (this.pausedMenu) return; if (G.hidden) return;
    this.t += dt; const p = this.p; const k = I.keys;
    // camera-space mouse to world
    const cam = this.cam || { x: p.x, y: p.y };
    if (this.over){ this.over.t -= dt; if (this.over.t <= 0 && !this.over.done){ this.over.done = true; Snd.loop('drone', false); Snd.loop('flame', false); if (this.over.lost) Game.fightLost(this.ship, this.ship.name + ': ' + CREW[this.who].short + ' WAS KILLED. THE SHIP WENT DARK.'); else Game.fightWon(this.ship); return; } }
    // movement
    let mx = 0, my = 0; if (!p.dead){ if (k.KeyA || k.ArrowLeft) mx--; if (k.KeyD || k.ArrowRight) mx++; if (k.KeyW || k.ArrowUp) my--; if (k.KeyS || k.ArrowDown) my++;
      if (this.joy){ const dx = this.joy.x - this.joy.bx, dy = this.joy.y - this.joy.by, d = Math.hypot(dx, dy); if (d > 3){ const m = Math.min(1, d / 22); mx = dx / d * m; my = dy / d * m; } }
      const ml = Math.hypot(mx, my); if (ml > 1){ mx /= ml; my /= ml; } const sp = 72 * (p.w === 'flame' && p.flaming ? 0.8 : 1); this.move(p, mx * sp * dt, my * sp * dt); if (ml > 0.1) p.anim += dt * 8; }
    // aim
    let firing = false;
    if (G.touch){ if (this.aimStick){ const dx = this.aimStick.x - this.aimStick.bx, dy = this.aimStick.y - this.aimStick.by; if (Math.hypot(dx, dy) > 4){ p.ang = Math.atan2(dy, dx); } firing = true; const tgt = this.nearest(p.x, p.y, 130, true); if (tgt && Math.hypot(dx, dy) <= 4) p.ang = Math.atan2(tgt.y - p.y, tgt.x - p.x); }
      else if (Math.hypot(mx, my) > 0.2) p.ang = Math.atan2(my, mx); }
    else { const AZ = this.AZ || 1; const wx = I.x / AZ - (this.VW || G.W) / 2 + cam.x, wy = I.y / AZ - (this.VH || G.H) / 2 + cam.y; p.ang = Math.atan2(wy - p.y, wx - p.x); firing = this.mouseFire || k.Space; }
    if (p.dead) firing = false; if (this.over && !this.over.lost) firing = false;
    // weapons
    p.cd -= dt; p.inv -= dt; p.calm = (p.calm || 0) + dt; if (!p.dead && p.calm > 3 && p.hp < p.max) p.hp = Math.min(p.max, p.hp + 5 * dt); this.hurtFlash = Math.max(0, (this.hurtFlash || 0) - dt);
    if (p.reload > 0){ p.reload -= dt; if (p.reload <= 0) p.mag = MAG; }
    if (p.over > 0){ p.over -= dt; p.heat = Math.max(0, p.heat - 50 * dt); if (p.over <= 0){ p.heat = 0; Snd.tone(700, 0.06, 'square', 0.04); } } else if (!(firing && p.w === 'flame')) p.heat = Math.max(0, p.heat - 40 * dt);
    p.flaming = false;
    if (firing && p.w === 'rifle' && p.reload <= 0){ if (p.mag <= 0){ this.doReload(); } else if (p.cd <= 0){ p.cd = 0.11; p.mag--; const a = p.ang + rr(-0.05, 0.05); const sx = p.x + Math.cos(p.ang) * 8, sy = p.y + Math.sin(p.ang) * 8; this.bul.push({ x: sx, y: sy, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, l: 0.6, d: this.dmgMul, own: 'p' }); this.flash = 0.06; Snd.shot(); } }
    if (firing && p.w === 'flame' && p.over <= 0){ p.flaming = true; p.heat += p.heatRate * dt; if (p.heat >= 100){ p.heat = 100; p.over = 2; Snd.tone(160, 0.3, 'sawtooth', 0.06); toast('FLAMETHROWER OVERHEATED: COOLING', PAL.red); }
      for (let i = 0; i < 4; i++){ const a = p.ang + rr(-0.28, 0.28), s = rr(90, 140); this.parts.push({ x: p.x + Math.cos(p.ang) * 7, y: p.y + Math.sin(p.ang) * 7, z: 3, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 0, c: pick([PAL.amb, PAL.gold, PAL.red, PAL.w]), s: R() < 0.4 ? 2 : 1, l: rr(0.2, 0.4), gib: 0, fire: 1 }); }
      const hitFlame = (o, r) => { const d = dist(p.x, p.y, o.x, o.y); if (d > 55 + r) return false; const a = Math.atan2(o.y - p.y, o.x - p.x); let da = Math.abs(((a - p.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return da < 0.45 + r / Math.max(d, 1); };
      for (const e of this.en){ if (!e.dead && hitFlame(e, e.r)) this.damageEnemy(e, 10 * dt * this.dmgMul, Math.cos(p.ang), Math.sin(p.ang), true); }
      if (this.nest && this.nest.hp > 0 && hitFlame(this.nest, this.nest.r)) this.damageNest(14 * dt * this.dmgMul);
      if (this.boss) this.flameBoss(hitFlame, dt);
    }
    Snd.loop('flame', p.flaming, () => Snd.noiseLoop(0.12, 900, 'bandpass', 0.7));
    // interact (E / USE)
    const use = k.KeyE || k.KeyF || this.useHeld; this.useT = (this.useT || 0) - dt;
    if (use && !p.dead && this.useT <= 0){ const s = this.sockets.find(s => !s.used && dist(s.x, s.y, p.x, p.y) < 16); if (s && this.sentries > 0){ s.used = true; this.sentries--; this.turrets.push({ x: s.x, y: s.y, ang: 0, cd: 0, ammo: 160 }); Snd.build(); this.useT = 0.4; } }
    for (const pk of this.pickups){ if (!pk.taken && dist(pk.x, pk.y, p.x, p.y) < 10){ pk.taken = 1; Snd.coin(); if (pk.k === 'med'){ p.hp = Math.min(p.max, p.hp + 45); this.gearQ.unshift({ icon: 'med', title: 'MEDKIT', t: '+45 HP', life: 2 }); } if (pk.k === 'sentry'){ this.sentries++; this.gearQ.unshift({ icon: 'sentry', title: 'SENTRY KIT PICKED UP', t: 'NOW YOU HAVE ' + this.sentries + '. HOLD ' + (G.touch ? 'USE' : 'E') + ' AT A BLINKING RED SOCKET.', life: 4 }); } } }
    this.tutUpdate(dt);
    if (this.gear){ this.gear.life -= dt; if (this.gear.life <= 0) this.gear = null; } if (!this.gear && !this.hint && this.gearQ.length) this.gear = this.gearQ.shift();
    // spawns
    if (!this.over){ const alive = this.en.filter(e => !e.dead).length;
      if (this.fight.kind === 'hunt'){ this.spawnT -= dt; if (this.spawned < this.huntN && this.spawnT <= 0 && alive < 4){ this.spawnFromVent(); this.spawnT = rr(3, 5); } if (this.spawned >= this.huntN && alive === 0) this.win('DECK SECURE'); }
      if (this.fight.kind === 'nest'){ const nest = this.nest; if (nest.hp > 0){ this.spawnT -= dt; if (this.spawnT <= 0 && alive < 6 + this.tier * 2){ this.spawnFromVent(); this.spawnT = rr(6.5, 9) - this.tier * 0.5; } nest.t += dt; nest.spawnT -= dt; if (nest.spawnT <= 0 && alive < 9){ nest.spawnT = rr(4.5, 7); const e = this.spawn(R() < 0.25 && this.types.includes('spitter') ? 'spitter' : 'crawler', nest.x + rr(-6, 6), nest.y + rr(-6, 6)); } }
        else if (alive === 0) this.win('NEST DESTROYED. DECK SECURE'); }
      if (this.boss) this.updBoss(dt, alive);
    }
    // flow field
    this.flowT -= dt; if (this.flowT <= 0){ this.flowT = 0.25; this.flow(); }
    // enemies
    for (const e of this.en){ if (e.dead) continue; this.updEnemy(e, dt); }
    this.en = this.en.filter(e => !e.dead);
    // turrets
    for (const tu of this.turrets){ tu.cd -= dt; const tg = this.nearest(tu.x, tu.y, 110, true); if (tg){ tu.ang = Math.atan2(tg.y - tu.y, tg.x - tu.x); if (tu.cd <= 0 && tu.ammo > 0){ tu.cd = 0.22; tu.ammo--; this.bul.push({ x: tu.x, y: tu.y, vx: Math.cos(tu.ang) * 280, vy: Math.sin(tu.ang) * 280, l: 0.5, d: 0.8, own: 'p' }); Snd.tone(500, 0.04, 'square', 0.03, -200); } } }
    // bullets
    for (const b of this.bul){ const steps = 3; for (let s = 0; s < steps && b.l > 0; s++){ b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
      if (this.solidAt(b.x, b.y)){ b.l = 0; this.parts.push({ x: b.x, y: b.y, z: 2, vx: rr(-30, 30), vy: rr(-30, 30), vz: 20, c: b.own === 'p' ? PAL.gold : PAL.acid, s: 1, l: 0.25, gib: 0 }); if (b.own === 'e') this.pool(b.x - b.vx * 0.01, b.y - b.vy * 0.01, 6, 3); break; }
      if (b.own === 'p'){ for (const e of this.en){ if (!e.dead && dist(b.x, b.y, e.x, e.y) < e.r + 2){ const l = Math.hypot(b.vx, b.vy); this.damageEnemy(e, b.d, b.vx / l, b.vy / l, false); b.l = 0; break; } }
        if (b.l > 0 && this.nest && this.nest.hp > 0 && dist(b.x, b.y, this.nest.x, this.nest.y) < this.nest.r){ this.damageNest(b.d * 1.0); b.l = 0; }
        if (b.l > 0 && this.boss) this.bulletBoss(b); }
      else if (!this.p.dead && dist(b.x, b.y, this.p.x, this.p.y) < 6){ this.hurtPlayer(b.d, b.x - b.vx, b.y - b.vy); this.pool(b.x, b.y, 7, 3); b.l = 0; } }
      b.l -= dt; }
    this.bul = this.bul.filter(b => b.l > 0);
    // pools
    for (const pl of this.pools){ pl.t -= dt; if (!p.dead && dist(pl.x, pl.y, p.x, p.y) < pl.r){ p.acid = (p.acid || 0) + dt; if (p.acid > 0.35){ p.acid = 0; this.hurtPlayer(5); } } }
    this.pools = this.pools.filter(pl => pl.t > 0);
    // particles
    for (const pt of this.parts){ pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.l -= dt; if (pt.fire){ pt.vx *= 0.9; pt.vy *= 0.9; if (this.solidAt(pt.x, pt.y)) pt.l = 0; continue; }
      if (pt.vz !== undefined && pt.z > 0){ pt.z += pt.vz * dt; pt.vz -= 260 * dt; if (pt.z <= 0){ pt.z = 0; if (pt.stamp) { this.stamp(pt); pt.l = 0; } else { pt.vx *= 0.3; pt.vy *= 0.3; } } }
      if (this.solidAt(pt.x, pt.y)){ pt.vx *= -0.3; pt.vy *= -0.3; } }
    this.parts = this.parts.filter(pt => pt.l > 0); if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
    // tracker
    this.trackT -= dt; const near = this.nearest(p.x, p.y, 170, false); if (near && this.trackT <= 0){ const d = dist(near.x, near.y, p.x, p.y); this.trackT = 0.18 + d / 170 * 1.0; Snd.ping(1500 - d * 3); this.trackPing = 0.15; }
    this.trackPing = Math.max(0, (this.trackPing || 0) - dt);
    if (this.radio){ this.radio.life -= dt; this.radio.n += dt * 45; if (this.radio.life <= 0) this.radio = null; }
    if (this.hint){ this.hint.life -= dt; if (this.hint.life <= 0) this.hint = null; }
    if (this.banner){ this.banner.life -= dt; if (this.banner.life <= 0) this.banner = null; }
    // camera
    const lx = p.x + Math.cos(p.ang) * 24, ly = p.y + Math.sin(p.ang) * 24; const cw = this.MW * T, ch = this.MH * T; const VW = this.VW || G.W, VH = this.VH || G.H;
    const tx = cw < VW ? cw / 2 : clamp(lx, VW / 2, cw - VW / 2), ty = ch < VH ? ch / 2 : clamp(ly, VH / 2, ch - VH / 2);
    if (!this.cam) this.cam = { x: tx, y: ty }; this.cam.x = lerp(this.cam.x, tx, 0.12); this.cam.y = lerp(this.cam.y, ty, 0.12);
    this.flash = Math.max(0, (this.flash || 0) - dt);
  },
  win(msg){ if (this.over) return; this.over = { lost: false, t: 2.6 }; this.banner = { t: msg, life: 3 }; Snd.ok(); const o = Game.crewFor(this.ship).find(w => w !== this.who); if (o) this.say(o, pick(['Is it over? Tell me it\'s over.', 'Good. Now nobody touch anything.', 'I\'m never sleeping again.']), 'n'); },
  nearest(x, y, r, needLos){ let best = null, bd = r; for (const e of this.en){ if (e.dead) continue; const d = dist(x, y, e.x, e.y); if (d < bd && (!needLos || this.los(x, y, e.x, e.y))){ bd = d; best = e; } }
    if (this.nest && this.nest.hp > 0){ const d = dist(x, y, this.nest.x, this.nest.y); if (d < bd && (!needLos || this.los(x, y, this.nest.x, this.nest.y))){ best = this.nest; bd = d; } }
    if (this.boss && !this.boss.dying){ for (const s of this.boss.sacs) if (s.hp > 0){ const d = dist(x, y, s.x, s.y); if (d < bd && (!needLos || this.los(x, y, s.x, s.y))){ best = s; bd = d; } } const d = dist(x, y, this.boss.x, this.boss.y); if (d < bd && (!needLos || this.los(x, y, this.boss.x, this.boss.y))) best = this.boss; }
    return best; },
  flow(){ const W = this.MW, H = this.MH, D = this.fd || (this.fd = new Int16Array(W * H)); D.fill(-1); const ptx = Math.floor(this.p.x / T), pty = Math.floor(this.p.y / T); const q = [ptx + pty * W]; D[q[0]] = 0; let h = 0;
    while (h < q.length){ const c = q[h++]; const x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = x + dx, ny = y + dy; if (this.solid(nx, ny)) continue; const n = nx + ny * W; if (D[n] >= 0) continue; D[n] = D[c] + 1; q.push(n); } } },
  stepToward(e){ const p = this.p; if (dist(e.x, e.y, p.x, p.y) < 26 || !this.fd) return [p.x, p.y]; const W = this.MW, tx = Math.floor(e.x / T), ty = Math.floor(e.y / T); let best = null, bd = this.fd[tx + ty * W]; if (bd < 0) bd = 9999;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = tx + dx, ny = ty + dy; if (this.solid(nx, ny)) continue; const v = this.fd[nx + ny * W]; if (v >= 0 && v < bd){ bd = v; best = [nx, ny]; } }
    return best ? [best[0] * T + T / 2, best[1] * T + T / 2] : [p.x, p.y]; },
  updEnemy(e, dt){
    const p = this.p; e.t += dt; e.anim += dt * (e.type === 'crawler' ? 14 : 7); e.hurt -= dt; e.cd -= dt; const dP = dist(e.x, e.y, p.x, p.y);
    if (e.dummy){ e.anim -= dt * 10; return; }
    if (p.dead && e.type !== 'crawler'){ return; }
    const go = (tx, ty, sp) => { const a = Math.atan2(ty - e.y, tx - e.x); e.ang = lerpAng(e.ang, a, 0.25); const wob = e.type === 'crawler' ? Math.sin(e.t * 9) * 0.5 : 0; this.move(e, Math.cos(e.ang + wob) * sp * dt, Math.sin(e.ang + wob) * sp * dt); };
    // separation
    for (const o of this.en){ if (o === e || o.dead) continue; const d = dist(e.x, e.y, o.x, o.y); if (d < e.r + o.r && d > 0.01){ const push = (e.r + o.r - d) * 0.5; this.move(e, (e.x - o.x) / d * push, (e.y - o.y) / d * push); } }
    if (e.type === 'crawler'){ if (p.dead){ go(e.x + Math.cos(e.t) * 20, e.y + Math.sin(e.t * 1.3) * 20, 30); return; } const [tx, ty] = this.stepToward(e); go(tx, ty, e.sp); if (dP < e.r + 5 && e.cd <= 0){ e.cd = 0.9; this.hurtPlayer(6 + this.tier, e.x, e.y); Snd.screech(1.4); } }
    else if (e.type === 'spitter'){ const see = dP < 150 && this.los(e.x, e.y, p.x, p.y);
      if (e.st === 'charge'){ e.ang = Math.atan2(p.y - e.y, p.x - e.x); if (e.t > 0.7){ e.st = 'move'; e.cd = rr(2, 3); const a = e.ang; for (let i = -1; i <= 1; i += this.tier >= 2 ? 1 : 2){ this.bul.push({ x: e.x + Math.cos(a) * 6, y: e.y + Math.sin(a) * 6, vx: Math.cos(a + i * 0.15) * 115, vy: Math.sin(a + i * 0.15) * 115, l: 1.6, d: 11, own: 'e' }); } Snd.noise(0.2, 0.2, 1500, 2, 'bandpass'); } return; }
      if (see && e.cd <= 0){ e.st = 'charge'; e.t = 0; Snd.tone(180, 0.5, 'sawtooth', 0.05, 200); return; }
      if (see && dP < 70){ go(e.x - (p.x - e.x), e.y - (p.y - e.y), e.sp); } else if (!see || dP > 115){ const [tx, ty] = this.stepToward(e); go(tx, ty, e.sp); } else { e.ang = Math.atan2(p.y - e.y, p.x - e.x); go(e.x + Math.cos(e.ang + 1.57) * 10, e.y + Math.sin(e.ang + 1.57) * 10, e.sp * 0.6); } }
    else if (e.type === 'brute'){
      if (e.st === 'stun'){ if (e.t > 2.2){ e.st = 'move'; e.cd = 1.5; } return; }
      if (e.st === 'wind'){ e.ang = lerpAng(e.ang, Math.atan2(p.y - e.y, p.x - e.x), 0.08); if (e.t > 0.9){ e.st = 'charge'; e.t = 0; Snd.roar(); } return; }
      if (e.st === 'charge'){ const hit = this.move(e, Math.cos(e.ang) * 175 * dt, Math.sin(e.ang) * 175 * dt); if (dP < e.r + 6){ this.hurtPlayer(28, e.x, e.y); const a = e.ang; this.move(p, Math.cos(a) * 14, Math.sin(a) * 14); }
        if (hit){ e.st = 'stun'; e.t = 0; G.shake = 7; Snd.boom(); for (let i = 0; i < 10; i++) this.parts.push({ x: e.x + Math.cos(e.ang) * 9, y: e.y + Math.sin(e.ang) * 9, z: 3, vx: rr(-50, 50), vy: rr(-50, 50), vz: rr(20, 60), c: pick([PAL.g2, PAL.gold, PAL.g1]), s: 1, l: 1, gib: 0 }); }
        else if (e.t > 1.5){ e.st = 'move'; e.cd = 2; } return; }
      const see = dP < 140 && this.los(e.x, e.y, p.x, p.y); if (see && e.cd <= 0){ e.st = 'wind'; e.t = 0; Snd.roar(); return; }
      const [tx, ty] = this.stepToward(e); go(tx, ty, e.sp); if (dP < e.r + 6 && e.cd <= 0){ e.cd = 1.2; this.hurtPlayer(16, e.x, e.y); } }
  },
  damageNest(d){ const n = this.nest; n.hp -= d; n.hurt = 0.1; if (R() < 0.3) this.blood(n.x + rr(-6, 6), n.y + rr(-6, 6), 2, true, 40);
    if (n.hp <= 0){ n.hp = 0; Snd.roar(); Snd.squish(); G.shake = 10; this.blood(n.x, n.y, 80, true, 100, 10); this.banner = { t: 'NEST DESTROYED. CLEAR THE DECK.', life: 3 }; const o = Game.crewFor(this.ship).find(w => w !== this.who); if (o) this.say(o, 'That\'s the nest! Clean up what\'s left!', 'n'); } },
  // ---------- boss ----------
  updBoss(dt, alive){
    const b = this.boss, p = this.p; b.t += dt; b.hurt -= dt; if (b.dying){ b.dying += dt; return; }
    const ph = b.hp < b.max * 0.25 ? 3 : b.hp < b.max * 0.6 ? 2 : 1; if (ph !== b.phase){ b.phase = ph; Snd.roar(); G.shake = 8; if (ph === 3){ this.banner = { t: 'PURGE CONSOLE ONLINE: HOLD USE AT THE AIRLOCK CONSOLE', life: 4 }; const o = Game.crewFor(this.ship).find(w => w !== this.who); this.say(o === 'teo' ? 'teo' : (o || 'ship'), 'NOW! The purge console, top right of the bay! Hold it down!', 's'); } else this.say('ship', 'SPECIMEN MASS SHIFTING. ACID OUTPUT RISING.', 'a'); }
    if (b.open > 0) b.open -= dt;
    for (const s of b.sacs){ if (s.hp <= 0) continue; s.spawnT -= dt; if (s.spawnT <= 0 && alive < 7){ s.spawnT = rr(7, 11); this.spawn('crawler', s.x, s.y); Snd.squish(); } }
    if (!this.spawnedB && b.t > 8 && b.phase >= 2){ this.spawnedB = 1; this.spawnFromVent(); }
    this.spawnT -= dt; if (this.spawnT <= 0 && alive < 6){ this.spawnT = rr(10, 14); this.spawnFromVent(); }
    // slam
    if (!b.tele){ b.slamT -= dt; if (b.slamT <= 0 && !p.dead && dist(b.x, b.y, p.x, p.y) < 150){ b.tele = { x: p.x, y: p.y, t: 0 }; Snd.tone(90, 0.9, 'sawtooth', 0.08, 60); } }
    else { b.tele.t += dt; if (b.tele.t > 1.25){ const d = dist(b.tele.x, b.tele.y, p.x, p.y); if (d < 22) this.hurtPlayer(32, b.tele.x, b.tele.y); G.shake = 9; Snd.boom(); this.blood(b.tele.x, b.tele.y, 10, true, 50); for (const e of this.en) if (dist(e.x, e.y, b.tele.x, b.tele.y) < 22) this.damageEnemy(e, 50, 0, 0, false); b.tele = null; b.slamT = b.phase === 3 ? 2.2 : 3.2; b.open = 2.0; } }
    // volley
    if (b.phase >= 2){ b.volleyT -= dt; if (b.volleyT <= 0){ b.volleyT = b.phase === 3 ? 3.5 : 5; const a0 = Math.atan2(p.y - b.y, p.x - b.x); for (let i = -3; i <= 3; i++){ const a = a0 + i * 0.22; this.bul.push({ x: b.x + Math.cos(a) * 16, y: b.y + Math.sin(a) * 16, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, l: 2.2, d: 10, own: 'e' }); } Snd.noise(0.4, 0.25, 900, 2, 'bandpass'); } }
    // body contact
    if (!p.dead && dist(b.x, b.y, p.x, p.y) < b.r + 5) this.hurtPlayer(8, b.x, b.y);
    // purge
    if (b.phase === 3 && !p.dead){ const near = dist(p.x, p.y, this.purgeAt.x, this.purgeAt.y) < 16; const use = I.keys.KeyE || I.keys.KeyF || this.useHeld; if (near && use){ b.purge += dt; if (Math.floor(b.purge * 6) !== Math.floor((b.purge - dt) * 6)) Snd.tone(400 + b.purge * 200, 0.05, 'square', 0.05); if (b.purge >= 3) this.doPurge(); } else b.purge = Math.max(0, b.purge - dt * 0.5); }
  },
  sacsAlive(){ return this.boss.sacs.some(s => s.hp > 0); },
  hitBoss(d, flame){ const b = this.boss; if (b.dying) return; const m = b.open > 0 ? 3 : this.sacsAlive() ? 0.2 : 1; b.hp -= d * m * (flame ? 1 : 1); b.hurt = 0.08; if (m < 0.5 && !flame && R() < 0.15) Snd.tone(1500, 0.03, 'square', 0.03); if (b.hp <= 0){ b.hp = 0; this.bossDie(false); } },
  bulletBoss(bl){ const b = this.boss; if (b.dying) return; for (const s of b.sacs){ if (s.hp > 0 && dist(bl.x, bl.y, s.x, s.y) < s.r + 1){ s.hp -= bl.d; bl.l = 0; this.blood(s.x, s.y, 2, true, 30); if (s.hp <= 0){ Snd.squish(); Snd.screech(0.7); this.blood(s.x, s.y, 30, true, 70, 3); this.pool(s.x, s.y, 10, 6); if (!this.sacsAlive()){ this.banner = { t: 'EGG SACS DESTROYED. HER ARMOR IS FAILING', life: 3 }; } } return; } }
    if (dist(bl.x, bl.y, b.x, b.y) < b.r){ this.hitBoss(bl.d, false); bl.l = 0; if (R() < 0.4) this.blood(bl.x, bl.y, 2, true, 30); } },
  flameBoss(hitFlame, dt){ const b = this.boss; if (b.dying) return; for (const s of b.sacs) if (s.hp > 0 && hitFlame(s, s.r)){ s.hp -= 16 * dt; if (s.hp <= 0){ Snd.squish(); this.blood(s.x, s.y, 30, true, 70, 3); if (!this.sacsAlive()) this.banner = { t: 'EGG SACS DESTROYED. HER ARMOR IS FAILING', life: 3 }; } } if (hitFlame(b, b.r)) this.hitBoss(9 * dt * this.dmgMul, true); },
  doPurge(){ const b = this.boss; this.purging = 0.001; b.dying = 0.001; Snd.boom(); Snd.roar(); G.shake = 14; this.banner = { t: 'AIRLOCK PURGE', life: 3 }; for (const e of this.en) e.purged = 1; },
  bossDie(){ const b = this.boss; b.dying = 0.001; Snd.roar(); Snd.squish(); G.shake = 15; this.blood(b.x, b.y, 160, true, 140, 16); for (const s of b.sacs) s.hp = 0; for (const e of this.en) this.killEnemy(e); this.win('THE MATRON IS DEAD'); },
  // ---------- draw ----------
  draw(){
    const AZ = this.AZ = clamp(Math.round(G.W / 300 * 2) / 2, 1, 3); const W = this.VW = Math.ceil(G.W / AZ), H = this.VH = Math.ceil(G.H / AZ);
    if (!this.vc || this.vc.width !== W || this.vc.height !== H){ [this.vc, this.vx] = mkCanvas(W, H); }
    const mainCtx = ctx; ctx = this.vx; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const p = this.p, cam = this.cam || { x: p.x, y: p.y }; const ox = Math.round(W / 2 - cam.x), oy = Math.round(H / 2 - cam.y);
    rect(0, 0, W, H, '#020205'); ctx.drawImage(this.deck, ox, oy); ctx.drawImage(this.decal, ox, oy);
    // purge effect
    if (this.purging && this.boss){ this.purging += 1 / 60; const ax = (this.bay.x + this.bay.w) * T + ox, ay = (this.bay.y + 6) * T + oy; rect(ax, ay, T, T * 6, '#000'); for (let i = 0; i < 6; i++) px(ax + rr(0, T), ay + rr(0, T * 6), PAL.w);
      const b = this.boss; b.x += 60 / 60 * (1 + this.purging * 3); b.y = lerp(b.y, (this.bay.y + 9) * T, 0.05); for (const e of this.en){ e.x += 3; } for (let i = 0; i < 6; i++) this.parts.push({ x: rr(this.bay.x * T, (this.bay.x + this.bay.w) * T), y: rr(this.bay.y * T, (this.bay.y + this.bay.h) * T), z: 0, vx: 220, vy: rr(-10, 10), c: PAL.g2, s: 1, l: 0.6, gib: 0, fire: 1 });
      if (this.p.x > this.bay.x * T) this.move(this.p, 40 / 60, 0);
      if (b.x > (this.bay.x + this.bay.w + 2) * T && !this.over){ this.en.forEach(e => e.dead = 1); this.win('PURGED INTO THE VOID'); } }
    // pools
    for (const pl of this.pools){ const a = clamp(pl.t / pl.max, 0, 1); ctx.globalAlpha = 0.5 + a * 0.4; ell(pl.x + ox, pl.y + oy, pl.r, pl.r * 0.7, 0, PAL.acid2); ell(pl.x + ox, pl.y + oy, pl.r * 0.6, pl.r * 0.4, 0, PAL.acid); if (Math.sin(G.t * 9 + pl.x) > 0.7) px(pl.x + ox + rr(-pl.r / 2, pl.r / 2), pl.y + oy, PAL.w); ctx.globalAlpha = 1; }
    // pickups
    for (const pk of this.pickups){ if (pk.taken) continue; const bob = Math.round(Math.sin(G.t * 3 + pk.x) * 1.5); const X = pk.x + ox, Y = pk.y + oy + bob; ctx.globalAlpha = 0.25 + Math.sin(G.t * 5) * 0.1; disc(X, pk.y + oy, 9, pk.k === 'med' ? PAL.grn : PAL.red); ctx.globalAlpha = 1; ctx.drawImage(Art.icon(pk.k), X - 8, Y - 6); if (dist(pk.x, pk.y, p.x, p.y) < 70) textSh(pk.k === 'med' ? 'MEDKIT' : 'SENTRY KIT', X, Y - 14, pk.k === 'med' ? PAL.grn : PAL.amb, 1, 'center'); }
    // sockets hint
    for (const s of this.sockets){ if (!s.used && this.sentries > 0 && dist(s.x, s.y, p.x, p.y) < 90){ frame(s.x + ox - 6, s.y + oy - 6, 12, 12, Math.sin(G.t * 6) > 0 ? PAL.amb : PAL.amb2); if (dist(s.x, s.y, p.x, p.y) < 16) textSh((G.touch ? 'HOLD USE' : 'HOLD E') + ': SENTRY', s.x + ox, s.y + oy - 16, PAL.amb, 1, 'center'); } }
    if (this.tut && this.tut.target && !this.tut.target.taken){ const tg = this.tut.target, X = tg.x + ox, Y = tg.y + oy, r = 9 + Math.sin(G.t * 6) * 2; ring(X, Y, r, PAL.grn); ring(X, Y, r + 3, PAL.grn2); const a = Math.atan2(tg.y - p.y, tg.x - p.x), d = dist(tg.x, tg.y, p.x, p.y); for (let k = 0; k < 4; k++){ const q = 12 + k * 7 + (G.t * 14) % 7; if (q < d - 12) disc(p.x + ox + Math.cos(a) * q, p.y + oy + Math.sin(a) * q, 1, PAL.grn); } }
    // nest
    if (this.nest){ const n = this.nest, X = n.x + ox, Y = n.y + oy; if (n.hp > 0){ const pu = Math.sin(G.t * 3) * 1.5; ell(X, Y, 14 + pu, 11 + pu, 0.3, '#140c18'); ell(X, Y, 10 + pu, 8, 0.3, PAL.pur2); for (let i = 0; i < 7; i++){ const a = i * 0.9 + 0.3; disc(X + Math.cos(a) * 8, Y + Math.sin(a) * 6, 2.5, n.hurt > 0 ? PAL.w : PAL.flesh); px(X + Math.cos(a) * 8, Y + Math.sin(a) * 6 - 1, PAL.acid); } disc(X, Y, 3 + pu * 0.5, PAL.red); }
      else { ell(X, Y, 12, 9, 0.3, '#0a0608'); } }
    // turrets
    for (const tu of this.turrets){ disc(tu.x + ox, tu.y + oy, 4, PAL.g1); pline(tu.x + ox, tu.y + oy, tu.x + ox + Math.cos(tu.ang) * 7, tu.y + oy + Math.sin(tu.ang) * 7, PAL.g3); px(tu.x + ox, tu.y + oy, tu.ammo > 0 ? PAL.red : PAL.g2); }
    // boss
    if (this.boss) this.drawBoss(ox, oy);
    // enemies
    for (const e of this.en){ const fl = (e.type === 'spitter' && e.st === 'charge') || (e.type === 'brute' && (e.st === 'wind' || e.st === 'charge')); const img = Art.alien(e.type, e.ang, Math.floor(e.anim) % 2, fl); ctx.drawImage(img, Math.round(e.x + ox - img.width / 2), Math.round(e.y + oy - img.height / 2));
      if (e.hurt > 0){ ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(img, Math.round(e.x + ox - img.width / 2), Math.round(e.y + oy - img.height / 2)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      if (e.type === 'brute' && e.st === 'stun'){ for (let i = 0; i < 3; i++){ const a = G.t * 5 + i * 2.1; px(e.x + ox + Math.cos(a) * 9, e.y + oy - 10 + Math.sin(a) * 3, PAL.gold); } }
      if (e.type === 'brute' && e.st === 'wind'){ const a = e.ang; for (let d = 10; d < 60; d += 4) px(e.x + ox + Math.cos(a) * d, e.y + oy + Math.sin(a) * d, PAL.red); } }
    // player
    if (!p.dead){ const img = Art.crew(this.who, p.ang, Math.floor(p.anim) % 2, p.w); if (!(p.inv > 0 && Math.sin(G.t * 50) > 0)) ctx.drawImage(img, Math.round(p.x + ox - 10), Math.round(p.y + oy - 10)); }
    // bullets
    for (const b of this.bul){ if (b.own === 'p'){ pline(b.x + ox, b.y + oy, b.x + ox - b.vx * 0.015, b.y + oy - b.vy * 0.015, PAL.gold); } else { disc(b.x + ox, b.y + oy, 1.5, PAL.acid); px(b.x + ox, b.y + oy, PAL.w); } }
    // particles
    for (const pt of this.parts){ const y = pt.y - (pt.z || 0); rect(pt.x + ox, y + oy, pt.s, pt.s, pt.c); }
    // lighting
    this.drawLight(ox, oy);
    // telegraph (visible through darkness)
    if (this.boss && this.boss.tele){ const t = this.boss.tele; if (Math.sin(G.t * 30) > -0.3) ring(t.x + ox, t.y + oy, 22, PAL.red); ring(t.x + ox, t.y + oy, 22 * t.t, PAL.red2); }
    if (this.boss && this.boss.phase === 3 && !this.boss.dying){ const X = this.purgeAt.x + ox, Y = this.purgeAt.y + oy; rect(X - 5, Y - 5, 10, 10, Math.sin(G.t * 8) > 0 ? PAL.amb : PAL.amb2); textSh('PURGE', X, Y - 14, PAL.amb, 1, 'center'); if (this.boss.purge > 0){ bar(X - 15, Y + 8, 30, 3, this.boss.purge / 3, PAL.amb); } }
    ctx = mainCtx; ctx.drawImage(this.vc, 0, 0, W * AZ, H * AZ);
    this.drawHud();
  },
  drawBoss(ox, oy){
    const b = this.boss, X = b.x + ox, Y = b.y + oy, t = G.t; if (b.dying && !this.purging && b.dying > 0.5) return;
    // tendrils
    for (let i = 0; i < 10; i++){ const a0 = i / 10 * 6.28 + Math.sin(t * 0.7 + i) * 0.3; let px_ = X, py_ = Y; for (let s = 0; s < 11; s++){ const a = a0 + Math.sin(t * 2 + i + s * 0.6) * 0.35; const nx = px_ + Math.cos(a) * 5, ny = py_ + Math.sin(a) * 5; pline(px_, py_, nx, ny, s < 4 ? '#140c18' : PAL.g1); px_ = nx; py_ = ny; } px(px_, py_, PAL.w2); }
    if (b.tele){ const tx = b.tele.x + ox, ty = b.tele.y + oy; const k = clamp(b.tele.t / 1.25, 0, 1); pline(X, Y, lerp(X, tx, k), lerp(Y, ty, k), PAL.g1); pline(X + 1, Y, lerp(X, tx, k) + 1, lerp(Y, ty, k), '#140c18'); }
    // sacs
    for (const s of b.sacs){ if (s.hp <= 0){ ell(s.x + ox, s.y + oy, 5, 4, 0, '#0a0608'); continue; } const pu = Math.sin(t * 4 + s.x) * 0.8; pline(X, Y, s.x + ox, s.y + oy, PAL.pur2); ell(s.x + ox, s.y + oy, s.r + pu, s.r - 1 + pu, 0.5, PAL.pur); ell(s.x + ox - 1, s.y + oy - 1, s.r - 2, s.r - 3, 0.5, '#8a5a9a'); px(s.x + ox + 1, s.y + oy, PAL.acid); pline(s.x + ox - 4, s.y + oy, s.x + ox + 3, s.y + oy + 2, PAL.red2); }
    // body: ribbed biomechanical carapace
    const br = Math.sin(t * 1.6) * 1.2; ell(X, Y, 30 + br, 24 + br, 0.15, '#050308'); ell(X, Y, 27 + br, 21 + br, 0.15, '#120a16');
    for (let i = 0; i < 16; i++){ const a = i / 16 * 6.28 + 0.15; const r1 = 8, r2x = 27 + br, r2y = 21 + br; pline(X + Math.cos(a) * r1, Y + Math.sin(a) * r1 * 0.8, X + Math.cos(a) * r2x, Y + Math.sin(a) * r2y, i % 2 ? PAL.g1 : '#2a2030'); px(X + Math.cos(a) * (r2x - 3), Y + Math.sin(a) * (r2y - 3), PAL.w2); }
    for (let k = 0; k < 3; k++) ring(X, Y, 12 + k * 5, k === 1 ? '#3a2440' : '#1e1424');
    for (let i = 0; i < 10; i++){ const a = i * 0.63 + t * 0.2; px(X + Math.cos(a) * 18, Y + Math.sin(a) * 14, Math.sin(t * 5 + i) > 0.5 ? PAL.acid : PAL.acid2); }
    // head: elongated skull with teeth, facing player
    const pa = Math.atan2(this.p.y - b.y, this.p.x - b.x); const hx = X + Math.cos(pa) * 24, hy = Y + Math.sin(pa) * 19;
    ell(hx, hy, 12, 6, pa, '#0a070c'); ell(hx + Math.cos(pa) * 2, hy + Math.sin(pa) * 2, 10, 4.5, pa, PAL.w2); ell(hx + Math.cos(pa) * 4, hy + Math.sin(pa) * 4 - 1, 6, 2.2, pa, PAL.w);
    const jaw = 3 + Math.max(0, Math.sin(t * 2.3)) * 3; for (let i = -3; i <= 3; i++){ const tx_ = hx + Math.cos(pa) * 11 + Math.cos(pa + 1.57) * i * 1.4, ty_ = hy + Math.sin(pa) * 11 + Math.sin(pa + 1.57) * i * 1.4; pline(tx_, ty_, tx_ + Math.cos(pa) * jaw, ty_ + Math.sin(pa) * jaw, i % 2 ? PAL.w : PAL.w2); } px(hx + Math.cos(pa) * (13 + jaw), hy + Math.sin(pa) * (13 + jaw), PAL.red);
    // heart
    const open = b.open > 0, armored = this.sacsAlive(); if (open){ ell(X, Y, 12, 9, 0.2, PAL.red3); disc(X, Y, 7 + Math.sin(t * 12), (b.hurt > 0 && Math.floor(t * 30) % 2) ? PAL.w : PAL.red); disc(X - 2, Y - 2, 2, PAL.flesh); for (let i = 0; i < 6; i++) pline(X, Y, X + Math.cos(i) * 11, Y + Math.sin(i) * 9, PAL.red2); }
    else { ell(X, Y, 9, 7, 0.2, armored ? PAL.g1 : PAL.red2); ell(X, Y, 7, 5, 0.2, armored ? '#2a2030' : PAL.red3); disc(X, Y, 2 + Math.sin(t * 6) * 0.6, armored ? PAL.red2 : PAL.red); }
    if (b.hurt > 0 && !open && Math.floor(t * 30) % 2){ ctx.globalAlpha = 0.18; ell(X, Y, 27, 21, 0.15, PAL.w); ctx.globalAlpha = 1; }
  },
  drawLight(ox, oy){
    const W = this.VW, H = this.VH; if (!this.lc || this.lc.width !== W || this.lc.height !== H){ [this.lc, this.lx] = mkCanvas(W, H); } const L = this.lx, p = this.p;
    L.globalCompositeOperation = 'source-over'; L.fillStyle = 'rgba(2,2,7,0.94)'; L.fillRect(0, 0, W, H); L.globalCompositeOperation = 'destination-out';
    const glow = (x, y, r, a = 1) => { const g = L.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(0.6, 'rgba(0,0,0,' + a * 0.6 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); L.fillStyle = g; L.beginPath(); L.arc(x, y, r, 0, 6.29); L.fill(); };
    const PX = p.x + ox, PY = p.y + oy;
    if (!p.dead){ glow(PX, PY, 30, 0.9); L.save(); L.beginPath(); L.moveTo(PX, PY); L.arc(PX, PY, 130, p.ang - 0.42, p.ang + 0.42); L.closePath(); L.clip(); glow(PX, PY, 130, 0.95); L.restore(); }
    else glow(PX, PY, 50, 0.6);
    for (const l of this.lamps){ const fl = l.broken ? (Math.sin(G.t * 23 + l.f * 9) > 0.2 && Math.sin(G.t * 3 + l.f) > -0.5 ? 1 : 0.1) : 0.85 + Math.sin(G.t * 2 + l.f * 6) * 0.1; glow(l.x + ox, l.y + oy, 44, 0.55 * fl); }
    if (this.flash > 0) glow(PX + Math.cos(p.ang) * 10, PY + Math.sin(p.ang) * 10, 46, 0.9);
    if (p.flaming) glow(PX + Math.cos(p.ang) * 30, PY + Math.sin(p.ang) * 30, 60, 0.95);
    for (const pl of this.pools) glow(pl.x + ox, pl.y + oy, pl.r + 8, 0.5);
    if (this.nest && this.nest.hp > 0) glow(this.nest.x + ox, this.nest.y + oy, 26 + Math.sin(G.t * 3) * 4, 0.6);
    if (this.boss && !this.boss.dying){ glow(this.boss.x + ox, this.boss.y + oy, this.boss.open > 0 ? 70 : 40, 0.7); if (this.boss.phase === 3) glow(this.purgeAt.x + ox, this.purgeAt.y + oy, 30, 0.9); }
    if (this.purging) glow(this.bayC.x + ox, this.bayC.y + oy, 140, 0.8);
    for (const tu of this.turrets) glow(tu.x + ox, tu.y + oy, 18, 0.5);
    ctx.drawImage(this.lc, 0, 0);
    // colored glows
    ctx.globalCompositeOperation = 'lighter';
    const cglow = (x, y, r, col) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    if (this.flash > 0) cglow(PX + Math.cos(p.ang) * 9, PY + Math.sin(p.ang) * 9, 22, 'rgba(255,190,80,0.35)');
    if (p.flaming) cglow(PX + Math.cos(p.ang) * 28, PY + Math.sin(p.ang) * 28, 50, 'rgba(255,120,30,0.30)');
    for (const pl of this.pools) cglow(pl.x + ox, pl.y + oy, pl.r + 6, 'rgba(180,230,60,0.18)');
    if (this.boss && this.boss.open > 0) cglow(this.boss.x + ox, this.boss.y + oy, 30, 'rgba(220,20,40,0.3)');
    ctx.globalCompositeOperation = 'source-over';
    // alarm tint + hurt vignette
    const al = (this.boss || this.alarm) ? 0.05 + Math.max(0, Math.sin(G.t * 3)) * 0.07 : Math.max(0, Math.sin(G.t * 2)) * 0.035; rect(0, 0, W, H, 'rgba(200,20,40,' + al + ')');
    if (this.hurtFlash > 0){ ctx.globalAlpha = this.hurtFlash * 1.5; rect(0, 0, W, 6, PAL.red); rect(0, H - 6, W, 6, PAL.red); rect(0, 0, 6, H, PAL.red); rect(W - 6, 0, 6, H, PAL.red); ctx.globalAlpha = 1; }
    for (let y = 0; y < H; y += 2) rect(0, y, W, 1, 'rgba(0,0,0,0.10)');
  },
  drawHud(){
    const W = G.W, H = G.H, p = this.p;
    // top: objective
    const narrow = W < 560; rect(0, 0, W, 13, 'rgba(4,4,8,0.85)'); if (!narrow) text('BIOHAZARD // ' + this.ship.name, 4, 3, PAL.red); text(this.objective, narrow ? W / 2 - 8 : W / 2, 3, PAL.amb, 1, 'center');
    button(W - 20, 1, 18, 11, 'II', () => this.pausedMenu = !this.pausedMenu, { key: 'apause', col: PAL.d2 });
    let by = 16;
    if (this.nest && this.nest.hp > 0){ text('NEST', W / 2 - 60, by, PAL.flesh); bar(W / 2 - 34, by + 1, 94, 4, this.nest.hp / this.nest.max, PAL.flesh, PAL.red3); by += 9; }
    if (this.boss && !this.boss.dying){ text('THE MATRON', W / 2, by, PAL.red, 1, 'center'); by += 8; bar(W / 2 - 80, by, 160, 5, this.boss.hp / this.boss.max, PAL.red, PAL.red3); if (this.boss.open > 0) text('HEART EXPOSED!', W / 2, by + 7, PAL.gold, 1, 'center'); else if (this.sacsAlive()) text('ARMORED: POP THE EGG SACS', W / 2, by + 7, PAL.g3, 1, 'center'); by += 16; }
    if (this.fight.kind === 'hunt'){ text('HOSTILES LEFT: ' + (this.huntN - this.spawned + this.en.length), W / 2, by, PAL.g3, 1, 'center'); by += 9; }
    // crew card
    const port = Art.portrait(this.who, p.hp < p.max * 0.3 ? 'h' : 'n'); ctx.drawImage(port, 3, 16, 24, 24); frame(2, 15, 26, 26, PAL.g1);
    text(CREW[this.who].short, 31, 17, PAL.w); bar(31, 26, 60, 4, p.hp / p.max, p.hp < p.max * 0.3 ? PAL.red : PAL.grn, PAL.red3); text(Math.max(0, Math.ceil(p.hp)) + '', 94, 25, PAL.g3);
    // weapon slots
    const slot = (x, icon, key, active, k01, col) => { rect(x, 32, 38, 30, active ? 'rgba(60,44,16,0.92)' : 'rgba(10,11,18,0.85)'); frame(x, 32, 38, 30, active ? PAL.gold : PAL.g1); ctx.globalAlpha = active ? 1 : 0.5; ctx.drawImage(Art.icon(icon), x + 3, 34, 32, 24); ctx.globalAlpha = 1; if (key) textSh(key, x + 2, 34, active ? PAL.gold : PAL.g3); rect(x + 2, 58, 34, 2, PAL.d3); rect(x + 2, 58, Math.round(34 * clamp(k01, 0, 1)), 2, col); };
    slot(31, 'rifle', G.touch ? '' : '1', p.w === 'rifle', p.reload > 0 ? 1 - p.reload / (p.reloadT || 1) : p.mag / MAG, p.reload > 0 ? PAL.g3 : PAL.gold);
    slot(72, 'flame', G.touch ? '' : '2', p.w === 'flame', 1 - p.heat / 100, p.over > 0 ? PAL.red : p.heat > 70 ? PAL.amb : PAL.grn);
    let wl; if (p.w === 'rifle') wl = p.reload > 0 ? ['RELOADING...', PAL.g3] : ['RIFLE ' + p.mag + ' / INF', PAL.gold]; else wl = p.over > 0 ? [(Math.sin(G.t * 12) > 0 ? 'OVERHEAT! COOLING' : ''), PAL.red] : ['FLAME HEAT ' + Math.round(p.heat) + '%', p.heat > 70 ? PAL.red : PAL.amb];
    textSh(wl[0], 31, 65, wl[1]); if (!G.touch) text('Q', 113, 44, PAL.g2);
    if (this.sentries > 0){ rect(3, 75, 70, 18, 'rgba(10,11,18,0.85)'); frame(3, 75, 70, 18, PAL.amb2); ctx.drawImage(Art.icon('sentry'), 5, 78); textSh('x' + this.sentries, 24, 81, PAL.amb); text('HOLD ' + (G.touch ? 'USE' : 'E'), 40, 81, PAL.g3); }
    // motion tracker
    const tx = narrow ? W - 26 : 24, ty = narrow ? 40 : H - 26, tr = narrow ? 16 : 20; disc(tx, ty, tr + 2, '#0a1208'); ring(tx, ty, tr, PAL.grn2); ring(tx, ty, tr / 2, '#16301e'); const sa = G.t * 3; pline(tx, ty, tx + Math.cos(sa) * tr, ty + Math.sin(sa) * tr, PAL.grn2);
    const rng_ = 170; for (const e of this.en){ const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d < rng_){ const k = d / rng_ * tr; const bx = tx + dx / (d || 1) * k, by2 = ty + dy / (d || 1) * k; rect(bx - 1, by2 - 1, 2, 2, this.trackPing > 0 ? PAL.grn : PAL.grn2); } }
    if (this.boss && !this.boss.dying){ const dx = this.boss.x - p.x, dy = this.boss.y - p.y, d = Math.hypot(dx, dy); if (d < rng_) rect(tx + dx / d * d / rng_ * tr - 2, ty + dy / d * d / rng_ * tr - 2, 4, 4, PAL.grn); }
    if (!narrow) text('MOTION', tx, ty + tr + 3, PAL.grn2, 1, 'center');
    const near = this.nearest(p.x, p.y, rng_, false); if (near){ text(Math.round(dist(near.x, near.y, p.x, p.y) / 12 * 1.0) + 'M', narrow ? tx - tr - 4 : tx + tr + 6, ty - 3, PAL.grn, 1, narrow ? 'right' : 'left'); }
    // radio
    if (this.radio && !this.tut){ const r = this.radio, w = narrow ? W - 180 : Math.min(W - 120, 300), x = narrow ? 124 : W / 2 - w / 2, y = narrow ? 26 : H - 40; rect(x, y, w, 34, 'rgba(6,8,8,0.9)'); frame(x, y, w, 34, PAL.grn2); ctx.drawImage(Art.portrait(r.who, r.e), x + 2, y + 2, 30, 30); text(NAMES[r.who] + ' (COMMS)', x + 36, y + 3, PAL.grn); const s = normText(r.t).slice(0, Math.floor(r.n)); wrap(s, w - 40).slice(0, 2).forEach((l, i) => text(l, x + 36, y + 12 + i * 9, PAL.w)); }
    if (this.hint){ const w = Math.min(W - 20, 330), x = W / 2 - w / 2, y = narrow ? 62 : 44; const ls = wrap(this.hint.t, w - 44); rect(x, y, w, ls.length * 9 + 14, 'rgba(40,6,12,0.92)'); frame(x, y, w, ls.length * 9 + 14, PAL.red);
      const img = this.hint.type === 'matron' ? null : Art.alien(this.hint.type, -Math.PI / 2 + Math.sin(G.t) * 0.3, Math.floor(G.t * 6) % 2, false); if (img) ctx.drawImage(img, x + 4, y + 2, 28, 28); text('NEW THREAT', x + 38, y + 3, PAL.gold); ls.forEach((l, i) => text(l, x + 38, y + 12 + i * 9, PAL.w)); }
    if (this.gear && !this.hint){ const gr = this.gear, w = Math.min(W - 20, 300), ls = wrap(gr.t, w - 46), h = Math.max(30, ls.length * 9 + 15), x = W / 2 - w / 2, y = narrow ? 62 : 44; const a = clamp(gr.life * 3, 0, 1); ctx.globalAlpha = a; rect(x, y, w, h, 'rgba(36,28,8,0.94)'); frame(x, y, w, h, PAL.gold); rect(x + 4, y + 4, 34, 22, PAL.k); frame(x + 4, y + 4, 34, 22, PAL.amb2); const ic = Art.icon(gr.icon); ctx.drawImage(ic, x + 5, y + 5, 32, 24 - 4); text(gr.title, x + 42, y + 3, PAL.gold); ls.forEach((l, i) => text(l, x + 42, y + 12 + i * 9, PAL.w)); ctx.globalAlpha = 1; }
    if (this.tut){ const t = this.tut, w = G.touch ? Math.min(W - 80, 340) : Math.min(W - 16, 340), ls = wrap(t.msg, w - 12), h = ls.length * 9 + 16, x = G.touch ? 6 : W / 2 - w / 2, y = G.touch ? H - h - 4 : H - h - 22; rect(x, y, w, h, 'rgba(6,20,12,0.92)'); frame(x, y, w, h, t.done ? PAL.gold : PAL.grn); text('TRAINING ' + Math.min(t.i + 1, 6) + '/6' + (t.done ? '  DONE!' : ''), x + 6, y + 3, t.done ? PAL.gold : PAL.grn); ls.forEach((l, i) => text(l, x + 6, y + 12 + i * 9, PAL.w));
      if (t.i < 6) button(W - 108, 15, 86, 13, 'SKIP TRAINING', () => this.skipTut(), { key: 'skiptut', col: PAL.d2 }); }
    if (this.banner){ const bs = textW(this.banner.t, 2) < W - 12 ? 2 : 1; textSh(this.banner.t, W / 2, H / 2 - 40, PAL.gold, bs, 'center'); }
    if (this.over && this.over.lost && this.over.t < 2.5){ rect(0, 0, W, H, 'rgba(0,0,0,' + clamp(1 - this.over.t / 2.5, 0, 0.8) + ')'); textSh('SIGNAL LOST', W / 2, H / 2 - 8, PAL.red, 2, 'center'); }
    // touch controls
    if (G.touch){ for (const b of this.btns()){ const dn = (b.k === 'use' && this.useHeld); const nearSock = b.k === 'use' && this.sentries > 0 && this.sockets.some(s => !s.used && dist(s.x, s.y, p.x, p.y) < 16); rect(b.x, b.y, b.w, b.h, dn ? 'rgba(240,170,60,0.5)' : nearSock && Math.sin(G.t * 8) > 0 ? 'rgba(160,90,20,0.7)' : 'rgba(30,34,50,0.6)'); frame(b.x, b.y, b.w, b.h, nearSock ? PAL.amb : PAL.g2); const ic = b.k === 'swap' ? (p.w === 'rifle' ? 'flame' : 'rifle') : b.k === 'use' ? 'sentry' : null; if (ic){ ctx.drawImage(Art.icon(ic), b.x + b.w / 2 - 8, b.y + 3); text(b.l, b.x + b.w / 2, b.y + b.h - 9, PAL.w, 1, 'center'); } else text(b.l, b.x + b.w / 2, b.y + b.h / 2 - 3, PAL.w, 1, 'center'); }
      if (this.joy){ ring(this.joy.bx, this.joy.by, 22, PAL.g2); disc(this.joy.x, this.joy.y, 6, 'rgba(200,200,200,0.4)'); } else text('MOVE', 40, H - 60, PAL.g1);
      if (this.aimStick){ ring(this.aimStick.bx, this.aimStick.by, 22, PAL.red2); disc(this.aimStick.x, this.aimStick.y, 6, 'rgba(220,60,60,0.45)'); } else text('AIM + FIRE', W * 0.7, H - 60, PAL.g1, 1, 'center'); }
    else if (this.t < 10) text('WASD MOVE  MOUSE AIM  CLICK FIRE  Q SWAP WEAPON  R RELOAD  E USE', W / 2, H - 9, PAL.g2, 1, 'center');
    if (this.pausedMenu){ rect(0, 0, W, H, 'rgba(0,0,0,0.7)'); panel(W / 2 - 70, H / 2 - 40, 140, 80, 'PAUSED'); button(W / 2 - 60, H / 2 - 22, 120, 16, 'RESUME', () => this.pausedMenu = false, { key: 'res' }); button(W / 2 - 60, H / 2 - 2, 120, 16, 'GORE: ' + G.gore.toUpperCase(), () => { G.gore = G.gore === 'full' ? 'reduced' : 'full'; try { localStorage.setItem('vh_gore', G.gore); } catch (e) {} }, { key: 'gore' }); button(W / 2 - 60, H / 2 + 18, 120, 16, G.muted ? 'SOUND: OFF' : 'SOUND: ON', () => Snd.setMute(!G.muted), { key: 'snd' }); }
  }
};
function lerpAng(a, b, t){ let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; }
