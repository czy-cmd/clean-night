/* =========================================================
   输入：键鼠 / 触屏 → 统一成横版动作指令
   ========================================================= */
"use strict";

const joy = { active:false, id:null, bx:0, by:0, x:0, y:0, nx:0, ny:0, jumpSent:false };
const attackState = { active:false, id:null, held:false, x:0, y:0 };

function tryInteract(){
  if(!G || state !== 'game' || paused || G.over) return;
  // 就近开箱：场上可能同时有好几个
  let near = null, best = 96;
  for(let i = 0; i < G.chests.length; i++){
    const d = Math.abs(G.x - G.chests[i].x);
    if(d < best){ best = d; near = G.chests[i]; }
  }
  if(near && G.y > GROUND - 70){ openChestPanel(false, null, near); return; }
  if(G.tutChest && Math.abs(G.x - G.tutChest.x) < 96 && G.y > GROUND - 70){ edge.use = true; }
}

function immediateAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  if(G.atkCd <= 0){
    playerAttack();
    G.atkCd = WEAPONS[G.weapon].cd / ST.atkSpeed;
  }
}

/* ESC 的唯一返回路径，避免在不同界面里乱跳 */
function escBack(){
  const on = function(id){ const el = $('#' + id); return !!el && el.classList.contains('on'); };

  // 1. 确认框：等价于点「取消」
  if(on('modal')){
    if(modalNoFn){ const fn = modalNoFn; modalNoFn = null; modalYesFn = null; fn(); }
    else { showScreen(state === 'game' ? 'pause' : 'home'); }
    return;
  }
  if(on('confirmEnd')){ showScreen('pause'); return; }

  // 2. 三选一 / 开箱演出：必须选完，ESC 不生效
  if(on('pick') || on('openfx')) return;

  // 3. 关于页：从哪来回哪去
  if(on('about')){ homeScreen(); return; }

  // 4. 暂停页：ESC 继续游戏
  if(on('pause')){ resumeGame(); return; }

  // 5. 局内：ESC 打开暂停
  if(state === 'game' && G && !G.over){ openPause(); return; }

  // 6. 主页之外的面板：统一回主页
  if(on('modeSel')){ homeScreen(); return; }
  if(on('codex') || on('settings') || on('platform') || on('thanks') || on('result')){ homeScreen(); return; }
  if(on('shop')){
    if(shopFrom === 'home'){ homeScreen(); }
    else { state = 'platform'; showScreen('modeSel'); }
    return;
  }

  // 7. 剧情 / 无尽对话：剧情必须选，不返回
}

/* 「下一夜」小字是否被点到（视口坐标，留 8px 余量好点） */
function hintHit(cx, cy){
  const nh = $('#nextHint');
  if(!nh || !nh.classList.contains('on')) return false;
  const r = nh.getBoundingClientRect();
  if(!r.width || !r.height) return false;
  const pad = 8;
  return cx >= r.left - pad && cx <= r.right + pad
      && cy >= r.top - pad && cy <= r.bottom + pad;
}

function setupInput(){
  /* ---------- 键盘 ---------- */
  window.addEventListener('keydown', function(e){
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if(cutting) return;                     // 换夜黑屏期间不收输入
    keys[e.code] = true;

    // ESC：一律走一条清楚的返回路径
    if(e.code === 'Escape' && !e.repeat){
      e.preventDefault();
      escBack();
      return;
    }

    if(state !== 'game' || !G) return;

    if(!paused && !G.over){
      if(e.code === 'Space' && !e.repeat) edge.jump = true;
      if((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) edge.dodge = true;
      if((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) edge.jump = true;
      if(e.code === 'KeyK' && !e.repeat) marketOpen();
      if(e.code === 'KeyL' && !e.repeat) nextNight();
      if(/^Digit[1-4]$/.test(e.code) && !e.repeat) switchWeapon(parseInt(e.code.slice(5), 10) - 1);
      if(e.code === 'KeyI' && !e.repeat) edge.sk1 = true;
      if(e.code === 'KeyO' && !e.repeat) edge.sk2 = true;
      if(e.code === 'KeyP' && !e.repeat) edge.sk3 = true;
      if(e.code === 'KeyQ' && !e.repeat) edge.sk1 = true;   // 旧键位兼容
      if(e.code === 'KeyR' && !e.repeat) edge.sk2 = true;
      if(e.code === 'KeyE' && !e.repeat) edge.e = true;
      if(e.code === 'KeyF' && !e.repeat) tryInteract();
      if(e.code === 'KeyM' && !e.repeat) openAllChests();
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

    // 兜底：「下一夜」是可点的文字，万一这一下被画布抢走，也算点击过夜
    if(state === 'game' && G && !G.over && !paused && !cutting && hintHit(e.clientX, e.clientY)){
      nextNight();
      return;
    }

    const p = toWorld(e);
    pointer.x = p.x;
    pointer.y = p.y;
    if(pmode === 'desktop'){
      pointer.down = true;
      attackState.held = true;
      if(G){
        const wx = p.x + G.cam.x;
        G.facing = (wx < G.x) ? -1 : 1;
      }
      immediateAttack();
    }
  });
  window.addEventListener('mouseup', function(e){
    if(e.button !== 0) return;
    pointer.down = false;
    if(pmode === 'desktop') attackState.held = false;
  });
  cv.addEventListener('contextmenu', function(e){ e.preventDefault(); });
  cv.addEventListener('wheel', function(e){
    if(state !== 'game' || paused || !G || G.over) return;
    e.preventDefault();
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive:false });

  /* ---------- 指针（移动端） ---------- */
  document.addEventListener('pointerdown', function(e){
    if(state !== 'game' || paused || cutting || !G || G.over) return;
    if(pmode !== 'mobile') return;
    if(e.target.closest && e.target.closest('.tbtn')) return;
    audioInit();

    const p = toWorld(e);
    // 摇杆只在左下区域生成，免得压住左上的夜数/血条和右上的物品栏
    if(p.x < W*0.46 && p.y > H*0.34 && !joy.active){
      joy.active = true;
      joy.id = e.pointerId;
      joy.bx = p.x; joy.by = p.y;
      joy.x = p.x; joy.y = p.y;
      joy.nx = 0; joy.ny = 0;
      joy.jumpSent = false;
    } else if(!attackState.active){
      attackState.active = true;
      attackState.id = e.pointerId;
      attackState.held = true;
      attackState.x = p.x;
      attackState.y = p.y;
      // 点哪边打哪边
      const wx = p.x + G.cam.x;
      G.facing = (wx < G.x) ? -1 : 1;
      immediateAttack();
    }
  });

  document.addEventListener('pointermove', function(e){
    if(state !== 'game' || paused || pmode !== 'mobile') return;
    const p = toWorld(e);

    if(joy.active && e.pointerId === joy.id){
      const dx = p.x - joy.bx, dy = p.y - joy.by;
      const d = Math.hypot(dx,dy);
      const R = 66;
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
      joy.active = false; joy.id = null; joy.nx = 0; joy.ny = 0; joy.jumpSent = false;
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
      if(state === 'game' && !paused && !cutting && G && !G.over) fn();
    });
  }
  bindBtn('#tDodge', function(){ edge.dodge = true; });
  bindBtn('#tJump', function(){ edge.jump = true; });
  bindBtn('#tSkillQ', function(){ edge.sk1 = true; });
  bindBtn('#tSkillE', function(){ edge.sk2 = true; });
  bindBtn('#tUse', function(){ tryInteract(); });
  bindBtn('#tMarket', function(){ marketOpen(); });
  const nh = $('#nextHint');
  if(nh){
    // 只用 pointerdown：按下即响应，不受「按下与抬起必须在同一元素」的限制
    nh.addEventListener('pointerdown', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      audioInit();
      if(cutting) return;
      nextNight();
    });
    nh.addEventListener('mousedown', function(ev){ ev.stopPropagation(); });
    nh.addEventListener('touchstart', function(ev){ ev.stopPropagation(); }, { passive:true });
  }

  $('#pauseBtn').addEventListener('pointerdown', function(ev){
    ev.stopPropagation();
    if(cutting) return;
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

  $('#shopGo').onclick = function(){
    audioInit();
    if(shopFrom === 'home'){ state = 'platform'; showScreen('modeSel'); }
    else startRun('stage');
  };
  $('#shopMode').onclick = function(){
    openModal('切换操作方式', '回选择页会放弃铺子里的挑选，夜钱和已买的东西都会保留。',
      '去选择', function(){ platformSelect(); },
      '算了', function(){ showScreen('shop'); });
  };

  /* ---------- 主页 ---------- */
  $('#hmStart').onclick = function(){ audioInit(); showScreen('modeSel'); state = 'platform'; };
  $('#hmShop').onclick = function(){ audioInit(); openShop('home'); };
  $('#hmCodex').onclick = function(){ audioInit(); openCodex(); };
  $('#hmSet').onclick = function(){ audioInit(); openSettings(); };
  $('#hmAbout').onclick = function(){ audioInit(); aboutReturn = 'home'; showScreen('about'); };

  $('#mdStory').onclick = function(){ audioInit(); startRun('story'); };
  $('#mdStage').onclick = function(){ audioInit(); endlessIntro(); };
  $('#mdBack').onclick = function(){ homeScreen(); };
  $('#platBack').onclick = function(){ homeScreen(); };

  /* ---------- 图鉴 ---------- */
  $('#cxClose').onclick = function(){ audioInit(); homeScreen(); };

  /* ---------- 设置 ---------- */
  $('#setModeBtn').onclick = function(){
    audioInit();
    setPmode(pmode === 'mobile' ? 'desktop' : 'mobile');
    SAVE.setPlatform(pmode);
    resize();
    renderSettings();
  };
  $('#setSfxBtn').onclick = function(){
    audioInit();
    SAVE.setSfx(!SAVE.sfx());
    renderSettings();
  };
  $('#setShakeBtn').onclick = function(){
    audioInit();
    SAVE.setShake(!SAVE.shake());
    renderSettings();
  };
  $('#setWipe').onclick = function(){
    openModal('清空存档', '夜钱、解锁、结局记录全部清掉，不能恢复。',
      '清空', function(){ SAVE.wipe(); location.reload(); },
      '算了', function(){ showScreen('settings'); });
  };
  $('#setBack').onclick = function(){ audioInit(); homeScreen(); };

  $('#pResume').onclick = function(){ resumeGame(); };
  $('#aboutClose').onclick = function(){ homeScreen(); };
  $('#pEnd').onclick = function(){ audioInit(); endRunToHome(); };
  $('#ceNo').onclick = function(){ showScreen('pause'); };
  $('#ceYes').onclick = function(){ endRunToHome(); };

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
