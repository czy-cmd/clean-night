/* =========================================================
   界面：Boot / 主页 / 存档 / 难度 / 模式 / 设置（r.c.3 重做） / 铺子 5 页签 /
        宝箱·黑市 / 结算 / HUD / 对话 / 提示
   ========================================================= */
"use strict";

let modalYesFn = null, modalNoFn = null;
let aboutReturn = 'home';
let shopTab = 'blade';
let storyLock = false;
let pickOnDone = null;
let pendingDiff = null;
let gachaCtx = null;    // 开局抽血：{ mode, diff, sub, origin, free, paid, hp, rolling }
let gachaLoop = null;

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
    else setTimeout(function(){ launchSelect(); }, 220);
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
  if(v) v.textContent = (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v4.0 - r.c. 2';
}
/* ---------------- 启动选择屏（r.c.2）：在线预览（GitHub Pages）/ 下载本地exe ---------------- */
function cnLocalOn(){ return !!(window.CN_LOCAL && window.CN_LOCAL.on); }
function launchSelect(){
  state = 'launch';
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  setHud(false);
  setTouch(false);
  showScreen('launchSel');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  document.body.classList.toggle('local-on', cnLocalOn());
  const v = $('#lsVer');
  if(v) v.textContent = (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v4.0 - r.c. 2';
  const note = $('#lsNote');
  if(note){
    if(cnLocalOn()){
      const lab = (window.CN_LOCAL && window.CN_LOCAL.saveLabel) || 'data\\save.json';
      note.textContent = '已安装本地版 · 存档写入 ' + lab + '（JSON 文件）· 托盘图标右键可打开存档目录或退出';
    }else{
      note.textContent = '本地版：下载安装程序 → 运行安装 → 桌面 / 开始菜单「码头·清夜」→ 托盘常驻的本地服务挂网页，存档写入 data\\save.json；在线版存档留在浏览器 localStorage';
    }
  }
}
/* 本地版启动屏的「在线预览」：新标签打开 GitHub Pages；在线版的「在线预览」= 就在当前 GitHub Pages 进游戏 */
function openPagesPreview(){
  window.open(CN_PAGES_URL, '_blank', 'noopener');
}
function downloadLocalExe(){
  // 跨域 a[download] 会被浏览器忽略，交给 GitHub Release 的附件响应头触发下载；新标签触发，当前页保留
  const a = document.createElement('a');
  a.href = CN_SETUP_URL;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.download = 'CleanNight-Setup.exe';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ if(a.parentNode) a.parentNode.removeChild(a); }, 0);
  if(typeof toast === 'function') toast('已开始下载 CleanNight-Setup.exe，运行安装即可');
}
function launchEnter(){
  if(!SAVE.platform()) platformSelect();
  else homeScreen();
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
  const dd = resolveDiff(
    pendingDiff ? pendingDiff.id : ((SAVE.data && SAVE.data.diff) || 'high'),
    pendingDiff ? pendingDiff.sub : ((SAVE.data && SAVE.data.diffSub) || '')
  );
  const chip = $('#mdDiff');
  if(chip){
    chip.style.setProperty('--dc', dd.color);
    chip.innerHTML = '<span class="mdc-dot"></span><span class="mdc-name">' + diffTag(dd) + '</span>'
      + '<span class="mdc-num">' + dd.min + '~' + dd.max + ' 只 / 夜</span>'
      + '<span class="mdc-flag ' + (dd.respawn ? 'ok' : 'no') + '">' + (dd.respawn ? '可复活' : '阵亡删档') + '</span>';
  }
}

/* ---------------- 开局抽血（r.c.6） ----------------
   选完难度 → 选完模式 → 抽血：前 3 次免费，之后每次重抽 40 夜钱、不限次数（只要付得起），10~1000 随机；
   抽到的数就是本局初始最大 HP（回满），行装 / 强化的加血在此基础上叠加。
   抽完显示 重抽 / 确认 / 退出；不可跳过（至少抽一次才能开局）。 */
const GACHA_COST = 40;
const GACHA_FREE = 3;
const GACHA_HP_MIN = 10;
const GACHA_HP_MAX = 1000;

function gachaStopRoll(){
  if(gachaLoop){ clearTimeout(gachaLoop); gachaLoop = null; }
  if(gachaCtx) gachaCtx.rolling = false;
}
function openGacha(mode, diffId, subId, origin){
  gachaStopRoll();
  audioInit();
  const dd = resolveDiff(diffId, subId);
  mode = (mode === 'story') ? 'story' : 'endless';
  gachaCtx = {
    mode: mode, diff: dd.id, sub: dd.subId, origin: origin || 'new',
    free: GACHA_FREE, paid: 0, hp: null, rolling: false
  };
  state = 'gacha';
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  setHud(false);
  setTouch(false);
  showScreen('gacha');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  const sub = $('#gcSub');
  if(sub) sub.textContent = diffTag(dd) + ' · ' + runModeName(mode) + '　—　抽到多少血，本局初始最大 HP 就是多少';
  renderGacha();
}
function renderGacha(){
  const c = gachaCtx;
  if(!c) return;
  const money = SAVE.money();
  const canPay = money >= GACHA_COST;
  const freeLeft = c.free;
  const canDraw = freeLeft > 0 || canPay;
  const rolling = !!c.rolling;
  const drawn = c.hp != null;
  const num = $('#gcNum'), mc = $('#gcMoney'), lf = $('#gcLeft'), tip = $('#gcTip');
  if(mc) mc.textContent = money;
  if(lf) lf.textContent = freeLeft;
  if(num && !rolling){ num.textContent = drawn ? c.hp : '？'; num.classList.toggle('idle', !drawn); }
  const draw = $('#gcDraw'), re = $('#gcRedraw'), ok = $('#gcConfirm');
  if(draw){
    draw.classList.toggle('hidden', drawn);
    draw.disabled = rolling || !canDraw;
    draw.textContent = freeLeft > 0 ? '抽一次 · 免费' : (canPay ? ('抽一次 · ' + GACHA_COST + ' 夜钱') : '夜钱不足 40');
  }
  if(re){
    re.classList.toggle('hidden', !drawn);
    re.disabled = rolling || !canDraw;
    re.textContent = freeLeft > 0 ? '重抽 · 免费' : (canPay ? ('重抽 · ' + GACHA_COST + ' 夜钱') : '夜钱不足 40');
  }
  if(ok){
    ok.classList.toggle('hidden', !drawn);
    ok.disabled = rolling || !drawn;
    ok.textContent = '确　认';
  }
  const quit = $('#gcQuit'); if(quit) quit.disabled = false;
  if(tip){
    if(!drawn){
      tip.textContent = freeLeft > 0
        ? ('前 ' + GACHA_FREE + ' 次免费 · 之后每次重抽 ' + GACHA_COST + ' 夜钱 · 血量 ' + GACHA_HP_MIN + '~' + GACHA_HP_MAX + ' 随机')
        : (canPay ? ('免费次数已用完 · 点「抽一次」花 ' + GACHA_COST + ' 夜钱开始') : ('夜钱不足 ' + GACHA_COST + '，只能退出。'));
    } else if(freeLeft > 0){
      tip.textContent = '抽到 ' + c.hp + ' 血 · 还可免费重抽 ' + freeLeft + ' 次，之后 ' + GACHA_COST + ' 夜钱一次，或确认开局';
    } else if(canPay){
      tip.textContent = '抽到 ' + c.hp + ' 血 · 免费次数用完，之后每次重抽 ' + GACHA_COST + ' 夜钱（不限次数），或确认开局';
    } else {
      tip.textContent = '抽到 ' + c.hp + ' 血 · 免费次数用完且夜钱不足 ' + GACHA_COST + '，只能确认或退出';
    }
  }
}
function gachaRoll(){
  const c = gachaCtx;
  if(!c || c.rolling || state !== 'gacha') return;
  const free = c.free > 0;
  const cost = free ? 0 : GACHA_COST;
  if(SAVE.money() < cost) return;
  audioInit();
  if(free) c.free--;
  else { c.paid++; SAVE.setMoney(SAVE.money() - cost); }
  c.rolling = true;
  const num = $('#gcNum');
  if(num) num.classList.remove('idle');
  renderGacha();
  let ticks = 0;
  const total = 12;
  const step = function(){
    if(!gachaCtx || gachaCtx !== c || state !== 'gacha'){ gachaLoop = null; return; }
    ticks++;
    if(ticks < total){
      if(num) num.textContent = randi(GACHA_HP_MIN, GACHA_HP_MAX);
      if(typeof SFX !== 'undefined' && SFX.qteTick) SFX.qteTick();
      const p = ticks / total;
      gachaLoop = setTimeout(step, 40 + Math.round(70 * p * p));
    } else {
      gachaLoop = null;
      c.rolling = false;
      c.hp = randi(GACHA_HP_MIN, GACHA_HP_MAX);
      renderGacha();
      if(num){ num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop'); }
      if(typeof SFX !== 'undefined' && SFX.coin) SFX.coin();
    }
  };
  gachaLoop = setTimeout(step, 50);
}
function gachaConfirm(){
  const c = gachaCtx;
  if(!c || c.rolling || state !== 'gacha' || c.hp == null) return;
  audioInit();
  SFX.pick();
  const hp = c.hp, mode = c.mode, diff = c.diff, sub = c.sub;
  gachaStopRoll();
  gachaCtx = null;
  pendingDiff = null;
  startRun(mode, diff, sub, null, hp);
}
function gachaExit(){
  const c = gachaCtx;
  if(!c) return;
  const origin = c.origin;
  gachaStopRoll();
  gachaCtx = null;
  audioInit();
  SFX.deny();
  if(origin === 'again'){ homeScreen(); return; }
  openModeSelect();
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
  if(hint) hint.textContent = (d === 'mobile' ? '触屏设备' : '键鼠设备') + '，可在设置里切换';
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

/* 提示语句：Minecraft 声音字幕样式，左下角堆叠（新条目从下往上） */
function gameNotice(text, color, ms){
  if(!text) return;
  const box = $('#gameNotice');
  if(!box) return;
  const life = ms || 1900;
  const kids = box.children;
  for(let i=0;i<kids.length;i++){
    const k = kids[i];
    if(k.dataset && k.dataset.txt === text){
      if(k._t) clearTimeout(k._t);
      k.classList.remove('out'); k.classList.remove('hit'); void k.offsetWidth; k.classList.add('hit');
      k._t = setTimeout(function(){
        k.classList.add('out');
        setTimeout(function(){ if(k.parentNode) k.parentNode.removeChild(k); }, 300);
      }, life);
      return;
    }
  }
  const d = document.createElement('div');
  d.className = 'gnotice';
  d.dataset.txt = text;
  const s = document.createElement('span'); s.className = 'gs'; s.textContent = '›';
  const t = document.createElement('span'); t.className = 'gt'; t.textContent = text;
  d.appendChild(s); d.appendChild(t);
  if(color) d.style.color = color;
  box.appendChild(d);
  while(box.children.length > 5) box.removeChild(box.firstChild);
  d._t = setTimeout(function(){
    d.classList.add('out');
    setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 300);
  }, life);
}
/* 兼容旧 noticeAt(x, y, text, color, size) 调用：忽略坐标，走字幕提示 */
function noticeAt(x, y, text, color, size){ gameNotice(text, color); }

function toast(txt){ gameNotice(txt, '#f2f2f2', 1500); }

/* ---------------- 剧情：多轮分支对话 ---------------- */
let dlgCtx = null;
function storyBeat(){
  if(!G) return;
  const idx = clamp(G.night - 1, 0, (STORY.dialogue || []).length - 1);
  const tree = STORY.dialogue && STORY.dialogue[idx];
  if(!tree){ paused = false; showScreen(null); beginNight(); return; }
  paused = true;
  startDialogue(tree, function(){
    paused = false;
    showScreen(null);
    beginNight();
  });
}
function startDialogue(tree, onDone){
  if(!G.story) G.story = { obey:0, defy:0, flags:{}, seen:{} };
  if(!G.story.flags) G.story.flags = {};
  if(!G.story.seen) G.story.seen = {};
  dlgCtx = { tree:tree, onDone:onDone };
  showDialogueNode(tree.start);
  showScreen('dialog');
}
function showDialogueNode(id){
  if(!dlgCtx) return;
  const node = dlgCtx.tree.nodes[id];
  if(!node){ endDialogue(); return; }
  const cast = (STORY.cast && STORY.cast[node.who]) || null;
  const dlg = $('#dialog');
  const nameEl = $('#dlgName'), textEl = $('#dlgText'), box = $('#dlgOpts');
  if(nameEl) nameEl.textContent = cast ? cast.name : (STORY.guide || '');
  if(dlg){
    dlg.classList.toggle('you', node.who === 'you');
    dlg.style.setProperty('--who', (cast && cast.color) || '#e0bd85');
  }
  if(textEl) textEl.textContent = node.text || '';
  if(node.reward && !G.story.seen[id]){
    G.story.seen[id] = 1;
    if(node.reward.silver){ G.silver += node.reward.silver; SFX.coin(); }
    if(node.reward.item && typeof addItem === 'function'){ addItem(node.reward.item, node.reward.n || 1); SFX.pick(); }
    if(typeof updateHud === 'function') updateHud();
  }
  if(!box) return;
  box.innerHTML = '';
  const mk = function(txt, fn){
    const b = document.createElement('button');
    b.className = 'dopt';
    b.textContent = txt;
    b.onclick = fn;
    box.appendChild(b);
    return b;
  };
  if(node.choices && node.choices.length){
    node.choices.forEach(function(c, i){
      const b = mk((i + 1) + '　' + c.say, function(){ chooseDialogue(c); });
      b.dataset.k = String(i + 1);
    });
  } else {
    const b = mk(node.end ? '进夜' : '继续', function(){ chooseDialogue(node.end ? null : { next: node.next }); });
    b.classList.add('dnext');
  }
}
function chooseDialogue(c){
  if(!dlgCtx) return;
  audioInit();
  SFX.pick();
  if(c && c.add && G && G.story){
    if(c.add.obey) G.story.obey += c.add.obey;
    if(c.add.defy) G.story.defy += c.add.defy;
  }
  if(c && c.flag && G && G.story) G.story.flags[c.flag] = 1;
  if(!c || !c.next){ endDialogue(); return; }
  showDialogueNode(c.next);
}
function endDialogue(){
  const ctx = dlgCtx;
  dlgCtx = null;
  if(ctx && ctx.onDone) ctx.onDone();
}
function storyEnding(win){
  if(!win) return STORY.endings.dead;
  const f = (G && G.story && G.story.flags) || {};
  // 4.0 新增两个分支结局（由第 9 夜 / 第 8-9 夜的选择决定）
  if(f.bookBurned) return STORY.endings.clean;
  if(f.tookLamp) return STORY.endings.lamp;
  const o = G.story.obey, d = G.story.defy;
  if(o + d === 0) return STORY.endings.mixed;
  if(o >= d && d === 0) return STORY.endings.obey;
  if(d > o) return STORY.endings.defy;
  return STORY.endings.mixed;
}

/* ---------------- 图标（Lucide Icons · ISC License，取自 GitHub 仓库 lucide-icons/lucide，内联） ---------------- */
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
const ICON = {
  sliders: SVG_OPEN + '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>',
  save: SVG_OPEN + '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/></svg>',
  skull: SVG_OPEN + '<path d="m12.5 17-.5-1-.5 1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/></svg>',
  gamepad: SVG_OPEN + '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5"/></svg>',
  monitor: SVG_OPEN + '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>',
  volume: SVG_OPEN + '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>',
  crosshair: SVG_OPEN + '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/></svg>',
  download: SVG_OPEN + '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg>',
  upload: SVG_OPEN + '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg>',
  trash: SVG_OPEN + '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>',
  rotate: SVG_OPEN + '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>'
};

/* ---------------- 存档（Minecraft 式：创建新的存档 / 使用旧档） ---------------- */
function fmtWhen(ts){
  if(!ts) return '';
  const d = new Date(ts), p = function(n){ return (n < 10 ? '0' : '') + n; };
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function openSaves(){
  state = 'saves';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('saves');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  if(window.QTE && QTE.isActive()) QTE.cancel('saves');
  renderSaves();
}
function renderSaves(){
  const box = $('#svList');
  if(!box) return;
  box.innerHTML = '';
  const list = runsList().slice().sort(function(a, b){ return (b.updated || 0) - (a.updated || 0); });
  if(!list.length){
    const e = document.createElement('div');
    e.className = 'sv-empty';
    e.innerHTML = '<div class="sv-empty-ic">' + ICON.save + '</div>'
      + '<div class="sv-empty-t">还没有存档</div>'
      + '<div class="sv-empty-d">点下面的「创建新的存档」，挑个难度下码头。</div>';
    box.appendChild(e);
    return;
  }
  list.forEach(function(r){
    const dd = resolveDiff(r.diff, r.diffSub);
    const modeName = runModeName(r.mode);
    const prog = r.mode === 'story' ? ('第 ' + (r.night || 1) + ' / ' + STORY.nights + ' 夜') : ('第 ' + (r.night || 1) + ' 夜');
    const c = document.createElement('div');
    c.className = 'sv-card';
    c.dataset.id = r.id;
    c.style.setProperty('--dc', dd.color);
    c.innerHTML =
      '<div class="sv-emblem"><span>' + (r.mode === 'story' ? '剧' : '尽') + '</span></div>'
      + '<div class="sv-main">'
      +   '<div class="sv-name">' + r.name + '</div>'
      +   '<div class="sv-meta">'
      +     '<span class="sv-tag sv-diff">' + diffTag(dd) + '</span>'
      +     '<span class="sv-tag">' + modeName + '</span>'
      +     '<span class="sv-prog">' + prog + '</span>'
      +     '<span class="sv-time">' + fmtWhen(r.updated) + '</span>'
      +   '</div>'
      + '</div>'
      + '<div class="sv-acts">'
      +   '<button type="button" class="btn gold sv-go">进入</button>'
      +   '<button type="button" class="btn danger sv-del">删除</button>'
      + '</div>';
    const go = c.querySelector('.sv-go'), del = c.querySelector('.sv-del');
    if(go) go.onclick = function(ev){ ev.stopPropagation(); audioInit(); resumeRun(r.id); };
    if(del) del.onclick = function(ev){
      ev.stopPropagation(); audioInit();
      openModal('删除存档', '「' + r.name + '」已到' + prog + '，删掉就找不回来了。', '删除', function(){
        dropRunSave(r.id);
        showScreen('saves');
        renderSaves();
        SFX.deny();
      }, '算了', function(){ showScreen('saves'); });
    };
    c.onclick = function(ev){
      if(ev.target && ev.target.closest && ev.target.closest('.sv-del')) return;
      audioInit();
      resumeRun(r.id);
    };
    box.appendChild(c);
  });
}

/* ---------------- 难度选择（新建存档第二步） ---------------- */
function openDiffSelect(){
  state = 'diff';
  paused = true;
  setHud(false);
  setTouch(false);
  showScreen('diffSel');
  if(window.Renderer3D && Renderer3D.setMode) Renderer3D.setMode('menu');
  renderDiffList();
}
function renderDiffList(){
  const box = $('#dfList');
  if(!box) return;
  box.innerHTML = '';
  DIFFICULTIES.forEach(function(d){
    const cur = SAVE.data && SAVE.data.diff === d.id;
    const card = document.createElement('div');
    card.className = 'df-card' + (d.subs ? ' has-sub' : '') + (cur ? ' cur' : '');
    card.dataset.diff = d.id;
    card.style.setProperty('--dc', d.color);
    card.innerHTML =
      '<div class="df-top"><span class="df-name">' + d.name + '</span><span class="df-cn">' + d.cn + '</span></div>'
      + '<div class="df-count">' + d.desc + '</div>'
      + '<div class="df-tip">' + d.tip + '</div>'
      + '<div class="df-flag ' + (d.respawn ? 'ok' : 'no') + '">' + (d.respawn ? '可复活' : '阵亡删档') + '</div>'
      + (d.subs ? '<div class="df-subs">' + d.subs.map(function(s){
          return '<button type="button" class="df-sub" data-sub="' + s.id + '"><b>' + s.name + '</b><span>' + s.desc + '</span></button>';
        }).join('') + '<div class="df-subwarn">XHigh 阵亡即删档；还魂 / 船票可原地复活</div></div>' : '');
    card.onclick = function(ev){
      const sb = (ev.target && ev.target.closest) ? ev.target.closest('.df-sub') : null;
      audioInit();
      if(sb){
        ev.stopPropagation();
        pendingDiff = { id: d.id, sub: sb.dataset.sub };
        SFX.pick();
        openModeSelect();
        return;
      }
      if(d.subs){ card.classList.toggle('open'); SFX.pick(); return; }
      pendingDiff = { id: d.id, sub: '' };
      SFX.pick();
      openModeSelect();
    };
    box.appendChild(card);
  });
}

/* ---------------- 设置（r.c.3 重做） ---------------- */
function openSettings(){
  state = 'settings';
  paused = true;
  showScreen('settings');
  renderSettings();
  setStatus('', '');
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
  gameNotice(freeView ? '自由视角：攻击已锁定' : '自由视角关闭，攻击恢复', freeView ? '#e8c85a' : '#9fd0b8');
  SFX.pick();
}

/* ---------------- 3.0 评分版（右半屏，伤害越高评级越高） ---------------- */
const RANKS = [
  { name:'F',    color:'#8b98a3', dmg:0 },
  { name:'E',    color:'#8fc46a', dmg:80 },
  { name:'D',    color:'#55c9c0', dmg:180 },
  { name:'C',    color:'#5aa7f0', dmg:320 },
  { name:'B',    color:'#8a7df0', dmg:500 },
  { name:'A',    color:'#c77df0', dmg:720 },
  { name:'S',    color:'#ffcf5a', dmg:980 },
  { name:'SS',   color:'#ff9a4a', dmg:1280 },
  { name:'SSS',  color:'#ff5a4a', dmg:1620 },
  { name:'SSS+', color:'#ffe36a', dmg:2000 }
];
function rateRankIdx(dmg){
  let idx = 0;
  for(let i=0;i<RANKS.length;i++) if(dmg >= RANKS[i].dmg) idx = i;
  return idx;
}
function cycleView(){
  // 4.0：只保留 平行视角 / 背后视角 两种
  const cur = (SAVE.opt('view') === 'back') ? 'back' : 'side';
  const next = (cur === 'back') ? 'side' : 'back';
  const names = { side:'平行视角', back:'背后视角' };
  SAVE.setOpt('view', next);
  if(window.Renderer3D && Renderer3D.setView) Renderer3D.setView(next);
  renderSettings();
  SFX.pick();
  toast(names[next] || next);
}

function setStatus(msg, color){
  const el = $('#setStatus');
  if(!el) return;
  el.textContent = msg || '';
  el.style.color = color || '#9fd0b8';
  el.classList.toggle('on', !!msg);
  if(el._t){ clearTimeout(el._t); el._t = 0; }
  if(msg) el._t = setTimeout(function(){ el.classList.remove('on'); }, 4600);
}
function renderSettings(){
  const q = SAVE.opt('quality') || 'auto';
  const view = SAVE.opt('view') || 'side';
  const head = $('#setHeadIc');
  if(head && !head.innerHTML) head.innerHTML = ICON.sliders;
  const setSeg = function(name, val){
    const box = document.querySelectorAll('#settings .seg[data-seg="' + name + '"] button');
    for(let i=0;i<box.length;i++) box[i].classList.toggle('on', box[i].dataset.val === val);
  };
  const setSw = function(name, on){
    const box = document.querySelectorAll('#settings .sw[data-sw="' + name + '"]');
    for(let i=0;i<box.length;i++){
      box[i].classList.toggle('on', !!on);
      box[i].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  };
  setSeg('view', (view === 'back') ? 'back' : 'side');
  setSeg('quality', (q === 'high' || q === 'low') ? q : 'auto');
  setSeg('mode', pmode === 'mobile' ? 'mobile' : 'desktop');
  setSw('aim', !!SAVE.opt('aimAssist'));
  setSw('shake', !!SAVE.shake());
  setSw('sfx', !!SAVE.sfx());
  setSw('haptics', !!SAVE.opt('haptics'));
  const sv = $('#setVer');
  if(sv) sv.textContent = (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v4.0 - r.c. 2';
  setAudioOpts(SAVE.sfx(), SAVE.shake(), SAVE.opt('haptics'));
  if(window.Renderer3D && Renderer3D.setQuality) { try{ Renderer3D.setQuality(q); }catch(e){} }
}

/* 导出加密存档（下载 .json）/ 导入合并（不覆盖当前存档） */
function exportSaveFile(){
  if(typeof encryptSaveData !== 'function'){ setStatus('导出失败：加密模块没加载', '#e08b82'); return; }
  let text = '';
  try{ text = encryptSaveData(SAVE.data); }
  catch(e){ setStatus('导出失败：' + (e && e.message ? e.message : '未知错误'), '#e08b82'); return; }
  const d = new Date();
  const p2 = function(n){ return (n < 10 ? '0' : '') + n; };
  const name = '码头清夜-存档-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.json';
  try{
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){
      try{ URL.revokeObjectURL(url); }catch(e){}
      if(a.parentNode) a.parentNode.removeChild(a);
    }, 1200);
    setStatus('已导出加密存档：' + name, '#9fd0b8');
    window.__lastExport = text;
    SFX.pick();
  }catch(e){
    setStatus('导出失败：浏览器不允许下载', '#e08b82');
  }
}
function importSaveFile(file){
  if(!file) return;
  const fr = new FileReader();
  fr.onload = function(){
    try{
      const data = decryptSaveText(String(fr.result || ''));
      const res = SAVE.adopt(data) || { added: 0, replaced: 0 };
      setStatus('导入成功：新增 ' + res.added + ' 份旧档' + (res.replaced ? '、替换 ' + res.replaced + ' 份' : '') + '，正在刷新…', '#9fd0b8');
      SFX.levelup();
      setTimeout(function(){ location.reload(); }, 560);
    }catch(e){
      const msg = (e && e.message) ? e.message : '文件读不出来';
      setStatus('导入失败：' + msg, '#e08b82');
      SFX.deny();
    }
  };
  fr.onerror = function(){ setStatus('导入失败：读不到这个文件', '#e08b82'); SFX.deny(); };
  fr.readAsText(file);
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
  if($('#shopCount')) $('#shopCount').textContent = tab.title + '　已解锁 ' + owned + ' / ' + total;
  if($('#shopHint')) $('#shopHint').textContent = tab.desc || '点一下买下，满了会置灰';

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
    if(G.openAll){
      const q = G.openAllQueue || [];
      if(q[0] === box) q.shift();
      G.openAllSkipped = (G.openAllSkipped || 0) + 1;
      setTimeout(openAllChestStep, 60);
    }
    return;
  }
  if(def.hpCost > 0 && !G.openAll){
    paused = true;
    openModal(def.name,
      '要扣 ' + Math.round(def.hpCost*100) + '% 上限血量，箱里的东西更好。',
      '还是开', function(){ doOpenChest(false, t, box); },
      '算了', function(){
        showScreen(null); paused = false;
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
      if(G.openAll){
        G.openAllDone = (G.openAllDone || 0) + 1;
        const q = G.openAllQueue || [];
        if(q[0] === box) q.shift();
      }
      if(typeof updateHud === 'function') updateHud();
      if(G.won) showResult(true);
      else if(G.openAll) setTimeout(openAllChestStep, 90);
    });
  });
}

function chestOpenCost(box){
  const d = CHEST_TYPES[(box && box.type) || 'normal'] || CHEST_TYPES.normal;
  return { silver: d.cost || 0, blood: Math.round(G.maxHp * (d.hpCost || 0)) };
}
function canOpenChestNow(box){
  if(!G || !box) return false;
  const c = chestOpenCost(box);
  if(c.silver > 0 && G.silver < c.silver) return false;
  if(c.blood > 0 && G.hp - c.blood < 1) return false;
  return true;
}
function openAllChests(){
  if(!G || state !== 'game' || paused || cutting || G.over) return;
  if(G.danger && G.danger.active) return;
  if(window.QTE && QTE.isActive()) return;
  const list = (G.chests || []).slice();
  if(!list.length){ noticeAt(G.x, G.y - 70, '场上没有宝箱', '#8a9099', 14); return; }
  const rank = { normal:0, ancient:1, cursed:2 };
  list.sort(function(a,b){ return (rank[a.type] || 0) - (rank[b.type] || 0); });
  const queue = list.filter(canOpenChestNow);
  const skipped = list.length - queue.length;
  if(!queue.length){
    SFX.hurt();
    noticeAt(G.x, G.y - 70, '银元或血量不够，' + skipped + ' 个箱子开不了', '#e08b82', 15);
    return;
  }
  G.openAll = true;
  G.openAllQueue = queue;
  G.openAllDone = 0;
  G.openAllSkipped = skipped;
  noticeAt(G.x, G.y - 70, '连开 ' + queue.length + ' 个' + (skipped ? '，跳过 ' + skipped + ' 个' : ''), '#e8b46a', 15);
  openAllChestStep();
}
function openAllChestStep(){
  if(!G || !G.openAll) return;
  const q = G.openAllQueue || [];
  while(q.length && G.chests.indexOf(q[0]) < 0) q.shift();
  if(!q.length){ finishAllChests(); return; }
  const box = q[0];
  if(!canOpenChestNow(box)){
    q.shift();
    G.openAllSkipped = (G.openAllSkipped || 0) + 1;
    setTimeout(openAllChestStep, 60);
    return;
  }
  openChestPanel(false, box.type || 'normal', box);
}
function finishAllChests(auto){
  if(!G) return;
  chestAskClearTimer();
  const done = G.openAllDone || 0;
  const skipped = G.openAllSkipped || 0;
  const wasAuto = !!(auto || G.openAllAuto);
  G.openAll = false;
  G.openAllAuto = false;
  G.openAllQueue = null;
  G.openAllDone = 0;
  G.openAllSkipped = 0;
  G.openAllGap = 0;
  G.openAllPick = [];
  if(wasAuto && state === 'game' && !G.over){
    paused = false;
    G.iframe = Math.max(G.iframe || 0, 0.25);
  }
  if(done) noticeAt(G.x, G.y - 70, (wasAuto ? '自动开完 ' : '开完 ') + done + ' 个' + (skipped ? '，' + skipped + ' 个开不了' : ''), '#e8b46a', 15);
  if(typeof updateHud === 'function') updateHud();
}
function stopAllChests(){
  chestAskClearTimer();
  if(G){ G.openAll = false; G.openAllAuto = false; G.openAllQueue = null; G.openAllGap = 0; G.openAllPick = []; }
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 按 M：开箱方式「手动 / 自动」（r.c.7） ----------------
   手动：逐个开、每次三选一（原连开逻辑）
   自动：全部能开的箱子在 1 秒内自动开完，每箱按 稀有度 > 能升级/叠加 > 卡牌/遗物/技能/强化/帮手/物品 > 银元回血
        打分选最好的一件；同分随机；不弹三选一；期间暂停，结束后恢复 */
const CHEST_ASK_TIME = 1000;
const CHEST_RAR_RANK = { cursed:0, common:1, rare:2, epic:3, legend:4 };
let autoChestTimer = null;
function chestAskClearTimer(){
  if(autoChestTimer){ clearTimeout(autoChestTimer); autoChestTimer = null; }
}
function openChestAsk(){
  if(!G || state !== 'game' || paused || cutting || G.over) return;
  if(G.danger && G.danger.active) return;
  if(window.QTE && QTE.isActive()) return;
  const list = G.chests || [];
  if(!list.length){ noticeAt(G.x, G.y - 70, '场上没有宝箱', '#8a9099', 14); return; }
  paused = true;
  if(typeof guardClicks === 'function') guardClicks(260);
  const openable = list.filter(canOpenChestNow).length;
  const meta = $('#caMeta');
  if(meta) meta.textContent = '场上 ' + list.length + ' 个箱子　·　现在能开 ' + openable + ' 个';
  showScreen('chestAsk');
}
function cancelChestAsk(){
  showScreen(null);
  if(state === 'game' && G && !G.over) resumeGame();
}
function chestAskManual(){
  const el = $('#chestAsk');
  if(state !== 'game' || !G || !el || !el.classList.contains('on')) return;
  audioInit();
  showScreen(null);
  paused = false;
  openAllChests();
}
function chestAskAuto(){
  const el = $('#chestAsk');
  if(state !== 'game' || !G || !el || !el.classList.contains('on')) return;
  audioInit();
  showScreen(null);
  paused = false;
  autoOpenAllChests();
}
function chestOptScore(o){
  if(!o) return -1;
  const rr = (CHEST_RAR_RANK[o.rar] != null) ? CHEST_RAR_RANK[o.rar] : 1;
  const id = String(o.id || '');
  const lt = String(o.levelText || '');
  const grow = (/Lv\.|→|已有|可叠/.test(lt)) ? 1 : 0;   // 能升级 / 叠加优先
  let cat = 1;
  if(id.indexOf('card:') === 0) cat = 6;
  else if(id.indexOf('relic:') === 0) cat = 5;
  else if(id.indexOf('skill:') === 0) cat = 4;
  else if(id.indexOf('boost:') === 0) cat = 4;
  else if(id.indexOf('helper:') === 0) cat = 3;
  else if(id.indexOf('item:') === 0) cat = 2;
  else if(id.indexOf('cash:') === 0 || id.indexOf('curse:') === 0) cat = 0;
  return rr * 100 + grow * 10 + cat;
}
function chestOptUsable(o){
  if(!o) return false;
  if(o.cost != null && G.silver < o.cost) return false;
  if(o.blood != null && G.hp <= o.blood + 1) return false;
  return true;
}
function pickBestChestOpt(opts){
  const ok = (opts || []).filter(chestOptUsable);
  if(!ok.length) return null;
  let top = -Infinity;
  ok.forEach(function(o){ const sc = chestOptScore(o); if(sc > top) top = sc; });
  const best = ok.filter(function(o){ return chestOptScore(o) === top; });
  return best.length === 1 ? best[0] : best[Math.floor(Math.random() * best.length)];
}
function autoTakeChest(box){
  const t = box.type || 'normal';
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;
  if(def.cost > 0) G.silver -= def.cost;
  if(def.hpCost > 0){
    const loss = Math.round(G.maxHp * def.hpCost);
    G.hp = Math.max(1, G.hp - loss);
    shake(6, 0.2);
    burst(G.x, G.y - 30, '#c0392b', 16, 240, 3);
  }
  G.flash = Math.max(G.flash || 0, 0.10);
  const opts = (typeof Rewards !== 'undefined' && Rewards.roll) ? Rewards.roll(G, t, 3) : [];
  const best = pickBestChestOpt(opts);
  if(best){
    if(best.blood != null){ G.hp = Math.max(1, G.hp - best.blood); G.hurtT = 0.2; }
    if(best.cost != null){ G.silver = Math.max(0, G.silver - best.cost); }
    try{ if(best.apply) best.apply(); }catch(e){ console.error('[autoChest]', e); }
    (G.openAllPick = G.openAllPick || []).push({ id:best.id, name:best.name, rar:best.rar });
    const rc = (typeof RARITY !== 'undefined' && RARITY[best.rar] && RARITY[best.rar].color) || '#e8b46a';
    gameNotice('自动选走 · ' + best.name, rc, 1500);
    const now = Date.now();
    if(!G._autoSndAt || now - G._autoSndAt > 110){ G._autoSndAt = now; SFX.pick(); }
  }
  const bi = G.chests.indexOf(box);
  if(bi >= 0) G.chests.splice(bi, 1);
  G.cleared = true;
  G.openAllDone = (G.openAllDone || 0) + 1;
  if(typeof updateHud === 'function') updateHud();
}
function autoOpenAllChests(){
  if(!G || state !== 'game' || cutting || G.over) return;
  if(window.QTE && QTE.isActive()) return;
  chestAskClearTimer();
  const list = (G.chests || []).slice();
  if(!list.length){ noticeAt(G.x, G.y - 70, '场上没有宝箱', '#8a9099', 14); return; }
  const rank = { normal:0, ancient:1, cursed:2 };
  list.sort(function(a,b){ return (rank[a.type] || 0) - (rank[b.type] || 0); });
  const queue = list.filter(canOpenChestNow);
  const skipped = list.length - queue.length;
  if(!queue.length){
    SFX.hurt();
    noticeAt(G.x, G.y - 70, '银元或血量不够，' + skipped + ' 个箱子开不了', '#e08b82', 15);
    return;
  }
  G.openAll = true;
  G.openAllAuto = true;
  G.openAllQueue = queue;
  G.openAllDone = 0;
  G.openAllSkipped = skipped;
  G.openAllPick = [];
  G.openAllStart = Date.now();
  G.openAllEnd = G.openAllStart + 620;   // 截止时间：全部箱子务必在此前开完（留足 1 秒上限余量，卡顿也稳在 1 秒内）
  // 全部箱子总耗时控制在 1 秒内：相邻间隔按均分算，之后按剩余时间动态压缩，卡顿时剩余箱子在截止后立即一次开完
  G.openAllGap = queue.length <= 1 ? 0 : Math.max(4, Math.floor(600 / (queue.length - 1)));
  paused = true;
  SFX.chest();
  noticeAt(G.x, G.y - 70, '自动开箱 ' + queue.length + ' 个' + (skipped ? '，跳过 ' + skipped + ' 个' : ''), '#e8b46a', 15);
  autoChestStep();
}
function autoChestStep(){
  if(!G || !G.openAll || !G.openAllAuto) return;
  while(true){
    if(state !== 'game' || G.over){ finishAllChests(true); return; }
    const q = G.openAllQueue || [];
    while(q.length && G.chests.indexOf(q[0]) < 0) q.shift();
    if(!q.length){ finishAllChests(true); return; }
    const box = q.shift();
    if(!canOpenChestNow(box)){
      G.openAllSkipped = (G.openAllSkipped || 0) + 1;
    } else {
      autoTakeChest(box);
      if(!G || state !== 'game' || G.over) return;
      if(G.won){ finishAllChests(true); showResult(true); return; }
    }
    while(q.length && G.chests.indexOf(q[0]) < 0) q.shift();
    if(!q.length){ finishAllChests(true); return; }
    const left = (G.openAllEnd || 0) - Date.now();
    const gap = left <= 0 ? 0 : Math.min(G.openAllGap || 0, Math.floor(left / q.length));
    if(gap > 0){
      autoChestTimer = setTimeout(function(){ autoChestTimer = null; autoChestStep(); }, gap);
      return;
    }
    // 已到截止时间：剩下的一次性连续开完，保证总耗时不超过 1 秒
  }
}

/* ---------------- 黑市 ---------------- */
function marketOpen(){
  if(!G || G.over || state !== 'game' || paused) return;
  if(G.danger && G.danger.active) return;
  if(G.marketUsed){ noticeAt(G.x, G.y - 70, '今夜黑市已经开过了', '#8a9099', 14); return; }
  openMarket();
}
function openMarket(){
  if(!G) return;
  paused = true;
  G.marketUsed = true;
  const opts = [
    { tag:'现银', name:'疗伤', desc:'回复 45 点 HP', cost:40, rar:'common',
      apply:function(){ G.hp = Math.min(G.maxHp, G.hp + 45); } },
    { tag:'现银', name:'暗牌', desc:'随机一张构筑卡', cost:70, rar:'rare',
      apply:function(){ const c = pick(CARDS); if(c) addCard(c.id); } },
    { tag:'现银', name:'递刀', desc:'随机已装技能 +1 级', cost:100, rar:'epic',
      apply:function(){ const owned = G.skills.filter(function(x){ return x; }); if(owned.length){ const t = pick(owned); t.lvl = Math.min(2, t.lvl+1); } else grantSkill(SKILL_IDS[0]); } },
    { tag:'卖血', name:'放血换牌', desc:'-25 HP，换一张构筑卡', blood:25, rar:'rare',
      apply:function(){ const c = pick(CARDS); if(c) addCard(c.id); } },
    { tag:'卖血', name:'放血换银', desc:'-40 HP，换 130 银元', blood:40, rar:'epic',
      apply:function(){ G.silver += 130; } },
    { tag:'走人', name:'不买了', desc:'什么都不换', rar:'common', apply:function(){} }
  ];
  showPick('黑市', '现银 ' + Math.floor(G.silver) + '　HP ' + Math.ceil(G.hp), opts, null);
}

/* ---------------- 三选一 ---------------- */
function showPick(title, sub, opts, onDone){
  paused = true;
  if(typeof guardClicks === 'function') guardClicks(360);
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
  if(typeof guardClicks === 'function') guardClicks(320);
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
  if(typeof dropRunSave === 'function') dropRunSave(G.runId);
  const nights = Math.max(0, G.night - 1);
  const money = nights * 10;
  if(G.mode !== 'story') SAVE.setBestNight(Math.max(1, G.night));
  if(money > 0) SAVE.setMoney(SAVE.money() + money);
  G.over = true;
  paused = true;
  state = 'home';
  setHud(false);
  setTouch(false);
  document.body.classList.remove('danger-on', 'danger-slow');
  { const dd = document.getElementById('dangerDead'); if(dd) dd.classList.remove('on'); }
  const tut = $('#tut'); if(tut) tut.classList.remove('on');
  homeScreen();
}

/* ---------------- 结算（r.c.4 复活分流） ----------------
   - 胜利：照旧结算并删档
   - 阵亡且有还魂 / 船票：显示「使用道具复活」，不删档不结算
   - 阵亡且非 XHigh 无道具：显示「复活」（除剧情外保留，从第一夜重来），不删档不结算
   - 阵亡且 XHigh 无道具：无复活钮，直接结算并删档
   「再来一局 / 回到主页」始终显示；未结算就离开时，离开前补结算 */
let resultFinal = true;
function resultReviveOffer(win){
  if(win || !G) return 'none';
  if((G.reviveLeft || 0) > 0) return 'item';
  if(G.canRespawn !== false) return 'night1';
  return 'none';
}
function renderResultEnding(e){
  let html = '<div class="en">结局：' + e.name + '</div><div class="ed">' + e.desc + '</div>';
  if(e.epilogue && e.epilogue.length) html += '<div class="ed epi">' + e.epilogue.join('<br>') + '</div>';
  const el = $('#resEnding'); if(el) el.innerHTML = html;
}
function renderResultStats(){
  if(!G) return;
  const relics = (G.relics || []).length, helpers = (G.helpers || []).length;
  const el = $('#resStats');
  if(!el) return;
  if(G.dangerDone && G.dangerStats){
    const ds = G.dangerStats;
    el.innerHTML =
        '<div class="stat"><div class="k">通关</div><div class="v">' + (ds.rooms || DANGER.rooms.length) + ' / ' + DANGER.rooms.length + ' 关</div></div>'
      + '<div class="stat"><div class="k">倒下</div><div class="v">' + ds.deaths + ' 次</div></div>'
      + '<div class="stat"><div class="k">用时</div><div class="v">' + fmtDangerTime(ds.time) + '</div></div>'
      + '<div class="stat"><div class="k">减缓</div><div class="v">' + ds.slowUsed.toFixed(1) + ' 秒</div></div>';
    return;
  }
  el.innerHTML =
      '<div class="stat"><div class="k">剩余 HP</div><div class="v">' + Math.round(clamp(G.hp/G.maxHp,0,1)*100) + '%</div></div>'
    + '<div class="stat"><div class="k">用时</div><div class="v">' + fmtTime(G.time) + '</div></div>'
    + '<div class="stat"><div class="k">击杀</div><div class="v">' + G.kills + '</div></div>'
    + '<div class="stat"><div class="k">遗物 / 帮手</div><div class="v">' + relics + ' / ' + helpers + '</div></div>';
}
/* 结算页未最终结算时离开（阵亡 → 再来一局 / 回到主页 / ESC）：补发夜钱、记结局、删档 */
function settleResultOnLeave(){
  if(state !== 'result' || !G || resultFinal) return;
  resultFinal = true;
  if(typeof dropRunSave === 'function') dropRunSave(G.runId);
  const nights = Math.max(0, G.night - 1);
  const money = nights * 10;
  if(G.mode === 'story'){
    const e = storyEnding(false);
    const list = SAVE.endings();
    if(list.indexOf(e.id) < 0) SAVE.setEndings(list.concat([e.id]));
  } else {
    const reach = Math.max(1, G.night);
    if(reach > SAVE.bestNight()) SAVE.setBestNight(reach);
  }
  if(money > 0) SAVE.setMoney(SAVE.money() + money);
}
function showResult(win){
  if(state === 'result' || !G) return;
  state = 'result';
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  G.over = true;
  setHud(false);
  setTouch(false);
  document.body.classList.remove('danger-on', 'danger-slow');
  { const dd = document.getElementById('dangerDead'); if(dd) dd.classList.remove('on'); }
  const tut = $('#tut'); if(tut) tut.classList.remove('on');
  if(window.QTE && QTE.isActive()) QTE.cancel('result');

  const offer = resultReviveOffer(win);
  const final = !!win || offer === 'none';
  resultFinal = final;

  const dgDone = !!G.dangerDone;
  if(win){
    $('#resHead').textContent = dgDone ? '危险堂口 · 通关' : ((G.mode === 'story') ? '天亮了' : ('撑过 ' + G.night + ' 夜'));
    $('#resRateWrap').classList.remove('hidden');
  } else {
    $('#resHead').textContent = '倒在第 ' + G.night + ' 夜';
    $('#resRateWrap').classList.add('hidden');
  }

  const endEl = $('#resEnding');
  if(win){
    if(dgDone && G.dangerStats){
      const ds = G.dangerStats;
      endEl.innerHTML = '<div class="ed">连过 ' + DANGER.rooms.length + ' 关　用时 ' + fmtDangerTime(ds.time) + '　倒下 ' + ds.deaths + ' 次　减缓 ' + ds.slowUsed.toFixed(1) + ' 秒</div>';
    } else if(G.mode === 'story') renderResultEnding(storyEnding(true));
    else endEl.innerHTML = '<div class="ed">走到第 ' + Math.max(1, G.night) + ' 夜　最远 ' + Math.max(SAVE.bestNight(), G.night) + ' 夜</div>';
  } else if(!final){
    endEl.innerHTML = (offer === 'item')
      ? '<div class="ed">身上还有还魂 / 船票：可原地满状态复活，接着打这一夜</div>'
      : '<div class="ed">复活：物品与构筑保留，但从第一夜重新开始（剧情重置）</div>';
  } else if(G.mode === 'story'){
    renderResultEnding(storyEnding(false));
  } else {
    endEl.innerHTML = '<div class="ed">走到第 ' + Math.max(1, G.night) + ' 夜　最远 ' + Math.max(SAVE.bestNight(), G.night) + ' 夜</div>';
  }

  renderResultStats();

  if(final){
    const nightsCleared = win ? (G.mode === 'story' ? G.totalNights : G.night) : Math.max(0, G.night - 1);
    let money = nightsCleared * 10;
    if(dgDone && G.dangerStats){
      // 危险堂口结算：按 倒下次数 + 用时 评 S/A/B/C/D，发夜钱奖励
      const ds = G.dangerStats;
      let rank = (ds.deaths === 0 && ds.time <= 75) ? 'S' : ((ds.deaths <= 1 && ds.time <= 115) ? 'A' : (ds.deaths <= 3 ? 'B' : (ds.deaths <= 6 ? 'C' : 'D')));
      const dgBonus = (DANGER.rankBonus && DANGER.rankBonus[rank]) || 0;
      money = (DANGER.rewardBase || 400) + dgBonus;
      const rEl = $('#resRate');
      rEl.textContent = rank;
      rEl.style.color = RANK_COLOR[rank] || '#e8c85a';
      rEl.style.textShadow = '0 0 40px ' + (RANK_COLOR[rank] || '#e8c85a') + '66';
      const best = SAVE.best();
      if(!best || RANK_ORDER[rank] > RANK_ORDER[best]) SAVE.setBest(rank);
    } else if(win){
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
      const rEl = $('#resRate');
      rEl.textContent = rank;
      rEl.style.color = RANK_COLOR[rank] || '#e8c85a';
      rEl.style.textShadow = '0 0 40px ' + (RANK_COLOR[rank] || '#e8c85a') + '66';
      const best = SAVE.best();
      if(!best || RANK_ORDER[rank] > RANK_ORDER[best]) SAVE.setBest(rank);
    }
    if(G.mode === 'story'){
      const e = storyEnding(win);
      const list = SAVE.endings();
      if(list.indexOf(e.id) < 0) SAVE.setEndings(list.concat([e.id]));
    } else {
      const reach = Math.max(1, G.night);
      const prev = SAVE.bestNight();
      if(reach > prev) SAVE.setBestNight(reach);
    }
    if(typeof dropRunSave === 'function') dropRunSave(G.runId);
    SAVE.setMoney(SAVE.money() + money);
    $('#resMoney').textContent = '夜钱 +' + money + '　（当前 ' + SAVE.money() + '）';
  } else {
    $('#resMoney').textContent = (offer === 'item')
      ? ('复活道具剩余 ' + G.reviveLeft + ' 次　·　离开则按本局进度结算')
      : ('离开则按第 ' + Math.max(0, G.night - 1) + ' 夜结算');
  }

  const rv = $('#resRevive');
  if(rv){
    rv.classList.toggle('hidden', final);
    rv.textContent = (offer === 'item') ? '使用道具复活' : '复　活';
  }
  const again = $('#resAgain'); if(again) again.textContent = '再来一局';
  const home = $('#resMode'); if(home) home.textContent = '回到主页';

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
  if(typeof dangerSyncHud === 'function') dangerSyncHud();
  const isStory = G.mode === 'story';
  const dgOn = !!(G.danger && G.danger.active);
  const dtag = (G.diffName || '');
  const nightTxt = dgOn
    ? ('危险堂口　第 ' + ((G.danger.room | 0) + 1) + ' / ' + DANGER.rooms.length + ' 关')
    : ((dtag ? dtag + '　' : '') + (isStory ? ('第 ' + G.night + ' / ' + G.totalNights + ' 夜') : ('第 ' + G.night + ' 夜')));
  const hn = $('#hudNight'); if(hn && hn.textContent !== nightTxt) hn.textContent = nightTxt;

  let threat = '';
  if(dgOn) threat = '一击即倒';
  else if(G.nightMod) threat = G.nightMod.name;
  else {
    const stars = clamp(Math.ceil(G.threat || 1), 1, 6);
    for(let i=0;i<stars;i++) threat += STAR;
  }
  const th = $('#hudThreat');
  if(th && th.textContent !== threat) th.textContent = threat;
  // 右上角：当前剩余 X 只怪物（场上含 BOSS + 本夜未刷出的预算；危险堂口只算场上）
  const left = dgOn ? (G.enemies ? G.enemies.length : 0) : ((G.enemies ? G.enemies.length : 0) + Math.max(0, (G.budget || 0) - (G.spawned || 0)));
  const mob = $('#hudMob');
  if(mob){
    const mt = '当前剩余 ' + left + ' 只怪物';
    if(mob.textContent !== mt) mob.textContent = mt;
  }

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

  // 底部提示：桌面端不显示；触屏只留「下一夜」按钮
  const nh = $('#nextHint');
  if(nh){
    const isMob = pmode === 'mobile';
    const show = !!G.cleared && !paused && !G.over && isMob;
    nh.classList.toggle('on', show);
    if(show){
      const txt = G.skipChestWarn ? '再点一次' : '下一夜';
      if(nh.textContent !== txt) nh.textContent = txt;
    }
  }

  // 连斩计数
  const cb = $('#combo');
  if(cb){
    const on = G.streak >= 3 && G.streakT > 0 && !G.over;
    cb.classList.toggle('on', on);
    if(on){
      const t = G.streak + ' 连';
      if(cb.textContent !== t){
        cb.textContent = t;
        cb.classList.remove('pop');
        void cb.offsetWidth;
        cb.classList.add('pop');
        cb.style.setProperty('--sc', String(Math.min(1.6, 1 + G.streak * 0.04)));
      }
    }
  }

  // 评分版：右半屏大字评级 + 当前累计伤害
  const rb = $('#rankBoard');
  if(rb && G.rate){
    const on = G.rate.t > 0 && G.rate.dmg > 0 && !G.over;
    rb.classList.toggle('on', on);
    if(on){
      const idx = rateRankIdx(G.rate.dmg);
      const def = RANKS[idx];
      if(rb.dataset.rank !== def.name){
        const prev = G.rate.rank;
        rb.dataset.rank = def.name;
        rb.style.setProperty('--rc', def.color);
        const L = rb.querySelector('.rb-letter'); if(L) L.textContent = def.name;
        rb.classList.remove('pop'); void rb.offsetWidth; rb.classList.add('pop');
        if(prev >= 0 && idx > prev) SFX.qteGood();
        G.rate.rank = idx;
      }
      const dn = rb.querySelector('.rb-dmg');
      if(dn) dn.textContent = String(Math.round(G.rate.dmg));
    } else if(rb.dataset.rank){
      rb.dataset.rank = ''; rb.classList.remove('pop');
    }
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
