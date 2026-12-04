/* =========================================================
   界面：Boot、平台选择、铺子、暂停、宝箱/黑市、结算、HUD
   ========================================================= */
"use strict";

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
    else setTimeout(platformSelect, 240);
  })(t0);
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
  pmode = mode;
  SAVE.setPlatform(mode);
  setTouch(mode === 'mobile');
  resize();   // 刷新横屏提示与缩放
  if(SAVE.tutorialDone()) openShop();
  else startRun();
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

/* ---------------- 铺子 ---------------- */
function openShop(){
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
  Object.keys(WEAPONS).forEach(function(k){
    const w = WEAPONS[k];
    const owned = wOwn.indexOf(k) >= 0;
    const d = document.createElement('div');
    d.className = 'wchip' + (wSel === k ? ' sel' : '');
    d.innerHTML = w.name + (owned ? '' : '<span class="p">' + w.price + ' 夜钱</span>');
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
function buildChoices(){
  const pool = [];

  CARDS.forEach(function(c){
    const cnt = G.cards[c.id] || 0;
    if(cnt >= 2) return;
    pool.push({
      tag: '构筑卡 · ' + c.flow,
      name: c.name,
      desc: c.desc,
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
      w: 3,
      apply: function(){ grantSkill(id); }
    });
  });

  const silverGain = 60 + G.night*8;
  pool.push({
    tag: '资源', name: '银元 ' + silverGain,
    desc: '局内黑市用现银', w: 3,
    apply: function(){ G.silver += silverGain; }
  });
  pool.push({
    tag: '补给', name: '疗伤',
    desc: '回复 30% 最大 HP', w: 3,
    apply: function(){ G.hp = Math.min(G.maxHp, G.hp + G.maxHp*0.3); }
  });

  return pool;
}

function weightedPick(pool, n){
  const out = [];
  const used = {};
  while(out.length < n && Object.keys(used).length < pool.length){
    let total = 0;
    for(let i=0;i<pool.length;i++) if(!used[i]) total += pool[i].w;
    let r = Math.random() * total;
    let idx = 0;
    for(let i=0;i<pool.length;i++){
      if(used[i]) continue;
      r -= pool[i].w;
      if(r <= 0){ idx = i; break; }
      idx = i;
    }
    used[idx] = true;
    out.push(pool[idx]);
  }
  return out;
}

function openChestPanel(isTut){
  if(!G || G.chestOpened) return;
  paused = true;
  const opts = weightedPick(buildChoices(), 3);
  showPick('宝箱', isTut ? '挑一件，然后开堂' : '挑一件带走', opts, function(){
    if(isTut){
      tutDone();
    } else {
      G.chestOpened = true;
      if(G.won) showResult(true);
      else nextNight();
    }
  });
}

function openMarket(){
  if(!G || G.silver < 40) return;   // 一件都买不起就不摆摊
  paused = true;
  const opts = [
    { tag:'黑市', name:'疗伤', desc:'回复 45 点 HP', cost:40,
      apply: function(){ G.hp = Math.min(G.maxHp, G.hp + 45); } },
    { tag:'黑市', name:'暗牌', desc:'随机一张构筑卡', cost:70,
      apply: function(){ addCard(pick(CARDS).id); } },
    { tag:'黑市', name:'递刀', desc:'随机已装技能 +1 级', cost:100,
      apply: function(){
        const owned = G.skills.filter(function(x){ return x; });
        if(owned.length){
          const t = owned[Math.floor(Math.random()*owned.length)];
          t.lvl = Math.min(2, t.lvl + 1);
        } else {
          grantSkill(SKILL_IDS[0]);
        }
      } },
    { tag:'走人', name:'不买了', desc:'留着银元也没用，但随你。', cost:null, apply: function(){} }
  ];
  showPick('局内黑市', '银元交易 · 现银 ' + Math.floor(G.silver), opts, null);
}

function showPick(title, sub, opts, onDone){
  $('#pickTitle').textContent = title;
  $('#pickSub').textContent = sub;
  const box = $('#pickChoices');
  box.innerHTML = '';

  opts.forEach(function(o){
    const poor = (o.cost != null) && G.silver < o.cost;
    const d = document.createElement('div');
    d.className = 'choice' + (poor ? ' no' : '');
    d.innerHTML = '<div class="tag">' + o.tag + '</div>'
      + '<div class="nm">' + o.name + '</div>'
      + '<div class="ds">' + o.desc + '</div>'
      + (o.cost != null ? '<div class="cost">' + o.cost + ' 银元</div>' : '');

    d.onclick = function(){
      if(poor) return;
      audioInit();
      if(o.cost != null) G.silver -= o.cost;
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
  G.iframe = Math.max(G.iframe, 0.35);   // 恢复时短暂无敌
}

/* ---------------- 结算 ---------------- */
function fmtTime(s){
  const m = Math.floor(s/60), sec = Math.floor(s%60);
  return m + '分' + (sec < 10 ? '0' : '') + sec + '秒';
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

    $('#resHead').textContent = '你撑过了 ' + G.totalNights + ' 夜';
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

  $('#resStats').innerHTML =
      '<div class="stat"><div class="k">剩余 HP</div><div class="v">'
      + Math.round(clamp(G.hp/G.maxHp, 0, 1)*100) + '%</div></div>'
    + '<div class="stat"><div class="k">用时</div><div class="v">' + fmtTime(G.time) + '</div></div>'
    + '<div class="stat"><div class="k">击杀</div><div class="v">' + G.kills + '</div></div>';

  SAVE.setMoney(SAVE.money() + money);
  $('#resMoney').textContent = '夜钱 +' + money + '　（当前 ' + SAVE.money() + '）';

  showScreen('result');
}

/* ---------------- HUD ---------------- */
function updateHud(){
  if(!G || state !== 'game') return;

  $('#hudNight').textContent = '第 ' + G.night + ' 夜';
  $('#hudHp').style.width = (clamp(G.hp/G.maxHp, 0, 1)*100) + '%';
  $('#hudHpTxt').textContent = Math.ceil(G.hp) + ' / ' + Math.round(G.maxHp);
  $('#hudSilver').textContent = '银元 ' + Math.floor(G.silver);
  $('#hudWeap').textContent = WEAPONS[G.weapon].name;

  const box = $('#hudSkills');
  if(box.dataset.built !== '1'){
    box.innerHTML = '<div class="slot"><div class="kk">Q</div><div class="sn">空</div><div class="cdmask"></div></div>'
                  + '<div class="slot"><div class="kk">E</div><div class="sn">空</div><div class="cdmask"></div></div>';
    box.dataset.built = '1';
  }

  for(let i=0;i<2;i++){
    const el = box.children[i];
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
      nm.textContent = SKILLS[s.id].name;
      if(!lv){
        lv = document.createElement('div');
        lv.className = 'lv';
        el.appendChild(lv);
      }
      lv.textContent = s.lvl > 1 ? '2' : '';
      mask.style.transform = 'scaleY(' + clamp(s.cd / SKILLS[s.id].cd, 0, 1) + ')';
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
    const near = (G.chest && dist(G, G.chest) < 80) || (G.tutChest && dist(G, G.tutChest) < 80);
    $('#tUse').classList.toggle('on', !!near);
    $('#tSkillQ').textContent = G.skills[0] ? SKILLS[G.skills[0].id].name.slice(0,2) : '—';
    $('#tSkillE').textContent = G.skills[1] ? SKILLS[G.skills[1].id].name.slice(0,2) : '—';
    $('#tSkillQ').classList.toggle('dim', !G.skills[0]);
    $('#tSkillE').classList.toggle('dim', !G.skills[1]);
    $('#tDodge').classList.toggle('dim', G.dodgeCd > 0.05);
  }
}
