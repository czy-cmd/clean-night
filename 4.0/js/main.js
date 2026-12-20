/* =========================================================
   入口：主循环（真实时间 → 慢放模拟 → 3D 渲染）
   ========================================================= */
"use strict";

let lastT = 0;
let fpsAcc = 0, fpsN = 0, fpsShow = 60;

function frame(t){
  if(!lastT) lastT = t;
  let dt = (t - lastT) / 1000;
  lastT = t;
  if(!isFinite(dt) || dt <= 0) dt = 1/60;
  if(dt > 0.08) dt = 0.08;       // 切后台回来不要一次模拟一大堆

  fpsAcc += dt; fpsN++;
  if(fpsAcc >= 0.5){ fpsShow = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

  /* 桌面技能结印：用真实时间走倒计时，暂停时冻结 */
  if(window.QTE && QTE.isActive()){
    QTE.update(dt);
  }

  if(state === 'game' && G){
    if(!paused && !G.over){
      const scale = (G.timeScale == null ? 1 : G.timeScale);
      simulate(dt * scale);
    }
    updateHud();
  } else if(state === 'menu' && G){
    // 菜单不跑模拟
  }

  if(window.Renderer3D){
    try{
      if(Renderer3D.sync) Renderer3D.sync(G, dt);
      if(Renderer3D.render) Renderer3D.render(dt);
    }catch(e){
      if(!window.__r3dErr){ window.__r3dErr = true; console.error('[3D]', e); }
    }
  }

  requestAnimationFrame(frame);
}

function bootMain(){
  if(window.Renderer3D && Renderer3D.init){
    const ok = Renderer3D.init(cv);
    if(ok){
      applyQualityFromSave();
      try{ Renderer3D.setView(SAVE.opt('view') || 'side'); }catch(e){}
    }
    if(!ok){
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#05080a;color:#e8e4da;display:flex;align-items:center;justify-content:center;text-align:center;padding:32px;font:14px/1.9 "Microsoft YaHei",sans-serif';
      box.innerHTML = '<div><b style="font-size:20px;color:#e8c85a">需要 WebGL</b><br><br>当前浏览器未启用 WebGL，无法渲染 3D 场景。<br>请换用新版 Chrome / Edge / Safari，或开启硬件加速。</div>';
      document.body.appendChild(box);
    }
  }
  setupInput();
  bindUI();
  boot();
  requestAnimationFrame(frame);
}

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', bootMain);
}else{
  bootMain();
}

/* 调试入口：?debug=1 时暴露，供自动化测试 */
window.CN2 = {
  get state(){ return state; },
  get G(){ return G; },
  get SAVE(){ return SAVE; },
  get gacha(){ return gachaCtx; },
  metrics(){
    return {
      state: state, paused: paused, pmode: pmode, fps: fpsShow,
      night: G ? G.night : 0, mode: G ? G.mode : '',
      enemies: G ? G.enemies.length : 0,
      helpers: G ? (G.helpers || []).length : 0,
      render: (window.Renderer3D && Renderer3D.debugMetrics) ? Renderer3D.debugMetrics() : null
    };
  },
  start(mode, diff, sub, hp){ audioInit(); startRun(mode || 'endless', diff, sub, null, hp); },
  launch(){ launchSelect(); },
  enter(){ launchEnter(); },
  launchInfo(){
    return {
      local: !!(window.CN_LOCAL && window.CN_LOCAL.on),
      saveLabel: (window.CN_LOCAL && window.CN_LOCAL.saveLabel) || '',
      setupUrl: CN_SETUP_URL, pagesUrl: CN_PAGES_URL, version: GAME_VERSION
    };
  },
  resume(id){ return resumeRun(id); },
  runs(){ return runsList(); },
  openSaves(){ openSaves(); },
  openDiff(){ openDiffSelect(); },
  setNight(n){ if(!G) return; G.night = Math.max(1, n|0); beginNight(); },
  hitSelf(n){ if(G) hitPlayer(n == null ? 99999 : n); },
  encrypt(id){ return encryptSaveData(id || SAVE.data); },
  decrypt(txt){ return decryptSaveText(txt); },
  spawnBoss(id){ if(!G) return; spawnBoss(id); },
  spawnEnemy(type, n){ if(!G) return; for(let i=0;i<(n||1);i++) spawnEnemy(type || 'melee'); },
  rollChest(type, n){ if(!G) return []; return Rewards.roll(G, type || 'normal', n || 3); },
  setMoney(v){ SAVE.setMoney(v); },
  buy(tab, id){ return buyShopItem(tab, id); },
  qteStart(slot){ return window.QTE ? QTE.start(slot) : false; },
  qteClick(i){ return window.QTE ? QTE.clickArrow(i) : false; },
  qtePress(dir){ return window.QTE ? QTE.press(dir) : false; },
  castSkill(i, p){ castSkill(i, p || 1); },
  win(){ if(G){ G.won = true; showResult(true); } },
  dlgState(){
    const el = $('#dialog');
    if(!el || !el.classList.contains('on') || !dlgCtx) return null;
    return {
      who: $('#dlgName') ? $('#dlgName').textContent : '',
      text: $('#dlgText') ? $('#dlgText').textContent : '',
      opts: Array.prototype.map.call(document.querySelectorAll('#dlgOpts .dopt'), function(b){ return b.textContent; }),
      story: G && G.story ? { obey:G.story.obey, defy:G.story.defy, flags:Object.keys(G.story.flags || {}) } : null
    };
  },
  dlgClick(i){
    const btns = document.querySelectorAll('#dlgOpts .dopt');
    if(btns[i]){ btns[i].click(); return true; }
    return false;
  },
  notices(){ const el = $('#gameNotice'); return el ? Array.prototype.map.call(el.children, function(n){ return n.textContent; }) : []; }
};
