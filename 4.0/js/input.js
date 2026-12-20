/* =========================================================
   输入：键鼠 / 触屏（固定摇杆 + 实体攻击键）/ 结印 / 界面绑定
   ========================================================= */
"use strict";

const joy = { active:false, id:null, bx:0, by:0, x:0, y:0, nx:0, ny:0 };
let attackHeld = false;
let joyBaseEl = null, joyKnobEl = null;

/* 触屏：抬手后的合成 click 会落在刚弹出的面板上（误点选项），开面板后短暂吞掉 click */
let uiClickGuardUntil = 0;
function guardClicks(ms){ uiClickGuardUntil = performance.now() + (ms || 360); }
document.addEventListener('click', function(e){
  if(uiClickGuardUntil && performance.now() < uiClickGuardUntil){
    e.preventDefault(); e.stopPropagation();
  }
}, true);

/* 4.0：危险堂口「减缓时间」按住判定（右键 / L / 触屏「缓」键） */
let slowMouseHeld = false, slowTouchHeld = false;
function refreshDangerSlow(){
  if(typeof dangerSlowHeld === 'undefined') return;
  dangerSlowHeld = !!(keys['KeyL'] || slowMouseHeld || slowTouchHeld);
}

/* ---------------- 交互 ---------------- */
function tryInteract(){
  if(!G || state !== 'game' || paused || G.over || cutting) return;
  if(G.danger && G.danger.active) return;
  if(window.QTE && QTE.isActive()) return;
  let near = null, best = 110;
  for(let i = 0; i < G.chests.length; i++){
    const d = Math.abs(G.x - G.chests[i].x);
    if(d < best){ best = d; near = G.chests[i]; }
  }
  if(near){ openChestPanel(false, null, near); return; }
  if(G.tutChest && G.tut && G.tut.ready && Math.abs(G.x - G.tutChest.x) < 110){ openChestPanel(true, 'normal', null); return; }
}

function immediateAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  if(window.QTE && QTE.isActive()) return;
  if(G.atkCd <= 0) playerAttack();
}

/* ESC 的唯一返回路径 */
function escBack(){
  const on = function(id){ const el = $('#' + id); return !!el && el.classList.contains('on'); };
  if(on('modal')){
    if(modalNoFn){ const fn = modalNoFn; modalNoFn = null; modalYesFn = null; fn(); }
    else if(state === 'game') showScreen('pause');
    else if(state === 'saves' || state === 'diff') showScreen(state === 'saves' ? 'saves' : 'diffSel');
    else if(state === 'settings') showScreen('settings');
    else showScreen('home');
    return;
  }
  if(on('confirmEnd')){ showScreen('pause'); return; }
  if(on('gacha')){ gachaExit(); return; }
  if(on('chestAsk')){ cancelChestAsk(); return; }
  if(on('night20')){ closeNight20Choice(); return; }
  if(on('dialog')) return;
  if(on('pick')) return;
  if(on('about')){ homeScreen(); return; }
  if(on('pause')){ resumeGame(); return; }
  if(state === 'game' && G && !G.over){
    if(window.QTE && QTE.isActive()) QTE.cancel('esc');
    openPause();
    return;
  }
  if(on('modeSel')){ if(pendingDiff) openDiffSelect(); else homeScreen(); return; }
  if(on('diffSel')){ openSaves(); return; }
  if(on('saves')){ homeScreen(); return; }
  if(on('result')){ settleResultOnLeave(); homeScreen(); return; }
  if(on('settings') || on('platform') || on('thanks')){ homeScreen(); return; }
  if(on('shop')){ homeScreen(); return; }
}

/* ---------------- 键鼠 ---------------- */
function setupInput(){
  window.addEventListener('keydown', function(e){
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if(cutting) return;
    keys[e.code] = true;

    // Fn+F11 / F11：全屏（浏览器自身也会处理 F11，这里兜底切换并保持画布自适应）
    if(e.code === 'F11'){
      e.preventDefault();
      if(!e.repeat) toggleFullscreen();
      return;
    }
    // Fn+F5 / F5：切换视角（平行 / 后方 / 前方），V 键同样可用
    if(e.code === 'F5'){
      e.preventDefault();
      if(!e.repeat && state === 'game' && G && !G.over) cycleView();
      return;
    }

    if(e.code === 'Escape' && !e.repeat){
      e.preventDefault();
      escBack();
      return;
    }
    // 剧情对话：数字键选答，空格/回车继续
    const dlgEl = $('#dialog');
    if(dlgEl && dlgEl.classList.contains('on') && !e.repeat){
      if(/^Digit[1-3]$/.test(e.code)){
        const btns = document.querySelectorAll('#dlgOpts .dopt');
        const b = btns[parseInt(e.code.slice(5), 10) - 1];
        if(b){ e.preventDefault(); b.click(); }
        return;
      }
      if(e.code === 'Space' || e.code === 'Enter'){
        const btns = document.querySelectorAll('#dlgOpts .dopt');
        if(btns.length === 1){ e.preventDefault(); btns[0].click(); }
        return;
      }
    }
    if(state !== 'game' || !G) return;
    if(paused || G.over) return;

    if(e.code === 'Space' && !e.repeat) edge.jump = true;
    if((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) edge.dodge = true;
    if((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) edge.jump = true;
    if(e.code === 'KeyK' && !e.repeat) marketOpen();
    if(e.code === 'KeyV' && !e.repeat) cycleView();
    if(e.code === 'KeyH' && !e.repeat){
      if(pmode === 'desktop' && !(window.QTE && QTE.isActive())) toggleFreeView();
    }
    if(e.code === 'KeyL' && !e.repeat && !(G && G.danger && G.danger.active)) nextNight();
    if(e.code === 'KeyL') refreshDangerSlow();
    if(/^Digit[1-6]$/.test(e.code) && !e.repeat) switchWeapon(parseInt(e.code.slice(5), 10) - 1);
    if(e.code === 'KeyI' && !e.repeat) edge.sk1 = true;
    if(e.code === 'KeyO' && !e.repeat) edge.sk2 = true;
    if(e.code === 'KeyP' && !e.repeat) edge.sk3 = true;
    if(e.code === 'KeyQ' && !e.repeat) edge.sk1 = true;
    if(e.code === 'KeyR' && !e.repeat) edge.sk2 = true;
    if(e.code === 'KeyE' && !e.repeat) edge.e = true;
    if(e.code === 'KeyF' && !e.repeat) tryInteract();
    if(e.code === 'KeyM' && !e.repeat) openChestAsk();
    if(e.code === 'KeyJ' && !e.repeat){ if(!(window.QTE && QTE.isActive())) immediateAttack(); }
    if(e.code === 'KeyT' && !e.repeat && window.QTE && QTE.isActive()) QTE.cancel('esc');
  });
  window.addEventListener('keyup', function(e){ keys[e.code] = false; refreshDangerSlow(); });
  window.addEventListener('blur', function(){
    for(const k in keys) keys[k] = false;
    slowMouseHeld = false; slowTouchHeld = false; refreshDangerSlow();
    attackHeld = false;
    joy.active = false; joy.nx = 0; joy.ny = 0;
  });

  /* 桌面鼠标：位置只用于瞄准，不参与镜头 */
  document.addEventListener('mousemove', function(e){
    if(pmode !== 'desktop') return;
    const p = toWorld(e);
    pointer.x = p.x; pointer.y = p.y;
    pointer.sx = e.clientX; pointer.sy = e.clientY;
  });
  cv.addEventListener('mousedown', function(e){
    if(e.button !== 0) return;
    audioInit();
    if(pmode !== 'desktop') return;
    const p = toWorld(e);
    pointer.x = p.x; pointer.y = p.y;
    pointer.sx = e.clientX; pointer.sy = e.clientY;
    if(state !== 'game' || paused || !G || G.over) return;
    if(window.QTE && QTE.isActive()) return;
    attackHeld = true;
    if(G){ G.facing = (p.x < G.x) ? -1 : 1; }
    immediateAttack();
  });
  document.addEventListener('mousedown', function(e){
    if(e.button === 2 && G && G.danger && G.danger.active){ slowMouseHeld = true; refreshDangerSlow(); }
  });
  document.addEventListener('mouseup', function(e){
    if(e.button === 0) attackHeld = false;
    if(e.button === 2){ slowMouseHeld = false; refreshDangerSlow(); }
  });
  cv.addEventListener('contextmenu', function(e){ e.preventDefault(); });
  cv.addEventListener('wheel', function(e){
    if(state !== 'game' || paused || !G || G.over) return;
    e.preventDefault();
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive:false });

  /* ---------------- 触屏 ---------------- */
  joyBaseEl = $('#joyBase');
  joyKnobEl = $('#joyKnob');

  function setJoyBaseActive(on){
    if(joyBaseEl) joyBaseEl.classList.toggle('on', !!on);
  }
  function joyCenter(){
    if(!joyBaseEl) return { x: 100, y: window.innerHeight - 100 };
    const r = joyBaseEl.getBoundingClientRect();
    return { x: r.left + r.width/2, y: r.top + r.height/2, r: r.width/2 };
  }
  function startJoy(e){
    if(pmode !== 'mobile' || state !== 'game' || paused || !G || G.over) return false;
    if(window.QTE && QTE.isActive()) return false;
    const c = joyCenter();
    joy.active = true;
    joy.id = e.pointerId;
    joy.bx = c.x; joy.by = c.y;
    const dx = e.clientX - c.x, dy = e.clientY - c.y;
    const d = Math.hypot(dx, dy), R = Math.max(30, c.r || 52);
    const k = d > R ? R/d : 1;
    joy.x = c.x + dx*k; joy.y = c.y + dy*k;
    const nd = Math.min(d, R) / R;
    if(d > 8){ joy.nx = (dx/d)*nd; joy.ny = (dy/d)*nd; }
    else { joy.nx = 0; joy.ny = 0; }
    if(joyKnobEl) joyKnobEl.style.transform = 'translate(' + (joy.x-c.x) + 'px,' + (joy.y-c.y) + 'px)';
    setJoyBaseActive(true);
    return true;
  }

  document.addEventListener('pointerdown', function(e){
    if(state !== 'game' || paused || cutting || !G || G.over) return;
    if(pmode !== 'mobile') return;
    if(e.target.closest && (e.target.closest('.tbtn') || e.target.closest('#pauseBtn') || e.target.closest('#qte'))) return;
    if(e.target.closest && (e.target.closest('#nextHint'))) return;
    audioInit();
    // 左下区域起手都是摇杆；其余位置不攻击（攻击只走实体键）
    if(e.clientX < window.innerWidth * 0.46 && e.clientY > window.innerHeight * 0.32){
      if(startJoy(e)) e.preventDefault();
    }
  }, { passive:false });

  document.addEventListener('pointermove', function(e){
    if(state !== 'game' || pmode !== 'mobile') return;
    if(joy.active && e.pointerId === joy.id){
      const c = joyCenter();
      const dx = e.clientX - c.x, dy = e.clientY - c.y;
      const d = Math.hypot(dx, dy), R = Math.max(30, c.r || 52);
      const k = d > R ? R/d : 1;
      joy.x = c.x + dx*k; joy.y = c.y + dy*k;
      const nd = Math.min(d, R) / R;
      if(d > 8){ joy.nx = (dx/d)*nd; joy.ny = (dy/d)*nd; }
      else { joy.nx = 0; joy.ny = 0; }
      if(joyKnobEl) joyKnobEl.style.transform = 'translate(' + (joy.x-c.x) + 'px,' + (joy.y-c.y) + 'px)';
    }
  });

  function endPointer(e){
    if(joy.active && e.pointerId === joy.id){
      joy.active = false; joy.id = null; joy.nx = 0; joy.ny = 0;
      if(joyKnobEl) joyKnobEl.style.transform = 'translate(0,0)';
      setJoyBaseActive(false);
    }
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  /* 实体按钮 */
  function bindBtn(sel, fn, opts){
    const el = $(sel);
    if(!el) return;
    el.addEventListener('pointerdown', function(ev){
      ev.stopPropagation();
      ev.preventDefault();
      audioInit();
      if(state === 'game' && !paused && !cutting && G && !G.over) fn(ev);
      else if(opts && opts.always) fn(ev);
    }, { passive:false });
  }

  // 大攻击键：按住连击
  const atk = $('#tAttack');
  if(atk){
    atk.addEventListener('pointerdown', function(ev){
      ev.stopPropagation(); ev.preventDefault(); audioInit();
      if(state !== 'game' || paused || !G || G.over) return;
      if(window.QTE && QTE.isActive()) return;
      attackHeld = true;
      atk.classList.add('press');
      buzz(8);
      immediateAttack();
    }, { passive:false });
    const release = function(){
      attackHeld = false;
      atk.classList.remove('press');
    };
    atk.addEventListener('pointerup', release);
    atk.addEventListener('pointercancel', release);
    atk.addEventListener('pointerleave', release);
  }
  document.addEventListener('pointerup', function(){ attackHeld = false; const a = $('#tAttack'); if(a) a.classList.remove('press'); });

  bindBtn('#tDodge', function(){ edge.dodge = true; });
  bindBtn('#tJump', function(){ edge.jump = true; });
  bindBtn('#tSkillQ', function(){ edge.sk1 = true; });
  bindBtn('#tSkillE', function(){ edge.sk2 = true; });
  bindBtn('#tSkillR', function(){ edge.sk3 = true; });
  bindBtn('#tUse', function(){ tryInteract(); });
  bindBtn('#tMarket', function(){ marketOpen(); });
  // 危险堂口触屏「缓」键：按住减缓时间
  const tSlow = $('#tSlow');
  if(tSlow){
    const down = function(ev){ ev.stopPropagation(); ev.preventDefault(); slowTouchHeld = true; refreshDangerSlow(); tSlow.classList.add('press'); };
    const up = function(){ slowTouchHeld = false; refreshDangerSlow(); tSlow.classList.remove('press'); };
    tSlow.addEventListener('pointerdown', down, { passive:false });
    tSlow.addEventListener('pointerup', up);
    tSlow.addEventListener('pointercancel', up);
    tSlow.addEventListener('pointerleave', up);
  }

  const nh = $('#nextHint');
  if(nh){
    nh.addEventListener('pointerdown', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      if(pmode !== 'mobile') return;
      audioInit();
      if(cutting) return;
      nextNight();
    });
  }
  const pb = $('#pauseBtn');
  if(pb){
    pb.addEventListener('pointerdown', function(ev){
      ev.stopPropagation(); ev.preventDefault();
      if(cutting) return;
      audioInit();
      openPause();
    });
  }
}

/* ---------------- 界面绑定 ---------------- */
function bindUI(){
  const on = function(id, fn){ const el = $('#' + id); if(el) el.onclick = fn; };

  on('optMobile', function(){ audioInit(); choosePlatform('mobile'); });
  on('optDesktop', function(){ audioInit(); choosePlatform('desktop'); });

  // r.c.2 启动选择屏：在线预览 / 下载本地exe（本地版：进入本地版 / 在线预览→GitHub Pages）
  on('lsOnline', function(){ audioInit(); launchEnter(); });
  on('lsLocal', function(){ audioInit(); launchEnter(); });
  on('lsExe', function(){ audioInit(); downloadLocalExe(); });
  on('lsPages', function(){ audioInit(); openPagesPreview(); });

  on('modalYes', function(){ if(modalYesFn) modalYesFn(); });
  on('modalNo', function(){ if(modalNoFn) modalNoFn(); });

  on('hmStart', function(){ audioInit(); pendingDiff = null; openSaves(); });
  on('hmShop', function(){ audioInit(); openShop(); });
  on('hmSet', function(){ audioInit(); openSettings(); });
  on('hmAbout', function(){ audioInit(); showScreen('about'); });

  // 存档 / 难度
  on('svNew', function(){ audioInit(); pendingDiff = null; openDiffSelect(); });
  on('svBack', function(){ audioInit(); homeScreen(); });
  on('dfBack', function(){ audioInit(); openSaves(); });
  on('mdStory', function(){
    audioInit();
    const d = pendingDiff || { id:(SAVE.data && SAVE.data.diff) || 'high', sub:(SAVE.data && SAVE.data.diffSub) || '' };
    pendingDiff = { id:d.id, sub:d.sub || '' };
    openGacha('story', d.id, d.sub || '', 'new');
  });
  on('mdStage', function(){
    audioInit();
    const d = pendingDiff || { id:(SAVE.data && SAVE.data.diff) || 'high', sub:(SAVE.data && SAVE.data.diffSub) || '' };
    pendingDiff = { id:d.id, sub:d.sub || '' };
    openGacha('endless', d.id, d.sub || '', 'new');
  });
  // 开局抽血：抽一次 / 重抽（同一个入口，按当前界面状态扣 40 夜钱）、确认、退出
  on('gcDraw', function(){ gachaRoll(); });
  on('gcRedraw', function(){ gachaRoll(); });
  on('gcConfirm', function(){ gachaConfirm(); });
  on('gcQuit', function(){ gachaExit(); });
  on('mdBack', function(){ audioInit(); if(pendingDiff) openDiffSelect(); else homeScreen(); });
  on('platBack', function(){ audioInit(); homeScreen(); });

  on('setBackTop', function(){ audioInit(); homeScreen(); });
  on('setBack', function(){ audioInit(); homeScreen(); });
  on('aboutClose', function(){ audioInit(); homeScreen(); });
  on('shopBack', function(){ audioInit(); homeScreen(); });
  on('thanksBack', function(){ audioInit(); homeScreen(); });

  // 设置：分段控件（视角 / 画质 / 操作方式）与开关
  const segs = document.querySelectorAll('#settings .seg');
  for(let i=0;i<segs.length;i++){
    (function(seg){
      seg.addEventListener('click', function(ev){
        const b = ev.target && ev.target.closest ? ev.target.closest('button[data-val]') : null;
        if(!b) return;
        audioInit();
        const key = seg.dataset.seg, val = b.dataset.val;
        if(key === 'view'){
          SAVE.setOpt('view', val);
          if(window.Renderer3D && Renderer3D.setView) Renderer3D.setView(val);
        } else if(key === 'quality'){
          SAVE.setOpt('quality', val);
          if(window.Renderer3D && Renderer3D.setQuality) Renderer3D.setQuality(val);
        } else if(key === 'mode'){
          const v = (val === 'mobile') ? 'mobile' : 'desktop';
          setPmode(v); SAVE.setPlatform(v);
          if(window.Renderer3D && Renderer3D.resize) Renderer3D.resize();
        }
        SFX.pick();
        renderSettings();
      });
    })(segs[i]);
  }
  const sws = document.querySelectorAll('#settings .sw');
  for(let i=0;i<sws.length;i++){
    (function(sw){
      sw.addEventListener('click', function(){
        audioInit();
        const key = sw.dataset.sw;
        if(key === 'sfx') SAVE.setSfx(!SAVE.sfx());
        else if(key === 'shake') SAVE.setShake(!SAVE.shake());
        else if(key === 'haptics') SAVE.setOpt('haptics', !SAVE.opt('haptics'));
        else if(key === 'aim') SAVE.setOpt('aimAssist', !SAVE.opt('aimAssist'));
        SFX.pick();
        renderSettings();
      });
    })(sws[i]);
  }
  on('setExport', function(){ audioInit(); exportSaveFile(); });
  on('viewBtn', function(e){ if(e) e.stopPropagation(); audioInit(); cycleView(); });
  on('setImport', function(){ audioInit(); const f = $('#importFile'); if(f){ f.value = ''; f.click(); } });
  const impFile = $('#importFile');
  if(impFile) impFile.addEventListener('change', function(){
    const f = impFile.files && impFile.files[0];
    if(f) importSaveFile(f);
  });
  on('setWipe', function(){
    openModal('清空存档', '夜钱、解锁、结局、旧档全部清掉，不能恢复。', '清空', function(){ SAVE.wipe(); location.reload(); }, '算了', function(){ showScreen('settings'); });
  });

  on('pResume', function(){ resumeGame(); });
  on('caManual', function(){ chestAskManual(); });
  on('caAuto', function(){ chestAskAuto(); });
  on('n20Next', function(){ night20TakeNext(); });
  on('n20Danger', function(){ night20TakeDanger(); });
  on('pEnd', function(){ audioInit(); showScreen('confirmEnd'); });
  on('ceYes', function(){ audioInit(); endRunToHome(); });
  on('ceSave', function(){
    audioInit();
    if(!G){ homeScreen(); return; }
    saveRunProgress();     // 按当前这局状态存一份旧档（读档从当前这一夜开头重打），随后回主页
    SFX.pick();
    homeScreen();
  });
  on('ceNo', function(){ showScreen('pause'); });

  on('resRevive', function(){
    audioInit();
    if(state !== 'result' || !G) return;
    if((G.reviveLeft || 0) > 0) reviveByItem();
    else if(G.canRespawn !== false) reviveFromNightOne();
  });
  on('resAgain', function(){
    audioInit();
    settleResultOnLeave();
    const mode = G ? G.mode : 'endless';
    const did = G ? G.diff : ((SAVE.data && SAVE.data.diff) || 'high');
    const sub = G ? (G.sub || '') : ((SAVE.data && SAVE.data.diffSub) || '');
    openGacha(mode, did, sub, 'again');   // 再来一局也要抽血；退出则回主页
  });
  on('resMode', function(){ audioInit(); settleResultOnLeave(); homeScreen(); });

  on('tutSkip', function(){ audioInit(); tutDone(); });

  // 物品/武器格用事件委托（内容由 ui 重建）
  const itemsBox = $('#hudItems');
  if(itemsBox){
    itemsBox.addEventListener('click', function(ev){
      const slot = ev.target.closest && ev.target.closest('.islot');
      if(!slot) return;
      const i = parseInt(slot.dataset.i || '0', 10);
      if(pmode === 'mobile') useItemAt(i);
      else { if(G) G.itemSel = i; renderItems(); }
    });
  }
  const weaponsBox = $('#hudWeapons');
  if(weaponsBox){
    weaponsBox.addEventListener('click', function(ev){
      const slot = ev.target.closest && ev.target.closest('.islot');
      if(!slot) return;
      switchWeapon(parseInt(slot.dataset.i || '0', 10));
    });
  }

  // 页面可见性：切后台自动暂停
  document.addEventListener('visibilitychange', function(){
    if(document.hidden && state === 'game' && G && !G.over && !paused) openPause();
  });
}
