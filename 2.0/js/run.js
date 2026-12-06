/* =========================================================
   一局：属性汇总、开局、夜循环、无尽难度、刷怪、帮手、教程
   ========================================================= */
"use strict";

let ST = null;
const MULT_KEYS = ['atkSpeed','dmg','meleeRange','move','silver','allyDmg','enemyHpMul','cooldown','itemPower','dodgeCd'];
const ADD_KEYS  = ['crit','pierce','extraShot','explode','lifesteal','hpPerKill','regen','hpAdd','dr','luck','allyCount','thorns'];

function blankMods(){
  return {
    atkSpeed:1, dmg:1, meleeRange:1, move:1, silver:1, allyDmg:1,
    enemyHpMul:1, cooldown:1, itemPower:1, dodgeCd:1, burn:0,
    crit:0.05, pierce:0, extraShot:0, explode:0, lifesteal:0,
    hpPerKill:0, regen:0, hpAdd:0, dr:0, luck:0, allyCount:0, thorns:0,
    trail:false, taunt:false, shieldNight:0, reviveBonus:0, burn:0
  };
}
function applyMods(st, mods){
  if(!mods) return;
  for(const k in mods){
    const v = mods[k];
    if(v == null) continue;
    if(k === 'trail' || k === 'taunt'){ if(v) st[k] = true; continue; }
    if(k === 'shieldNight'){ st.shieldNight += v; continue; }
    if(k === 'reviveBonus'){ st.reviveBonus += v; continue; }
    if(k === 'burn'){ st.burn += v; continue; }
    if(MULT_KEYS.indexOf(k) >= 0) st[k] *= (1 + v);
    else if(ADD_KEYS.indexOf(k) >= 0) st[k] += v;
  }
}

/* ---------------- 卡牌 → 属性 ---------------- */
function computeStats(){
  const st = blankMods();
  const add = function(mods){ applyMods(st, mods); };

  // 局内构筑卡
  if(G && G.cards){
    for(const id in G.cards){
      const c = CARD_MAP[id];
      if(!c) continue;
      const n = G.cards[id] || 0;
      for(let i=0;i<n;i++) add(c.mods);
    }
  }
  // 遗物
  if(G && G.relics){
    G.relics.forEach(function(id){ const r = RELIC_MAP[id]; if(r) add(r.mods); });
  }
  // 诅咒
  if(G && G.curses){
    G.curses.forEach(function(id){ const c = CURSE_MAP[id]; if(c) add(c.mods); });
  }
  // 即时强化
  if(G && G.boosts){
    for(const id in G.boosts){
      const b = BOOST_MAP[id];
      if(!b) continue;
      for(let i=0;i<(G.boosts[id]||0);i++) add(b.mods);
    }
  }
  // 永久天赋
  const tal = SAVE.data.talents || {};
  st.dmg *= 1 + 0.05 * (tal.power || 0);
  st.move *= 1 + 0.04 * (tal.agility || 0);
  st.hpAdd += 8 * (tal.life || 0);
  st.crit += 0.03 * (tal.eye || 0);
  st.silver *= 1 + 0.08 * (tal.wealth || 0);
  st.luck += (tal.luck || 0);
  // 行装
  const gear = SAVE.data.gear || {};
  st.hpAdd += 20 * (gear.hp || 0);
  st.dr += 0.05 * (gear.armor || 0);
  // 下限/上限
  st.dr = clamp(st.dr, -0.2, 0.70);
  st.crit = clamp(st.crit, 0, 1);
  st.cooldown = clamp(st.cooldown, 0.45, 1.6);
  st.atkSpeed = clamp(st.atkSpeed, 0.45, 3.2);
  st.move = clamp(st.move, 0.55, 2.2);
  return st;
}

function baseMaxHp(){
  return 100 + 20 * ((SAVE.data.gear && SAVE.data.gear.hp) || 0);
}
function recomputeStats(){
  if(!G) return;
  const before = G.maxHp;
  ST = computeStats();
  G.maxHp = baseMaxHp() + ST.hpAdd;
  if(G.maxHp > before) G.hp = Math.min(G.maxHp, G.hp + (G.maxHp - before));
  G.hp = Math.min(G.hp, G.maxHp);
  G.speed = 300;
  const wantBag = ITEM_SLOTS + 2 * ((SAVE.data.gear && SAVE.data.gear.bag) || 0);
  if(G.items.length !== wantBag){
    while(G.items.length < wantBag) G.items.push(null);
    if(G.items.length > wantBag){
      G.items.length = wantBag;
      G.itemSel = clamp(G.itemSel, 0, wantBag - 1);
    }
  }
}

/* ---------------- 开局 ---------------- */
function startRun(mode){
  audioInit();
  if(typeof setFreeView === 'function') setFreeView(false);
  mode = (mode === 'story') ? 'story' : 'endless';
  const gear = SAVE.data.gear || {};
  const savedSkills = SAVE.data.skills || {};
  const ownedW = (SAVE.weapons().length ? SAVE.weapons() : ['knife']).filter(function(k){ return WEAPONS[k]; });
  const wlist = ownedW.slice(0, 6);
  let wi = wlist.indexOf(SAVE.weapon());
  if(wi < 0) wi = 0;

  const cards = {};
  const sc = SAVE.cardCounts();
  for(const id in sc){ if(sc[id] > 0) cards[id] = sc[id]; }

  G = {
    mode: mode,
    night: 1,
    totalNights: (mode === 'story') ? STORY.nights : Infinity,
    cards: cards,
    story: { obey:0, defy:0 },
    hitstop: 0,
    hurtT: 0,
    clearT: 0,
    cleared: false,
    skipChestWarn: false,
    items: new Array(ITEM_SLOTS + 2 * (gear.bag || 0)).fill(null),
    itemSel: 0,
    flash: 0,
    squash: 1,
    ghosts: [],
    marketUsed: false,
    bonus: { dmg:1, dr:0, maxHp:0 },
    weapons: wlist,
    wIndex: wi,
    weapon: wlist[wi],
    maxHp: 100,
    hp: 100,
    x: WORLD_W * 0.5,
    y: GROUND,
    vx: 0, vy: 0,
    r: 14, h: 54,
    facing: 1,
    speed: 300,
    onGround: true,
    jumpsLeft: 1,
    jumpBuf: 0,
    coyote: 0,
    airDash: false,
    aim: { x:1, y:0 },
    atkCd: 0,
    swing: null,
    blockT: 0,
    dodgeCd: 0,
    iframe: 0,
    dashT: 0,
    dashDir: 1,
    cam: { x: WORLD_W * 0.5, y: 0 },
    enemies: [], bullets: [], ebullets: [], allies: [], helpers: [],
    pickups: [], parts: [], texts: [], spikes: [],
    silver: 80 * (gear.silver || 0),
    kills: 0, damageTaken: 0,
    usedRevive: false,
    reviveLeft: (gear.revive || 0) > 0 ? 1 : 0,
    time: 0,
    skills: [null, null, null],
    tut: null,
    chests: [],
    openAll: false,
    openAllQueue: null,
    dummy: null,
    tutChest: null,
    boss: null,
    won: false,
    over: false,
    banner: null,
    bannerT: 0,
    shakeT: 0,
    shakeMag: 0,
    streak: 0,
    streakT: 0,
    nextMarket: randi(3, 4),
    marketCount: 0,
    rainT: 0,
    /* 2.0 新增 */
    relics: [],
    curses: [],
    boosts: {},
    helperCounts: {},
    taken: { cards:{}, relics:{}, curses:{}, boosts:{}, helpers:{} },
    budget: 0, spawned: 0, spawnT: 0, activeCap: 12,
    bossBag: [], bossIndex: 0,
    nightMod: null,
    timeScale: 1,
    slowmo: 0,
    qte: null, qtePower: 1,
    shieldHp: 0, shieldT: 0,
    eliteChance: 0,
    threat: 1,
    lastReward: null,
    skillsUnlocked: SAVE.skills()
  };

  // 技能装配（最多 3 个槽；铺子里可指定优先装配）
  const unlocked = SAVE.skills().filter(function(id){ return SKILLS[id]; });
  const picked = (SAVE.skillSlots() || []).filter(function(id){ return unlocked.indexOf(id) >= 0; });
  const order = picked.concat(SKILL_IDS.filter(function(id){ return unlocked.indexOf(id) >= 0 && picked.indexOf(id) < 0; }));
  order.slice(0, 3).forEach(function(id, i){
    G.skills[i] = { id:id, lvl: Math.max(1, SAVE.skillLevel(id) || 1), cd:0, failCd:0 };
  });

  // 起始物品
  G.items[0] = { id:'bomb', n: 1 + 2 * (gear.ammo || 0) };
  if((gear.ammo || 0) > 0 && G.items[1] == null) G.items[1] = { id:'med', n: 1 };

  recomputeStats();
  G.maxHp = baseMaxHp() + ST.hpAdd;
  G.hp = G.maxHp;
  if(ST.reviveBonus) G.reviveLeft = Math.max(G.reviveLeft, ST.reviveBonus);

  // BOSS 袋
  const ids = BOSSES.filter(function(b){ return b.id !== 'wuchang'; }).map(function(b){ return b.id; });
  G.bossBag = shuffle(ids);
  G.bossBag.push('wuchang');

  G.activeCap = (pmode === 'mobile') ? 10 : 12;

  state = 'game';
  paused = false;
  showScreen(null);
  setHud(true);
  setTouch(pmode === 'mobile');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('game');
  fadeInGame();

  const needTut = !SAVE.tutorialDone();
  if(needTut){
    G.x = WORLD_W * 0.42;
    G.cam.x = G.x - W*0.42;
    G.tut = { step:0, dodged:false, target:{ x: G.x + 300, y: GROUND } };
    G.dummy = { x: G.x + 520, y: GROUND, h:58, r:16, hp:1, flash:0 };
    G.tutChest = { x: G.x + 760, y: GROUND, r:20 };
    startTutorial();
  } else {
    if(mode === 'story') storyBeat();
    else beginNight();
  }
}

function shuffle(a){
  const arr = a.slice();
  for(let i=arr.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

/* ---------------- 帮手 ---------------- */
function helperTotal(){
  let n = 0;
  for(const k in G.helperCounts) n += G.helperCounts[k] || 0;
  return n + (ST ? Math.max(0, Math.round(ST.allyCount)) : 0);
}
function makeHelper(type, x, life){
  const def = HELPERS[type] || HELPERS.brawler;
  return {
    id: type, type: type, name: def.name, role: def.role,
    x: x, y: GROUND, r: 12, h: 46,
    hp: def.hp || 40, maxHp: def.hp || 40,
    life: life == null ? 999 : life,
    atkCd: rand(0.1, 0.5), flash: 0, facing: 1,
    dmg: def.dmg || 8, cd: def.cd || 0.8, heal: def.heal || 0,
    swing: null, dead: false
  };
}
function topUpHelpers(){
  if(!G) return;
  const target = Math.min(6, helperTotal());
  // 先复活已有
  G.helpers.forEach(function(h){
    h.dead = false; h.hp = h.maxHp;
    h.x = clamp(G.x + rand(-70, 70), AR.x+20, AR.r-20);
    h.y = GROUND; h.life = 999;
  });
  // 补齐
  let guard = 0;
  while(G.helpers.length < target && guard++ < 12){
    let type = 'brawler';
    for(const k in G.helperCounts){ if(G.helperCounts[k] > 0){ type = k; break; } }
    G.helpers.push(makeHelper(type, G.x + rand(-60, 60), 999));
  }
  if(G.helpers.length > 6) G.helpers.length = 6;
}
function addHelper(type){
  if(!G) return false;
  const def = HELPERS[type];
  if(!def) return false;
  if(helperTotal() >= 6) return false;
  const cur = G.helperCounts[type] || 0;
  if(cur >= (def.max || 3)) return false;
  G.helperCounts[type] = cur + 1;
  G.taken.helpers[type] = (G.taken.helpers[type] || 0) + 1;
  recomputeStats();
  topUpHelpers();
  return true;
}

/* ---------------- 夜循环 ---------------- */
function nightModForNight(n){
  if(!G || G.mode === 'story' || n < 7) return null;
  if(Math.random() > 0.35) return null;
  return pick(NIGHT_MODS);
}
function beginNight(){
  if(!G) return;
  G.chests.length = 0;
  G.skipChestWarn = false;
  G.openAll = false;
  G.openAllQueue = null;
  G.swing = null;
  G.spikes.length = 0;
  G.ebullets.length = 0;
  G.bullets.length = 0;
  G.enemies.length = 0;
  G.pickups.length = 0;
  G.parts.length = 0;
  G.texts.length = 0;
  G.ghosts.length = 0;
  G.dummy = null;
  G.tutChest = null;
  G.boss = null;

  G.x = WORLD_W - 200;
  G.y = GROUND;
  G.vx = 0; G.vy = 0;
  G.onGround = true; G.facing = 1;
  G.atkCd = 0; G.dodgeCd = 0; G.iframe = 0.6;
  G.dashT = 0; G.blockT = 0;
  G.cam.x = G.x;
  G.cleared = false;
  G.clearT = 0;
  G.marketUsed = false;
  G.nightMod = nightModForNight(G.night);
  G.shieldHp = 0; G.shieldT = 0;
  G.timeScale = 1;

  const isBoss = (G.mode === 'story') ? (G.night === G.totalNights) : (G.night % 4 === 0);
  if(isBoss){
    G.banner = '今夜风紧，堂口有人。';
    G.bannerT = 2.6;
    SFX.boss();
  } else {
    G.banner = '第 ' + G.night + ' 夜';
    G.bannerT = 1.3;
    SFX.pick();
  }

  // 难度预算
  const n = G.night;
  if(G.mode === 'story'){
    G.budget = Math.min(30, 6 + Math.round(n * 2.1));
    G.eliteChance = n >= 4 ? 0.12 : 0;
  } else {
    G.budget = Math.min(48, 4 + Math.round(n * 1.6) + Math.round(Math.max(0, n - 8) * 0.8));
    G.eliteChance = n >= 6 ? clamp(0.10 + 0.012 * (n - 6), 0, 0.40) : 0;
    if(G.nightMod && G.nightMod.id === 'crowd') G.budget = Math.min(56, Math.round(G.budget * 1.2));
  }
  if(isBoss) G.budget = 0;
  G.threat = 1 + Math.floor(G.budget / 8);
  G.spawned = 0;
  G.spawnT = 0;
  G.spawnInterval = Math.max(0.6, 1.6 - 0.04 * n);

  if(isBoss){
    const boss = spawnBoss();
    // BOSS 夜带少量小怪
    const adds = Math.min(6, 2 + Math.floor(n / 6));
    for(let i=0;i<adds;i++) spawnEnemy(G.night > 8 ? pick(['melee','gunner','dog','assassin']) : pick(['melee','dog']));
  } else {
    const first = Math.min(G.activeCap, 6 + Math.floor(n / 3));
    for(let i=0;i<first;i++) spawnEnemy(pickEnemyType());
    G.spawned = first;
  }
  topUpHelpers();
  if(ST && ST.shieldNight > 0){ G.shieldHp = 25 * ST.shieldNight; G.shieldT = 999; }
  if(typeof updateHud === 'function') updateHud();
}

function pickEnemyType(){
  const n = G ? G.night : 1;
  const unlocked = [];
  for(const k in ENEMY_TYPES){
    const d = ENEMY_TYPES[k];
    if(!d || (d.unlock || 1) > n) continue;
    unlocked.push(k);
  }
  if(!unlocked.length) return 'melee';
  // 枪火夜况：枪手权重更高
  if(G && G.nightMod && G.nightMod.id === 'gunfire' && unlocked.indexOf('gunner') >= 0 && Math.random() < 0.45) return 'gunner';
  // 靠后解锁的类型权重略低，但不至于见不到
  const weighted = [];
  unlocked.forEach(function(k){
    const w = 1 + Math.max(0, 3 - Math.abs(n - (ENEMY_TYPES[k].unlock || 1)) * 0.4);
    for(let i=0;i<Math.max(1, Math.round(w));i++) weighted.push(k);
  });
  return pick(weighted);
}

function edgeSpawn(){
  const half = (window.innerWidth/window.innerHeight > 1.4) ? 760 : 620;
  const left = G.x - half - rand(20, 140);
  const right = G.x + half + rand(20, 140);
  const x = (Math.random() < 0.5) ? left : right;
  return { x: clamp(x, AR.x+20, AR.r-20), y: GROUND };
}

function spawnEnemy(type, x){
  if(!G) return null;
  const def = ENEMY_TYPES[type] || ENEMY_TYPES.melee;
  const p = (x == null) ? edgeSpawn() : { x: clamp(x, AR.x+30, AR.r-30), y: GROUND };
  const n = G.night;
  const endless = G.mode !== 'story';
  const hpMul = endless ? (1 + 0.16 * (n - 1)) : (1 + 0.11 * (n - 1));
  const dmgMul = endless ? (1 + 0.07 * (n - 1)) : (1 + 0.05 * (n - 1));
  const spdMul = 1 + 0.015 * (n - 1);
  const elite = G.eliteChance > 0 && Math.random() < G.eliteChance;
  const hp = def.hp * hpMul * (ST ? ST.enemyHpMul : 1) * (elite ? 1.6 : 1);
  const e = {
    type: type, kind: def.kind || type, name: def.name || type,
    x: p.x, y: GROUND, r: def.r || 16, h: def.h || 54,
    hp: hp, maxHp: hp,
    spd: (def.spd || 100) * spdMul * (elite ? 1.08 : 1),
    dmg: (def.dmg || 8) * dmgMul * (elite ? 1.3 : 1),
    color: def.color || '#b4473c',
    flash: 0, kx: 0, facing: 1,
    atkCd: rand(0.3, 1.2), shotCd: rand(0.9, 1.8),
    state: 'idle', stateT: 0, t: 0, chargeCd: rand(1.2, 2.4),
    animT: rand(0, 4), elite: elite, burn: 0, slow: 0,
    summonT: rand(1.5, 3)
  };
  G.enemies.push(e);
  try{ SAVE.markSeen('enemies', type); }catch(err){}
  return e;
}

function spawnBoss(forceId){
  if(!G) return null;
  let id = forceId;
  if(!id){
    if(G.mode === 'story') id = 'tangzhu';
    else {
      if(G.night < 16){
        G.bossBag = G.bossBag.filter(function(x){ return x !== 'wuchang'; });
        if(!G.bossBag.length) G.bossBag = shuffle(BOSSES.filter(function(b){ return b.id !== 'wuchang'; }).map(function(b){ return b.id; }));
      }
      if(!G.bossBag.length) G.bossBag = shuffle(BOSSES.map(function(b){ return b.id; }));
      id = G.bossBag.shift();
      if(id === 'wuchang' && G.night < 16){
        G.bossBag.push(id);
        id = G.bossBag.shift();
      }
    }
  }
  const def = BOSS_MAP[id] || BOSSES[0];
  const n = G.night;
  G.bossIndex = G.bossIndex || 0;
  const hpBase = def.hp || 800;
  const hp = hpBase * (1 + 0.14 * (n - 1)) * (1 + 0.30 * G.bossIndex);
  const bx = (G.x < WORLD_W * 0.5) ? G.x + 360 : G.x - 360;
  const b = {
    type: 'boss', bossId: def.id, name: def.name, title: def.title || '',
    x: clamp(bx, AR.x+80, AR.r-80), y: GROUND, r: 40, h: 96,
    hp: hp, maxHp: hp,
    spd: 96, dmg: (def.dmg || 16) * (1 + 0.05 * (n - 1)),
    color: def.color || '#7d2f2a', scale: def.scale || 1.0,
    flash: 0, kx: 0, facing: 1,
    phase: 1, mode: 'chase', modeT: 2.0,
    dashT: 0, dashDir: 1, telegraph: 0, summoned: false,
    t: 0, animT: 0, state: 'idle', burn: 0, slow: 0,
    elite: false
  };
  G.boss = b;
  G.enemies.push(b);
  try{ SAVE.markSeen('bosses', def.id); }catch(err){}
  G.bossIndex++;
  G.banner = def.name + ' · ' + (def.title || '当心');
  G.bannerT = 2.6;
  addText(b.x, b.y - b.h - 24, def.name, '#ff8a5c', 22);
  shake(10, 0.4);
  return b;
}

/* 每帧补刷（由 simulate 调用） */
function updateSpawns(dt){
  if(!G || G.over || G.cleared) return;
  if(G.boss && G.boss.hp > 0 && G.mode === 'story') return;
  if(G.spawned >= G.budget) return;
  if(G.enemies.length >= G.activeCap) return;
  G.spawnT -= dt;
  if(G.spawnT > 0) return;
  const n = Math.min(2, G.budget - G.spawned);
  for(let i=0;i<n;i++){ spawnEnemy(pickEnemyType()); G.spawned++; }
  G.spawnT = G.spawnInterval;
}

/* ---------------- 卡牌 / 技能 / 奖励授予 ---------------- */
function addCard(id){
  if(!G || !CARD_MAP[id]) return;
  const c = CARD_MAP[id];
  const cur = G.cards[id] || 0;
  if(cur >= (c.max || 3)) return;
  G.cards[id] = cur + 1;
  G.taken.cards[id] = (G.taken.cards[id] || 0) + 1;
  recomputeStats();
  if(c.mods && c.mods.allyCount) topUpHelpers();
  if(id === 'turf_order' || (c.mods && c.mods.hpAdd)) G.hp = Math.min(G.maxHp, G.hp + 15);
  noticeAt(G.x, G.y - 80, c.name, '#e8b46a', 15);
}
function addRelic(id){
  if(!G || !RELIC_MAP[id]) return;
  if(G.relics.indexOf(id) >= 0) return;
  const r = RELIC_MAP[id];
  G.relics.push(id);
  G.taken.relics[id] = 1;
  recomputeStats();
  if(r.onPick) r.onPick(G);
  if(id === 'relic_ticket') G.reviveLeft = Math.max(G.reviveLeft, 1);
  noticeAt(G.x, G.y - 82, '遗物 · ' + r.name, '#ffcf5a', 16);
  SFX.levelup();
}
function addCurse(id){
  if(!G || !CURSE_MAP[id]) return;
  if(G.curses.indexOf(id) >= 0) return;
  const c = CURSE_MAP[id];
  G.curses.push(id);
  G.taken.curses[id] = 1;
  recomputeStats();
  noticeAt(G.x, G.y - 82, '诅咒 · ' + c.name, '#e0503c', 16);
  SFX.hurt();
}
function addBoost(id){
  if(!G || !BOOST_MAP[id]) return;
  const b = BOOST_MAP[id];
  const cur = G.boosts[id] || 0;
  if(cur >= (b.max || 5)) return;
  G.boosts[id] = cur + 1;
  G.taken.boosts[id] = (G.taken.boosts[id] || 0) + 1;
  recomputeStats();
  noticeAt(G.x, G.y - 78, b.name + ' Lv.' + (cur+1), '#9fd0b8', 15);
}
function grantSkill(id){
  if(!G || !SKILLS[id]) return;
  const slot = G.skills.findIndex(function(x){ return x && x.id === id; });
  if(slot >= 0){ G.skills[slot].lvl = Math.min(2, G.skills[slot].lvl + 1); return; }
  const free = G.skills.findIndex(function(x){ return !x; });
  if(free >= 0){ G.skills[free] = { id:id, lvl:1, cd:0, failCd:0 }; return; }
  // 没有空槽：升级已装配的最低级技能
  const low = G.skills.slice().sort(function(a,b){ return a.lvl - b.lvl; })[0];
  if(low) low.lvl = Math.min(2, low.lvl + 1);
}

/* ---------------- 教程 ---------------- */
function startTutorial(){
  const el = $('#tut'); if(el) el.classList.add('on');
  updateTutorialText();
}
function updateTutorialText(){
  if(!G || !G.tut) return;
  const mobile = (pmode === 'mobile');
  const st = $('#tutStep'), tx = $('#tutText');
  if(!st || !tx) return;
  if(G.tut.step === 0){
    st.textContent = '教程 1 / 3';
    tx.textContent = mobile ? '拖左下摇杆往右跑，走进那个亮着的圈。' : '用 A / D 走进那个亮着的圈。';
  } else if(G.tut.step === 1){
    st.textContent = '教程 2 / 3';
    tx.textContent = mobile ? '走近木桩，点右下「攻击」键，把它劈碎。' : '走近木桩，鼠标左键或 J 挥刀，把它劈碎。';
  } else {
    st.textContent = '教程 3 / 3';
    tx.textContent = mobile
      ? '点「闪避」冲一下（冲的瞬间不会被打），再走到宝箱旁点「开箱」。'
      : '按 Shift 冲刺一下（冲的瞬间不会被打），再走到宝箱旁按 F 开箱。';
  }
}
function tutDone(){
  SAVE.setTutorialDone();
  if(G){ G.tut = null; G.dummy = null; G.tutChest = null; }
  const el = $('#tut'); if(el) el.classList.remove('on');
  G.night = 1;
  if(G.mode === 'story') storyBeat();
  else beginNight();
}

/* ---------------- 下一夜 ---------------- */
function nextNight(){
  if(!G || G.over || paused || cutting) return;
  if(!G.cleared && !G.tut) return;
  if(G.chests.length && !G.skipChestWarn){
    G.skipChestWarn = true;
    noticeAt(G.x, G.y - 78, '还有 ' + G.chests.length + ' 个箱子没开 · 再按一次 L 直接过夜', '#e8b46a', 15);
    burst(G.x, G.y - 40, '#e8b46a', 6, 120, 1.8, { noRing:true });
    if(typeof updateHud === 'function') updateHud();
    return;
  }
  blackout(advanceNight);
}
function advanceNight(){
  if(!G) return;
  G.night++;
  if(G.mode === 'story' && G.night > G.totalNights){ showResult(true); return; }
  if(G.mode === 'story'){
    storyBeat();
    return;
  }
  const n = G.night;
  if(n >= G.nextMarket && G.silver >= 40){
    G.marketCount++;
    G.nextMarket = n + randi(3, 4);
    beginNight();
    setTimeout(function(){
      if(state === 'game' && G && !G.over && !paused) openMarket();
    }, 420);
    return;
  }
  beginNight();
}
