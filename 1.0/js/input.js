/* =========================================================
   输入：InputAdapter（键鼠 / 触屏），统一成同一套战斗指令
   ========================================================= */
"use strict";

/* 移动摇杆 / 攻击指针（触屏与鼠标模拟共用） */
const joy = { active:false, id:null, bx:0, by:0, x:0, y:0, nx:0, ny:0 };
const attackState = { active:false, id:null, held:false, x:0, y:0 };

function tryInteract(){
  if(!G || state !== 'game' || paused || G.over) return;
  if(G.chest && dist(G, G.chest) < 90){ openChestPanel(false); return; }
  if(G.tutChest && dist(G, G.tutChest) < 90){ edge.use = true; }
}

/* 按下即出手，避免触屏快速点击丢帧 */
function immediateAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  if(G.atkCd <= 0){
    playerAttack();
    G.atkCd = WEAPONS[G.weapon].cd / ST.atkSpeed;
  }
}

function setupInput(){
  /* ---------- 键盘 ---------- */
  window.addEventListener('keydown', function(e){
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    keys[e.code] = true;

    if(state !== 'game' || !G) return;

    if(!paused && !G.over){
      if(e.code === 'Space' && !e.repeat) edge.dodge = true;
      if(e.code === 'KeyQ' && !e.repeat) edge.q = true;
      if(e.code === 'KeyE' && !e.repeat) edge.e = true;
      if(e.code === 'KeyF' && !e.repeat) tryInteract();
      if(e.code === 'Escape' && !e.repeat) openPause();
    } else if(e.code === 'Escape' && !e.repeat){
      if($('#pause').classList.contains('on')) resumeGame();
      else if($('#about').classList.contains('on')) showScreen('pause');
      else if($('#confirmEnd').classList.contains('on')) showScreen('pause');
    }
  });
  window.addEventListener('keyup', function(e){ keys[e.code] = false; });
  window.addEventListener('blur', function(){
    for(const k in keys) keys[k] = false;
    attackState.held = false;
    joy.active = false; joy.nx = 0; joy.ny = 0;
  });

  /* ---------- 鼠标（电脑端） ---------- */
  cv.addEventListener('mousemove', function(e){
    const p = toWorld(e);
    pointer.x = p.x;
    pointer.y = p.y;
  });
  cv.addEventListener('mousedown', function(e){
    if(e.button !== 0) return;
    audioInit();
    const p = toWorld(e);
    pointer.x = p.x;
    pointer.y = p.y;
    if(pmode === 'desktop'){
      pointer.down = true;
      attackState.held = true;
      if(G) G.aim = norm(p.x - G.x, p.y - G.y);
      immediateAttack();
    }
  });
  window.addEventListener('mouseup', function(e){
    if(e.button !== 0) return;
    pointer.down = false;
    if(pmode === 'desktop') attackState.held = false;
  });
  cv.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  /* ---------- 指针（移动端，含鼠标模拟） ---------- */
  document.addEventListener('pointerdown', function(e){
    if(state !== 'game' || paused || !G || G.over) return;
    if(pmode !== 'mobile') return;
    if(e.target.closest && e.target.closest('.tbtn')) return;
    audioInit();

    const p = toWorld(e);
    if(p.x < W*0.46 && !joy.active){
      joy.active = true;
      joy.id = e.pointerId;
      joy.bx = p.x; joy.by = p.y;
      joy.x = p.x; joy.y = p.y;
      joy.nx = 0; joy.ny = 0;
    } else if(!attackState.active){
      attackState.active = true;
      attackState.id = e.pointerId;
      attackState.held = true;
      attackState.x = p.x;
      attackState.y = p.y;
      G.aim = norm(p.x - G.x, p.y - G.y);
      immediateAttack();
    }
  });

  document.addEventListener('pointermove', function(e){
    if(state !== 'game' || paused || pmode !== 'mobile') return;
    const p = toWorld(e);

    if(joy.active && e.pointerId === joy.id){
      const dx = p.x - joy.bx, dy = p.y - joy.by;
      const d = Math.hypot(dx,dy);
      const R = 70;
      const k = (d > R) ? R/d : 1;
      joy.x = joy.bx + dx*k;
      joy.y = joy.by + dy*k;
      const nd = Math.min(d, R) / R;
      if(d > 6){ joy.nx = (dx/d)*nd; joy.ny = (dy/d)*nd; }
      else { joy.nx = 0; joy.ny = 0; }
    }
    if(attackState.active && e.pointerId === attackState.id){
      attackState.x = p.x;
      attackState.y = p.y;
    }
  });

  function endPointer(e){
    if(pmode !== 'mobile') return;
    if(joy.active && e.pointerId === joy.id){
      joy.active = false; joy.id = null; joy.nx = 0; joy.ny = 0;
    }
    if(attackState.active && e.pointerId === attackState.id){
      attackState.active = false; attackState.id = null; attackState.held = false;
    }
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  /* ---------- 触屏按钮 ---------- */
  function bindBtn(sel, fn){
    $(sel).addEventListener('pointerdown', function(ev){
      ev.stopPropagation();
      ev.preventDefault();
      audioInit();
      if(state === 'game' && !paused && G && !G.over) fn();
    });
  }
  bindBtn('#tDodge', function(){ edge.dodge = true; });
  bindBtn('#tSkillQ', function(){ edge.q = true; });
  bindBtn('#tSkillE', function(){ edge.e = true; });
  bindBtn('#tUse', function(){ tryInteract(); });

  $('#pauseBtn').addEventListener('pointerdown', function(ev){
    ev.stopPropagation();
    audioInit();
    openPause();
  });
}

/* ---------------- 界面事件 ---------------- */
function bindUI(){
  $('#optMobile').onclick = function(){ audioInit(); choosePlatform('mobile'); };
  $('#optDesktop').onclick = function(){ audioInit(); choosePlatform('desktop'); };

  $('#modalYes').onclick = function(){ if(modalYesFn) modalYesFn(); };
  $('#modalNo').onclick = function(){ if(modalNoFn) modalNoFn(); };

  $('#shopGo').onclick = function(){ audioInit(); startRun(); };
  $('#shopMode').onclick = function(){
    openModal('切换操作方式', '回选择页会放弃铺子里的挑选，夜钱和已买的东西都会保留。',
      '去选择', function(){ platformSelect(); },
      '算了', function(){ showScreen('shop'); });
  };

  $('#pResume').onclick = function(){ resumeGame(); };
  $('#pAbout').onclick = function(){ showScreen('about'); };
  $('#aboutClose').onclick = function(){ showScreen('pause'); };
  $('#pEnd').onclick = function(){ showScreen('confirmEnd'); };
  $('#ceNo').onclick = function(){ showScreen('pause'); };
  $('#ceYes').onclick = function(){
    showScreen(null);
    showResult(false);
  };

  $('#resAgain').onclick = function(){ audioInit(); openShop(); };
  $('#resMode').onclick = function(){ platformSelect(); };
  $('#resDone').onclick = function(){ state = 'thanks'; showScreen('thanks'); };
  $('#thanksBack').onclick = function(){ boot(); };

  $('#tutSkip').onclick = function(){
    if(!G || !G.tut) return;
    audioInit();
    tutDone();
  };
}
