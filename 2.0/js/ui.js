/* =========================================================
   界面：Boot / 主页 / 模式 / 图鉴 / 设置 / 铺子 5 页签 /
        宝箱·黑市 / 结算 / HUD / 对话 / 提示
   ========================================================= */
"use strict";

let modalYesFn = null, modalNoFn = null;
let aboutReturn = 'home';
let codexTab = 'card';
let shopTab = 'blade';
let storyLock = false;
let pickOnDone = null;

/* ---------------- Boot ---------------- */
function boot(){
  state = 'boot';
  setHud(false);
  setTouch(false);
  showScreen('boot');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');

  const bar = $('#bootBar');
  if(bar) bar.style.width = '0%';
  const dur = rand(800, 1250);
  const t0 = performance.now();
  (function tick(now){
    const k = clamp((now - t0)/dur, 0, 1);
    if(bar) bar.style.width = (k*100).toFixed(1) + '%';
    if(k < 1) requestAnimationFrame(tick);
    else setTimeout(function(){
      if(!SAVE.platform()) platformSelect();
      else homeScreen();
    }, 220);
  })(t0);
}

/* ---------------- 主页 ---------------- */
function homeScreen(){
  state = 'home';
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  setHud(false);
  setTouch(false);
  showScreen('home');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  if(window.QTE && QTE.isActive()) QTE.cancel('home');
  const v = $('#hmVersion');
  if(v) v.textContent = (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v2.0 - r.c. 3';
}
function openModeSelect(){
  state = 'mode';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('modeSel');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  const s = $('#mdStoryBest'), e = $('#mdStageBest');
  if(s) s.textContent = '历史最佳：' + (SAVE.best() || '—');
  if(e) e.textContent = '最远：第 ' + (SAVE.bestNight() || 0) + ' 夜';
}

/* ---------------- 平台选择 ---------------- */
function detectDevice(){
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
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
  const suggest = SAVE.platform() || d;
  const om = $('#optMobile .rec'), od = $('#optDesktop .rec');
  if(om) om.classList.toggle('hidden', suggest !== 'mobile');
  if(od) od.classList.toggle('hidden', suggest !== 'desktop');
  const m = $('#optMobile'), p = $('#optDesktop');
  if(m) m.classList.toggle('pick', suggest === 'mobile');
  if(p) p.classList.toggle('pick', suggest === 'desktop');
  const hint = $('#platHint');
  if(hint) hint.textContent = '检测到' + (d === 'mobile' ? '触屏设备' : '键鼠设备') + ' · 随时可在设置里换';
}
function choosePlatform(mode){
  setPmode(mode);
  SAVE.setPlatform(mode);
  if(window.Renderer3D && Renderer3D.resize) Renderer3D.resize();
  homeScreen();
}

/* ---------------- 通用 Modal / Toast ---------------- */
function openModal(title, body, yesTxt, onYes, noTxt, onNo){
  $('#modalTitle').textContent = title;
  $('#modalBody').textContent = body;
  $('#modalYes').textContent = yesTxt || '确定';
  $('#modalNo').textContent = noTxt || '取消';
  modalYesFn = onYes || null;
  modalNoFn = onNo || null;
  showScreen('modal');
}

/* 顶部浮动提示：替代主角头顶世界文字 */
function gameNotice(text, color, ms){
  if(!text) return;
  const box = $('#gameNotice');
  if(!box) return;
  const d = document.createElement('div');
  d.className = 'gnotice';
  d.textContent = text;
  d.style.color = color || '#e8c85a';
  box.appendChild(d);
  while(box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(function(){
    d.classList.add('out');
    setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 280);
  }, ms || 1900);
}
/* 兼容旧 noticeAt(G.x, G.y, text, color, size) 调用：忽略坐标，走顶部提示 */
function noticeAt(x, y, text, color, size){ gameNotice(text, color); }

let toastT = null;
function toast(txt){
  const el = $('#toast');
  if(!el) return;
  el.textContent = txt;
  el.classList.add('on');
  if(toastT) clearTimeout(toastT);
  toastT = setTimeout(function(){ el.classList.remove('on'); }, 1500);
}

/* ---------------- 剧情 ---------------- */
function storyBeat(){
  if(!G) return;
  const idx = clamp(G.night - 1, 0, (STORY.openers || []).length - 1);
  paused = true;
  storyLock = false;
  $('#dlgName').textContent = STORY.guide || '陈九（老鸦）';
  $('#dlgText').textContent = (STORY.openers || [])[idx] || '';
  const box = $('#dlgOpts');
  box.innerHTML = '';
  const opts = STORY.options || [{ say:'听他的', obey:true }, { say:'不理他', obey:false }];
  opts.forEach(function(o){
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
function storyEnding(win){
  if(!win) return STORY.endings.dead;
  const o = G.story.obey, d = G.story.defy;
  if(o + d === 0) return STORY.endings.mixed;
  if(o >= d && d === 0) return STORY.endings.obey;
  if(d > o) return STORY.endings.defy;
  return STORY.endings.mixed;
}

/* ---------------- 图鉴 ---------------- */
function openCodex(){
  state = 'codex';
  paused = true;
  showScreen('codex');
  renderCodexTabs();
  renderCodex();
}
function renderCodexTabs(){
  const box = $('#cxTabs');
  if(!box) return;
  const tabs = [
    ['card','构筑卡'], ['relic','遗物'], ['curse','诅咒'], ['weapon','兵刃'],
    ['skill','技艺'], ['enemy','敌人'], ['boss','BOSS'], ['ending','结局']
  ];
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
  if(!body) return;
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
  const seen = SAVE.seen();

  if(codexTab === 'card'){
    CARDS.forEach(function(c){
      card(c.name, c.desc, c.flow + ' · ' + (RARITY[c.rar] ? RARITY[c.rar].name : '稀有'), c.rar || 'rare');
    });
  } else if(codexTab === 'relic'){
    RELICS.forEach(function(r){
      const has = (seen.relics || []).indexOf(r.id) >= 0;
      card(has ? r.name : '？？？', has ? r.desc : '还没在宝箱里见过。', has ? '唯一 · 已见过' : '未发现', has ? (r.rar || 'epic') : 'locked');
    });
  } else if(codexTab === 'curse'){
    CURSES.forEach(function(c){
      const has = (seen.curses || []).indexOf(c.id) >= 0;
      card(has ? c.name : '？？？', has ? c.desc : '只在禁忌宝箱里出现。', has ? '诅咒 · 已见过' : '未发现', has ? 'cursed' : 'locked');
    });
  } else if(codexTab === 'weapon'){
    WEAPON_ORDER.forEach(function(k){
      const w = WEAPONS[k];
      if(!w) return;
      const lv = SAVE.weaponLevel(k);
      card(w.name, w.desc, lv > 0 ? ('已拥有 · Lv.' + lv + ' / 3') : ('未解锁 · ' + w.price + ' 夜钱'), lv > 0 ? 'rare' : 'locked');
    });
  } else if(codexTab === 'skill'){
    SKILL_IDS.forEach(function(id){
      const s = SKILLS[id];
      if(!s) return;
      const lv = SAVE.skillLevel(id);
      card(s.name, s.desc, lv > 0 ? ('已解锁 · Lv.' + lv + ' · 冷却 ' + s.cd + 's') : '未解锁', lv > 0 ? 'epic' : 'locked');
    });
  } else if(codexTab === 'enemy'){
    for(const k in ENEMY_TYPES){
      const e = ENEMY_TYPES[k];
      card(e.name, '生命 ' + e.hp + ' · 伤害 ' + e.dmg + ' · 第 ' + (e.unlock || 1) + ' 夜起出现', e.kind || k, '');
    }
  } else if(codexTab === 'boss'){
    BOSSES.forEach(function(b){
      const has = (seen.bosses || []).indexOf(b.id) >= 0;
      card(has ? b.name : '？？？', has ? b.desc : '还没在码头上遇到。', has ? (b.title || 'BOSS') : '未遭遇', has ? 'legend' : 'locked');
    });
  } else {
    const got = SAVE.endings();
    Object.keys(STORY.endings || {}).forEach(function(k){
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
function setFreeView(on){
  freeView = !!on;
  if(window.Renderer3D && Renderer3D.setFreeView) Renderer3D.setFreeView(freeView);
  const chip = $('#freeViewChip');
  if(chip) chip.classList.toggle('hidden', !freeView);
}
function toggleFreeView(){
  if(pmode !== 'desktop' || state !== 'game' || paused || !G || G.over) return;
  if(window.QTE && QTE.isActive()) return;
  setFreeView(!freeView);
  gameNotice(freeView ? '自由视角 · 攻击已锁定' : '自由视角关闭 · 攻击恢复', freeView ? '#e8c85a' : '#9fd0b8');
  SFX.pick();
}

function cycleView(){
  const order = ['side','threeQuarter','high'];
  const names = { side:'侧视', threeQuarter:'斜视', high:'俯视' };
  const cur = SAVE.opt('view') || 'threeQuarter';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  SAVE.setOpt('view', next);
  if(window.Renderer3D && Renderer3D.setView) Renderer3D.setView(next);
  renderSettings();
  SFX.pick();
  toast('视角 · ' + (names[next] || next));
}

function renderSettings(){
  const q = SAVE.opt('quality') || 'auto';
  const qn = { auto:'自动', high:'高', low:'省电' };
  const set = function(id, txt){ const el = $('#'+id); if(el) el.textContent = txt; };
  set('setModeVal', pmode === 'mobile' ? '触屏' : '键鼠');
  set('setSfxVal', SAVE.sfx() ? '开' : '关');
  set('setShakeVal', SAVE.shake() ? '开' : '关');
  set('setHapticVal', SAVE.opt('haptics') ? '开' : '关');
  set('setQualityVal', qn[q] || q);
  set('setAimVal', SAVE.opt('aimAssist') ? '开' : '关');
  const vn = { side:'侧视', threeQuarter:'斜视', high:'俯视' };
  set('setViewVal', vn[SAVE.opt('view')] || '斜视');
  setAudioOpts(SAVE.sfx(), SAVE.shake(), SAVE.opt('haptics'));
  if(window.Renderer3D && Renderer3D.setQuality) { try{ Renderer3D.setQuality(q); }catch(e){} }
}

/* ---------------- 铺子（5 页签） ---------------- */
function openShop(){
  state = 'shop';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('shop');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  renderShop();
}

function itemStatus(it){
  if(it.kind === 'weapon'){
    const lv = SAVE.weaponLevel(it.weapon);
    return { owned: lv > 0, maxed: lv > 0, level: lv, max: 3 };
  }
  if(it.kind === 'weaponUp'){
    const lv = SAVE.weaponLevel(it.weapon);
    const target = it.targetLv || 2;
    return { owned: lv >= target, maxed: lv >= 3, level: lv, target: target, locked: lv < target - 1 };
  }
  if(it.kind === 'card'){
    const c = SAVE.cardCount(it.card);
    return { owned: c >= (it.max || 2), maxed: c >= (it.max || 2), level: c, max: it.max || 2 };
  }
  if(it.kind === 'skill'){
    const lv = SAVE.skillLevel(it.skill);
    return { owned: lv >= 2, maxed: lv >= 2, level: lv, max: 2 };
  }
  if(it.kind === 'gear'){
    const lv = SAVE.gearLevel(it.gear);
    return { owned: lv >= (it.max || 3), maxed: lv >= (it.max || 3), level: lv, max: it.max || 3 };
  }
  if(it.kind === 'talent'){
    const lv = SAVE.talentLevel(it.talent);
    return { owned: lv >= (it.max || 5), maxed: lv >= (it.max || 5), level: lv, max: it.max || 5 };
  }
  return { owned:false, maxed:false, level:0, max:1 };
}

function equipSkill(id){
  if(!id) return;
  const slots = SAVE.skillSlots();
  const i = slots.indexOf(id);
  if(i >= 0){ slots.splice(i,1); SAVE.setSkillSlots(slots); SFX.pick(); toast('已卸下 ' + (SKILLS[id] ? SKILLS[id].name : id)); return; }
  slots.push(id);
  while(slots.length > 3) slots.shift();
  SAVE.setSkillSlots(slots);
  SFX.levelup();
  toast('已装配 ' + (SKILLS[id] ? SKILLS[id].name : id));
}

function renderShop(){
  if(!G && state !== 'shop') return;
  const money = SAVE.money();
  if($('#shopMoney')) $('#shopMoney').textContent = money;
  if($('#shopBest')) $('#shopBest').textContent = '历史最佳：' + (SAVE.best() || '—');

  // 页签
  const tabsBox = $('#shopTabs');
  if(tabsBox){
    tabsBox.innerHTML = '';
    SHOP_TABS.forEach(function(t){
      const b = document.createElement('button');
      b.className = 'tab shop-tab' + (shopTab === t.id ? ' on' : '');
      b.textContent = t.title;
      b.onclick = function(){ shopTab = t.id; renderShop(); SFX.pick(); };
      tabsBox.appendChild(b);
    });
  }
  const tab = SHOP_TABS.find(function(t){ return t.id === shopTab; }) || SHOP_TABS[0];
  if(!tab) return;

  // 计数
  let owned = 0, total = 0;
  tab.items.forEach(function(it){
    const s = itemStatus(it);
    total++;
    if(s.owned) owned++;
  });
  if($('#shopCount')) $('#shopCount').textContent = tab.title + ' · 已解锁 ' + owned + ' / ' + total;
  if($('#shopHint')) $('#shopHint').textContent = tab.desc || '点一下买下 · 已满的会置灰';

  const body = $('#shopBody');
  if(!body) return;
  body.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'shop-grid';

  tab.items.forEach(function(it){
    const s = itemStatus(it);
    const poor = !s.owned && money < it.price;
    const locked = s.locked;
    const d = document.createElement('div');
    d.className = 'shop-card' + (s.owned ? ' owned' : '') + (poor ? ' poor' : '') + (locked ? ' locked' : '');
    const rar = RARITY[it.rar || (it.kind === 'talent' ? 'epic' : 'rare')] || RARITY.rare;
    d.style.setProperty('--rc', rar.color);

    const levelTxt = (s.max > 1)
      ? ('Lv.' + (s.level || 0) + ' / ' + s.max + (s.target ? ' → ' + s.target : ''))
      : (s.owned ? '已拥有' : '');
    let stateTxt, stateCls;
    if(locked){ stateTxt = '需先 Lv.' + (s.target - 1); stateCls = 'locked'; }
    else if(s.owned && it.kind === 'weapon'){ stateTxt = (SAVE.weapon() === it.weapon) ? '已装备' : '装备'; stateCls = 'owned'; }
    else if(s.owned){ stateTxt = s.maxed ? '已满' : '已拥有'; stateCls = 'owned'; }
    else if(poor){ stateTxt = '夜钱不足'; stateCls = 'poor'; }
    else { stateTxt = it.kind === 'weapon' ? '解锁' : (s.level > 0 ? '升级' : '购买'); stateCls = 'buy'; }

    d.innerHTML =
      '<div class="sc-top"><span class="sc-name">' + it.name + '</span>'
      + '<span class="sc-id">' + it.id + '</span></div>'
      + '<div class="sc-desc">' + (it.desc || '') + '</div>'
      + '<div class="sc-meta"><span class="sc-lv">' + levelTxt + '</span>'
      + '<span class="sc-pill ' + stateCls + '">' + (s.owned && it.kind === 'weapon' ? stateTxt : (s.owned ? '已拥有' : (poor ? '夜钱不足' : it.price + ' 夜钱'))) + '</span></div>';

    const btn = document.createElement('button');
    btn.className = 'sc-btn ' + stateCls;
    btn.textContent = locked ? ('需 Lv.' + (s.target - 1)) : (s.owned ? (it.kind === 'weapon' ? (SAVE.weapon() === it.weapon ? '已装备' : '装备') : '已满') : (poor ? '夜钱不足' : '夜钱 ' + it.price));
    btn.disabled = locked || (s.owned && it.kind !== 'weapon') || (!s.owned && poor);
    btn.onclick = function(ev){
      ev.stopPropagation();
      audioInit();
      const ok = buyShopItem(tab.id, it.id);
      if(ok) renderShop();
    };
    d.appendChild(btn);
    // 技能：已拥有时可指定装配到 3 个技能槽
    if(it.kind === 'skill' && s.level > 0){
      const slots = SAVE.skillSlots();
      const equipped = slots.indexOf(it.skill) >= 0;
      const eq = document.createElement('button');
      eq.className = 'sc-btn sc-eq' + (equipped ? ' owned' : '');
      eq.textContent = equipped ? '已装配' : '装到技能槽';
      eq.onclick = function(ev){ ev.stopPropagation(); equipSkill(it.skill); renderShop(); };
      d.appendChild(eq);
    }
    d.onclick = function(){ if(!btn.disabled) btn.click(); };
    grid.appendChild(d);
  });

  body.appendChild(grid);
}

function buyShopItem(tabId, itemId){
  const tab = SHOP_TABS.find(function(t){ return t.id === tabId; });
  const it = tab && tab.items.find(function(x){ return x.id === itemId; });
  if(!it) return false;
  const s = itemStatus(it);
  if(s.locked){ SFX.deny(); toast('要先升级到 Lv.' + (s.target - 1)); return false; }
  if(s.owned && it.kind !== 'weapon'){ SFX.deny(); return false; }
  const money = SAVE.money();
  if(!s.owned && money < it.price){ SFX.deny(); toast('夜钱不够'); return false; }

  if(it.kind === 'weapon'){
    if(s.owned){ SAVE.setWeapon(it.weapon); SFX.pick(); toast('已装备 ' + it.name); return true; }
    SAVE.setMoney(money - it.price);
    SAVE.setWeaponLevel(it.weapon, 1);
    SAVE.setWeapon(it.weapon);
    SFX.buy();
    toast('解锁 ' + it.name);
    return true;
  }
  if(it.kind === 'weaponUp'){
    const target = it.targetLv || 2;
    SAVE.setMoney(money - it.price);
    SAVE.setWeaponLevel(it.weapon, target);
    SFX.levelup();
    toast(it.name + ' 升至 Lv.' + target);
    return true;
  }
  if(it.kind === 'card'){
    SAVE.setMoney(money - it.price);
    SAVE.setCardCount(it.card, Math.min(it.max || 2, s.level + 1));
    SFX.buy(); toast(it.name + ' 已买下');
    return true;
  }
  if(it.kind === 'skill'){
    SAVE.setMoney(money - it.price);
    SAVE.setSkillLevel(it.skill, Math.min(2, s.level + 1));
    SFX.levelup(); toast(it.name + ' ' + (s.level > 0 ? '升至 Lv.2' : '已解锁'));
    return true;
  }
  if(it.kind === 'gear'){
    SAVE.setMoney(money - it.price);
    SAVE.setGearLevel(it.gear, s.level + 1);
    SFX.buy(); toast(it.name + ' 已买下');
    return true;
  }
  if(it.kind === 'talent'){
    SAVE.setMoney(money - it.price);
    SAVE.setTalentLevel(it.talent, s.level + 1);
    SFX.levelup(); toast(it.name + ' Lv.' + (s.level + 1));
    return true;
  }
  return false;
}

/* ---------------- 宝箱 ---------------- */
function playChestOpen(type, cb){
  const def = CHEST_TYPES[type] || CHEST_TYPES.normal;
  SFX.chest();
  if(G) G.flash = Math.max(G.flash || 0, 0.10);
  setTimeout(function(){ if(cb) cb(); }, 420);
}

function openChestPanel(isTut, type, box){
  if(!G) return;
  if(!isTut && !box) return;
  if(isTut){ doOpenChest(true, 'normal', null); return; }
  const t = type || (box && box.type) || 'normal';
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;

  if(def.cost > 0 && G.silver < def.cost){
    SFX.hurt();
    noticeAt(G.x, G.y - 70, '银元不够', '#e08b82', 15);
    if(G.openAll) stopAllChests();
    return;
  }
  if(def.hpCost > 0){
    paused = true;
    const fromAll = !!G.openAll;
    openModal(def.name,
      '开它要割自己的血（' + Math.round(def.hpCost*100) + '% 上限）。里面的东西也更好。',
      '还是开', function(){ doOpenChest(false, t, box); },
      '算了', function(){
        showScreen(null); paused = false;
        if(fromAll) setTimeout(openAllChestStep, 90);
      });
    return;
  }
  doOpenChest(false, t, box);
}

function doOpenChest(isTut, t, box){
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;
  paused = true;
  if(def.cost > 0) G.silver -= def.cost;
  if(def.hpCost > 0){
    const loss = Math.round(G.maxHp * def.hpCost);
    G.hp = Math.max(1, G.hp - loss);
    shake(6, 0.2);
    burst(G.x, G.y - 30, '#c0392b', 16, 240, 3);
  }
  playChestOpen(t, function(){
    const opts = Rewards.roll(G, t, 3);
    showPick(def.name, def.sub || '三选一', opts, function(){
      if(isTut){ tutDone(); return; }
      if(box){
        const bi = G.chests.indexOf(box);
        if(bi >= 0) G.chests.splice(bi, 1);
      }
      G.cleared = true;
      if(typeof updateHud === 'function') updateHud();
      if(G.won) showResult(true);
      else if(G.openAll) setTimeout(openAllChestStep, 90);
    });
  });
}

function openAllChests(){
  if(!G || state !== 'game' || paused || cutting || G.over) return;
  const list = G.chests.slice();
  if(!list.length){ noticeAt(G.x, G.y - 70, '场上没有宝箱', '#8a9099', 14); return; }
  let silver = 0, blood = 0;
  list.forEach(function(b){
    const d = CHEST_TYPES[b.type] || CHEST_TYPES.normal;
    silver += d.cost || 0;
    blood += Math.round(G.maxHp * (d.hpCost || 0));
  });
  if(G.silver < silver){ SFX.hurt(); noticeAt(G.x, G.y - 70, '银元不够 · 全开要 ' + silver, '#e08b82', 15); return; }
  if(G.hp - blood < 1){ SFX.hurt(); noticeAt(G.x, G.y - 70, '血量不够 · 全开要割 ' + blood + ' 血', '#e08b82', 15); return; }
  const rank = { normal:0, ancient:1, cursed:2 };
  G.openAllQueue = list.slice().sort(function(a,b){ return (rank[a.type]||0) - (rank[b.type]||0); });
  G.openAll = true;
  noticeAt(G.x, G.y - 86, '一键开箱 · 共 ' + list.length + ' 个', '#e8b46a', 15);
  openAllChestStep();
}
function openAllChestStep(){
  if(!G || !G.openAll) return;
  const q = G.openAllQueue || [];
  while(q.length && G.chests.indexOf(q[0]) < 0) q.shift();
  if(!q.length){ stopAllChests(); return; }
  const box = q.shift();
  const t = box.type || 'normal';
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;
  if(def.cost > 0 && G.silver < def.cost){ noticeAt(G.x, G.y - 70, '银元不够 · 一键开箱中断', '#e08b82', 15); stopAllChests(); return; }
  if(def.hpCost > 0 && G.hp - Math.round(G.maxHp * def.hpCost) < 1){ noticeAt(G.x, G.y - 70, '血量不够 · 一键开箱中断', '#e08b82', 15); stopAllChests(); return; }
  openChestPanel(false, t, box);
}
function stopAllChests(){
  if(G){ G.openAll = false; G.openAllQueue = null; }
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 黑市 ---------------- */
function marketOpen(){
  if(!G || G.over || state !== 'game' || paused) return;
  if(G.marketUsed){ noticeAt(G.x, G.y - 70, '今夜黑市已经开过了', '#8a9099', 14); return; }
  openMarket();
}
function openMarket(){
  if(!G) return;
  paused = true;
  G.marketUsed = true;
  const opts = [
    { tag:'黑市 · 现银', name:'疗伤', desc:'回复 45 点 HP', cost:40, rar:'common',
      apply:function(){ G.hp = Math.min(G.maxHp, G.hp + 45); } },
    { tag:'黑市 · 现银', name:'暗牌', desc:'随机一张构筑卡', cost:70, rar:'rare',
      apply:function(){ const c = pick(CARDS); if(c) addCard(c.id); } },
    { tag:'黑市 · 现银', name:'递刀', desc:'随机已装技能 +1 级', cost:100, rar:'epic',
      apply:function(){ const owned = G.skills.filter(function(x){ return x; }); if(owned.length){ const t = pick(owned); t.lvl = Math.min(2, t.lvl+1); } else grantSkill(SKILL_IDS[0]); } },
    { tag:'黑市 · 卖血', name:'放血换牌', desc:'-25 HP，换一张随机构筑卡', blood:25, rar:'rare',
      apply:function(){ const c = pick(CARDS); if(c) addCard(c.id); } },
    { tag:'黑市 · 卖血', name:'放血换银', desc:'-40 HP，换 130 银元', blood:40, rar:'epic',
      apply:function(){ G.silver += 130; } },
    { tag:'走人', name:'不买了', desc:'把帘子放下，回去守夜。', rar:'common', apply:function(){} }
  ];
  showPick('局内黑市', '刀口舔血 · 现银 ' + Math.floor(G.silver) + ' · HP ' + Math.ceil(G.hp), opts, null);
}

/* ---------------- 三选一 ---------------- */
function showPick(title, sub, opts, onDone){
  paused = true;
  $('#pickTitle').textContent = title;
  $('#pickSub').textContent = sub;
  pickOnDone = onDone || null;
  const box = $('#pickChoices');
  box.innerHTML = '';
  opts.forEach(function(o, idx){
    const rar = RARITY[o.rar] || RARITY.common;
    const poor = (o.cost != null) && G.silver < o.cost;
    const tooWeak = (o.blood != null) && (G.hp <= o.blood + 1);
    const d = document.createElement('div');
    d.className = 'choice in ' + rar.key + ((poor || tooWeak) ? ' no' : '');
    d.style.animationDelay = (idx*60) + 'ms';
    d.innerHTML = '<div class="rar"></div>'
      + '<div class="rtag">' + rar.name + '</div>'
      + '<div class="tag">' + (o.tag || '') + '</div>'
      + '<div class="nm">' + (o.name || '') + '</div>'
      + '<div class="ds">' + (o.desc || '') + '</div>'
      + (o.levelText ? '<div class="lvtag">' + o.levelText + '</div>' : '')
      + (o.cost != null ? '<div class="cost">' + o.cost + ' 银元</div>' : '')
      + (o.blood != null ? '<div class="cost blood">-' + o.blood + ' HP</div>' : '');
    if(!(poor || tooWeak)){
      d.onclick = function(){
        audioInit();
        if(poor || tooWeak){ SFX.deny(); return; }
        if(o.blood != null){
          if(G.hp <= o.blood + 1){ SFX.deny(); return; }
          G.hp -= o.blood;
          G.hurtT = 0.2;
        }
        if(o.cost != null){
          if(G.silver < o.cost){ SFX.deny(); return; }
          G.silver -= o.cost;
        }
        try{ if(o.apply) o.apply(); }catch(e){ console.error('[pick]', e); }
        SFX.pick();
        showScreen(null);
        paused = false;
        const fn = pickOnDone;
        pickOnDone = null;
        if(fn) setTimeout(fn, 30);
        if(typeof updateHud === 'function') updateHud();
      };
    }
    box.appendChild(d);
  });
  showScreen('pick');
}

/* ---------------- 暂停 / 结算 ---------------- */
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
function fmtTime(s){
  const m = Math.floor(s/60), sec = Math.floor(s%60);
  return m + '分' + (sec < 10 ? '0' : '') + sec + '秒';
}
function endRunToHome(){
  if(!G){ homeScreen(); return; }
  const nights = Math.max(0, G.night - 1);
  const money = nights * 10;
  if(G.mode !== 'story') SAVE.setBestNight(Math.max(1, G.night));
  if(money > 0) SAVE.setMoney(SAVE.money() + money);
  G.over = true;
  paused = true;
  state = 'home';
  setHud(false);
  setTouch(false);
  const tut = $('#tut'); if(tut) tut.classList.remove('on');
  homeScreen();
}

function showResult(win){
  if(state === 'result' || !G) return;
  state = 'result';
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  G.over = true;
  setHud(false);
  setTouch(false);
  const tut = $('#tut'); if(tut) tut.classList.remove('on');
  if(window.QTE && QTE.isActive()) QTE.cancel('result');

  const nightsCleared = win ? (G.mode === 'story' ? G.totalNights : G.night) : Math.max(0, G.night - 1);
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
    const isMvp = (rank === 'S') && (G.hp >= G.maxHp || G.damageTaken === 0 || (mins < 8 && !G.usedRevive));
    if(isMvp) rank = 'MVP';
    money += 50 + (RANK_BONUS[rank] || 0);
    $('#resHead').textContent = (G.mode === 'story') ? '你走完了这条路' : ('你撑过了 ' + G.night + ' 夜');
    $('#resRateWrap').classList.remove('hidden');
    const rEl = $('#resRate');
    rEl.textContent = rank;
    rEl.style.color = RANK_COLOR[rank] || '#e8c85a';
    rEl.style.textShadow = '0 0 40px ' + (RANK_COLOR[rank] || '#e8c85a') + '66';
    const best = SAVE.best();
    if(!best || RANK_ORDER[rank] > RANK_ORDER[best]) SAVE.setBest(rank);
  } else {
    $('#resHead').textContent = '倒在第 ' + G.night + ' 夜';
    $('#resRateWrap').classList.add('hidden');
  }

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

  const relics = (G.relics || []).length, helpers = (G.helpers || []).length;
  $('#resStats').innerHTML =
      '<div class="stat"><div class="k">剩余 HP</div><div class="v">' + Math.round(clamp(G.hp/G.maxHp,0,1)*100) + '%</div></div>'
    + '<div class="stat"><div class="k">用时</div><div class="v">' + fmtTime(G.time) + '</div></div>'
    + '<div class="stat"><div class="k">击杀</div><div class="v">' + G.kills + '</div></div>'
    + '<div class="stat"><div class="k">遗物 / 帮手</div><div class="v">' + relics + ' / ' + helpers + '</div></div>';

  SAVE.setMoney(SAVE.money() + money);
  $('#resMoney').textContent = '夜钱 +' + money + '　（当前 ' + SAVE.money() + '）';
  showScreen('result');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('result');
}

/* ---------------- 物品 / 武器 ---------------- */
function renderWeapons(){
  if(!G || !G.weapons) return;
  const box = $('#hudWeapons');
  if(!box) return;
  const sig = G.weapons.join(',') + '|' + G.wIndex;
  if(box.dataset.sig !== sig){
    box.innerHTML = '';
    G.weapons.forEach(function(k, i){
      const d = document.createElement('div');
      d.className = 'islot weapon';
      d.dataset.i = i;
      d.innerHTML = '<div class="ik"></div><div class="in"></div><div class="idx">' + (i+1) + '</div>';
      box.appendChild(d);
    });
    box.dataset.sig = sig;
  }
  for(let i=0;i<box.children.length;i++){
    const el = box.children[i];
    const w = WEAPONS[G.weapons[i]];
    el.classList.toggle('on', i === G.wIndex);
    el.children[0].textContent = (w && w.name) ? w.name.slice(0, 2) : '—';
    const lv = SAVE.weaponLevel(G.weapons[i]) || 1;
    el.children[1].textContent = lv > 1 ? ('L' + lv) : '';
    el.title = w ? (w.name + '（' + (i+1) + '）') : '';
  }
}
function renderItems(){
  if(!G || !G.items) return;
  const box = $('#hudItems');
  if(!box) return;
  const n = G.items.length;
  if(box.dataset.sig !== ('n' + n)){
    box.innerHTML = '';
    for(let i=0;i<n;i++){
      const d = document.createElement('div');
      d.className = 'islot item';
      d.dataset.i = i;
      d.innerHTML = '<div class="ik"></div><div class="in"></div><div class="idx">' + String(i+1) + '</div>';
      box.appendChild(d);
    }
    box.dataset.sig = 'n' + n;
  }
  for(let i=0;i<n;i++){
    const el = box.children[i];
    const it = G.items[i];
    el.classList.toggle('empty', !it);
    el.classList.toggle('on', i === G.itemSel && !!it);
    if(it){
      const def = ITEMS[it.id] || {};
      el.children[0].textContent = def.short || '?';
      el.children[1].textContent = it.n > 1 ? ('x' + it.n) : '';
      el.title = (def.name || '') + '（E 使用）';
    } else {
      el.children[0].textContent = '';
      el.children[1].textContent = '';
      el.title = '';
    }
  }
}
function switchWeapon(i){
  if(!G || state !== 'game' || paused || G.over) return;
  if(i < 0 || i >= G.weapons.length) return;
  if(i === G.wIndex) return;
  G.wIndex = i;
  G.weapon = G.weapons[i];
  SAVE.setWeapon(G.weapons[i]);
  G.swing = null;
  G.atkCd = Math.max(G.atkCd || 0, 0.14);
  const w = WEAPONS[G.weapon];
  if(w){ noticeAt(G.x, G.y - 78, w.name, '#e8b46a', 14); SFX.pick(); }
  renderWeapons();
}
function cycleWeapon(dir){
  if(!G) return;
  const n = G.weapons.length;
  if(n < 2) return;
  switchWeapon((G.wIndex + (dir || 1) + n) % n);
}

/* ---------------- HUD ---------------- */
const STAR = '★';
function updateHud(){
  if(!G || state !== 'game') return;
  const isStory = G.mode === 'story';
  const nightTxt = isStory ? ('第 ' + G.night + ' / ' + G.totalNights + ' 夜') : ('第 ' + G.night + ' 夜');
  const hn = $('#hudNight'); if(hn && hn.textContent !== nightTxt) hn.textContent = nightTxt;

  let threat = '';
  if(G.nightMod) threat = G.nightMod.name;
  else {
    const stars = clamp(Math.ceil(G.threat || 1), 1, 6);
    for(let i=0;i<stars;i++) threat += STAR;
  }
  const th = $('#hudThreat');
  if(th && th.textContent !== threat) th.textContent = threat;

  const hpPct = clamp(G.hp/G.maxHp, 0, 1);
  const hf = $('#hitflash');
  if(hf) hf.style.background = G.flash > 0 ? ('rgba(255,242,214,' + clamp(G.flash * 2.0, 0, .22) + ')') : 'rgba(255,242,214,0)';
  const lh = $('#lowhp');
  if(lh) lh.classList.toggle('on', G.hp / G.maxHp < .35);
  const hp = $('#hudHp'); if(hp) hp.style.width = (hpPct*100).toFixed(1) + '%';
  const hpt = $('#hudHpTxt'); if(hpt) hpt.textContent = Math.ceil(G.hp) + ' / ' + Math.round(G.maxHp);
  const sil = $('#hudSilver'); if(sil) sil.textContent = '银元 ' + Math.floor(G.silver);
  const hel = $('#hudHelpers'); if(hel) hel.textContent = '帮手 ' + (G.helpers || []).length;

  const wn = $('#hudWeap');
  if(wn) wn.textContent = WEAPONS[G.weapon] ? WEAPONS[G.weapon].name : '';

  renderWeapons();
  renderItems();

  // BOSS 条
  const bb = $('#bossBar');
  if(bb){
    if(G.boss && !G.boss.dead){
      bb.classList.remove('hidden');
      const bn = $('#bossName'); if(bn) bn.textContent = G.boss.name || 'BOSS';
      const bp = $('#bossPhase'); if(bp) bp.textContent = (G.boss.phase >= 2 ? '二阶段' : '一阶段');
      const bh = $('#bossHp'); if(bh) bh.style.width = (clamp(G.boss.hp/G.boss.maxHp,0,1)*100).toFixed(1) + '%';
    } else {
      bb.classList.add('hidden');
    }
  }

  // buff 标签
  const buffBox = $('#hudBuffs');
  if(buffBox){
    const bits = [];
    if(G.nightMod) bits.push('<span class="buff">' + G.nightMod.name + '</span>');
    if((G.relics||[]).length) bits.push('<span class="buff relic">遗物 ' + G.relics.length + '</span>');
    if((G.curses||[]).length) bits.push('<span class="buff curse">诅咒 ' + G.curses.length + '</span>');
    if(G.shieldHp > 0) bits.push('<span class="buff shield">护盾 ' + Math.ceil(G.shieldHp) + '</span>');
    const sig = bits.join('');
    if(buffBox.dataset.sig !== sig){ buffBox.innerHTML = bits.join(''); buffBox.dataset.sig = sig; }
  }

  // 底部提示
  const nh = $('#nextHint');
  if(nh){
    const show = !!G.cleared && !paused && !G.over;
    nh.classList.toggle('on', show);
    let txt;
    if(G.chests.length){
      const n = G.chests.length;
      txt = (pmode === 'mobile')
        ? (G.skipChestWarn ? '再点一次 · 过夜' : n + ' 个宝箱未开 · 点此过夜')
        : (G.skipChestWarn ? '再按 L · 过夜' : n + ' 个宝箱未开 · F 开 / M 全开 / L 过夜');
    } else {
      txt = (pmode === 'mobile') ? '点这里 · 下一夜' : '按 L · 下一夜';
    }
    if(nh.textContent !== txt) nh.textContent = txt;
  }

  // 技能格
  const sk = $('#hudSkills');
  const keys = ['I','O','P'];
  if(sk){
    if(sk.dataset.built !== '1'){
      sk.innerHTML = keys.map(function(k){ return '<div class="slot"><div class="kk">' + k + '</div><div class="sn">空</div><div class="cdmask"></div></div>'; }).join('');
      sk.dataset.built = '1';
    }
    for(let i=0;i<3;i++){
      const el = sk.children[i];
      if(!el) continue;
      const s = G.skills[i];
      const nm = el.querySelector('.sn');
      const mask = el.querySelector('.cdmask');
      let lv = el.querySelector('.lv');
      let cd = el.querySelector('.cdtxt');
      if(!cd){ cd = document.createElement('div'); cd.className = 'cdtxt'; el.appendChild(cd); }
      if(s){
        el.classList.remove('empty');
        nm.textContent = SKILLS[s.id] ? SKILLS[s.id].name : '—';
        if(!lv){ lv = document.createElement('div'); lv.className = 'lv'; el.appendChild(lv); }
        lv.textContent = s.lvl > 1 ? '2' : '';
        const def = SKILLS[s.id];
        const totalCd = def ? def.cd * ST.cooldown : 1;
        mask.style.transform = 'scaleY(' + clamp((s.failCd || 0) > 0 ? (s.failCd/2.5) : (s.cd / Math.max(0.1,totalCd)), 0, 1) + ')';
        cd.textContent = (s.failCd || 0) > 0 ? '散' : (s.cd > 0.05 ? Math.ceil(s.cd) : '');
      } else {
        el.classList.add('empty');
        nm.textContent = '空';
        mask.style.transform = 'scaleY(0)';
        cd.textContent = '';
        if(lv) lv.textContent = '';
      }
    }
  }

  // 触屏按钮
  if(pmode === 'mobile'){
    const nearChest = G.chests.some(function(c){ return Math.abs(G.x - c.x) < 110; }) || (G.tutChest && G.tut && G.tut.ready && Math.abs(G.x - G.tutChest.x) < 110);
    const tu = $('#tUse'); if(tu) tu.classList.toggle('on', !!nearChest);
    const wdef = WEAPONS[G.weapon];
    const ai = $('#tAttackIcon'); if(ai) ai.textContent = wdef ? wdef.name.slice(0,1) : '刀';
    const names = ['tSkillQ','tSkillE','tSkillR'];
    for(let i=0;i<3;i++){
      const el = $('#' + names[i]);
      if(!el) continue;
      const s = G.skills[i];
      if(s && SKILLS[s.id]){
        const cd = Math.ceil(s.cd || 0);
        el.textContent = SKILLS[s.id].name.slice(0,2) + (cd > 0 ? ' ' + cd : '');
        el.classList.remove('dim');
        el.classList.toggle('ready', (s.cd || 0) <= 0.05 && (s.failCd||0) <= 0);
      } else {
        el.textContent = '—';
        el.classList.add('dim');
        el.classList.remove('ready');
      }
    }
    const td = $('#tDodge'); if(td) td.classList.toggle('dim', G.dodgeCd > 0.05);
  }
}
