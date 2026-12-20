/* =========================================================
   技能结印：桌面端 4~12 箭头 / 4~8 秒 / 按 W A S D 依次输入
   ========================================================= */
"use strict";

const QTE = (function(){
  const FALLBACK = { min:4, max:12, baseTime:4, perArrow:0.5, failCd:2.5, slowmo:0.35, wrongPenalty:0.55, maxPower:0.25 };
  function cfg(){
    const src = (typeof QTE_CFG !== 'undefined') ? QTE_CFG : null;
    const out = {};
    for(const k in FALLBACK) out[k] = (src && src[k] != null) ? src[k] : FALLBACK[k];
    return out;
  }
  const DIRS = ['up','down','left','right'];
  const GLYPH = { up:'▲', down:'▼', left:'◀', right:'▶' };
  const DIR_KEY = { up:'W', down:'S', left:'A', right:'D' };
  const KEY_DIR = { KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right' };
  let st = null;
  let escBound = false;

  function el(id){ return document.getElementById(id); }
  function ensureDom(){
    let box = el('qte');
    if(!box){
      box = document.createElement('div');
      box.id = 'qte';
      box.innerHTML = '<div class="qtebox"><div class="qtehead"><span id="qteTitle">结印</span><span id="qteTimer">4.0s</span></div>'
        + '<div class="qtebar"><i id="qteBar"></i></div><div class="qtetrack" id="qteTrack"></div>'
        + '<div class="qtehint" id="qteHint">按 W A S D 依次输入，错键扣 0.55 秒，超时散印</div></div>';
      document.body.appendChild(box);
    }
    ['qteTitle','qteTimer','qteBar','qteTrack','qteHint'].forEach(function(id){
      if(!el(id)){
        const d = document.createElement('div'); d.id = id;
        (el('qte') || document.body).appendChild(d);
      }
    });
    box.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(4,8,12,.52);pointer-events:none;';
    return box;
  }
  function show(){
    const box = ensureDom();
    box.classList.remove('hidden');
    box.style.display = 'flex';
  }
  function hide(){
    const box = el('qte');
    if(box){ box.classList.add('hidden'); box.style.display = 'none'; }
    const tr = el('qteTrack'); if(tr) tr.innerHTML = '';
  }

  function totalDuration(n){ const c = cfg(); return c.baseTime + (n - 4) * c.perArrow; }

  function start(slot){
    if(st) return false;
    if(typeof pmode === 'undefined' || pmode !== 'desktop') return false;
    if(typeof state === 'undefined' || state !== 'game' || paused || !G || G.over) return false;
    if(!G.skills || !G.skills[slot]) return false;
    const skill = G.skills[slot];
    if(!skill || skill.cd > 0 || (skill.failCd || 0) > 0) return false;
    const def = (typeof SKILLS !== 'undefined') ? SKILLS[skill.id] : null;
    if(!def) return false;
    const c = cfg();
    const n = clamp(4 + randi(0, 1 + Math.floor(def.cd / 2) + (skill.lvl || 1) * 2), c.min, c.max);
    const dur = totalDuration(n);
    const arrows = [];
    for(let i=0;i<n;i++) arrows.push({ dir: DIRS[Math.floor(Math.random()*DIRS.length)], i:i });
    st = {
      slot: slot, skill: skill, def: def, arrows: arrows, index: 0,
      timeLeft: dur, total: dur,
      prev: (G.timeScale == null ? 1 : G.timeScale),
      night: G.night, paused: false
    };
    G.qte = { slot: slot, arrows: arrows, index: 0, timeLeft: dur, total: dur, power: 1 };
    G.timeScale = c.slowmo;
    G.qtePower = 1;
    ensureDom();
    const title = el('qteTitle');
    if(title) title.textContent = def.name + '　结印';
    const hint = el('qteHint');
    if(hint) hint.textContent = '共 ' + n + ' 式　按 W A S D 依次输入，错键扣 0.55 秒，超时散印';
    renderArrows();
    updateTimerUi();
    show();
    SFX.qteTick();
    bindEsc();
    return true;
  }

  function renderArrows(){
    if(!st) return;
    const track = el('qteTrack');
    if(!track) return;
    track.innerHTML = '';
    track.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:center;max-width:min(92vw,720px);margin:16px auto 4px;';
    st.arrows.forEach(function(a, i){
      const b = document.createElement('div');
      b.className = 'qte-arrow' + (i === 0 ? ' cur' : '') + (i < st.index ? ' done' : '');
      b.dataset.i = i; b.dataset.dir = a.dir;
      b.innerHTML = '<span class="d">' + GLYPH[a.dir] + '</span><span class="k">' + DIR_KEY[a.dir] + '</span><span class="n">' + (i+1) + '</span>';
      b.style.cssText = 'width:58px;height:58px;border:1px solid rgba(232,200,90,.55);background:rgba(14,20,26,.92);color:#e8c85a;'
        + 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;font-family:inherit;'
        + 'transition:transform .08s,border-color .1s,background .1s;border-radius:6px;pointer-events:none;';
      track.appendChild(b);
    });
    updateActive();
  }
  function updateActive(){
    if(!st) return;
    const track = el('qteTrack'); if(!track) return;
    for(let i=0;i<track.children.length;i++){
      const b = track.children[i];
      b.classList.toggle('cur', i === st.index);
      b.classList.toggle('done', i < st.index);
      if(i === st.index){ b.style.borderColor = '#ffcf5a'; b.style.background = 'rgba(60,48,16,.95)'; b.style.transform = 'scale(1.06)'; }
      else if(i < st.index){ b.style.borderColor = 'rgba(110,200,160,.4)'; b.style.background = 'rgba(14,26,22,.9)'; b.style.transform = 'none'; }
      else { b.style.borderColor = 'rgba(232,200,90,.35)'; b.style.background = 'rgba(14,20,26,.92)'; b.style.transform = 'none'; }
    }
  }
  function updateTimerUi(){
    if(!st) return;
    const c = cfg();
    const tm = el('qteTimer'); if(tm) tm.textContent = Math.max(0, st.timeLeft).toFixed(1) + 's';
    const bar = el('qteBar');
    if(bar){
      bar.style.width = (clamp(st.timeLeft / st.total, 0, 1) * 100).toFixed(1) + '%';
      bar.style.height = '100%';
      bar.style.display = 'block';
      bar.style.background = 'linear-gradient(90deg,#7a6216,#ffcf5a)';
      bar.style.transition = 'width .08s linear';
    }
    const box = el('qte');
    if(box && !box.querySelector('.qtebox')){}
  }

  function wrongPenalty(){
    if(!st) return false;
    const c = cfg();
    st.timeLeft = Math.max(0, st.timeLeft - c.wrongPenalty);
    if(G && G.qte) G.qte.timeLeft = st.timeLeft;
    SFX.qteFail();
    buzz(18);
    shake(4, .12);
    const box = el('qte');
    if(box){ box.style.boxShadow = 'inset 0 0 120px rgba(180,40,30,.45)'; setTimeout(function(){ if(box) box.style.boxShadow = 'none'; }, 220); }
    const cur = el('qteTrack') && el('qteTrack').children[st.index];
    if(cur){ cur.style.transform = 'scale(.92)'; setTimeout(function(){ if(cur) cur.style.transform = 'scale(1.06)'; }, 110); }
    updateTimerUi();
    if(st.timeLeft <= 0) fail('timeout');
    return false;
  }
  function pressDir(dir){
    if(!st || paused || !dir) return false;
    if(dir !== st.arrows[st.index].dir) return wrongPenalty();
    st.index++;
    if(G && G.qte) G.qte.index = st.index;
    SFX.qteTick();
    buzz(6);
    updateActive();
    if(st.index >= st.arrows.length){ success(); return true; }
    return true;
  }
  function clickArrow(i){
    if(!st || paused) return false;
    if(i == null || i < 0 || i >= st.arrows.length) return false;
    if(i !== st.index) return wrongPenalty();
    return pressDir(st.arrows[i].dir);
  }
  function success(){
    if(!st) return;
    const c = cfg();
    const cur = st;
    const power = 1 + c.maxPower * clamp(cur.timeLeft / cur.total, 0, 1);
    if(G){
      G.qtePower = power;
      if(G.skills[cur.slot] === cur.skill){ cur.skill.failCd = 0; }
    }
    const perfect = (cur.timeLeft / cur.total) >= .55;
    gameNotice(perfect ? '完美结印' : '结印成功', perfect ? '#ffe9a3' : '#e8b46a');
    burst(G.x, G.y - 30, perfect ? '#ffe9a3' : '#e8b46a', 42, 300, 4.4, { ring: 190 });
    if(perfect) SFX.perfect(); else SFX.qteGood();
    cleanup();
    try{ castSkill(cur.slot, power); }catch(e){ console.error('[QTE cast]', e); }
  }

  function fail(reason){
    if(!st) return;
    const cur = st;
    const c = cfg();
    if(G && G.skills[cur.slot] === cur.skill){
      cur.skill.failCd = c.failCd;
    }
    if(G){ G.qte = null; }
    gameNotice('结印失败', '#e08b82');
    if(G) burst(G.x, G.y - 30, '#c04a3a', 28, 250, 3.2, { ring: 130 });
    SFX.qteFail();
    cleanup();
  }

  function cleanup(){
    const cur = st;
    st = null;
    escUnbind();
    hide();
    if(G){
      if(G.qte && cur && G.qte.slot === cur.slot) G.qte = null;
      if(cur && G.timeScale === cfg().slowmo) G.timeScale = cur.prev;
    }
  }

  function cancel(reason){
    if(!st) return false;
    if(reason === 'pause'){ return true; }
    fail(reason || 'cancel');
    return true;
  }

  function update(dt){
    if(!st) return false;
    if(paused){
      const box = el('qte'); if(box) box.style.display = 'none';
      return true;
    }
    const visibleBox = el('qte'); if(visibleBox && visibleBox.style.display === 'none') visibleBox.style.display = 'flex';
    if(!G || G.over || typeof state === 'undefined' || state !== 'game'){ cancel('state'); return false; }
    if(G.night !== st.night){ cancel('night'); return false; }
    if(pmode !== 'desktop'){ cancel('platform'); return false; }
    if(G.skills[st.slot] !== st.skill){ cancel('skill'); return false; }
    st.timeLeft -= Math.max(0, dt);
    if(st.timeLeft <= 0){ st.timeLeft = 0; updateTimerUi(); fail('timeout'); return false; }
    updateTimerUi();
    if(G.qte){
      G.qte.timeLeft = st.timeLeft;
      G.qte.power = 1 + cfg().maxPower * clamp(st.timeLeft / st.total, 0, 1);
    }
    // 当前箭头脉冲
    const track = el('qteTrack');
    if(track && track.children[st.index]){
      const b = track.children[st.index];
      b.style.transform = 'scale(' + (1.04 + Math.sin(performance.now()/110) * .05).toFixed(3) + ')';
    }
    return true;
  }

  function bindEsc(){
    if(escBound) return;
    escBound = true;
    document.addEventListener('keydown', keyCapture, true);
  }
  function escUnbind(){
    if(!escBound) return;
    escBound = false;
    document.removeEventListener('keydown', keyCapture, true);
  }
  function keyCapture(e){
    if(!st) return;
    if(e.code === 'Escape'){
      if(paused) return;
      e.preventDefault(); e.stopPropagation();
      if(typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      cancel('escape');
      return;
    }
    const dir = KEY_DIR[e.code];
    if(dir){
      if(paused) return;
      e.preventDefault(); e.stopPropagation();
      if(typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      if(e.repeat) return;
      pressDir(dir);
    }
  }

  function debugStart(slot){
    if(st) cleanup();
    return start(slot);
  }

  return {
    start, update, clickArrow, press: pressDir, cancel,
    isActive: function(){ return !!st; },
    debugStart, debugClick: clickArrow,
    _cfg: cfg
  };
})();

window.QTE = QTE;
