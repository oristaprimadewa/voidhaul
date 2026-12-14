'use strict';
// ===== game state & rules =====
const Game = {
  S: null, speed: 1, paused: false, pending: [], ctxShip: null, snapshot: null,
  newState(){
    return { v: 1, credits: 800, time: 0, chapter: 1, flags: { trust: 0 }, unlocked: { juno: 1, tessaly: 1, okoro: 1, calder: 1 }, visited: { juno: 1 },
      ships: [{ id: 'kestrel', name: 'KESTREL', hull: 'kestrel', mods: {}, at: 'juno', crew: ['margo', 'teo'], state: 'docked' }],
      port: {}, alive: { margo: 1, teo: 1, ada: 0, dex: 0 }, contracts: [], nextId: 1, regen: 0,
      stats: { shipsLost: 0, crewLost: 0, delivered: 0, kills: 0, fights: 0 }, seen: {}, objective: 'OPEN PORT JUNO AND TAKE THE OKORO CONTRACT.', done: false };
  },
  start(fresh){
    const sv = !fresh && loadGame();
    this.S = sv && sv.v === 1 ? sv : this.newState(); this.pending = [];
    if (!sv || fresh){ this.addStoryContract('c1'); this.fillContracts(); }
    // resume interrupted fights as fresh events
    this.S.ships.forEach(sh => { if (sh.state === 'event') this.pending.push(sh); });
    MapScene.enter(); G.scene = MapScene;
    if (!sv || fresh) Dialogue.play(STORY.intro);
  },
  isUnlocked(id){ return !!this.S.unlocked[id]; },
  unlock(id){ if (!this.S.unlocked[id]){ this.S.unlocked[id] = 1; toast('NEW ROUTE CHARTED: ' + PL[id].name, PAL.grn); Snd.ok(); this.fillContracts(); } },
  joinCrew(who){ this.S.alive[who] = 1; const sh = this.ctxShip && this.ctxShip.state !== 'lost' ? this.ctxShip : this.S.ships.find(s => s.state !== 'lost'); if (sh && !sh.crew.includes(who)) sh.crew.push(who); toast(CREW[who].name + ' JOINED THE CREW', PAL.grn); },
  addStoryContract(cid){
    if (this.S.contracts.some(c => c.sid === cid)) return;
    const base = STORY_CONTRACTS[cid]; const c = JSON.parse(JSON.stringify(base)); c.sid = cid; c.id = 'k' + (this.S.nextId++);
    if (cid === 'c2' && this.S.flags.greedy) c.reward = 1800;
    this.S.contracts.push(c);
    this.S.objective = { c1: 'TAKE THE MACHINE PARTS FROM PORT JUNO TO OKORO.', c2: 'LOAD THE SEALED CRATE AT OKORO. DELIVER IT TO MARROW.', c3: 'TAKE THE CONTAINMENT UNIT FROM MARROW TO VIGIL-9.', c4: 'LOAD THE PROPERTY AT HOLLOW. BRING IT HOME TO PORT JUNO.' }[cid];
  },
  storyStage(){ const s = this.S.seen; return s.vigil1 ? 3 : s.marrow1 ? 2 : s.okoro1 ? 1 : 0; },
  fillContracts(){
    const S = this.S; const ids = PLANETS.filter(p => this.isUnlocked(p.id) && !p.restricted && p.id !== 'hollow').map(p => p.id);
    for (const from of ids){
      let n = S.contracts.filter(c => c.from === from && !c.story && !c.taken).length;
      while (n < 2){ S.contracts.push(this.genContract(from, ids)); n++; }
    }
  },
  genContract(from, ids){
    const dests = ids.filter(i => i !== from); const to = pick(dests); const a = PL[from], b = PL[to]; const d = dist(a.x, a.y, b.x, b.y);
    const stage = this.storyStage(); const sealed = stage >= 1 && R() < 0.3;
    const kinds = { tessaly: ['ore','ore','parts'], okoro: ['parts','food','med','cryo'], calder: ['food','food','cryo'], juno: ['parts','med'], marrow: ['cryo','med'], vigil: ['med','parts'] }[from] || ['parts'];
    const shapes = ['s1','h2','v2','sq','L3','h3','T4'];
    const n = ri(2, 4); const list = []; for (let i = 0; i < n; i++) list.push([pick(shapes), pick(kinds), i === n - 1 && R() < 0.5]);
    if (sealed) list.unshift(['sq', 'sealed']);
    const main = list.find(l => l[1] !== 'sealed')[1]; const title = sealed ? pick(['SEALED SPECIMENS','"SOIL SAMPLES"','BIO-CONTAINER','UNMARKED CRATE']) : pick(CARGO_NAMES[main] || ['FREIGHT']);
    const cold = list.some(l => l[1] === 'cryo');
    let reward = Math.round((d * 0.5 + n * 60 + 120) / 10) * 10; if (sealed) reward = Math.round(reward * 1.9 / 10) * 10;
    const tier = Math.max(1, stage);
    const pool = ['crawler']; if (stage >= 1) pool.push('spitter'); if (stage >= 2) pool.push('brute');
    return { id: 'k' + (this.S.nextId++), from, to, title, client: sealed ? 'HALCYON MERIDIAN' : pick(CLIENTS.slice(0, 4)), reward, sealed, cold, crates: crates(list),
      fight: sealed ? { kind: 'nest', enemies: pool, tier, chance: 0.75 } : null };
  },
  // ---------- ships ----------
  shipSpeed(sh){ return (sh.hull === 'heron' ? 15 : 17) * (sh.mods.engine ? 1.35 : 1); },
  routeRisk(a, b){ let risk = 0; for (const h of HAZARDS){ const t = clamp(((h.x - a.x) * (b.x - a.x) + (h.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2), 0, 1); const px_ = a.x + (b.x - a.x) * t, py_ = a.y + (b.y - a.y) * t; if (dist(px_, py_, h.x, h.y) < h.r) risk += h.risk; } return risk; },
  depart(sh, to, contract, load){
    const a = PL[sh.at], b = PL[to]; const d = dist(a.x, a.y, b.x, b.y); const risk = this.routeRisk(a, b);
    sh.route = { from: sh.at, to, t: 0, dur: d / this.shipSpeed(sh), bend: (R() < 0.5 ? -1 : 1) * rr(0.08, 0.16), risk };
    sh.at = null; sh.state = 'transit'; sh.contract = contract ? contract.id : null; sh.load = load || null; sh.sealed = !!(contract && contract.sealed);
    sh.ev = null;
    if (contract){ contract.taken = sh.id;
      const f = contract.fight; let fight = null;
      if (f && (contract.story || R() < (f.chance || 1))) fight = f;
      else if (!f && R() < 0.07 + risk * 0.07 - (sh.mods.armor ? 0.05 : 0)) fight = { kind: 'hunt', enemies: risk >= 2 ? ['crawler', 'spitter'] : ['crawler'], tier: 1 };
      if (fight) sh.ev = { at: rr(0.3, 0.6), fight, done: false };
    } else if (risk >= 2 && R() < 0.4) sh.ev = { at: rr(0.3, 0.6), fight: { kind: 'hunt', enemies: ['crawler','spitter'], tier: 2 }, done: false };
    sh.infect = 0; Snd.ok(); toast(sh.name + ' DEPARTED FOR ' + b.name, PAL.amb); this.fillContracts(); saveGame();
  },
  shipPos(sh){
    if (sh.state === 'docked' || !sh.route){ const p = PL[sh.at] || PL.juno; const i = this.S.ships.filter(s => s.at === sh.at && s.state === 'docked').indexOf(sh); const a = G.t * 0.25 + i * 2.4 + (sh.id.length); const rad = p.r + 14 + i * 6; return { x: p.x + Math.cos(a) * rad, y: p.y + Math.sin(a) * rad * 0.6, ang: a + Math.PI / 2 }; }
    const r = sh.route, a = PL[r.from], b = PL[r.to]; const t = clamp(r.t, 0, 1);
    const mx = (a.x + b.x) / 2 - (b.y - a.y) * r.bend, my = (a.y + b.y) / 2 + (b.x - a.x) * r.bend;
    const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * mx + t * t * b.x, y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * my + t * t * b.y;
    const dx = 2 * (1 - t) * (mx - a.x) + 2 * t * (b.x - mx), dy = 2 * (1 - t) * (my - a.y) + 2 * t * (b.y - my);
    return { x, y, ang: Math.atan2(dy, dx), mx, my };
  },
  tick(dt){
    const S = this.S; S.time += dt;
    S.regen += dt; if (S.regen > 70){ S.regen = 0; // rotate one stale generic contract
      const stale = S.contracts.filter(c => !c.story && !c.taken); if (stale.length > 6){ const k = pick(stale); S.contracts.splice(S.contracts.indexOf(k), 1); } this.fillContracts(); }
    for (const sh of S.ships){
      if (sh.state !== 'transit') continue; const r = sh.route; r.t += dt / r.dur;
      if (sh.ev && !sh.ev.done){ sh.infect = clamp(r.t / sh.ev.at, 0, 1); if (r.t >= sh.ev.at){ sh.ev.done = true; sh.state = 'event'; this.pending.push(sh); Snd.alarm(); } }
      if (r.t >= 1) this.arrive(sh);
    }
  },
  arrive(sh){
    const S = this.S; const to = sh.route.to; sh.at = to; sh.state = 'docked'; sh.route = null; sh.infect = 0; sh.sealed = false; this.ctxShip = sh;
    const c = S.contracts.find(k => k.id === sh.contract); let queue = [];
    if (c){ let pay = c.reward; const L = sh.load || {};
      if (c.cold && L.coldOk === false){ pay = Math.round(pay * 0.7); toast('COLD CHAIN BROKEN: -30%', PAL.red); }
      pay += L.bonus || 0; if (!sh.vented){ S.credits += pay; S.stats.delivered++; Snd.coin(); toast(sh.name + ' DELIVERED ' + c.title + ' +' + credits(pay), PAL.gold); }
      else toast(sh.name + ' ARRIVED EMPTY. CONTRACT FAILED.', PAL.red);
      S.contracts.splice(S.contracts.indexOf(c), 1);
      if (c.onArrive && !sh.vented && !S.seen[c.onArrive]){ S.seen[c.onArrive] = 1; queue = queue.concat(STORY[c.onArrive]); }
    } else toast(sh.name + ' ARRIVED AT ' + PL[to].name, PAL.amb);
    sh.contract = null; sh.load = null; sh.vented = false;
    if (!S.visited[to]){ S.visited[to] = 1; if (to === 'hollow' && !S.seen.hollow1){ S.seen.hollow1 = 1; queue = queue.concat(STORY.hollow1); S.objective = 'LOAD THE PROPERTY AT HOLLOW. BRING IT HOME TO PORT JUNO.'; } }
    if (S.seen.vigil1 && !S.seen.hollow1) S.objective = 'FLY A SHIP TO HOLLOW (THROUGH THE ION STORM). UPGRADE FIRST.';
    this.fillContracts(); saveGame();
    if (queue.length) Dialogue.play(queue);
  },
  // fight flow
  openEvent(sh){ EventModal.open(sh); },
  startFight(sh){
    const f = sh.ev.fight; this.snapshot = serialState(this.S); this.ctxShip = sh; this.S.stats.fights++;
    const go = () => ActionScene.start(sh, f);
    if (f.story) Dialogue.play(STORY[f.story], go); else go();
  },
  fightWon(sh){
    const f = sh.ev.fight; sh.state = 'transit'; sh.infect = 0; G.scene = MapScene; Snd.ok();
    const bounty = f.kind === 'boss' ? 0 : f.kind === 'nest' ? 150 : 80; if (bounty){ this.S.credits += bounty; toast('SALVAGE RECOVERED +' + credits(bounty), PAL.gold); }
    saveGame(); if (f.after) Dialogue.play(STORY[f.after]);
  },
  fightLost(sh, why){ G.scene = MapScene; this.loseShip(sh, true, why); },
  loseShip(sh, crewDie, why){
    const S = this.S; sh.state = 'lost'; S.stats.shipsLost++;
    const dead = crewDie ? sh.crew.filter(w => S.alive[w]) : [];
    dead.forEach(w => { S.alive[w] = 0; S.stats.crewLost++; });
    const c = S.contracts.find(k => k.id === sh.contract); if (c){ c.taken = null; if (!c.story) S.contracts.splice(S.contracts.indexOf(c), 1); }
    S.ships = S.ships.filter(s => s !== sh);
    if (!crewDie){ const home = S.ships[0]; if (home) sh.crew.forEach(w => { if (!home.crew.includes(w)) home.crew.push(w); }); else this.orphans = sh.crew.slice(); }
    const lines = [why || (sh.name + ' WAS LOST.')]; if (dead.length) lines.push('DEAD: ' + dead.map(w => CREW[w].short).join(', '));
    if (!S.ships.length){
      ResultModal.open('SHIP LOST', lines.concat(['YOU HAVE NO SHIPS LEFT. THE COMPANY IS FINISHED.']), [
        { t: 'RETRY FIGHT', cb: () => this.retry() }, { t: 'NEW GAME', cb: () => { clearSave(); this.start(true); } } ], PAL.red);
    } else { ResultModal.open('SHIP LOST', lines.concat(['THIS LOSS IS PERMANENT.']), [{ t: 'CONTINUE', cb: () => {} }], PAL.red); saveGame(); }
  },
  retry(){ if (!this.snapshot) return; this.S = JSON.parse(this.snapshot, (k, v) => k && k[0] === '_' ? undefined : v); const sh = this.S.ships.find(s => s.state === 'event'); MapScene.enter(); G.scene = MapScene; if (sh){ this.ctxShip = sh; ActionScene.start(sh, sh.ev.fight); } },
  vent(sh){ sh.vented = true; sh.state = 'transit'; sh.sealed = false; sh.infect = 0; this.S.flags.trust--; Snd.boom(); G.shake = 6; toast('CARGO BAY VENTED. CONTRACT LOST.', PAL.red); saveGame(); },
  abandon(sh){ Snd.boom(); this.loseShip(sh, false, sh.name + ' WAS ABANDONED. THE CREW ESCAPED IN THE LIFEBOAT.'); },
  crewFor(sh){ return sh.crew.filter(w => this.S.alive[w]); },
  // economy
  build(id){ const b = PORT_BUILD.find(x => x.id === id); if (this.S.credits < b.cost || this.S.port[id]) return; this.S.credits -= b.cost; this.S.port[id] = 1; Snd.build(); toast(b.name + ' BUILT AT PORT JUNO', PAL.grn); saveGame(); },
  mod(sh, id){ const m = SHIP_MODS.find(x => x.id === id); if (this.S.credits < m.cost || sh.mods[id]) return; this.S.credits -= m.cost; sh.mods[id] = 1; sh._spr = null; Snd.build(); toast(sh.name + ': ' + m.name + ' INSTALLED', PAL.grn); saveGame(); },
  buyHeron(){ if (this.S.credits < HERON_COST || !this.S.port.bay2 || this.S.ships.length >= 2) return; this.S.credits -= HERON_COST; const crew = this.orphans && this.orphans.length ? this.orphans : ['dex']; this.orphans = null; crew.forEach(w => this.S.alive[w] = 1);
    this.S.ships.push({ id: 'heron' + this.S.nextId++, name: this.S.ships.some(s => s.name === 'HERON') ? 'MAGPIE' : 'HERON', hull: 'heron', mods: {}, at: 'juno', crew, state: 'docked' }); Snd.build(); toast('NEW SHIP PURCHASED. DEX OYELARAN SIGNED ON.', PAL.grn); saveGame(); },
  endChapter(){ this.S.done = true; saveGame(); EndScene.open(); }
};
