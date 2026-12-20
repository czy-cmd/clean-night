/* =========================================================
   核心：工具、音频、存档、画布、全局状态、屏幕切换
   2.0：全屏 3D 画布 / 新存档 cn2 / 画质与震动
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
const isMobileMode = function(){ return pmode === 'mobile'; };

/* ---------------- 音频（WebAudio 合成，无外部资源） ---------------- */
let AC = null;
function audioInit(){
  if(!AC){
    try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; }
  }
  if(AC && AC.state === 'suspended') AC.resume();
}
function tone(freq, dur, type, vol, slide, pan){
  if(!AC || !sfxOn) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(freq, t);
  if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol == null ? 0.05 : vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if(pan && AC.createStereoPanner){
    const p = AC.createStereoPanner();
    p.pan.setValueAtTime(clamp(pan, -1, 1), t);
    o.connect(g); g.connect(p); p.connect(AC.destination);
  } else {
    o.connect(g); g.connect(AC.destination);
  }
  o.start(t); o.stop(t + dur + 0.03);
}
let sfxOn = true, shakeOn = true, hapticOn = true;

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
  win(){ [523,659,784,1046].forEach(function(f,i){ setTimeout(function(){ tone(f,0.22,'triangle',0.055,80); }, i*130); }); },
  buy(){ tone(660,0.08,'triangle',0.045,140); setTimeout(function(){ tone(980,0.12,'triangle',0.04,120); },70); },
  deny(){ tone(160,0.12,'square',0.04,-60); },
  levelup(){ [660,880,1100].forEach(function(f,i){ setTimeout(function(){ tone(f,0.12,'triangle',0.04,80); }, i*60); }); },
  shield(){ tone(300,0.18,'sine',0.035,180); },
  fire(){ tone(180,0.22,'sawtooth',0.04,-80); },
  throw(){ tone(500,0.06,'square',0.025,-200); },
  smoke(){ tone(240,0.3,'sine',0.03,-120); },
  qteTick(){ tone(880, 0.035, 'square', 0.022, 40); },
  qteGood(){ tone(1040, 0.06, 'triangle', 0.04, 160); },
  qteFail(){ tone(180, 0.22, 'sawtooth', 0.045, -90); },
  perfect(){ [880,1174,1568].forEach(function(f,i){ setTimeout(function(){ tone(f,0.11,'triangle',0.045,60); }, i*55); }); }
};

function setAudioOpts(sfx, shakeOpt, hapticOpt){
  sfxOn = !!sfx;
  shakeOn = !!shakeOpt;
  hapticOn = !!hapticOpt;
}
function buzz(ms){
  if(!hapticOn || !navigator.vibrate) return;
  try{ navigator.vibrate(ms || 10); }catch(e){}
}

/* ---------------- 存档 ---------------- */
const SAVE_KEY = 'cn2:save';
const SAVE_DEF = function(){
  return {
    v:3, money:150, bestRating:null, bestNight:0, endings:[],
    platform:null, tutorialDone:false,
    diff:'high', diffSub:'', runs:[],
    weapons:{ knife:1, dual:1, gun:0, dao:0, hook:0, blunderbuss:0 },
    weapon:'knife',
    cards:{}, skills:{}, skillSlots:[],
    gear:{ hp:0, revive:0, ammo:0, silver:0, armor:0, bag:0 },
    talents:{ power:0, agility:0, life:0, eye:0, wealth:0, luck:0 },
    seen:{ cards:[], relics:[], curses:[], bosses:[], enemies:[] },
    opts:{ sfx:true, shake:true, haptics:true, quality:'auto', aimAssist:true, view:'side' }
  };
};
const LS = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};

const SAVE = {
  data: SAVE_DEF(),

  load(){
    let d = null;
    const local = !!(window.CN_LOCAL && window.CN_LOCAL.on);
    // 4.0 r.c.2 本地版：主存档只认本地服务的 data\save.json（同步读；文件不存在 = 新档，删掉 json 即重置）
    // 在线版（GitHub Pages）：照旧读 localStorage
    if(local){
      try{ d = window.CN_LOCAL.read(); }catch(e){ d = null; }
    }else{
      try{ d = JSON.parse(localStorage.getItem(SAVE_KEY)); }catch(e){ d = null; }
    }
    if(!d || typeof d !== 'object'){
      d = SAVE_DEF();
      // 一次性迁移 1.0 存档
      try{
        const oldMoney = LS.get('nightMoney', null);
        if(oldMoney !== null) d.money = Math.max(d.money, Math.round(oldMoney));
        const ow = LS.get('unlockedWeapons', []);
        if(Array.isArray(ow)) ow.forEach(function(id){ if(d.weapons[id] != null) d.weapons[id] = Math.max(1, d.weapons[id]); });
        const os = LS.get('unlockedSkills', []);
        if(Array.isArray(os)) os.forEach(function(id){ d.skills[id] = Math.max(1, d.skills[id] || 0); });
        const ou = LS.get('ownedUpgrades', []);
        if(Array.isArray(ou)){
          if(ou.indexOf('up_hp') >= 0) d.gear.hp = 1;
          if(ou.indexOf('up_revive') >= 0) d.gear.revive = 1;
        }
        const oc = LS.get('unlockedStartCards', []);
        if(Array.isArray(oc)) oc.forEach(function(id){ d.cards[id] = Math.max(1, d.cards[id] || 0); });
        const oe = LS.get('seenEndings', []);
        if(Array.isArray(oe)) d.endings = oe.slice();
        const ob = LS.get('bestRating', null); if(ob) d.bestRating = ob;
        const obn = LS.get('bestNight', 0); if(obn) d.bestNight = obn;
        if(LS.get('tutorialDone', false)) d.tutorialDone = true;
        const owp = LS.get('weapon', null); if(owp && d.weapons[owp] != null) d.weapon = owp;
        if(LS.get('optSfx', true) === false) d.opts.sfx = false;
        if(LS.get('optShake', true) === false) d.opts.shake = false;
        LS.set('cn2:migrated', true);
      }catch(e){}
    }
    // 补全缺省字段，防旧档/坏档
    const def = SAVE_DEF();
    for(const k in def) if(d[k] === undefined) d[k] = def[k];
    for(const k in def.weapons) if(d.weapons[k] == null) d.weapons[k] = def.weapons[k];
    for(const k in def.gear) if(d.gear[k] == null) d.gear[k] = 0;
    for(const k in def.talents) if(d.talents[k] == null) d.talents[k] = 0;
    for(const k in def.opts) if(d.opts[k] === undefined) d.opts[k] = def.opts[k];
    if(d.opts.view === 'first') d.opts.view = 'side';   // 4.0：第一人称已移除，旧档归到平行视角
    if(d.opts.view !== 'back') d.opts.view = 'side';
    if(!Array.isArray(d.skillSlots)) d.skillSlots = [];
    if(typeof d.diff !== 'string' || !d.diff) d.diff = 'high';
    if(typeof d.diffSub !== 'string') d.diffSub = '';
    if(!Array.isArray(d.runs)) d.runs = [];
    d.runs = d.runs.filter(function(r){ return r && typeof r === 'object' && r.id && r.snap; });
    d.v = 3;
    if(!d.seen || typeof d.seen !== 'object') d.seen = def.seen;
    ['cards','relics','curses','bosses','enemies'].forEach(function(k){ if(!Array.isArray(d.seen[k])) d.seen[k] = []; });
    this.data = d;
    this.save();
    this.applyOpts();
    return d;
  },
  save(){
    // 本地版：只写 data\save.json（服务端原子替换 + 上一份留 .bak）；在线版：写 localStorage
    if(window.CN_LOCAL && window.CN_LOCAL.on){ window.CN_LOCAL.write(this.data); return; }
    try{ localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); }catch(e){}
  },
  reset(){
    const local = !!(window.CN_LOCAL && window.CN_LOCAL.on);
    if(!local){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} }
    this.data = SAVE_DEF();
    this.save();
  },
  applyOpts(){
    const o = this.data.opts || {};
    setAudioOpts(o.sfx, o.shake, o.haptics);
    if(window.Renderer3D && Renderer3D.setQuality) { try{ Renderer3D.setQuality(o.quality || 'auto'); }catch(e){} }
  },

  /* 兼容 1.0 的读写方法 */
  platform(){ return this.data.platform; },
  setPlatform(v){ this.data.platform = v; this.save(); },
  tutorialDone(){ return !!this.data.tutorialDone; },
  setTutorialDone(){ this.data.tutorialDone = true; this.save(); },

  money(){ return this.data.money || 0; },
  setMoney(v){ this.data.money = Math.max(0, Math.round(v)); this.save(); },
  addMoney(v){ this.setMoney(this.money() + v); },

  best(){ return this.data.bestRating; },
  setBest(r){ this.data.bestRating = r; this.save(); },
  bestNight(){ return this.data.bestNight || 0; },
  setBestNight(n){ this.data.bestNight = Math.max(this.data.bestNight || 0, n|0); this.save(); },

  weapons(){ return Object.keys(this.data.weapons).filter(function(k){ return this.data.weapons[k] > 0; }, this); },
  setWeapons(a){
    for(const k in this.data.weapons) this.data.weapons[k] = 0;
    (a || []).forEach(function(k){ if(this.data.weapons[k] != null) this.data.weapons[k] = 1; }, this);
    this.save();
  },
  weaponLevel(id){ return this.data.weapons[id] || 0; },
  setWeaponLevel(id, lv){ if(this.data.weapons[id] == null) return; this.data.weapons[id] = clamp(lv|0, 0, 3); this.save(); },
  weapon(){ return this.data.weapon; },
  setWeapon(w){ if(this.data.weapons[w] == null) return; this.data.weapon = w; this.save(); },

  startCards(){ return Object.keys(this.data.cards).filter(function(k){ return this.data.cards[k] > 0; }, this); },
  setStartCards(a){
    this.data.cards = {};
    (a || []).forEach(function(id){ this.data.cards[id] = Math.min(2, (this.data.cards[id]||0) + 1); }, this);
    this.save();
  },
  cardCounts(){ return this.data.cards; },
  cardCount(id){ return this.data.cards[id] || 0; },
  setCardCount(id, n){ this.data.cards[id] = clamp(n|0, 0, 2); this.save(); },

  skills(){ return Object.keys(this.data.skills).filter(function(k){ return this.data.skills[k] > 0; }, this); },
  setSkills(a){
    this.data.skills = {};
    (a || []).forEach(function(id){ this.data.skills[id] = 1; }, this);
    this.save();
  },
  skillLevels(){ return this.data.skills; },
  skillLevel(id){ return this.data.skills[id] || 0; },
  setSkillLevel(id, lv){ this.data.skills[id] = clamp(lv|0, 0, 2); this.save(); },
  skillSlots(){ return (this.data.skillSlots || []).slice(0,3); },
  setSkillSlots(a){ this.data.skillSlots = (a||[]).slice(0,3); this.save(); },

  gear(){ return this.data.gear; },
  gearLevel(id){ return this.data.gear[id] || 0; },
  setGearLevel(id, lv){ if(this.data.gear[id] == null) return; this.data.gear[id] = Math.max(0, lv|0); this.save(); },

  talents(){ return this.data.talents; },
  talentLevel(id){ return this.data.talents[id] || 0; },
  setTalentLevel(id, lv){ if(this.data.talents[id] == null) return; this.data.talents[id] = Math.max(0, lv|0); this.save(); },

  upgrades(){ return []; },   // 1.0 兼容占位
  setUpgrades(){},
  endings(){ return this.data.endings || []; },
  setEndings(a){ this.data.endings = (a||[]).slice(); this.save(); },

  opts(){ return this.data.opts; },
  opt(k){ return this.data.opts[k]; },
  setOpt(k, v){ this.data.opts[k] = v; this.save(); this.applyOpts(); },
  setSfx(v){ this.setOpt('sfx', !!v); },
  sfx(){ return !!this.data.opts.sfx; },
  setShake(v){ this.setOpt('shake', !!v); },
  shake(){ return !!this.data.opts.shake; },

  seen(){ return this.data.seen; },
  markSeen(kind, id){
    const arr = this.data.seen[kind];
    if(!Array.isArray(arr)) return;
    if(arr.indexOf(id) < 0){ arr.push(id); this.save(); }
  },
  wipe(){
    this.reset();
    setAudioOpts(true, true, true);
  },
  setDiff(id, sub){
    this.data.diff = id || 'high';
    this.data.diffSub = sub || '';
    this.save();
  },
  runs(){ return Array.isArray(this.data.runs) ? this.data.runs : (this.data.runs = []); },
  /* 导入存档：与当前存档合并（不覆盖）——旧档按份独立合并，同 id 才替换；数值取大、集合取并；
     合并后写入 localStorage 并按正常读档流程补全字段、应用设置。返回 { added, replaced } */
  adopt(inc){
    const m = mergeSaveImport(this.data, inc || {});
    if(window.CN_LOCAL && window.CN_LOCAL.on){
      // 本地版：合并结果直接写 data\save.json，再由 load() 从 JSON 读回
      window.CN_LOCAL.write(m.data);
    }else{
      try{ localStorage.setItem(SAVE_KEY, JSON.stringify(m.data)); }catch(e){}
    }
    this.load();
    return { added: m.added, replaced: m.replaced };
  }
};

/* 导入合并规则：
   - 旧档 runs：各自独立，同一 id 视为同一份（用导入的替换），其余新增；最后仍按上限留最新 10 份
   - 夜钱 / 最远夜数 / 武器·卡·技能·行装·天赋等级：取较大值；结局、图鉴、技能槽：并集
   - 难度偏好、设置项：用导入的（重复替换）；操作平台仅在当前为空时采用导入的 */
function mergeSaveImport(cur, inc){
  inc = (inc && typeof inc === 'object') ? inc : {};
  const out = JSON.parse(JSON.stringify(cur || SAVE_DEF()));
  const num = function(v){ v = +v; return isFinite(v) ? v : 0; };
  const uni = function(a, b){
    const r = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function(x){ if(r.indexOf(x) < 0) r.push(x); });
    return r;
  };
  out.money = Math.max(num(out.money), num(inc.money));
  out.bestNight = Math.max(num(out.bestNight), num(inc.bestNight));
  const rankVal = { D:1, C:2, B:3, A:4, S:5, MVP:6 };
  if(inc.bestRating && (rankVal[inc.bestRating] || 0) > (rankVal[out.bestRating] || 0)) out.bestRating = inc.bestRating;
  out.endings = uni(out.endings, inc.endings);
  out.tutorialDone = !!(out.tutorialDone || inc.tutorialDone);
  ['weapons','cards','skills','gear','talents'].forEach(function(k){
    const dst = (out[k] && typeof out[k] === 'object') ? out[k] : (out[k] = {});
    const src = (inc[k] && typeof inc[k] === 'object') ? inc[k] : {};
    for(const id in src){ dst[id] = Math.max(num(dst[id]), num(src[id])); }
  });
  out.skillSlots = uni(out.skillSlots, inc.skillSlots).slice(0, 3);
  const seen = (out.seen && typeof out.seen === 'object') ? out.seen : (out.seen = {});
  const iseen = (inc.seen && typeof inc.seen === 'object') ? inc.seen : {};
  ['cards','relics','curses','bosses','enemies'].forEach(function(k){ seen[k] = uni(seen[k], iseen[k]); });
  if(inc.opts && typeof inc.opts === 'object') out.opts = Object.assign({}, out.opts, inc.opts);
  if(typeof inc.diff === 'string' && inc.diff){ out.diff = inc.diff; out.diffSub = (typeof inc.diffSub === 'string') ? inc.diffSub : ''; }
  if(inc.platform && !out.platform) out.platform = inc.platform;
  if(inc.weapon && inc.weapons && num(inc.weapons[inc.weapon]) > 0) out.weapon = inc.weapon;
  const map = {};
  (Array.isArray(out.runs) ? out.runs : []).forEach(function(r){ if(r && r.id && r.snap) map[r.id] = r; });
  let added = 0, replaced = 0;
  (Array.isArray(inc.runs) ? inc.runs : []).forEach(function(r){
    if(!r || typeof r !== 'object' || !r.id || !r.snap) return;
    if(map[r.id]) replaced++; else added++;
    map[r.id] = JSON.parse(JSON.stringify(r));
  });
  const runs = Object.keys(map).map(function(k){ return map[k]; });
  runs.sort(function(a, b){ return (b.updated || 0) - (a.updated || 0); });
  while(runs.length > (typeof RUN_MAX === 'number' ? RUN_MAX : 10)) runs.pop();
  out.runs = runs;
  out.v = 3;
  return { data: out, added: added, replaced: replaced };
}

/* ---------------- 存档加密（导出 / 导入） ----------------
   混淆级加密：XOR 流（FNV 种子 + xorshift32）+ Base64 + FNV 校验，防手改与误传，不是军用加密。 */
const SAVE_FILE_TAG = 'clean-night-3';
const SAVE_CIPHER_KEY = 'cn3-qingye-maguan-xiaosheng-2026';
function saveCipherSeed(){
  let h = 2166136261 >>> 0;
  for(let i=0;i<SAVE_CIPHER_KEY.length;i++){ h ^= SAVE_CIPHER_KEY.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function saveCipherStep(h){
  h ^= h << 13; h >>>= 0;
  h ^= h >>> 17;
  h ^= h << 5; h >>>= 0;
  return h >>> 0;
}
function saveCipherXor(bytes){
  const out = new Uint8Array(bytes.length);
  let h = saveCipherSeed();
  for(let i=0;i<bytes.length;i++){
    h = saveCipherStep(h);
    out[i] = bytes[i] ^ (h & 0xff);
  }
  return out;
}
function bytesToB64(bytes){
  let s = '';
  for(let i=0;i<bytes.length;i+=0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToBytes(str){
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
}
function saveDigest(str){
  let h = 2166136261 >>> 0;
  const k = SAVE_CIPHER_KEY;
  for(let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  for(let i=0;i<k.length;i++){ h ^= k.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h >>> 0).toString(16);
}
function encryptSaveData(data){
  const TE = window.TextEncoder || TextEncoder;
  const json = JSON.stringify({
    tag: SAVE_FILE_TAG, v: 1, exportedAt: Date.now(),
    game: (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v4.0',
    data: data
  });
  const payload = bytesToB64(saveCipherXor(new TE().encode(json)));
  return JSON.stringify({
    game: SAVE_FILE_TAG, enc: 'xor-stream+b64', v: 1,
    sum: saveDigest(payload), payload: payload
  }, null, 2);
}
function decryptSaveText(text){
  let box = null;
  try{ box = JSON.parse(text); }catch(e){ throw new Error('不是有效的存档文件'); }
  if(!box || box.game !== SAVE_FILE_TAG || typeof box.payload !== 'string') throw new Error('不是码头·清夜的存档文件');
  if(box.sum !== saveDigest(box.payload)) throw new Error('校验没过，文件可能被改坏或传丢了');
  let bytes;
  try{ bytes = b64ToBytes(box.payload); }catch(e){ throw new Error('存档内容损坏'); }
  let wrapped = null;
  try{
    const TD = window.TextDecoder || TextDecoder;
    wrapped = JSON.parse(new TD().decode(saveCipherXor(bytes)));
  }catch(e){ throw new Error('解密失败，存档内容损坏'); }
  const d = wrapped && wrapped.data;
  if(!d || typeof d !== 'object' || typeof d.money !== 'number' || !d.weapons || typeof d.weapons !== 'object') throw new Error('存档内容不完整');
  return d;
}

/* ---------------- 全局状态 ---------------- */
let state = 'boot';       // boot | platform | home | shop | game | result | thanks
let pmode = 'desktop';    // 当前操作方式
let G = null;             // 当前局
let paused = false;       // 面板级冻结
let devType = 'desktop';  // 设备检测结果
const pointer = { x:0, y:0, down:false, sx:window.innerWidth/2, sy:window.innerHeight/2 };
let freeView = false;
const keys = Object.create(null);
const edge = { dodge:false, sk1:false, sk2:false, sk3:false, use:false, jump:false, e:false };

/* ---------------- 画布 ---------------- */
const cv = $('#cv');
const ctx = null;          // 2.0 用 WebGL，保留旧代码兼容
const stage = $('#stage');
let viewW = window.innerWidth, viewH = window.innerHeight;

function resize(){
  if(!cv) return;
  viewW = Math.max(320, window.innerWidth);
  viewH = Math.max(320, window.innerHeight);
  cv.style.width = viewW + 'px';
  cv.style.height = viewH + 'px';
  document.documentElement.style.setProperty('--vw', viewW + 'px');
  document.documentElement.style.setProperty('--vh', viewH + 'px');
  if(window.Renderer3D && Renderer3D.resize){ try{ Renderer3D.resize(); }catch(e){} }
  const portrait = viewH > viewW;
  const hint = document.getElementById('rotateHint');
  if(hint){
    const showHint = pmode === 'mobile' && portrait && viewW < 900;
    hint.classList.remove('on');
    if(showHint){
      if(window.__rotT) clearTimeout(window.__rotT);
      window.__rotT = setTimeout(function(){ hint.classList.remove('on'); }, 4200);
      if(!window.__rotToast){
        window.__rotToast = true;
        setTimeout(function(){ if(typeof toast === 'function') toast('建议横屏，按键更好按'); }, 700);
      }
    }
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function(){ setTimeout(resize, 120); });
window.addEventListener('load', resize);
document.addEventListener('fullscreenchange', function(){ setTimeout(resize, 60); });
document.addEventListener('webkitfullscreenchange', function(){ setTimeout(resize, 60); });

/* 全屏切换：Fn+F11 / F11 由浏览器处理时页面只收 fullscreenchange；这里也给键盘兜底 */
function toggleFullscreen(){
  try{
    const d = document, el = d.documentElement;
    if(d.fullscreenElement || d.webkitFullscreenElement){
      const p = (d.exitFullscreen || d.webkitExitFullscreen || function(){}).call(d);
      if(p && p.catch) p.catch(function(){});
    } else {
      const p = (el.requestFullscreen || el.webkitRequestFullscreen || function(){}).call(el);
      if(p && p.catch) p.catch(function(){});
    }
  }catch(e){}
}

function toWorld(e){
  if(window.Renderer3D && Renderer3D.screenToWorld){
    try{
      const p = Renderer3D.screenToWorld(e.clientX, e.clientY);
      if(p) return p;
    }catch(err){}
  }
  const r = cv.getBoundingClientRect();
  return { x:(e.clientX - r.left) / Math.max(1, r.width) * W, y:(e.clientY - r.top) / Math.max(1, r.height) * H };
}

/* ---------------- 屏幕切换 ---------------- */
function showScreen(id){
  const all = document.querySelectorAll('.screen');
  for(let i=0;i<all.length;i++) all[i].classList.remove('on');
  if(id){ const el = $('#'+id); if(el) el.classList.add('on'); }
}
function setPmode(m){
  pmode = (m === 'mobile') ? 'mobile' : 'desktop';
  if(document.body && document.body.classList){
    document.body.classList.toggle('touch-mode', pmode === 'mobile');
  }
  if(typeof resize === 'function') resize();
}
/* ---------------- 换夜黑屏过渡 ---------------- */
let cutting = false;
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
  }, 260);
}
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
function setHud(on){ const h = $('#hud'); if(h) h.classList.toggle('on', !!on); }
function setTouch(on){ const t = $('#touch'); if(t) t.classList.toggle('on', !!on); }

function detectDevice(){
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const narrow = window.innerWidth < 820;
  devType = ((coarse && touch) || (touch && narrow)) ? 'mobile' : 'desktop';
  return devType;
}
function applyQualityFromSave(){
  if(window.Renderer3D && Renderer3D.setQuality){
    try{ Renderer3D.setQuality(SAVE.data.opts.quality || 'auto'); }catch(e){}
  }
}

/* 启动存档 */
SAVE.load();
setPmode(SAVE.platform() || detectDevice());
