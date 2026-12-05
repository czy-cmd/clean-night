/* =========================================================
   核心：工具函数、音频、画布、全局状态、屏幕切换
   ========================================================= */
"use strict";

/* ---------------- 工具 ---------------- */
const clamp = function(v,a,b){ return v<a?a:(v>b?b:v); };
const rand = function(a,b){ return a + Math.random()*(b-a); };
const randi = function(a,b){ return Math.floor(rand(a,b+1)); };
const pick = function(a){ return a[Math.floor(Math.random()*a.length)]; };
const dist = function(a,b){ return Math.hypot(a.x-b.x, a.y-b.y); };
const norm = function(x,y){ const d = Math.hypot(x,y) || 1; return { x:x/d, y:y/d }; };
const angDiff = function(a,b){
  let d = (a-b) % (Math.PI*2);
  if(d > Math.PI) d -= Math.PI*2;
  if(d < -Math.PI) d += Math.PI*2;
  return d;
};
const TAU = Math.PI*2;
const $ = function(s){ return document.querySelector(s); };

/* ---------------- 音频（WebAudio 合成，无外部资源） ---------------- */
let AC = null;
function audioInit(){
  if(!AC){
    try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; }
  }
  if(AC && AC.state === 'suspended') AC.resume();
}
function tone(freq, dur, type, vol, slide){
  if(!AC || !sfxOn) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(freq, t);
  if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol == null ? 0.05 : vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(t); o.stop(t + dur + 0.03);
}
let sfxOn = true, shakeOn = true;

const SFX = {
  hit(){ tone(200, 0.05, 'square', 0.03, -80); },
  crit(){ tone(520, 0.07, 'square', 0.035, -260); },
  shoot(){ tone(680, 0.04, 'sawtooth', 0.022, -320); },
  hurt(){ tone(130, 0.13, 'sawtooth', 0.05, -60); },
  dodge(){ tone(420, 0.09, 'sine', 0.03, 240); },
  skill(){ tone(300, 0.2, 'triangle', 0.05, 420); },
  chest(){ [523,659,784].forEach(function(f,i){ setTimeout(function(){ tone(f,0.14,'triangle',0.05,60); }, i*70); }); },
  pick(){ tone(900, 0.05, 'sine', 0.03, 200); },
  coin(){ tone(1180, 0.04, 'sine', 0.022, 120); },
  boss(){ tone(90, 0.5, 'sawtooth', 0.06, 40); },
  death(){ tone(240, 0.6, 'sawtooth', 0.06, -180); },
  win(){ [523,659,784,1046].forEach(function(f,i){ setTimeout(function(){ tone(f,0.22,'triangle',0.055,80); }, i*130); }); }
};

function setAudioOpts(sfx, shakeOpt){
  sfxOn = !!sfx;
  shakeOn = !!shakeOpt;
}

/* ---------------- 全局状态 ---------------- */
let state = 'boot';       // boot | platform | shop | game | result | thanks
let pmode = 'desktop';    // 当前操作方式
let G = null;             // 当前局
let paused = false;       // 面板级冻结
let devType = 'desktop';  // 设备检测结果
const pointer = { x:W/2, y:H/2, down:false };
const keys = Object.create(null);
const edge = { dodge:false, sk1:false, sk2:false, sk3:false, use:false, jump:false };

/* ---------------- 画布 ---------------- */
const cv = $('#cv');
const ctx = cv.getContext('2d');

function resize(){
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  cv.style.width = Math.round(W * s) + 'px';
  cv.style.height = Math.round(H * s) + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  document.documentElement.style.setProperty('--s', s);
  const portrait = window.innerHeight > window.innerWidth;
  const hint = document.getElementById('rotateHint');
  if(hint) hint.classList.toggle('on', pmode === 'mobile' && portrait && window.innerWidth < 900);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function(){ setTimeout(resize, 120); });
resize();

function toWorld(e){
  const r = cv.getBoundingClientRect();
  return { x:(e.clientX - r.left) * (W / r.width), y:(e.clientY - r.top) * (H / r.height) };
}

/* ---------------- 屏幕切换 ---------------- */
function showScreen(id){
  const all = document.querySelectorAll('.screen');
  for(let i=0;i<all.length;i++) all[i].classList.remove('on');
  if(id) $('#'+id).classList.add('on');
}
/* 操作方式切换：body 挂 .touch-mode，样式据此重排 HUD（不能只靠 max-width 媒体查询，
   横屏手机宽度常 >760，媒体查询根本不命中） */
function setPmode(m){
  pmode = (m === 'mobile') ? 'mobile' : 'desktop';
  if(document.body && document.body.classList){
    document.body.classList.toggle('touch-mode', pmode === 'mobile');
  }
  if(typeof resize === 'function') resize();
}
/* ---------------- 换夜黑屏过渡 ---------------- */
let cutting = false;          // 过渡期间吃掉的输入，避免连按 L 连跳两夜
function blackout(cb){
  cutting = true;
  const el = document.getElementById('fade');
  if(el) el.classList.add('on');
  setTimeout(function(){
    try{ cb(); }
    finally{
      if(el) el.classList.remove('on');
      setTimeout(function(){ cutting = false; }, 320);
    }
  }, 300);
}
/* 开局只需要「从黑里浮出来」，不用先淡出 */
function fadeInGame(){
  const el = document.getElementById('fade');
  if(!el) return;
  cutting = true;
  el.classList.add('on');
  setTimeout(function(){
    el.classList.remove('on');
    setTimeout(function(){ cutting = false; }, 320);
  }, 40);
}
function setHud(on){ $('#hud').classList.toggle('on', !!on); }
function setTouch(on){
  $('#touch').classList.toggle('on', !!on);
}
