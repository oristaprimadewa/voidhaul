'use strict';
// ===== world data, story, economy =====
const WORLD = { w: 2600, h: 1600 };
const PLANETS = [
  { id: 'juno',    name: 'PORT JUNO',        type: 'station', x: 480,  y: 820,  r: 26, role: 'YOUR HOME PORT', desc: 'A rented docking ring, a dead man\'s debts and one tired freighter. Home.' },
  { id: 'tessaly', name: 'TESSALY',          type: 'rock',    x: 930,  y: 610,  r: 34, role: 'MINING COLONY', desc: 'Strip-mined to the mantle. The night side glows where the drills never stop.', seed: 11 },
  { id: 'okoro',   name: 'OKORO EXCHANGE',   type: 'gas',     x: 1060, y: 1060, r: 44, role: 'TRADE HUB', desc: 'A market city hanging in the rings of a gas giant. Everything is for sale, twice.', seed: 23 },
  { id: 'calder',  name: 'CALDER\'S REACH',  type: 'terran',  x: 1560, y: 900,  r: 38, role: 'FARM COLONY', desc: 'Four thousand settlers and a lot of wheat. Halcyon calls it a growth market.', seed: 37 },
  { id: 'marrow',  name: 'MARROW',           type: 'ice',     x: 1680, y: 330,  r: 30, role: 'RESEARCH STATION', desc: 'An ice moon with a lab under the crust. 112 staff on record.', seed: 41, locked: true },
  { id: 'vigil',   name: 'VIGIL-9',          type: 'moon',    x: 2120, y: 1290, r: 28, role: 'QUARANTINE MOON', desc: 'Where the sector sends things it would rather forget. Fully automated.', seed: 53, locked: true },
  { id: 'hollow',  name: 'HOLLOW',           type: 'flesh',   x: 2250, y: 560,  r: 42, role: 'COLONY (SILENT)', desc: 'Listed as an agricultural colony. Has not answered a hail in 41 days.', seed: 67, locked: true },
  { id: 'spire',   name: 'MERIDIAN SPIRE',   type: 'corp',    x: 2040, y: 860,  r: 36, role: 'HALCYON MERIDIAN HQ', desc: 'Better Worlds, Delivered. Restricted airspace.', seed: 79, locked: true, restricted: true }
];
const PL = {}; PLANETS.forEach(p => PL[p.id] = p);
const HAZARDS = [
  { type: 'rocks', x: 1600, y: 1250, r: 230, name: 'BRECCIA BELT', risk: 1 },
  { type: 'storm', x: 2050, y: 380, r: 260, name: 'ION STORM', risk: 2 },
  { type: 'rocks', x: 700, y: 400, r: 160, name: 'TAILINGS FIELD', risk: 1 }
];

const CREW = {
  margo: { name: 'MARGO VASK', role: 'PILOT / SECURITY', hp: 120, short: 'MARGO' },
  teo:   { name: 'TEO ABARA',  role: 'ENGINEER', hp: 90, short: 'TEO' },
  ada:   { name: 'DR. ADA RAHIM', role: 'MEDIC', hp: 100, short: 'ADA' },
  dex:   { name: 'DEX OYELARAN', role: 'HIRED GUN', hp: 110, short: 'DEX' }
};
const NAMES = { margo: 'MARGO', teo: 'TEO', ada: 'DR. ADA', rhee: 'LIAISON RHEE', dex: 'DEX', ship: 'SHIP', thing: '???' };
const VOICE = { margo: 300, teo: 560, ada: 470, rhee: 380, dex: 240, ship: 900, thing: 90 };

const PORT_BUILD = [
  { id: 'workshop', name: 'WORKSHOP', cost: 900, desc: 'Rifle damage +30%, flamethrower heats up slower.' },
  { id: 'scanner', name: 'SCANNER TOWER', cost: 700, desc: 'Reads bio-signals in sealed cargo. Shows infection on the map.' },
  { id: 'med', name: 'MED BAY', cost: 600, desc: 'Crew fight with +30 HP.' },
  { id: 'bay2', name: 'DOCKING BAY II', cost: 1200, desc: 'Room for a second ship. Buy one at the hangar.' },
  { id: 'armory', name: 'ARMORY', cost: 1000, desc: '+1 sentry turret and 2x faster rifle reload in every fight.' }
];
const SHIP_MODS = [
  { id: 'hold', name: 'EXTENDED HOLD', cost: 500, max: 1, desc: 'Bigger cargo grid. Bigger cargo bay.' },
  { id: 'armor', name: 'ARMOR PLATING', cost: 600, max: 1, desc: '+25 HP in fights. Fewer stowaways.' },
  { id: 'sentry', name: 'SENTRY SOCKETS', cost: 700, max: 1, desc: '+2 deployable sentry turrets aboard.' },
  { id: 'engine', name: 'BURN ENGINES', cost: 500, max: 1, desc: 'Travel 35% faster.' }
];
const HERON_COST = 1800;

// crate shapes
const SHAPES = { s1: [[0,0]], h2: [[0,0],[1,0]], v2: [[0,0],[0,1]], sq: [[0,0],[1,0],[0,1],[1,1]], L3: [[0,0],[0,1],[1,1]], h3: [[0,0],[1,0],[2,0]], T4: [[0,0],[1,0],[2,0],[1,1]], big: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]] };
function crates(list){ return list.map(([shape, kind, opt]) => ({ shape, kind, opt: !!opt })); }

// ---------- story dialogue ----------
// node: {w:who, e:expr, t:text, need:'margo' | '!margo'} | {choice:[{t, fx:fn, then:[nodes]}]} | {fx:fn}
const STORY = {
  intro: [
    { w: 'ship', t: 'PORT JUNO, DOCKING RING 1. OWNERSHIP TRANSFER COMPLETE. WELCOME, CAPTAIN.' },
    { w: 'margo', t: 'So you\'re the new owner. You bought a rust bucket and a dead man\'s debts. Congratulations, Captain.' },
    { w: 'teo', t: 'Hi! Teo, engineer. The Kestrel flies, mostly. Don\'t open the left vent. Something lives in there. Probably rats.' },
    { w: 'margo', e: 'a', t: 'Rats don\'t scream, Teo.' },
    { w: 'ship', t: 'INCOMING TRANSMISSION: HALCYON MERIDIAN CORPORATION.' },
    { w: 'rhee', t: 'Captain! Liaison Rhee, Halcyon Meridian. Better Worlds, Delivered. We\'d love to put your little company to work.' },
    { w: 'rhee', t: 'Let\'s start simple: machine parts to Okoro Exchange. Clean cargo, fair pay. Think of it as a handshake.' },
    { choice: [
      { t: 'Happy to help.', fx: () => Game.S.flags.trust++, then: [{ w: 'rhee', t: 'Wonderful. I can already tell we\'ll get along.' }] },
      { t: 'What\'s the catch?', fx: () => Game.S.flags.trust--, then: [{ w: 'rhee', t: 'No catch, Captain. Halcyon simply rewards people who don\'t ask what\'s in the box.' }, { w: 'margo', e: 'a', t: '...Did he just say that out loud?' }] }
    ] },
    { w: 'ship', t: 'TIP: DRAG TO LOOK AROUND THE SECTOR. TAP PORT JUNO TO SEE CONTRACTS.' }
  ],
  okoro1: [
    { w: 'teo', t: 'Okoro Exchange! Best noodles in the sector. Also the worst noodles. Same stall.' },
    { w: 'rhee', t: 'Handshake complete, Captain. Now a real job: agricultural samples to Marrow Research. One sealed crate. 1,400 credits.' },
    { w: 'margo', e: 'a', t: 'Sealed by who?' },
    { w: 'rhee', t: 'By people who are paid more than you, Margo. Keep it cold, keep it upright, and do not open it.' },
    { choice: [
      { t: 'We\'ll take it.', fx: () => Game.S.flags.trust++, then: [{ w: 'rhee', t: 'Splendid. The crate is waiting at the Okoro docks.' }] },
      { t: 'Double the pay or no deal.', fx: () => { Game.S.flags.trust--; Game.S.flags.greedy = 1; }, then: [{ w: 'rhee', e: 'a', t: 'Fine. Greed I understand. 1,800, and not a credit more.' }] }
    ] },
    { fx: () => { Game.unlock('marrow'); Game.addStoryContract('c2'); } },
    { w: 'ship', t: 'NEW ROUTE: MARROW. THE SEALED CRATE IS WAITING AT OKORO EXCHANGE.' }
  ],
  fight_c2: [
    { w: 'ship', e: 'a', t: 'BIOHAZARD. CARGO BAY. CONTAINMENT BREACH.' },
    { w: 'teo', e: 's', need: 'teo', t: 'Captain, the crate... it\'s open from the INSIDE. There\'s something on the walls. It\'s growing.' },
    { w: 'margo', e: 'a', need: 'margo', t: 'I\'m going down. Give me the rifle and the burner.' }
  ],
  after_c2: [
    { w: 'margo', e: 'h', need: 'margo', t: 'It\'s dead. They\'re all dead. Whatever "agricultural" means at Halcyon, it isn\'t farming.' },
    { w: 'teo', e: 's', need: 'teo', t: 'There were eggs, Captain. Under the crate. Hundreds of little... I burned them. I think I burned them all.' }
  ],
  marrow1: [
    { w: 'ship', t: 'MARROW RESEARCH STATION. 4 OF 112 PERSONNEL RESPONDING.' },
    { w: 'ada', e: 's', t: 'Don\'t open that crate! ...Oh. You already did. And you\'re alive. Huh.' },
    { w: 'ada', t: 'Doctor Ada Rahim. We didn\'t order samples, Captain. We ordered them GONE. Halcyon keeps sending them back.' },
    { w: 'ada', e: 's', t: 'I\'m the last medic on this rock. Take me with you. I can patch your crew, and I know what these things are.' },
    { choice: [
      { t: 'Welcome aboard, Doc.', then: [{ w: 'ada', t: 'Thank you. I\'ll pay my fare in sutures.' }] },
      { t: 'We can\'t afford passengers.', then: [{ w: 'margo', e: 'a', need: 'margo', t: 'Captain. She\'s the only person who has seen these things up close and lived.' }, { w: 'ada', t: 'I\'m not a passenger. I\'m your insurance.' }] }
    ] },
    { fx: () => Game.joinCrew('ada') },
    { w: 'rhee', t: 'Ah, Doctor Rahim. Still alive. How... resilient. Captain, payment sent. Next: a containment unit from Marrow to Vigil-9. Rush job. 2,200.' },
    { w: 'ship', t: 'TIP: SPEND CREDITS AT PORT JUNO. BUILD A WORKSHOP AND SCANNER TOWER. EXTRA CONTRACTS ARE OPEN ACROSS THE SECTOR.' },
    { fx: () => { Game.unlock('vigil'); Game.addStoryContract('c3'); } }
  ],
  fight_c3: [
    { w: 'ada', e: 's', need: 'ada', t: 'Captain, the containment unit is reading two heartbeats. One of them is very big.' },
    { w: 'margo', e: 'a', need: 'margo', t: 'Something\'s breaking the bulkheads. Heavy. Plated.' }
  ],
  after_c3: [
    { w: 'ada', need: 'ada', t: 'That one was grown, Captain. Look at the bone plating. Look at the welds. Someone engineered it.' }
  ],
  vigil1: [
    { w: 'ship', t: 'VIGIL-9 QUARANTINE AUTHORITY. AUTOMATED. ALL STAFF DECEASED. HAVE A SAFE DAY.' },
    { w: 'teo', e: 's', need: 'teo', t: 'That\'s the most cheerful thing I\'ve ever heard, and I hate it.' },
    { w: 'ship', t: 'LOG FRAGMENT RECOVERED: "HOLLOW SHIPMENTS RE-ROUTED. H.M. AUTHORIZES INCUBATION IN TRANSIT. COURIERS EXPENDABLE."' },
    { w: 'margo', e: 'a', need: 'margo', t: 'Incubation in transit. That\'s us. We\'re the incubator.' },
    { w: 'ada', e: 'a', need: '!margo', t: 'Incubation in transit. We\'re not couriers. We\'re the incubator.' },
    { w: 'rhee', t: 'Captain! Wonderful news. Our Hollow colony has... gone quiet. Our property there needs retrieving. 5,000 credits, and your debts forgiven.' },
    { choice: [
      { t: 'Fine. Last job.', then: [{ w: 'rhee', t: 'Last jobs are my favorite kind.' }] },
      { t: 'You knew what was in those crates.', fx: () => Game.S.flags.trust--, then: [{ w: 'rhee', t: 'Knowing is above my pay grade, Captain. Retrieving is below yours. 5,000.' }] }
    ] },
    { fx: () => Game.unlock('hollow') },
    { w: 'ship', t: 'OBJECTIVE: FLY A SHIP TO HOLLOW AND RETRIEVE THE PROPERTY. THE ION STORM IS DANGEROUS. PREPARE FIRST.' }
  ],
  hollow1: [
    { w: 'ship', t: 'HOLLOW COLONY. ATMOSPHERE: ORGANIC. LIFE SIGNS: ONE.' },
    { w: 'ada', e: 's', need: 'ada', t: 'One life sign for a whole colony. Captain, that isn\'t a survivor.' },
    { w: 'margo', e: 's', need: 'margo', t: 'The walls are breathing. They grew a nest the size of a city, and they want it delivered.' },
    { w: 'teo', e: 'h', need: 'teo', t: 'The property is already in our hold. I didn\'t load it. I swear I didn\'t load it.' },
    { fx: () => Game.addStoryContract('c4') }
  ],
  fight_c4: [
    { w: 'ship', e: 'a', t: 'WARNING. CARGO MASS INCREASING. 400%. 900%. 2,300%.' },
    { w: 'thing', t: '*wet, rhythmic clicking*' },
    { w: 'margo', e: 'a', need: 'margo', t: 'It\'s hatching. All of it. We kill it here, or it gets to Juno.' },
    { w: 'teo', e: 's', need: 'teo', t: 'The bay has a purge console! If she gets weak enough, I can blow her out the airlock!' }
  ],
  after_c4: [
    { w: 'teo', e: 's', need: 'teo', t: 'She\'s out. She\'s OUT. The airlock took her. Captain, the hold is empty and we\'re alive.' },
    { w: 'margo', need: 'margo', t: 'Don\'t celebrate. Somebody is going to ask why the package never arrived.' }
  ],
  finale: [
    { w: 'rhee', e: 'a', t: 'Captain. My property did not arrive.' },
    { w: 'rhee', t: 'Do you understand what you vented? Eleven years of research. A product line. Better Worlds, Delivered. One colony at a time.' },
    { w: 'ada', e: 'a', need: 'ada', t: 'You were seeding colonies. Hollow. Marrow. And Calder is next on the routes, isn\'t it?' },
    { w: 'rhee', t: 'Calder has four thousand customers waiting for a better world. Here is my offer: you keep hauling, we keep paying, and nobody hears about Vigil-9.' },
    { choice: [
      { t: 'Send the coordinates.', fx: () => Game.S.flags.ending = 'loyal', then: [{ w: 'rhee', t: 'A sensible captain. Welcome to the family.' }, { w: 'margo', e: 'a', need: 'margo', t: 'I\'ll get my things.' }] },
      { t: 'Open every channel. Broadcast the Vigil logs.', fx: () => Game.S.flags.ending = 'expose', then: [{ w: 'margo', need: 'margo', t: 'With pleasure, Captain.' }, { w: 'teo', need: '!margo', t: 'Broadcasting on every frequency. Hi, sector!' }, { w: 'rhee', e: 'a', t: 'That was a very expensive sentence, Captain.' }] }
    ] },
    { fx: () => Game.endChapter() }
  ]
};

const ENDINGS = {
  loyal: { title: 'THE LOYAL COURIER', text: 'You haul for Halcyon now. The pay is very good. You learn to stop listening to the cargo. Calder\'s Reach goes quiet six weeks later.' },
  expose: { title: 'THE WHISTLEBLOWER', text: 'Every station in the sector heard the Vigil logs. By morning Halcyon Meridian had put a price on your ship. Calder is evacuating. You\'d better run.' }
};

// story contracts
const STORY_CONTRACTS = {
  c1: { id: 'c1', story: true, from: 'juno', to: 'okoro', title: 'MACHINE PARTS', client: 'HALCYON MERIDIAN', reward: 600, crates: crates([['h2','parts'],['sq','parts'],['s1','parts'],['L3','ore',1]]), onArrive: 'okoro1' },
  c2: { id: 'c2', story: true, from: 'okoro', to: 'marrow', title: 'AGRICULTURAL SAMPLES', client: 'HALCYON MERIDIAN', reward: 1400, sealed: true, cold: true, crates: crates([['sq','sealed'],['v2','cryo'],['s1','med',1]]), fight: { kind: 'nest', enemies: ['crawler','spitter'], story: 'fight_c2', after: 'after_c2', tier: 1 }, onArrive: 'marrow1' },
  c3: { id: 'c3', story: true, from: 'marrow', to: 'vigil', title: 'CONTAINMENT UNIT', client: 'HALCYON MERIDIAN', reward: 2200, sealed: true, crates: crates([['T4','sealed'],['h2','parts'],['s1','med',1],['h2','cryo',1]]), fight: { kind: 'nest', enemies: ['crawler','spitter','brute'], story: 'fight_c3', after: 'after_c3', tier: 2 }, onArrive: 'vigil1' },
  c4: { id: 'c4', story: true, from: 'hollow', to: 'juno', title: 'PROPERTY RETRIEVAL', client: 'HALCYON MERIDIAN', reward: 5000, sealed: true, crates: crates([['big','prop']]), fight: { kind: 'boss', enemies: ['crawler','spitter','brute'], story: 'fight_c4', after: 'after_c4', tier: 3 }, onArrive: 'finale' }
};

const CARGO_NAMES = { ore: ['RAW ORE','ORE SLURRY','RARE EARTHS'], parts: ['MACHINE PARTS','DRILL HEADS','REACTOR SPARES'], med: ['MEDICAL SUPPLIES','VACCINES','FIELD SURGERY KITS'], cryo: ['CRYO CELLS','FROZEN EMBRYOS','COLD-CHAIN FOOD'], food: ['GRAIN','PROTEIN BRICKS','SEED STOCK'] };
const CLIENTS = ['OKORO TRADERS GUILD', 'TESSALY MINERS UNION', 'CALDER CO-OP', 'INDEPENDENT', 'HALCYON MERIDIAN'];
