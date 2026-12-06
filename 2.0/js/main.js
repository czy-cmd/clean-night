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
      try{ Renderer3D.setView(SAVE.opt('view') || 'threeQuarter'); }catch(e){}
    }
    if(!ok){
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#05080a;color:#e8e4da;display:flex;align-items:center;justify-content:center;text-align:center;padding:32px;font:14px/1.9 "Microsoft YaHei",sans-serif';
      box.innerHTML = '<div><b style="font-size:20px;color:#e8c85a">需要 WebGL</b><br><br>这个浏览器没有开启 WebGL，3D 夜码头无法渲染。<br>请换 Chrome / Edge / Safari 新版本，或打开硬件加速后再来。</div>';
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
  metrics(){
    return {
      state: state, paused: paused, pmode: pmode, fps: fpsShow,
      night: G ? G.night : 0, mode: G ? G.mode : '',
      enemies: G ? G.enemies.length : 0,
      helpers: G ? (G.helpers || []).length : 0,
      render: (window.Renderer3D && Renderer3D.debugMetrics) ? Renderer3D.debugMetrics() : null
    };
  },
  start(mode){ audioInit(); startRun(mode || 'endless'); },
  setNight(n){ if(!G) return; G.night = Math.max(1, n|0); beginNight(); },
  spawnBoss(id){ if(!G) return; spawnBoss(id); },
  spawnEnemy(type, n){ if(!G) return; for(let i=0;i<(n||1);i++) spawnEnemy(type || 'melee'); },
  rollChest(type, n){ if(!G) return []; return Rewards.roll(G, type || 'normal', n || 3); },
  setMoney(v){ SAVE.setMoney(v); },
  buy(tab, id){ return buyShopItem(tab, id); },
  qteStart(slot){ return window.QTE ? QTE.start(slot) : false; },
  qteClick(i){ return window.QTE ? QTE.clickArrow(i) : false; },
  qtePress(dir){ return window.QTE ? QTE.press(dir) : false; },
  castSkill(i, p){ castSkill(i, p || 1); },
  win(){ if(G){ G.won = true; showResult(true); } }
};
