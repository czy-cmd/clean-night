/* =========================================================
   界面：Boot、主页、模式、剧情、图鉴、设置、铺子、
        宝箱（三型 · 稀有度 · 开箱演出）、黑市、结算、HUD
   ========================================================= */
"use strict";

let aboutReturn = 'home';
let shopFrom = 'menu';   // menu：从模式选择进来；home：从主页「清夜铺子」进来
let codexTab = 'card';
let storyLock = false;

/* ---------------- Boot ---------------- */
function boot(){
  state = 'boot';
  setHud(false);
  setTouch(false);
  showScreen('boot');

  const bar = $('#bootBar');
  bar.style.width = '0%';
  const dur = rand(820, 1320);
  const t0 = performance.now();

  (function tick(now){
    const k = clamp((now - t0)/dur, 0, 1);
    bar.style.width = (k*100).toFixed(1) + '%';
    if(k < 1) requestAnimationFrame(tick);
    else setTimeout(homeScreen, 240);
  })(t0);
}

/* ---------------- 主页 ---------------- */
function homeScreen(){
  if(!SAVE.platform()){
    setPmode(detectDevice());
    SAVE.setPlatform(pmode);
  }
  state = 'home';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('home');
}

/* ---------------- 平台选择 ---------------- */
function detectDevice(){
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const narrow = window.innerWidth < 820;
  devType = ((coarse && touch) || (touch && narrow)) ? 'mobile' : 'desktop';
  return devType;
}

function platformSelect(){
  state = 'platform';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('platform');

  const d = detectDevice();
  const saved = SAVE.platform();
  const suggest = saved || d;

  $('#optMobile .rec').classList.toggle('hidden', suggest !== 'mobile');
  $('#optDesktop .rec').classList.toggle('hidden', suggest !== 'desktop');
  $('#optMobile').classList.toggle('pick', suggest === 'mobile');
  $('#optDesktop').classList.toggle('pick', suggest === 'desktop');
  $('#platHint').textContent = '检测到' + (d === 'mobile' ? '触屏设备' : '键鼠设备') + ' · 两种都能玩，随时可换';
}

function choosePlatform(mode){
  audioInit();
  if(mode !== devType){
    if(devType === 'desktop'){
      openModal('用移动端方式玩？',
        '电脑上走触屏操作：鼠标左半屏拖拽移动、右半屏点击攻击。能玩，但不如键鼠顺手。',
        '仍用移动端', function(){ applyPlatform(mode); },
        '改回电脑端', function(){ platformSelect(); });
    } else {
      openModal('用电脑端方式玩？',
        '手机上走键鼠操作，需要外接键鼠；没有的话基本无法移动和攻击。',
        '仍用电脑端', function(){ applyPlatform(mode); },
        '改回移动端', function(){ platformSelect(); });
    }
  } else {
    applyPlatform(mode);
  }
}

function applyPlatform(mode){
  setPmode(mode);
  SAVE.setPlatform(mode);
  setTouch(false);
  resize();
  homeScreen();
}

/* ---------------- 通用 Modal ---------------- */
let modalYesFn = null, modalNoFn = null;
function openModal(title, body, yesTxt, onYes, noTxt, onNo){
  $('#modalTitle').textContent = title;
  $('#modalBody').textContent = body;
  $('#modalYes').textContent = yesTxt || '确定';
  $('#modalNo').textContent = noTxt || '取消';
  modalYesFn = onYes || null;
  modalNoFn = onNo || null;
  showScreen('modal');
}

/* ---------------- 剧情对话 ---------------- */
function storyBeat(){
  if(!G) return;
  const idx = clamp(G.night - 1, 0, STORY.openers.length - 1);
  paused = true;
  storyLock = false;

  $('#dlgName').textContent = STORY.guide;
  $('#dlgText').textContent = STORY.openers[idx];

  const box = $('#dlgOpts');
  box.innerHTML = '';
  STORY.options.forEach(function(o){
    const b = document.createElement('button');
    b.className = 'dopt';
    b.textContent = o.say;
    b.onclick = function(){
      if(storyLock) return;
      storyLock = true;
      audioInit();
      if(o.obey) G.story.obey++; else G.story.defy++;
      SFX.pick();
      paused = false;
      showScreen(null);
      beginNight();
    };
    box.appendChild(b);
  });

  showScreen('dialog');
}

function endlessIntro(){
  if(!G && state !== 'home' && state !== 'platform') { /* 从主页进入 */ }
  paused = true;
  storyLock = false;
  $('#dlgName').textContent = ENDLESS.guide;
  $('#dlgText').textContent = ENDLESS.line;
  const box = $('#dlgOpts');
  box.innerHTML = '';
  const b = document.createElement('button');
  b.className = 'dopt';
  b.textContent = ENDLESS.opt;
  b.onclick = function(){
    if(storyLock) return;
    storyLock = true;
    audioInit();
    SFX.pick();
    paused = false;
    openShop();
  };
  box.appendChild(b);
  showScreen('dialog');
}

function storyEnding(win){
  if(!win) return STORY.endings.dead;
  const o = G.story.obey, d = G.story.defy;
  if(o + d === 0) return STORY.endings.mixed;
  if(o >= d && d === 0) return STORY.endings.obey;
  if(d > o) return STORY.endings.defy;
  return STORY.endings.mixed;
}

/* ---------------- 图鉴 ---------------- */
const ENEMY_DEX = [
  { name:'刀客', desc:'码头上的杂鱼，靠近就抡刀。起手有一瞬红光。', tag:'近战' },
  { name:'枪手', desc:'站远处点射，子弹可以被刀劈回去。', tag:'远程' },
  { name:'迅犬', desc:'贴着地跑，蓄力后直线扑上来。', tag:'突进' },
  { name:'堂主', desc:'堂口的话事人，会冲撞、连射、叫人。', tag:'BOSS' }
];

function openCodex(){
  state = 'codex';
  paused = true;
  showScreen('codex');
  renderCodexTabs();
  renderCodex();
}

function renderCodexTabs(){
  const box = $('#cxTabs');
  const tabs = [['card','构筑卡'],['weapon','武器'],['skill','技能'],['enemy','敌人'],['ending','结局']];
  box.innerHTML = '';
  tabs.forEach(function(t){
    const d = document.createElement('div');
    d.className = 'tab' + (codexTab === t[0] ? ' on' : '');
    d.textContent = t[1];
    d.onclick = function(){ codexTab = t[0]; renderCodexTabs(); renderCodex(); };
    box.appendChild(d);
  });
}

function renderCodex(){
  const body = $('#cxBody');
  body.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'cxgrid';

  function card(name, desc, meta, cls){
    const d = document.createElement('div');
    d.className = 'cxcard' + (cls ? ' ' + cls : '');
    d.innerHTML = '<div class="cn">' + name + '</div>'
      + '<div class="cd">' + desc + '</div>'
      + (meta ? '<div class="cm">' + meta + '</div>' : '');
    grid.appendChild(d);
  }

  if(codexTab === 'card'){
    CARDS.forEach(function(c, i){
      card(c.name, c.desc, c.flow + ' · ' + (i % 5 === 4 ? '史诗' : '稀有'), i % 5 === 4 ? 'epic' : 'rare');
    });
  } else if(codexTab === 'weapon'){
    WEAPON_ORDER.forEach(function(k){
      const w = WEAPONS[k];
      const own = SAVE.weapons().indexOf(k) >= 0;
      card(w.name, w.desc + (w.type === 'ranged' ? '（远程）' : '（近战）'),
        own ? '已拥有' : '未解锁 · ' + w.price + ' 夜钱', own ? 'rare' : 'locked');
    });
  } else if(codexTab === 'skill'){
    SKILL_IDS.forEach(function(id){
      const s = SKILLS[id];
      const own = SAVE.skills().indexOf(id) >= 0;
      card(s.name, s.desc, own ? '已解锁 · 冷却 ' + s.cd + 's' : '未解锁', own ? 'epic' : 'locked');
    });
  } else if(codexTab === 'enemy'){
    ENEMY_DEX.forEach(function(e){
      card(e.name, e.desc, e.tag, e.tag === 'BOSS' ? 'legend' : '');
    });
  } else {
    const got = SAVE.endings();
    Object.keys(STORY.endings).forEach(function(k){
      const e = STORY.endings[k];
      const has = got.indexOf(e.id) >= 0;
      card(has ? e.name : '？？？', has ? e.desc : '还没走到这个结局。', has ? '已达成' : '未达成',
        has ? (e.id === 'obey' ? 'legend' : 'epic') : 'locked');
    });
  }

  body.appendChild(grid);
  showScreen('codex');
}

/* ---------------- 设置 ---------------- */
function openSettings(){
  state = 'settings';
  paused = true;
  showScreen('settings');
  renderSettings();
}
function renderSettings(){
  $('#setModeVal').textContent = (pmode === 'mobile') ? '触屏' : '键鼠';
  $('#setSfxVal').textContent = SAVE.sfx() ? '开' : '关';
  $('#setShakeVal').textContent = SAVE.shake() ? '开' : '关';
  sfxOn = SAVE.sfx();
  shakeOn = SAVE.shake();
}

/* ---------------- 铺子 ---------------- */
function openShop(from){
  shopFrom = from || 'menu';
  state = 'shop';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('shop');
  renderShop();
}

function ownsItem(it){
  if(it.kind === 'card') return SAVE.startCards().indexOf(it.card) >= 0;
  if(it.kind === 'upgrade') return SAVE.upgrades().indexOf(it.id) >= 0;
  if(it.kind === 'skill') return SAVE.skills().indexOf(it.skill) >= 0;
  return false;
}

function renderShop(){
  const money = SAVE.money();
  $('#shopMoney').textContent = money;
  $('#shopBest').textContent = '历史最佳：' + (SAVE.best() || '—');

  // 武器栏
  const wSel = SAVE.weapon();
  const wOwn = SAVE.weapons();
  const wBox = $('#shopWeapons');
  wBox.innerHTML = '';
  WEAPON_ORDER.forEach(function(k){
    const w = WEAPONS[k];
    const owned = wOwn.indexOf(k) >= 0;
    const d = document.createElement('div');
    d.className = 'wchip' + (wSel === k ? ' sel' : '');
    d.innerHTML = w.name + (owned ? '<span class="p" style="opacity:.55">已拥有</span>' : '<span class="p">' + w.price + ' 夜钱</span>');
    d.onclick = function(){
      audioInit();
      const m = SAVE.money();
      if(owned){
        SAVE.setWeapon(k);
        renderShop();
      } else if(m >= w.price){
        SAVE.setWeapons(wOwn.concat([k]));
        SAVE.setMoney(m - w.price);
        SAVE.setWeapon(k);
        SFX.chest();
        renderShop();
      } else {
        SFX.hurt();
      }
    };
    wBox.appendChild(d);
  });

  // 三列
  const cols = $('#shopCols');
  cols.innerHTML = '';
  ['起始卡', '补给', '技能解锁'].forEach(function(title, i){
    const col = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'colttl';
    head.textContent = title;
    col.appendChild(head);

    SHOP_ITEMS.filter(function(it){ return it.col === i; }).forEach(function(it){
      const owned = ownsItem(it);
      const poor = !owned && money < it.price;
      const d = document.createElement('div');
      d.className = 'item' + (owned ? ' owned' : '') + (poor ? ' poor' : '');
      d.innerHTML = '<div class="n">' + it.name + '</div>'
        + '<div class="d">' + it.desc + '</div>'
        + '<div class="pr">' + (owned ? '已拥有' : it.price + ' 夜钱') + '</div>';

      if(!owned){
        d.onclick = function(){
          audioInit();
          const m = SAVE.money();
          if(m < it.price){ SFX.hurt(); return; }
          SAVE.setMoney(m - it.price);
          if(it.kind === 'card') SAVE.setStartCards(SAVE.startCards().concat([it.card]));
          if(it.kind === 'upgrade') SAVE.setUpgrades(SAVE.upgrades().concat([it.id]));
          if(it.kind === 'skill') SAVE.setSkills(SAVE.skills().concat([it.skill]));
          SFX.chest();
          renderShop();
        };
      }
      col.appendChild(d);
    });

    cols.appendChild(col);
  });
}

/* ---------------- 宝箱池 ---------------- */
const RAR_TABLE = [
  { common:62, rare:30, epic:8,  legend:0  },
  { common:24, rare:46, epic:25, legend:5  },
  { common:8,  rare:30, epic:44, legend:18 }
];

function cardRarity(i){ return (i % 5 === 4) ? 'epic' : 'rare'; }

function buildPool(boost){
  const pool = [];

  CARDS.forEach(function(c, i){
    const cnt = (G && G.cards[c.id]) || 0;
    if(cnt >= 2) return;
    pool.push({
      tag: '构筑卡 · ' + c.flow,
      name: c.name,
      desc: c.desc,
      rar: cardRarity(i),
      w: 5,
      apply: function(){ addCard(c.id); }
    });
  });

  SKILL_IDS.forEach(function(id){
    const s = SKILLS[id];
    const slot = G.skills.findIndex(function(x){ return x && x.id === id; });
    const owned = slot >= 0;
    if(owned && G.skills[slot].lvl >= 2) return;
    const hasFree = G.skills.some(function(x){ return !x; });
    if(!owned && !hasFree) return;
    pool.push({
      tag: owned ? '技能升级' : '技能解锁',
      name: s.name,
      desc: owned ? '升至 2 级 · ' + s.desc : s.desc,
      rar: owned ? 'epic' : 'rare',
      w: 3,
      apply: function(){ grantSkill(id); }
    });
  });

  /* 消耗品 / 一次性收益 */
  const silverGain = 60 + G.night*8;
  pool.push({ tag:'补给 · 普通', name:'金创药', desc:'回复 25 点 HP', rar:'common', w:7,
    apply: function(){ G.hp = Math.min(G.maxHp, G.hp + 25); } });
  pool.push({ tag:'补给 · 普通', name:'干粮', desc:'回复 12 点 HP', rar:'common', w:6,
    apply: function(){ G.hp = Math.min(G.maxHp, G.hp + 12); } });
  pool.push({ tag:'资源', name:'银元 ' + silverGain, desc:'局内黑市用现银', rar:'common', w:6,
    apply: function(){ G.silver += silverGain; } });

  pool.push({ tag:'物品 · 普通', name:'炸弹 ×2', desc:'按 E 抡出去，炸一片', rar:'common', w:6,
    apply: function(){ addItem('bomb', 2); } });
  pool.push({ tag:'物品 · 普通', name:'金创药 ×2', desc:'按 E 用，回 30 HP', rar:'common', w:6,
    apply: function(){ addItem('med', 2); } });
  pool.push({ tag:'物品 · 稀有', name:'技能卡 ×3', desc:'按 E 用 1 片，随机得 1 张卡', rar:'rare', w:4,
    apply: function(){ addItem('cards', 3); } });

  pool.push({ tag:'补给 · 稀有', name:'大疗', desc:'回复 45% 最大 HP', rar:'rare', w:5,
    apply: function(){ G.hp = Math.min(G.maxHp, G.hp + G.maxHp*0.45); } });
  pool.push({ tag:'资源 · 稀有', name:'一袋现银', desc:'银元 +140', rar:'rare', w:4,
    apply: function(){ G.silver += 140; } });
  pool.push({ tag:'强化 · 稀有', name:'磨刀', desc:'本局全部伤害 +12%', rar:'rare', w:4,
    apply: function(){ G.bonus.dmg *= 1.12; ST = computeStats(); } });
  pool.push({ tag:'强化 · 稀有', name:'贴身甲', desc:'本局受伤 -12%', rar:'rare', w:4,
    apply: function(){ G.bonus.dr = Math.min(0.6, G.bonus.dr + 0.12); } });

  pool.push({ tag:'补给 · 史诗', name:'回满', desc:'HP 全满', rar:'epic', w:4,
    apply: function(){ G.hp = G.maxHp; } });
  pool.push({ tag:'强化 · 史诗', name:'铁布衫', desc:'本局受伤 -20%', rar:'epic', w:3,
    apply: function(){ G.bonus.dr = Math.min(0.6, G.bonus.dr + 0.20); } });
  pool.push({ tag:'资源 · 史诗', name:'翻倍', desc:'当前银元翻倍', rar:'epic', w:3,
    apply: function(){ G.silver = Math.floor(G.silver * 2); } });
  pool.push({ tag:'强化 · 史诗', name:'见血', desc:'本局全部伤害 +20%', rar:'epic', w:3,
    apply: function(){ G.bonus.dmg *= 1.20; ST = computeStats(); } });

  if(G.reviveLeft <= 0){
    pool.push({ tag:'物品 · 史诗', name:'导弹 ×1', desc:'按 E 放出，轰塌一片', rar:'epic', w:3,
    apply: function(){ addItem('missile', 1); } });

  pool.push({ tag:'传说', name:'还魂', desc:'本局多 1 次复活', rar:'legend', w:2,
      apply: function(){ G.reviveLeft = 1; } });
  }
  pool.push({ tag:'传说', name:'清夜令', desc:'最大 HP +30 并回满', rar:'legend', w:2,
    apply: function(){ G.bonus.maxHp += 30; ST = computeStats(); G.maxHp = 100 + (SAVE.upgrades().indexOf('up_hp')>=0?20:0) + ST.hpAdd; G.hp = G.maxHp; } });
  pool.push({ tag:'传说', name:'断魂', desc:'本局全部伤害 +25%', rar:'legend', w:2,
    apply: function(){ G.bonus.dmg *= 1.25; ST = computeStats(); } });

  return pool;
}

/* 按稀有度权重抽取，保证三张不重复 */
function rollChoices(boost, n){
  const pool = buildPool(boost);
  const byRar = { common:[], rare:[], epic:[], legend:[] };
  pool.forEach(function(p){ byRar[p.rar].push(p); });
  const table = RAR_TABLE[clamp(boost, 0, 2)];
  const out = [];
  const used = new Set();

  let guard = 0;
  while(out.length < n && guard < 120){
    guard++;
    let total = 0;
    ['legend','epic','rare','common'].forEach(function(r){
      if(byRar[r].some(function(p){ return !used.has(p); })) total += table[r];
    });
    if(total <= 0) break;

    let pickRar = 'common', r0 = Math.random() * total;
    for(const r of ['legend','epic','rare','common']){
      if(!byRar[r].some(function(p){ return !used.has(p); })) continue;
      r0 -= table[r];
      if(r0 <= 0){ pickRar = r; break; }
    }

    const cands = byRar[pickRar].filter(function(p){ return !used.has(p); });
    if(!cands.length) continue;
    const p = cands[Math.floor(Math.random()*cands.length)];
    used.add(p);
    out.push(p);
  }
  return out;
}

/* ---------------- 开箱演出 ---------------- */
function playChestOpen(type, cb){
  const def = CHEST_TYPES[type] || CHEST_TYPES.normal;
  const fx = $('#openfx');
  fx.className = 'screen on r-' + def.fx;

  $('#fxTag').textContent = def.name;
  $('#fxHint').textContent = def.hint;

  void fx.offsetWidth;
  fx.classList.add('open');

  SFX.chest();
  setTimeout(function(){
    fx.classList.remove('open');
    fx.className = 'screen';
    if(cb) cb();
  }, 1350);
}

function openChestPanel(isTut, type, box){
  if(!G) return;
  if(!isTut && !box) return;
  if(isTut){ doOpenChest(isTut, 'normal'); return; }

  const t = type || (box && box.type) || 'normal';
  const def = CHEST_TYPES[t];

  // 古老宝箱：先付银元
  if(def.cost > 0 && G.silver < def.cost){
    SFX.hurt();
    addText(G.x, G.y - 70, '银元不够', '#e08b82', 15);
    if(G.openAll) stopAllChests();          // 一键开箱途中钱不够就中断
    return;
  }
  // 禁忌宝箱：警告（一键开箱时也照常弹，提示要保留）
  if(def.hpCost > 0){
    paused = true;
    const fromAll = !!G.openAll;
    openModal(def.name,
      '开它要割自己的血（' + Math.round(def.hpCost*100) + '% 上限）。里面的东西也更好。',
      '还是开', function(){ doOpenChest(isTut, t, box); },
      '算了', function(){
        showScreen(null);
        paused = false;
        if(fromAll) setTimeout(openAllChestStep, 90);   // 跳过这个，接着开下一个
      });
    return;
  }
  doOpenChest(isTut, t, box);
}

function doOpenChest(isTut, t, box){
  const def = CHEST_TYPES[t];
  paused = true;

  if(def.cost > 0) G.silver -= def.cost;
  if(def.hpCost > 0){
    const loss = Math.round(G.maxHp * def.hpCost);
    G.hp = Math.max(1, G.hp - loss);
    shake(6, 0.2);
    burst(G.x, G.y - 30, '#c0392b', 16, 240, 3);
  }

  playChestOpen(t, function(){
    const opts = rollChoices(def.boost, 3);
    showPick(def.name, def.sub, opts, function(){
      if(isTut){
        tutDone();
      } else {
        const bi = G.chests.indexOf(box);
        if(bi >= 0) G.chests.splice(bi, 1);
        G.cleared = true;
        if(typeof updateHud === 'function') updateHud();
        if(G.won) showResult(true);
        else if(G.openAll) setTimeout(openAllChestStep, 90);   // 一键开箱：接着下一个
      }
    });
  });
}

/* ---------------- 一键开箱（M） ----------------
   一次性把场上的箱子排队开完：普通 → 古老 → 禁忌。
   禁忌箱的「割血警告」照常弹（要求保留），可以逐个选择开或跳过。
   开场先算总账：银元/血量不够就整单拒绝，一个也不开。 */
function openAllChests(){
  if(!G || state !== 'game' || paused || cutting || G.over) return;

  const list = G.chests.slice();
  if(!list.length){
    addText(G.x, G.y - 70, '场上没有宝箱', '#8a9099', 14);
    return;
  }

  let silver = 0, blood = 0;
  list.forEach(function(b){
    const d = CHEST_TYPES[b.type] || CHEST_TYPES.normal;
    silver += d.cost || 0;
    blood += Math.round(G.maxHp * (d.hpCost || 0));
  });
  if(G.silver < silver){
    SFX.hurt();
    addText(G.x, G.y - 70, '银元不够 · 全开要 ' + silver, '#e08b82', 15);
    return;
  }
  if(G.hp - blood < 1){
    SFX.hurt();
    addText(G.x, G.y - 70, '血量不够 · 全开要割 ' + blood + ' 血', '#e08b82', 15);
    return;
  }

  const rank = { normal:0, ancient:1, cursed:2 };
  G.openAllQueue = list.slice().sort(function(a, b){
    return (rank[a.type] || 0) - (rank[b.type] || 0);
  });
  G.openAll = true;
  addText(G.x, G.y - 86, '一键开箱 · 共 ' + list.length + ' 个', '#e8b46a', 15);
  burst(G.x, G.y - 44, '#e8b46a', 10, 150, 2, { noRing:true });
  if(typeof updateHud === 'function') updateHud();
  openAllChestStep();
}

function openAllChestStep(){
  if(!G || !G.openAll) return;

  const q = G.openAllQueue || [];
  while(q.length && G.chests.indexOf(q[0]) < 0) q.shift();   // 已经被别的途径开掉的跳过

  if(!q.length){ stopAllChests(); return; }

  const box = q.shift();
  const t = box.type || 'normal';
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;

  // 途中银元/血量见底（被别的消耗吃掉）：中断，别把人开死
  if(def.cost > 0 && G.silver < def.cost){
    addText(G.x, G.y - 70, '银元不够 · 一键开箱中断', '#e08b82', 15);
    stopAllChests();
    return;
  }
  if(def.hpCost > 0 && G.hp - Math.round(G.maxHp * def.hpCost) < 1){
    addText(G.x, G.y - 70, '血量不够 · 一键开箱中断', '#e08b82', 15);
    stopAllChests();
    return;
  }

  openChestPanel(false, t, box);
}

function stopAllChests(){
  if(G){
    G.openAll = false;
    G.openAllQueue = null;
  }
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 局内黑市（可主动打开，也可用血换） ---------------- */
function marketOpen(){
  if(!G || G.over || state !== 'game') return;
  if(G.marketUsed){
    addText(G.x, G.y - 70, '今夜黑市已经开过了', '#8a9099', 14);
    return;
  }
  openMarket();
}

function openMarket(){
  if(!G) return;
  paused = true;
  G.marketUsed = true;

  const opts = [
    { tag:'黑市 · 现银', name:'疗伤', desc:'回复 45 点 HP', cost:40, rar:'common',
      apply: function(){ G.hp = Math.min(G.maxHp, G.hp + 45); } },
    { tag:'黑市 · 现银', name:'暗牌', desc:'随机一张构筑卡', cost:70, rar:'rare',
      apply: function(){ addCard(pick(CARDS).id); } },
    { tag:'黑市 · 现银', name:'递刀', desc:'随机已装技能 +1 级', cost:100, rar:'epic',
      apply: function(){
        const owned = G.skills.filter(function(x){ return x; });
        if(owned.length){
          const t = owned[Math.floor(Math.random()*owned.length)];
          t.lvl = Math.min(2, t.lvl + 1);
        } else {
          grantSkill(SKILL_IDS[0]);
        }
      } },
    { tag:'黑市 · 卖血', name:'放血换牌', desc:'-25 HP，换一张随机构筑卡', cost:null, blood:25, rar:'rare',
      apply: function(){ addCard(pick(CARDS).id); } },
    { tag:'黑市 · 卖血', name:'放血换银', desc:'-40 HP，换 130 银元', cost:null, blood:40, rar:'epic',
      apply: function(){ G.silver += 130; } },
    { tag:'走人', name:'不买了', desc:'把帘子放下，回去守夜。', cost:null, rar:'common', apply: function(){} }
  ];

  showPick('局内黑市', '刀口舔血 · 现银 ' + Math.floor(G.silver) + ' · HP ' + Math.ceil(G.hp), opts, null);
}

function showPick(title, sub, opts, onDone){
  $('#pickTitle').textContent = title;
  $('#pickSub').textContent = sub;
  const box = $('#pickChoices');
  box.innerHTML = '';

  opts.forEach(function(o, idx){
    const rar = RARITY[o.rar] || RARITY.common;
    const poor = (o.cost != null) && G.silver < o.cost;
    const tooWeak = (o.blood != null) && (G.hp <= o.blood + 1);
    const d = document.createElement('div');
    d.className = 'choice in ' + rar.key + ((poor || tooWeak) ? ' no' : '');
    d.style.animationDelay = (idx*70) + 'ms';
    d.innerHTML = '<div class="rar"></div>'
      + '<div class="rtag">' + rar.name + '</div>'
      + '<div class="tag">' + o.tag + '</div>'
      + '<div class="nm">' + o.name + '</div>'
      + '<div class="ds">' + o.desc + '</div>'
      + (o.cost != null ? '<div class="cost">' + o.cost + ' 银元</div>' : '')
      + (o.blood != null ? '<div class="cost" style="color:#e08b82">-' + o.blood + ' HP</div>' : '');

    d.onclick = function(){
      if(poor || tooWeak) return;
      audioInit();
      if(o.cost != null) G.silver -= o.cost;
      if(o.blood != null){
        G.hp = Math.max(1, G.hp - o.blood);
        burst(G.x, G.y - 30, '#c0392b', 10, 200, 2.4);
        shake(4, 0.14);
      }
      o.apply();
      SFX.chest();
      paused = false;
      showScreen(null);
      if(onDone) onDone();
    };
    box.appendChild(d);
  });

  showScreen('pick');
}

/* ---------------- 暂停 ---------------- */
function openPause(){
  if(state !== 'game' || !G || G.over) return;
  if($('#pick').classList.contains('on')) return;
  paused = true;
  showScreen('pause');
}
function resumeGame(){
  if(!G || G.over) return;
  paused = false;
  showScreen(null);
  G.iframe = Math.max(G.iframe, 0.35);
}

/* ---------------- 结算 ---------------- */
function fmtTime(s){
  const m = Math.floor(s/60), sec = Math.floor(s%60);
  return m + '分' + (sec < 10 ? '0' : '') + sec + '秒';
}

/* 暂停 →「结束游戏」：结算夜钱后直接回主界面 */
function endRunToHome(){
  if(!G){ homeScreen(); return; }
  const nights = Math.max(0, G.night - 1);
  const money = nights * 10;
  if(G.mode !== 'story'){
    const reach = Math.max(1, G.night);
    if(reach > SAVE.bestNight()) SAVE.setBestNight(reach);
  }
  if(money > 0) SAVE.setMoney(SAVE.money() + money);

  G.over = true;
  paused = true;
  state = 'home';
  setHud(false);
  setTouch(false);
  $('#tut').classList.remove('on');
  homeScreen();
}

function showResult(win){
  if(state === 'result' || !G) return;
  state = 'result';
  paused = true;
  G.over = true;
  setHud(false);
  setTouch(false);
  $('#tut').classList.remove('on');

  const nightsCleared = win ? G.totalNights : Math.max(0, G.night - 1);
  let money = nightsCleared * 10;

  if(win){
    const hpScore = Math.round((G.hp / G.maxHp) * 25);
    const mins = G.time / 60;
    const timeScore = mins <= 8 ? 15 : (mins <= 12 ? 10 : 5);
    const killScore = Math.round(Math.min(G.kills / 50, 1) * 10);
    const noRevive = G.usedRevive ? 0 : 5;
    const noDamage = (G.damageTaken === 0) ? 5 : 0;
    const score = 40 + hpScore + timeScore + killScore + noRevive + noDamage;

    let rank = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';
    const isMvp = (rank === 'S') && (
      G.hp >= G.maxHp ||
      G.damageTaken === 0 ||
      (mins < 8 && !G.usedRevive)
    );
    if(isMvp) rank = 'MVP';

    money += 50 + RANK_BONUS[rank];

    $('#resHead').textContent = (G.mode === 'story')
      ? '你走完了这条路'
      : ('你撑过了 ' + G.totalNights + ' 夜');
    $('#resRateWrap').classList.remove('hidden');
    const rEl = $('#resRate');
    rEl.textContent = rank;
    rEl.style.color = RANK_COLOR[rank];
    rEl.style.textShadow = (rank === 'MVP')
      ? '0 0 40px rgba(255,90,60,.55), 0 0 90px rgba(232,200,90,.35)'
      : '0 0 34px ' + RANK_COLOR[rank] + '55';

    const best = SAVE.best();
    if(!best || RANK_ORDER[rank] > RANK_ORDER[best]) SAVE.setBest(rank);
  } else {
    $('#resHead').textContent = '倒在第 ' + G.night + ' 夜';
    $('#resRateWrap').classList.add('hidden');
  }

  // 剧情结局
  const endEl = $('#resEnding');
  if(G.mode === 'story'){
    const e = storyEnding(win);
    endEl.innerHTML = '<div class="en">结局 · ' + e.name + '</div><div class="ed">' + e.desc + '</div>';
    const list = SAVE.endings();
    if(list.indexOf(e.id) < 0) SAVE.setEndings(list.concat([e.id]));
  } else {
    const reach = Math.max(1, G.night);
    const prev = SAVE.bestNight();
    if(reach > prev) SAVE.setBestNight(reach);
    endEl.innerHTML = '<div class="ed">走到第 ' + reach + ' 夜　·　最远 ' + Math.max(prev, reach) + ' 夜</div>';
  }

  $('#resStats').innerHTML =
      '<div class="stat"><div class="k">剩余 HP</div><div class="v">'
      + Math.round(clamp(G.hp/G.maxHp, 0, 1)*100) + '%</div></div>'
    + '<div class="stat"><div class="k">用时</div><div class="v">' + fmtTime(G.time) + '</div></div>'
    + '<div class="stat"><div class="k">击杀</div><div class="v">' + G.kills + '</div></div>';

  SAVE.setMoney(SAVE.money() + money);
  $('#resMoney').textContent = '夜钱 +' + money + '　（当前 ' + SAVE.money() + '）';

  showScreen('result');
}

/* ---------------- 物品栏（8 格） ---------------- */
function addItem(id, n){
  if(!G || !ITEMS[id]) return;
  n = n || 1;
  let left = Math.min(n, ITEMS[id].max || 9);
  // 先叠到同类
  for(const slot of G.items){
    if(left <= 0) break;
    if(slot && slot.id === id){
      const can = Math.min(left, (ITEMS[id].max || 9) - slot.n);
      slot.n += can; left -= can;
    }
  }
  // 再找空位
  for(let i=0;i<G.items.length && left>0;i++){
    if(!G.items[i]){
      const can = Math.min(left, ITEMS[id].max || 9);
      G.items[i] = { id:id, n:can };
      left -= can;
    }
  }
  renderItems();
  if(left < n) addText(G.x, G.y - 74, ITEMS[id].name + ' +' + (n-left), '#e8b46a', 14);
}

function useItem(){
  if(!G || state !== 'game' || paused || G.over) return;
  const i = G.itemSel;
  if(!G.items[i]){
    const j = G.items.findIndex(function(x){ return x; });
    if(j < 0){ addText(G.x, G.y - 70, '物品栏是空的', '#8b9791', 14); return; }
    G.itemSel = j;
  }
  useItemAt(G.itemSel);
}

function useItemAt(i){
  if(!G || state !== 'game' || paused || G.over) return;
  const it = G.items[i];
  if(!it) return;
  const def = ITEMS[it.id];
  audioInit();

  if(it.id === 'bomb' || it.id === 'missile'){
    const big = (it.id === 'missile');
    const ex = clamp(G.x + G.facing * (big ? 130 : 92), AR.x, AR.r);
    const ey = G.y - 16;
    const radius = big ? 250 : 132;
    const dmg = (big ? 260 : 95) * ST.dmg;

    const boom = function(e){
      const d = Math.hypot(e.x - ex, e.y - ey);
      if(d > radius) return;
      const fall = 1 - 0.5 * (d / radius);
      damageEnemy(e, dmg * fall, e.x >= ex ? 1 : -1, false);
    };
    for(const e of G.enemies.slice()) boom(e);
    // 炸到自己
    if(Math.abs(G.x - ex) < radius * 0.55){
      G.hp = Math.max(1, G.hp - (big ? 26 : 12));
      G.hurtT = 0.3;
      G.iframe = Math.max(G.iframe, 0.35);
      shake(8, 0.24);
    }
    burst(ex, ey, big ? '#e06a52' : '#e8b46a', big ? 70 : 40, big ? 520 : 400,
      big ? 6.5 : 5, { ring: radius, up: 60 });
    G.flash = Math.max(G.flash, big ? 0.12 : 0.07);
    shake(big ? 16 : 9, big ? 0.4 : 0.24);
    SFX.crit();
    addText(ex, ey - 40, big ? '轰' : '炸', '#f0cf94', big ? 24 : 18);
  } else if(it.id === 'med'){
    G.hp = Math.min(G.maxHp, G.hp + 30);
    burst(G.x, G.y - 30, '#9fd0b8', 18, 220, 3.4, { ring: 90 });
    addText(G.x, G.y - 64, '+30 HP', '#9fd0b8', 16);
    SFX.pick();
  } else if(it.id === 'cards'){
    const c = pick(CARDS);
    addCard(c.id);
    addText(G.x, G.y - 70, c.name, '#e8b46a', 15);
    SFX.chest();
  }

  it.n--;
  if(it.n <= 0) G.items[i] = null;
  renderItems();
}

function switchWeapon(i){
  if(!G || state !== 'game' || paused || G.over) return;
  if(i < 0 || i >= G.weapons.length) return;
  if(i === G.wIndex) return;
  G.wIndex = i;
  G.weapon = G.weapons[i];
  SAVE.setWeapon(G.weapons[i]);
  G.swing = null;                       // 换武器打断当前挥砍
  G.atkCd = Math.max(G.atkCd || 0, 0.14);
  const w = WEAPONS[G.weapon];
  if(w){
    addText(G.x, G.y - 78, w.name, '#e8b46a', 14);
    SFX.pick();
  }
  renderWeapons();
}

function cycleWeapon(dir){
  if(!G) return;
  const n = G.weapons.length;
  if(n < 2) return;
  switchWeapon((G.wIndex + (dir || 1) + n) % n);
}

function renderWeapons(){
  if(!G || !G.weapons) return;
  const box = $('#hudWeapons');
  if(!box) return;

  const sig = G.weapons.join(',');
  if(box.dataset.sig !== sig){
    box.innerHTML = '';
    for(let i=0;i<G.weapons.length;i++){
      const d = document.createElement('div');
      d.className = 'islot weapon';
      d.dataset.i = i;
      const ik = document.createElement('div'); ik.className = 'ik';
      const cnt = document.createElement('div'); cnt.className = 'in';
      const idxEl = document.createElement('div'); idxEl.className = 'idx';
      idxEl.textContent = String(i + 1);
      d.appendChild(ik); d.appendChild(cnt); d.appendChild(idxEl);
      d.onclick = function(ev){ ev.stopPropagation(); switchWeapon(i); renderWeapons(); };
      box.appendChild(d);
    }
    box.dataset.sig = sig;
  }

  for(let i=0;i<box.children.length;i++){
    const el = box.children[i];
    const w = WEAPONS[G.weapons[i]];
    el.classList.toggle('on', i === G.wIndex);
    el.children[0].textContent = (w && w.name) ? w.name.slice(0, 2) : '—';
    el.children[1].textContent = '';
    el.title = w ? (w.name + '（' + (i+1) + '）') : '';
  }
}

function slotClick(i){
  if(!G) return;
  if(!G.items[i]) return;
  audioInit();
  G.itemSel = i;
  if(pmode === 'mobile') useItemAt(i);
  renderItems();
}

function renderItems(){
  if(!G || !G.items) return;
  const box = $('#hudItems');
  if(!box) return;

  const n = G.items.length;
  const sig = 'n' + n;
  if(box.dataset.sig !== sig){
    box.innerHTML = '';
    for(let i=0;i<n;i++){
      const d = document.createElement('div');
      d.className = 'islot item';
      d.dataset.i = i;
      const ik = document.createElement('div'); ik.className = 'ik';
      const cnt = document.createElement('div'); cnt.className = 'in';
      const idxEl = document.createElement('div'); idxEl.className = 'idx';
      idxEl.textContent = String(i + 1);
      d.appendChild(ik); d.appendChild(cnt); d.appendChild(idxEl);
      d.onclick = function(ev){ ev.stopPropagation(); slotClick(i); };
      box.appendChild(d);
    }
    box.dataset.sig = sig;
  }

  for(let i=0;i<box.children.length;i++){
    const el = box.children[i];
    const it = G.items[i];
    const ik = el.children[0], inn = el.children[1];
    el.classList.toggle('empty', !it);
    el.classList.toggle('on', i === G.itemSel && !!it);
    if(it){
      ik.textContent = ITEMS[it.id].short;
      inn.textContent = it.n > 1 ? 'x' + it.n : '';
      el.title = ITEMS[it.id].name + '（E 使用）';
    } else {
      ik.textContent = '';
      inn.textContent = '';
      el.title = '';
    }
  }
}

/* ---------------- HUD ---------------- */
function updateHud(){
  if(!G || state !== 'game') return;

  $('#hudNight').textContent = (G.mode === 'story')
    ? ('第 ' + G.night + ' / ' + G.totalNights + ' 夜')
    : ('第 ' + G.night + ' 夜');
  $('#hudHp').style.width = (clamp(G.hp/G.maxHp, 0, 1)*100) + '%';
  $('#hudHpTxt').textContent = Math.ceil(G.hp) + ' / ' + Math.round(G.maxHp);
  $('#hudSilver').textContent = '银元 ' + Math.floor(G.silver);
  $('#hudWeap').textContent = WEAPONS[G.weapon] ? WEAPONS[G.weapon].name : '';

  renderWeapons();
  renderItems();

  const nh = $('#nextHint');
  if(nh){
    const show = !!G.cleared && !paused && !G.over;
    nh.classList.toggle('on', show);
    let txt;
    if(G.chests.length){
      const n = G.chests.length;
      txt = (pmode === 'mobile')
        ? (G.skipChestWarn ? '再点一次 · 过夜' : n + ' 个宝箱未开 · 点此过夜')
        : (G.skipChestWarn ? '再点一次 · 直接过夜' : n + ' 个宝箱未开 · F 开 / M 全开 / L 过夜');
    } else {
      txt = (pmode === 'mobile') ? '点这里 · 下一夜' : '点此 或 按 L · 下一夜';
    }
    // 只在文案真变了才写 DOM：每帧重写会把正在按下的文字节点换掉，
    // 极端情况下（按下瞬间换节点）会让这次点击落空
    if(nh.textContent !== txt) nh.textContent = txt;
  }

  const box = $('#hudSkills');
  const keys = ['I', 'O', 'P'];
  if(box.dataset.built !== '1'){
    box.innerHTML = keys.map(function(k){
      return '<div class="slot"><div class="kk">' + k + '</div><div class="sn">空</div><div class="cdmask"></div></div>';
    }).join('');
    box.dataset.built = '1';
  }

  for(let i=0;i<3;i++){
    const el = box.children[i];
    if(!el) continue;                     // 空壳环境（无 innerHTML 解析）时直接跳过
    const s = G.skills[i];
    const nm = el.querySelector('.sn');
    const mask = el.querySelector('.cdmask');
    let lv = el.querySelector('.lv');
    let cd = el.querySelector('.cdtxt');
    if(!cd){
      cd = document.createElement('div');
      cd.className = 'cdtxt';
      el.appendChild(cd);
    }

    if(s){
      el.classList.remove('empty');
      nm.textContent = SKILLS[s.id] ? SKILLS[s.id].name : '—';
      if(!lv){
        lv = document.createElement('div');
        lv.className = 'lv';
        el.appendChild(lv);
      }
      lv.textContent = s.lvl > 1 ? '2' : '';
      mask.style.transform = 'scaleY(' + clamp(s.cd / (SKILLS[s.id] ? SKILLS[s.id].cd : 1), 0, 1) + ')';
      cd.textContent = s.cd > 0.05 ? Math.ceil(s.cd) : '';
    } else {
      el.classList.add('empty');
      nm.textContent = '空';
      mask.style.transform = 'scaleY(0)';
      cd.textContent = '';
      if(lv) lv.textContent = '';
    }
  }

  if(pmode === 'mobile'){
    const nearChest = G.chests.some(function(c){ return Math.abs(G.x - c.x) < 96; });
    const near = nearChest || (G.tutChest && Math.abs(G.x - G.tutChest.x) < 96);
    $('#tUse').classList.toggle('on', !!near);
    $('#tSkillQ').textContent = G.skills[0] ? SKILLS[G.skills[0].id].name.slice(0,2) : '—';
    $('#tSkillE').textContent = G.skills[1] ? SKILLS[G.skills[1].id].name.slice(0,2) : '—';
    $('#tSkillQ').classList.toggle('dim', !G.skills[0]);
    $('#tSkillE').classList.toggle('dim', !G.skills[1]);
    $('#tDodge').classList.toggle('dim', G.dodgeCd > 0.05);
  }
}
