/* =========================================================
   一局：构筑结算、开局、夜循环、刷怪、教程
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
  return st;
}

/* ---------------- 开局 ---------------- */
function startRun(){
  audioInit();
  const startCards = SAVE.startCards();
  const ups = SAVE.upgrades();
  const unlocked = SAVE.skills();

  const cards = {};
  startCards.forEach(function(id){ cards[id] = (cards[id] || 0) + 1; });

  G = {
    cards: cards,
    night: 1,
    totalNights: randi(7, 12),
    maxHp: 100,
    hp: 100,
    x: AR.x + AR.w/2,
    y: AR.b - 110,
    r: 13,
    speed: 180,
    aim: { x:0, y:-1 },
    atkCd: 0,
    dodgeCd: 0,
    iframe: 0,
    dashT: 0,
    dashDir: { x:0, y:-1 },
    weapon: SAVE.weapon(),
    enemies: [], bullets: [], ebullets: [], allies: [],
    pickups: [], parts: [], texts: [], spikes: [],
    silver: 0, kills: 0, damageTaken: 0,
    usedRevive: false,
    reviveLeft: ups.indexOf('up_revive') >= 0 ? 1 : 0,
    time: 0,
    skills: [null, null],
    tut: null,
    chest: null,
    chestOpened: false,
    dummy: null,
    tutChest: null,
    boss: null,
    slash: null,
    won: false,
    over: false,
    banner: null,
    bannerT: 0,
    shakeT: 0,
    shakeMag: 0,
    streak: 0,
    streakT: 0,
    nextMarket: randi(3, 4),
    marketCount: 0
  };

  ST = computeStats();

  const baseMax = 100 + (ups.indexOf('up_hp') >= 0 ? 20 : 0);
  G.maxHp = baseMax + ST.hpAdd;
  G.hp = G.maxHp;

  // 已解锁技能自动装配
  unlocked.slice(0, 2).forEach(function(id, i){
    if(SKILLS[id]) G.skills[i] = { id:id, lvl:1, cd:0 };
  });

  state = 'game';
  paused = false;
  showScreen(null);
  setHud(true);
  setTouch(pmode === 'mobile');

  if(!SAVE.tutorialDone()){
    G.tut = { step:0, dodged:false, target:{ x: AR.x + AR.w*0.34, y: AR.y + AR.h*0.5 } };
    G.dummy = { x: AR.x + AR.w*0.62, y: AR.y + AR.h*0.42, r:16, hp:1, flash:0 };
    G.tutChest = { x: AR.x + AR.w*0.78, y: AR.y + AR.h*0.72, r:18 };
    startTutorial();
  } else {
    beginNight();
  }
}

/* ---------------- 帮手 ---------------- */
function makeAlly(x, y, life){
  return { x:x, y:y, r:10, hp:40, life:life, atkCd:0, flash:0 };
}
function topUpAllies(){
  if(!ST) return;
  let alive = 0;
  for(let i=0;i<G.allies.length;i++) if(G.allies[i].life > 100) alive++;
  for(let i=alive;i<ST.allyCount;i++){
    G.allies.push(makeAlly(G.x + rand(-40,40), G.y + rand(-40,40), 999));
  }
}

/* ---------------- 夜循环 ---------------- */
function beginNight(){
  G.chest = null;
  G.chestOpened = false;
  G.slash = null;
  G.spikes.length = 0;
  G.ebullets.length = 0;
  G.bullets.length = 0;
  G.enemies.length = 0;

  const isBoss = (G.night === G.totalNights);
  if(isBoss){
    G.banner = '今夜风紧，堂口有人。';
    G.bannerT = 2.4;
    SFX.boss();
  } else {
    G.banner = '第 ' + G.night + ' 夜';
    G.bannerT = 1.2;
  }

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

function edgeSpawn(){
  const side = randi(0,3);
  if(side === 0) return { x: rand(AR.x+40, AR.r-40), y: AR.y + 26 };
  if(side === 1) return { x: rand(AR.x+40, AR.r-40), y: AR.b - 26 };
  if(side === 2) return { x: AR.x + 26, y: rand(AR.y+40, AR.b-40) };
  return { x: AR.r - 26, y: rand(AR.y+40, AR.b-40) };
}

function spawnEnemy(type){
  const p = edgeSpawn();
  const k = 1 + (G.night - 1) * 0.15;
  const hpMul = ST ? ST.enemyHpMul : 1;
  const table = {
    melee:  { hp:42, spd:104, dmg:7,  r:15, color:'#b4473c' },
    gunner: { hp:30, spd:74,  dmg:7,  r:14, color:'#c07a3a' },
    dog:    { hp:22, spd:120, dmg:9,  r:12, color:'#8f4b6b' }
  };
  const b = table[type];
  G.enemies.push({
    type: type, x:p.x, y:p.y, r:b.r,
    hp: b.hp * k * hpMul, maxHp: b.hp * k * hpMul,
    spd: b.spd * (1 + (G.night-1)*0.025),
    dmg: b.dmg * (1 + (G.night-1)*0.06),
    color: b.color, flash:0, kx:0, ky:0,
    atkCd: rand(0.3,1.2), shotCd: rand(0.8,1.8),
    state:'idle', stateT:0, t:0,
    chargeCd: rand(1.2,2.4)
  });
}

function spawnBoss(){
  const hp = 700 + G.night * 45;
  G.boss = {
    type:'boss', x: AR.x + AR.w/2, y: AR.y + 120, r:38,
    hp: hp, maxHp: hp, spd:78, dmg:18, color:'#7d2f2a',
    flash:0, kx:0, ky:0,
    phase:1, mode:'chase', modeT:2.0,
    dashT:0, dashDir:{x:0,y:1}, telegraph:0, summoned:false, t:0
  };
  G.enemies.push(G.boss);
}

/* ---------------- 卡牌 / 技能授予 ---------------- */
function addCard(id){
  if(!G) return;
  G.cards[id] = (G.cards[id] || 0) + 1;
  const beforeMax = G.maxHp;
  ST = computeStats();
  const baseMax = 100 + (SAVE.upgrades().indexOf('up_hp') >= 0 ? 20 : 0);
  G.maxHp = baseMax + ST.hpAdd;
  if(G.maxHp > beforeMax){
    G.hp = Math.min(G.maxHp, G.hp + (G.maxHp - beforeMax));
  }
  if(id === 'turf_order') G.hp = Math.min(G.maxHp, G.hp + 15);
  if(id === 'minion_porter' || id === 'minion_swarm'){
    G.allies.push(makeAlly(G.x + rand(-30,30), G.y + rand(-30,30), 999));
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
    tx.textContent = mobile ? '左半屏按住拖动，走进那个亮着的圈。' : '用 WASD 走进那个亮着的圈。';
  } else if(G.tut.step === 1){
    st.textContent = '教程 2 / 3';
    tx.textContent = mobile ? '按住右半屏，朝木桩方向点击攻击，把它打碎。' : '鼠标左键朝木桩攻击，把它打碎。';
  } else {
    st.textContent = '教程 3 / 3';
    tx.textContent = mobile
      ? '点右下角「闪避」躲一下（有无敌帧），再走到宝箱旁点「开箱」。'
      : '按空格闪避一次（有无敌帧），再走到宝箱旁按 F 开箱。';
  }
}
function tutDone(){
  SAVE.setTutorialDone();
  G.tut = null;
  G.dummy = null;
  G.tutChest = null;
  $('#tut').classList.remove('on');
  G.night = 1;
  beginNight();
}

/* ---------------- 下一夜 ---------------- */
function nextNight(){
  G.night++;
  if(G.night > G.totalNights){ showResult(true); return; }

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
