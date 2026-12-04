/* =========================================================
   数据层：常量、武器、20 张构筑卡、技能、铺子商品、存档
   ========================================================= */
"use strict";

const W = 1280, H = 720;

/* 码头可活动区 */
const AR = { x:54, y:104, w:1172, h:548 };
AR.r = AR.x + AR.w;
AR.b = AR.y + AR.h;

/* ---------------- 存档 ---------------- */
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

  skills(){ return LS.get('unlockedSkills', []); },
  setSkills(a){ LS.set('unlockedSkills', a); },

  startCards(){ return LS.get('unlockedStartCards', []); },
  setStartCards(a){ LS.set('unlockedStartCards', a); },

  weapons(){ return LS.get('unlockedWeapons', ['knife']); },
  setWeapons(a){ LS.set('unlockedWeapons', a); },

  weapon(){ return LS.get('weapon', 'knife'); },
  setWeapon(w){ LS.set('weapon', w); },

  upgrades(){ return LS.get('ownedUpgrades', []); },
  setUpgrades(a){ LS.set('ownedUpgrades', a); }
};

const RANK_ORDER = { D:0, C:1, B:2, A:3, S:4, MVP:5 };
const RANK_COLOR = { D:'#8d949c', C:'#e6e2d8', B:'#5b8fd6', A:'#a978d6', S:'#e8c85a', MVP:'#ff5a3c' };
const RANK_BONUS = { D:0, C:10, B:20, A:30, S:50, MVP:100 };

/* ---------------- 武器 ---------------- */
const WEAPONS = {
  knife: { name:'砍刀',     type:'melee',  range:86, arc:1.95, dmg:24, cd:0.44, price:0 },
  gun:   { name:'手枪',     type:'ranged', dmg:15, cd:0.33, speed:780, price:60 },
  dual:  { name:'双持短刃', type:'melee',  range:64, arc:1.75, dmg:14, cd:0.25, price:80 }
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
  zhan:  { id:'zhan',  name:'清夜斩', cd:6,  desc:'前方扇形大伤害并击退' },
  sweep: { id:'sweep', name:'枪火扫', cd:8,  desc:'朝面向连射 5 发' },
  call:  { id:'call',  name:'喊小弟', cd:15, desc:'召唤 2 个打手 10 秒' },
  step:  { id:'step',  name:'暗巷步', cd:10, desc:'瞬移并短暂无敌' }
};
const SKILL_IDS = Object.keys(SKILLS);

/* ---------------- 铺子商品 ---------------- */
const SHOP_ITEMS = [
  { id:'card_knife',  col:0, name:'刀·连斩',   desc:'开局自带「连斩」卡',   price:40,  kind:'card',    card:'knife_slash' },
  { id:'card_gun',    col:0, name:'枪·装填',   desc:'开局自带「装填」卡',   price:40,  kind:'card',    card:'gun_reload' },
  { id:'card_minion', col:0, name:'小弟·打手', desc:'开局自带「打手」卡',   price:40,  kind:'card',    card:'minion_fight' },
  { id:'up_hp',       col:1, name:'强身',      desc:'本局最大 HP +20%',     price:50,  kind:'upgrade' },
  { id:'up_revive',   col:1, name:'还魂',      desc:'本局 1 次复活',        price:150, kind:'upgrade' },
  { id:'sk_zhan',     col:2, name:'清夜斩',    desc:'扇形大伤害，冷却 6s',  price:120, kind:'skill',   skill:'zhan' },
  { id:'sk_sweep',    col:2, name:'枪火扫',    desc:'连射 5 发，冷却 8s',   price:120, kind:'skill',   skill:'sweep' },
  { id:'sk_call',     col:2, name:'喊小弟',    desc:'召唤 2 打手，15s',     price:120, kind:'skill',   skill:'call' },
  { id:'sk_step',     col:2, name:'暗巷步',    desc:'瞬移 + 无敌，10s',     price:120, kind:'skill',   step:true, skill:'step' }
];
