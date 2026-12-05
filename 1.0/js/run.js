/* =========================================================
   一局：构筑结算、开局、夜循环、刷怪、教程（横版）
   ========================================================= */
"use strict";

let ST = null;   // 当前局计算后的属性

/* ---------------- 卡牌 → 属性 ---------------- */
function computeStats(){
  const c = (G && G.cards) || {};
  const n = function(id){ return c[id] || 0; };
  const st = {
    atkSpeed:1, dmg:1, meleeRange:1, dodgeCd:1, move:1,
    pierce:0, crit:0.05, extraShot:0, explode:0,
    lifesteal:0, hpPerKill:0, regen:0, silver:1,
    allyDmg:1, allyCount:0, hpAdd:0, trail:false, enemyHpMul:1
  };
  st.atkSpeed *= Math.pow(1.18, n('knife_slash')) * Math.pow(1.15, n('gun_reload'));
  st.lifesteal += 4 * n('knife_vamp');
  st.meleeRange *= Math.pow(1.22, n('knife_wind'));
  st.dmg *= Math.pow(1.25, n('knife_fury'));
  st.dodgeCd *= Math.pow(0.70, n('knife_sheath'));
  st.pierce += n('gun_ricochet');
  st.crit += 0.18 * n('gun_crit');
  st.extraShot += n('gun_dual');
  st.explode += n('gun_misfire');
  st.allyCount += n('minion_porter') + n('minion_swarm');
  st.silver *= Math.pow(1.4, n('minion_info'));
  st.allyDmg *= Math.pow(1.5, n('minion_fight'));
  st.enemyHpMul *= Math.pow(0.85, n('minion_traitor'));
  st.hpPerKill += n('turf_toll');
  st.trail = n('turf_trap') > 0;
  st.move *= Math.pow(1.12, n('turf_alley'));
  st.regen += 1.2 * n('turf_tea');
  st.hpAdd += 15 * n('turf_order');

  // 局内一次性强化（宝箱 / 黑市）
  if(G && G.bonus){
    st.dmg *= G.bonus.dmg;
    st.hpAdd += G.bonus.maxHp;
  }
  return st;
}

/* ---------------- 开局 ---------------- */
function startRun(mode){
  audioInit();
  mode = mode || 'stage';
  const startCards = SAVE.startCards();
  const ups = SAVE.upgrades();
  const unlocked = SAVE.skills();

  const cards = {};
  startCards.forEach(function(id){ cards[id] = (cards[id] || 0) + 1; });

  const ownedW = (SAVE.weapons() || []).filter(function(k){ return WEAPONS[k]; });
  const wlist = ownedW.length ? ownedW : ['knife'];
  let wi = wlist.indexOf(SAVE.weapon());
  if(wi < 0) wi = 0;

  G = {
    cards: cards,
    mode: mode,
    story: { obey:0, defy:0 },
    hitstop: 0,
    hurtT: 0,
    clearT: 0,
    cleared: false,
    skipChestWarn: false,
    items: new Array(ITEM_SLOTS).fill(null),
    itemSel: 0,
    flash: 0,
    squash: 1,
    ghosts: [],
    marketUsed: false,
    bonus: { dmg:1, dr:0, maxHp:0 },
    weapons: wlist,
    wIndex: wi,
    night: 1,
    totalNights: (mode === 'story') ? STORY.nights : Infinity,
    maxHp: 100,
    hp: 100,

    /* 横版：x 为世界横坐标，y 为脚底 */
    x: WORLD_W * 0.5,
    y: GROUND,
    vx: 0, vy: 0,
    r: 14,
    h: 54,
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

    cam: { x: WORLD_W * 0.5 - W/2, y: 0 },

    weapon: wlist[wi],
    enemies: [], bullets: [], ebullets: [], allies: [],
    pickups: [], parts: [], texts: [], spikes: [],
    silver: 0, kills: 0, damageTaken: 0,
    usedRevive: false,
    reviveLeft: ups.indexOf('up_revive') >= 0 ? 1 : 0,
    time: 0,
    skills: [null, null, null],
    tut: null,
    chests: [],          // 一夜可以掉多个宝箱
    openAll: false,      // 一键开箱（M）队列进行中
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
    rainT: 0
  };

  ST = computeStats();
  G.items[0] = { id:'bomb', n:1 };     // 开局带一颗炸弹，先会用再谈别的

  const baseMax = 100 + (ups.indexOf('up_hp') >= 0 ? 20 : 0);
  G.maxHp = baseMax + ST.hpAdd;
  G.hp = G.maxHp;

  // 已解锁技能自动装配
  unlocked.slice(0, 3).forEach(function(id, i){
    if(SKILLS[id]) G.skills[i] = { id:id, lvl:1, cd:0 };
  });

  state = 'game';
  paused = false;
  showScreen(null);
  setHud(true);
  setTouch(pmode === 'mobile');

  fadeInGame();

  if(!SAVE.tutorialDone()){
    G.tut = { step:0, dodged:false, target:{ x: G.x + 300, y: GROUND } };
    G.dummy = { x: G.x + 520, y: GROUND, h: 58, r:16, hp:1, flash:0 };
    G.tutChest = { x: G.x + 760, y: GROUND, r:20 };
    startTutorial();
  } else if(mode === 'story'){
    storyBeat();
  } else {
    beginNight();
  }
}

/* ---------------- 帮手 ---------------- */
function makeAlly(x, life){
  return { x:x, y:GROUND, r:12, h:46, hp:40, life:life, atkCd:0, flash:0, facing:1 };
}
function topUpAllies(){
  if(!ST) return;
  let alive = 0;
  for(let i=0;i<G.allies.length;i++) if(G.allies[i].life > 100) alive++;
  for(let i=alive;i<ST.allyCount;i++){
    G.allies.push(makeAlly(G.x + rand(-60,60), 999));
  }
}

/* ---------------- 夜循环 ---------------- */
function beginNight(){
  G.chests.length = 0;
  G.skipChestWarn = false;
  G.openAll = false;            // 一键开箱队列随夜清空
  G.openAllQueue = null;
  G.swing = null;
  G.spikes.length = 0;
  G.ebullets.length = 0;
  G.bullets.length = 0;
  G.enemies.length = 0;

  // 每夜从码头最右侧进场
  G.x = WORLD_W - 200;
  G.y = GROUND;
  G.vx = 0; G.vy = 0;
  G.onGround = true; G.facing = 1;
  G.cam.x = clamp(G.x - W/2, 0, WORLD_W - W);

  const isBoss = (G.mode === 'story')
    ? (G.night === G.totalNights)
    : (G.night % 5 === 0);
  if(isBoss){
    G.banner = '今夜风紧，堂口有人。';
    G.bannerT = 2.4;
    SFX.boss();
  } else {
    G.banner = '第 ' + G.night + ' 夜';
    G.bannerT = 1.2;
  }
  G.clearT = 0;
  G.marketUsed = false;
  G.cleared = false;
  if(G.ghosts) G.ghosts.length = 0;

  if(isBoss){
    spawnBoss();
    for(let i=0;i<3;i++) spawnEnemy('melee');
  } else {
    const total = Math.min(14, Math.round(3.4 + G.night * 1.15));
    for(let i=0;i<total;i++){
      const r = Math.random();
      spawnEnemy(r < 0.5 ? 'melee' : (r < 0.78 ? 'gunner' : 'dog'));
    }
  }
  topUpAllies();
}

/* 从镜头外两侧刷 */
function edgeSpawn(){
  const left = G.cam.x + rand(-110, -50);
  const right = G.cam.x + W + rand(50, 110);
  const x = (Math.random() < 0.5) ? left : right;
  return { x: clamp(x, AR.x, AR.r), y: GROUND };
}

function spawnEnemy(type){
  const p = edgeSpawn();
  const k = 1 + (G.night - 1) * 0.15;
  const hpMul = ST ? ST.enemyHpMul : 1;
  const table = {
    melee:  { hp:42, spd:104, dmg:8,  r:16, h:54, color:'#b4473c' },
    gunner: { hp:30, spd:96,  dmg:7,  r:15, h:52, color:'#c07a3a' },
    dog:    { hp:22, spd:150, dmg:9,  r:13, h:30, color:'#8f4b6b' }
  };
  const b = table[type];
  G.enemies.push({
    type: type, x:p.x, y:p.y, r:b.r, h:b.h,
    hp: b.hp * k * hpMul, maxHp: b.hp * k * hpMul,
    spd: b.spd * (1 + (G.night-1)*0.025),
    dmg: b.dmg * (1 + (G.night-1)*0.06),
    color: b.color, flash:0, kx:0,
    facing: 1,
    atkCd: rand(0.3,1.2), shotCd: rand(0.9,1.8),
    state:'idle', stateT:0, t:0,
    chargeCd: rand(1.2,2.4),
    animT: rand(0, 4)
  });
}

function spawnBoss(){
  const hp = 700 + G.night * 45;
  const bx = (G.x < WORLD_W*0.5) ? G.x + 460 : G.x - 460;
  G.boss = {
    type:'boss', x: clamp(bx, AR.x+80, AR.r-80), y: GROUND, r:44, h:96,
    hp: hp, maxHp: hp, spd:96, dmg:18, color:'#7d2f2a',
    flash:0, kx:0, facing:1,
    phase:1, mode:'chase', modeT:2.0,
    dashT:0, dashDir:1, telegraph:0, summoned:false, t:0,
    animT: 0, state:'idle'
  };
  G.enemies.push(G.boss);
}

/* ---------------- 卡牌 / 技能授予 ---------------- */
function addCard(id){
  if(!G) return;
  G.cards[id] = (G.cards[id] || 0) + 1;
  const beforeMax = G.maxHp;
  ST = computeStats();
  G.items[0] = { id:'bomb', n:1 };     // 开局带一颗炸弹，先会用再谈别的
  const baseMax = 100 + (SAVE.upgrades().indexOf('up_hp') >= 0 ? 20 : 0);
  G.maxHp = baseMax + ST.hpAdd;
  if(G.maxHp > beforeMax){
    G.hp = Math.min(G.maxHp, G.hp + (G.maxHp - beforeMax));
  }
  if(id === 'turf_order') G.hp = Math.min(G.maxHp, G.hp + 15);
  if(id === 'minion_porter' || id === 'minion_swarm'){
    G.allies.push(makeAlly(G.x + rand(-40,40), 999));
  }
}

function grantSkill(id){
  if(!SKILLS[id]) return;
  const slot = G.skills.findIndex(function(x){ return x && x.id === id; });
  if(slot >= 0){
    G.skills[slot].lvl = Math.min(2, G.skills[slot].lvl + 1);
    return;
  }
  const free = G.skills.findIndex(function(x){ return !x; });
  if(free >= 0) G.skills[free] = { id:id, lvl:1, cd:0 };
}

/* ---------------- 教程 ---------------- */
function startTutorial(){
  $('#tut').classList.add('on');
  updateTutorialText();
}
function updateTutorialText(){
  const mobile = (pmode === 'mobile');
  const st = $('#tutStep'), tx = $('#tutText');
  if(G.tut.step === 0){
    st.textContent = '教程 1 / 3';
    tx.textContent = mobile ? '左半屏拖动往右跑，走进那个亮着的圈。' : '用 A / D 走进那个亮着的圈。';
  } else if(G.tut.step === 1){
    st.textContent = '教程 2 / 3';
    tx.textContent = mobile ? '走近木桩，点右半屏挥刀，把它劈碎。' : '走近木桩，鼠标左键挥刀，把它劈碎。';
  } else {
    st.textContent = '教程 3 / 3';
    tx.textContent = mobile
      ? '点「闪避」冲一下（冲的瞬间不会被打），再走到宝箱旁点「开箱」。'
      : '按 Shift 冲刺一下（冲的瞬间不会被打），再走到宝箱旁按 F 开箱。';
  }
}
function tutDone(){
  SAVE.setTutorialDone();
  G.tut = null;
  G.dummy = null;
  G.tutChest = null;
  $('#tut').classList.remove('on');
  G.night = 1;
  if(G.mode === 'story') storyBeat();
  else beginNight();
}

/* ---------------- 下一夜 ---------------- */
function nextNight(){
  if(!G || G.over || paused || cutting) return;
  if(!G.cleared && !G.tut) return;      // 没清场不能跳过
  // 场上还有没开的箱子：第一次按 L 只提示，再按一次就走（箱子留在原地丢掉）
  // 这里不设时间窗：玩家读完提示再按常常超过几秒，设窗会让人以为"按了没反应"
  if(G.chests.length && !G.skipChestWarn){
    G.skipChestWarn = true;
    addText(G.x, G.y - 78, '还有 ' + G.chests.length + ' 个箱子没开 · 再按一次 L 直接过夜', '#e8b46a', 15);
    burst(G.x, G.y - 40, '#e8b46a', 6, 120, 1.8, { noRing:true });
    if(typeof updateHud === 'function') updateHud();
    return;
  }

  blackout(advanceNight);
}

/* 真正的换夜（在黑屏里执行） */
function advanceNight(){
  G.night++;
  if(G.night > G.totalNights){ showResult(true); return; }

  if(G.mode === 'story'){
    storyBeat();
    return;
  }

  // 局内黑市：每 3–4 夜随机一次，Boss 夜前不出现
  if(G.night >= G.nextMarket && G.night < G.totalNights && G.silver >= 40){
    G.marketCount++;
    G.nextMarket = G.night + randi(3, 4);
    beginNight();
    setTimeout(function(){
      if(state === 'game' && G && !G.over && !paused) openMarket();
    }, 420);
    return;
  }
  beginNight();
}
