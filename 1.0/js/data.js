/* =========================================================
   数据层：常量、武器、20 张构筑卡、技能、铺子商品、存档
   视角改为横版侧视（2D 平台动作）
   ========================================================= */
"use strict";

/* 视口 */
const W = 1280, H = 720;

/* 世界：一条很长的码头 */
const WORLD_W = 3400;

/* 地面脚底线 */
const GROUND = 618;

/* 可活动区（横版：以地面为基准） */
const AR = { x: 70, r: WORLD_W - 70, y: 300, b: GROUND, w: WORLD_W - 140, h: GROUND - 300 };

/* 不做吊台：只有一条码头地面 */
const PLATFORMS = [];

const GRAV = 2350;
const JUMP_V = -760;

/* 存档 */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};

const SAVE = {
  platform(){ return LS.get('platformMode', null); },
  setPlatform(v){ LS.set('platformMode', v); },

  tutorialDone(){ return LS.get('tutorialDone', false); },
  setTutorialDone(){ LS.set('tutorialDone', true); },

  money(){
    let m = LS.get('nightMoney', null);
    if(m === null){ m = 60; LS.set('nightMoney', m); }
    return m;
  },
  setMoney(v){ LS.set('nightMoney', v); },

  best(){ return LS.get('bestRating', null); },
  setBest(r){ LS.set('bestRating', r); },

  bestNight(){ return LS.get('bestNight', 0); },
  setBestNight(n){ LS.set('bestNight', n); },

  skills(){ return LS.get('unlockedSkills', []); },
  setSkills(a){ LS.set('unlockedSkills', a); },

  startCards(){ return LS.get('unlockedStartCards', []); },
  setStartCards(a){ LS.set('unlockedStartCards', a); },

  weapons(){ return LS.get('unlockedWeapons', ['knife','dual']); },
  setWeapons(a){ LS.set('unlockedWeapons', a); },

  weapon(){ return LS.get('weapon', 'knife'); },
  setWeapon(w){ LS.set('weapon', w); },

  upgrades(){ return LS.get('ownedUpgrades', []); },
  setUpgrades(a){ LS.set('ownedUpgrades', a); },

  endings(){ return LS.get('seenEndings', []); },
  setEndings(a){ LS.set('seenEndings', a); },

  sfx(){ const v = LS.get('optSfx', true); return v !== false; },
  setSfx(v){ LS.set('optSfx', !!v); },

  shake(){ const v = LS.get('optShake', true); return v !== false; },
  setShake(v){ LS.set('optShake', !!v); },

  wipe(){
    ['nightMoney','bestRating','bestNight','unlockedSkills','unlockedStartCards',
     'unlockedWeapons','weapon','ownedUpgrades','seenEndings','tutorialDone']
      .forEach(function(k){ LS.set(k, null); });
  }
};

const RANK_ORDER = { D:0, C:1, B:2, A:3, S:4, MVP:5 };
const RANK_COLOR = { D:'#8d949c', C:'#e6e2d8', B:'#5b8fd6', A:'#a978d6', S:'#e8c85a', MVP:'#ff5a3c' };
const RANK_BONUS = { D:0, C:10, B:20, A:30, S:50, MVP:100 };

/* ---------------- 武器 ---------------- */
const WEAPONS = {
  knife:  { name:'砍刀',     type:'melee',  range:84,  dmg:24, cd:0.42, price:0,  desc:'平衡，一刀一格' },
  dual:   { name:'双持短刃', type:'melee',  range:62,  dmg:13, cd:0.24, price:0,  desc:'极快，贴身乱刀' },
  gun:    { name:'手枪',     type:'ranged', dmg:15,  cd:0.33, speed:980, price:60, desc:'远程，点射' },
  dao:    { name:'长刀',     type:'melee',  range:118, dmg:36, cd:0.66, price:80, desc:'范围大，出刀慢' }
};
const WEAPON_ORDER = ['knife','dual','gun','dao'];

/* ---------------- 稀有度 ---------------- */
const RARITY = {
  common: { key:'common', name:'普通', color:'#c9d2da', dim:'#7d8792', glow:'rgba(200,210,220,.18)' },
  rare:   { key:'rare',   name:'稀有', color:'#5fb8ff', dim:'#2c6390', glow:'rgba(95,184,255,.30)' },
  epic:   { key:'epic',   name:'史诗', color:'#b184ff', dim:'#6b4aa6', glow:'rgba(177,132,255,.34)' },
  legend: { key:'legend', name:'传说', color:'#ffcf5a', dim:'#a8852c', glow:'rgba(255,207,90,.40)' }
};

/* ---------------- 20 张构筑卡（四流派各 5） ---------------- */
const CARDS = [
  { id:'knife_slash',   flow:'刀',   name:'连斩',     desc:'攻击速度 +18%' },
  { id:'knife_vamp',    flow:'刀',   name:'吸血刀',   desc:'每次击杀回复 4 点 HP' },
  { id:'knife_wind',    flow:'刀',   name:'刀风',     desc:'近战范围 +22%' },
  { id:'knife_fury',    flow:'刀',   name:'狂刀',     desc:'全部伤害 +25%' },
  { id:'knife_sheath',  flow:'刀',   name:'收刀',     desc:'闪避冷却 -30%' },

  { id:'gun_ricochet',  flow:'枪',   name:'弹射',     desc:'子弹额外穿透 1 个敌人' },
  { id:'gun_crit',      flow:'枪',   name:'暴击',     desc:'暴击率 +18%（双倍伤害）' },
  { id:'gun_reload',    flow:'枪',   name:'装填',     desc:'攻击速度 +15%' },
  { id:'gun_dual',      flow:'枪',   name:'双枪',     desc:'远程多射 1 发（散射）' },
  { id:'gun_misfire',   flow:'枪',   name:'走火',     desc:'子弹命中时小范围爆炸' },

  { id:'minion_porter', flow:'小弟', name:'黄包车夫', desc:'每夜开局多 1 名帮手' },
  { id:'minion_info',   flow:'小弟', name:'线人',     desc:'银元获取 +40%' },
  { id:'minion_fight',  flow:'小弟', name:'打手',     desc:'帮手伤害 +50%' },
  { id:'minion_traitor',flow:'小弟', name:'叛徒',     desc:'敌人生命 -15%' },
  { id:'minion_swarm',  flow:'小弟', name:'成群',     desc:'每夜开局多 1 名帮手' },

  { id:'turf_toll',     flow:'地盘', name:'保护费',   desc:'每次击杀回复 1 点 HP' },
  { id:'turf_trap',     flow:'地盘', name:'陷阱',     desc:'闪避路径留下尖刺' },
  { id:'turf_alley',    flow:'地盘', name:'暗巷',     desc:'移动速度 +12%' },
  { id:'turf_tea',      flow:'地盘', name:'茶楼',     desc:'每秒回复 1.2 点 HP' },
  { id:'turf_order',    flow:'地盘', name:'清夜令',   desc:'最大 HP +15 并立即回复' }
];

const CARD_MAP = {};
CARDS.forEach(function(c){ CARD_MAP[c.id] = c; });

/* ---------------- 4 个技能 ---------------- */
const SKILLS = {
  zhan:  { id:'zhan',  name:'清夜斩', cd:6,  desc:'前方大范围横斩并击退' },
  sweep: { id:'sweep', name:'枪火扫', cd:8,  desc:'朝面向连射 5 发' },
  call:  { id:'call',  name:'喊小弟', cd:15, desc:'召唤 2 个打手 10 秒' },
  step:  { id:'step',  name:'暗巷步', cd:10, desc:'向前瞬移并短暂无敌' }
};
const SKILL_IDS = Object.keys(SKILLS);

/* ---------------- 宝箱三型 ---------------- */
const CHEST_TYPES = {
  normal:  { key:'normal',  name:'普通宝箱', hint:'木箱，钉着两枚铜钉', cost:0,  hpCost:0,    boost:0, fx:'common', sub:'挑一件带走' },
  ancient: { key:'ancient', name:'古老宝箱', hint:'箱子很老，锁是新的', cost:60, hpCost:0,    boost:1, fx:'rare',   sub:'花了 60 银元' },
  cursed:  { key:'cursed',  name:'禁忌宝箱', hint:'箱缝里在渗黑水',     cost:0,  hpCost:0.18, boost:2, fx:'epic',   sub:'割了血才打开' }
};
const CHEST_CHANCE = 0.72;      // 旧「清场出箱」概率（已弃用，保留兼容）
const CHEST_DROP = 0.6;         // 每个敌人掉箱概率

/* ---------------- 剧情模式（占位，待确认后替换） ---------------- */
const STORY = {
  guide: '老鸦',
  nights: 5,
  // 每夜开场，引导人的一句话
  openers: [
    '第一夜。别下甲板，水里那东西会拽你的脚。',
    '第二夜。别回头。灯灭之前，别回头。',
    '第三夜。有人在学你的脚步声，别答应。',
    '第四夜。箱子里的东西，看着像什么就是什么。',
    '最后一夜。堂口来人了。你现在走，还来得及。'
  ],
  // 选项：听 / 不听
  options: [
    { say:'听他的', obey:true },
    { say:'不理他', obey:false }
  ],
  endings: {
    obey:  { id:'obey',  name:'守夜人', desc:'你听完了每一句话，天亮了你还在码头上。' },
    defy:  { id:'defy',  name:'独行',   desc:'你一句也没听，可你也活到了天亮。' },
    mixed: { id:'mixed', name:'清夜',   desc:'听了一半，留了一半，谁也没赢。' },
    dead:  { id:'dead',  name:'收尸',   desc:'天亮的时候，收的是你自己的尸。' }
  }
};

/* ---------------- 物品（8 格） ---------------- */
const ITEMS = {
  bomb:    { id:'bomb',    name:'炸弹',   short:'弹', max:9, desc:'抡出去，炸一片；离太近也炸自己' },
  missile: { id:'missile', name:'导弹',   short:'导', max:3, desc:'一局最多 3 个，轰塌一大片' },
  med:     { id:'med',     name:'金创药', short:'药', max:9, desc:'回复 30 点 HP' },
  cards:   { id:'cards',   name:'技能卡', short:'卡', max:9, desc:'用 1 片，随机得 1 张构筑卡' }
};
const ITEM_SLOTS = 8;

/* ---------------- 无尽模式开场 ---------------- */
const ENDLESS = {
  guide: '老鸦',
  line: '崽子，前面是一场看不见尽头的深渊，祝你好运。',
  opt: '走'
};

/* ---------------- 铺子商品 ---------------- */
const SHOP_ITEMS = [
  { id:'card_knife',  col:0, name:'刀·连斩',   desc:'开局自带「连斩」卡',   price:40,  kind:'card',    card:'knife_slash' },
  { id:'card_gun',    col:0, name:'枪·装填',   desc:'开局自带「装填」卡',   price:40,  kind:'card',    card:'gun_reload' },
  { id:'card_minion', col:0, name:'小弟·打手', desc:'开局自带「打手」卡',   price:40,  kind:'card',    card:'minion_fight' },
  { id:'up_hp',       col:1, name:'强身',      desc:'本局最大 HP +20%',     price:50,  kind:'upgrade' },
  { id:'up_revive',   col:1, name:'还魂',      desc:'本局 1 次复活',        price:150, kind:'upgrade' },
  { id:'sk_zhan',     col:2, name:'清夜斩',    desc:'横斩大伤害，冷却 6s',  price:120, kind:'skill',   skill:'zhan' },
  { id:'sk_sweep',    col:2, name:'枪火扫',    desc:'连射 5 发，冷却 8s',   price:120, kind:'skill',   skill:'sweep' },
  { id:'sk_call',     col:2, name:'喊小弟',    desc:'召唤 2 打手，15s',     price:120, kind:'skill',   skill:'call' },
  { id:'sk_step',     col:2, name:'暗巷步',    desc:'瞬移 + 无敌，10s',     price:120, kind:'skill',   step:true, skill:'step' }
];
