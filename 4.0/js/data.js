/* =========================================================
   数据层 4.0：6 武器 / 36 卡 / 12 遗物 / 8 诅咒 / 8 强化 /
                6 技能 / 7 物品 / 4 帮手 / 8 敌人 / 8 BOSS /
                5 页铺子 / 4 夜况 / 结印 / 剧情
   ========================================================= */
"use strict";

/* 版本：每次更新只改 RC_NO 一个数字 */
const GAME_MAJOR = '4.0';
const RC_NO = 2;
const RC_VERSION = 'r.c. ' + RC_NO;
const GAME_VERSION = 'v' + GAME_MAJOR + ' - ' + RC_VERSION;

/* r.c.2 本地版入口：在线预览走 GitHub Pages；「下载本地exe」= GitHub Release 上的 Windows 安装程序（CleanNight-Setup.exe） */
const CN_PAGES_URL = 'https://czy-cmd.github.io/clean-night/4.0/';
const CN_SETUP_URL = 'https://github.com/czy-cmd/clean-night/releases/latest/download/CleanNight-Setup.exe';

const W = 1280, H = 720;
const WORLD_W = 3400;
const GROUND = 618;
const AR = { x: 70, r: WORLD_W - 70, y: 300, b: GROUND, w: WORLD_W - 140, h: GROUND - 300 };
const GRAV = 2350, JUMP_V = -760;
const ITEM_SLOTS = 8;

/* ---------------- 难度（r.c.4 确认版）：每夜总怪数 + 复活规则 ----------------
   接口预留：改 DIFFICULTIES 里的 min/max 即可调数量；
   DEFAULT_ACTIVE_CAP = 场上同时上限 20 只（BOSS 不占）；RESUMMON_BELOW = 少于 5 只立刻补召。
   respawn=true 表示阵亡可「复活」（无道具时保留物品除剧情外，从第一夜重来）；XHigh 阵亡删档，但还魂/船票可原地复活。 */
const DEFAULT_ACTIVE_CAP = 20;
const RESUMMON_BELOW = 5;
const DIFFICULTIES = [
  { id:'low',   name:'Low',   cn:'低',   min:1,   max:5,   respawn:true,  color:'#7fc8a0',
    desc:'1~5 只 / 夜',   tip:'夜里清净，慢慢看剧情。' },
  { id:'high',  name:'High',  cn:'高',   min:10,  max:20,  respawn:true,  color:'#6fa8c8',
    desc:'10~20 只 / 夜', tip:'默认一档，二十只上下。' },
  { id:'max',   name:'Max',   cn:'极',   min:30,  max:40,  respawn:true,  color:'#e8b46a',
    desc:'30~40 只 / 夜', tip:'刀口舔血，场上一直满编。' },
  { id:'plus',  name:'Plus',  cn:'超',   min:50,  max:60,  respawn:true,  color:'#e08b5a',
    desc:'50~60 只 / 夜', tip:'人潮压港，杀到手软。' },
  { id:'xhigh', name:'XHigh', cn:'极限', min:70,  max:82,  respawn:false, color:'#e0503c',
    desc:'养老 70~82 / 职业 100~150', tip:'阵亡即删档；还魂、船票可原地复活。',
    subs:[
      { id:'elder', name:'养老模式', min:70,  max:82,  desc:'70~82 只 / 夜' },
      { id:'pro',   name:'职业模式', min:100, max:150, desc:'100~150 只 / 夜' }
    ] }
];

/* ---------------- 稀有度 ---------------- */
const RARITY = {
  common: { key:'common', name:'普通', color:'#c9d2da', dim:'#7d8792', glow:'rgba(200,210,220,.18)' },
  rare:   { key:'rare',   name:'稀有', color:'#5fb8ff', dim:'#2c6390', glow:'rgba(95,184,255,.30)' },
  epic:   { key:'epic',   name:'史诗', color:'#b184ff', dim:'#6b4aa6', glow:'rgba(177,132,255,.34)' },
  legend: { key:'legend', name:'传说', color:'#ffcf5a', dim:'#a8852c', glow:'rgba(255,207,90,.40)' },
  cursed: { key:'cursed', name:'诅咒', color:'#e0503c', dim:'#7a2a22', glow:'rgba(224,80,60,.40)' }
};

/* ---------------- 武器（6） ---------------- */
const WEAPONS = {
  knife:       { id:'knife', name:'砍刀', type:'melee', range:84, dmg:24, cd:0.42, price:0, upPrice:120, maxLv:3, desc:'伤害和攻速均衡' },
  dual:        { id:'dual', name:'双持短刃', type:'melee', range:62, dmg:13, cd:0.24, price:0, upPrice:120, maxLv:3, desc:'出手极快，贴身好用' },
  gun:         { id:'gun', name:'手枪', type:'ranged', dmg:15, cd:0.33, speed:980, price:80, upPrice:140, maxLv:3, desc:'远程单发' },
  dao:         { id:'dao', name:'长刀', type:'melee', range:118, dmg:36, cd:0.66, price:100, upPrice:160, maxLv:3, desc:'范围大，出手慢' },
  hook:        { id:'hook', name:'铁钩', type:'melee', range:150, dmg:30, cd:0.72, price:140, upPrice:180, maxLv:3, desc:'距离长，远处也能劈到' },
  blunderbuss: { id:'blunderbuss', name:'火铳', type:'ranged', dmg:9, cd:0.85, speed:760, price:180, upPrice:200, maxLv:3, desc:'近距五发散射' }
};
const WEAPON_ORDER = ['knife','dual','gun','dao','hook','blunderbuss'];

/* ---------------- 构筑卡（36，四流派各 9） ---------------- */
const CARDS = [
  { id:'knife_slash', flow:'刀', name:'连斩', desc:'攻击速度 +18%', max:3, rar:'rare', mods:{ atkSpeed:0.18 } },
  { id:'knife_vamp', flow:'刀', name:'吸血刀', desc:'每次击杀回复 4 点 HP', max:2, rar:'epic', mods:{ lifesteal:4 } },
  { id:'knife_wind', flow:'刀', name:'刀风', desc:'近战范围 +22%', max:3, rar:'rare', mods:{ meleeRange:0.22 } },
  { id:'knife_fury', flow:'刀', name:'狂刀', desc:'全部伤害 +25%', max:2, rar:'epic', mods:{ dmg:0.25 } },
  { id:'knife_sheath', flow:'刀', name:'收刀', desc:'闪避冷却 -30%', max:2, rar:'rare', mods:{ dodgeCd:-0.30 } },
  { id:'knife_combo', flow:'刀', name:'回锋', desc:'全部伤害 +15%，攻速 +8%', max:3, rar:'rare', mods:{ dmg:0.15, atkSpeed:0.08 } },
  { id:'knife_break', flow:'刀', name:'断水', desc:'全部伤害 +20%', max:2, rar:'epic', mods:{ dmg:0.20 } },
  { id:'knife_blood', flow:'刀', name:'血刃', desc:'暴击率 +8%', max:3, rar:'rare', mods:{ crit:0.08 } },
  { id:'knife_cap', flow:'刀', name:'刀·清夜', desc:'金卡：伤害 +35%，攻速 +15%', max:1, rar:'legend', mods:{ dmg:0.35, atkSpeed:0.15 } },

  { id:'gun_ricochet', flow:'枪', name:'弹射', desc:'子弹额外穿透 1 个敌人', max:2, rar:'rare', mods:{ pierce:1 } },
  { id:'gun_crit', flow:'枪', name:'暴击', desc:'暴击率 +18%', max:2, rar:'epic', mods:{ crit:0.18 } },
  { id:'gun_reload', flow:'枪', name:'装填', desc:'攻击速度 +15%', max:3, rar:'rare', mods:{ atkSpeed:0.15 } },
  { id:'gun_dual', flow:'枪', name:'双枪', desc:'远程多射 1 发', max:2, rar:'epic', mods:{ extraShot:1 } },
  { id:'gun_misfire', flow:'枪', name:'走火', desc:'子弹命中时小范围爆炸', max:2, rar:'epic', mods:{ explode:1 } },
  { id:'gun_pierce', flow:'枪', name:'穿甲', desc:'全部伤害 +20%', max:2, rar:'epic', mods:{ dmg:0.20 } },
  { id:'gun_powder', flow:'枪', name:'火药', desc:'暴击率 +10%，攻速 +8%', max:2, rar:'rare', mods:{ crit:0.10, atkSpeed:0.08 } },
  { id:'gun_aim', flow:'枪', name:'瞄准', desc:'全部伤害 +15%', max:3, rar:'rare', mods:{ dmg:0.15 } },
  { id:'gun_cap', flow:'枪', name:'枪·火雨', desc:'金卡：多射 1 发，暴击 +10%', max:1, rar:'legend', mods:{ extraShot:1, crit:0.10 } },

  { id:'minion_porter', flow:'小弟', name:'黄包车夫', desc:'每夜多 1 名帮手', max:2, rar:'rare', mods:{ allyCount:1 } },
  { id:'minion_info', flow:'小弟', name:'线人', desc:'银元获取 +40%', max:2, rar:'rare', mods:{ silver:0.40 } },
  { id:'minion_fight', flow:'小弟', name:'打手', desc:'帮手伤害 +50%', max:3, rar:'epic', mods:{ allyDmg:0.50 } },
  { id:'minion_traitor', flow:'小弟', name:'叛徒', desc:'敌人生命 -15%', max:2, rar:'epic', mods:{ enemyHpMul:-0.15 } },
  { id:'minion_swarm', flow:'小弟', name:'成群', desc:'每夜多 1 名帮手', max:2, rar:'rare', mods:{ allyCount:1 } },
  { id:'minion_taunt', flow:'小弟', name:'叫阵', desc:'帮手伤害 +30%', max:2, rar:'epic', mods:{ allyDmg:0.30 } },
  { id:'minion_share', flow:'小弟', name:'分赃', desc:'银元获取 +25%，帮手伤害 +20%', max:2, rar:'rare', mods:{ silver:0.25, allyDmg:0.20 } },
  { id:'minion_guard', flow:'小弟', name:'护主', desc:'受伤 -8%', max:3, rar:'rare', mods:{ dr:0.08 } },
  { id:'minion_cap', flow:'小弟', name:'小弟·码头众', desc:'金卡：每夜多 2 名帮手', max:1, rar:'legend', mods:{ allyCount:2 } },

  { id:'turf_toll', flow:'地盘', name:'保护费', desc:'每次击杀回复 1 点 HP', max:3, rar:'rare', mods:{ hpPerKill:1 } },
  { id:'turf_trap', flow:'地盘', name:'陷阱', desc:'闪避路径留下尖刺', max:1, rar:'epic', mods:{ trail:true } },
  { id:'turf_alley', flow:'地盘', name:'暗巷', desc:'移动速度 +12%', max:2, rar:'rare', mods:{ move:0.12 } },
  { id:'turf_tea', flow:'地盘', name:'茶楼', desc:'每秒回复 1.2 点 HP', max:2, rar:'epic', mods:{ regen:1.2 } },
  { id:'turf_order', flow:'地盘', name:'清夜令', desc:'最大 HP +15 并立即回复', max:2, rar:'epic', mods:{ hpAdd:15 } },
  { id:'turf_rent', flow:'地盘', name:'收租', desc:'银元获取 +20%', max:2, rar:'rare', mods:{ silver:0.20 } },
  { id:'turf_lamp', flow:'地盘', name:'灯影', desc:'每夜开始获得护盾', max:2, rar:'epic', mods:{ shieldNight:1 } },
  { id:'turf_ground', flow:'地盘', name:'地势', desc:'受伤 -6%', max:3, rar:'rare', mods:{ dr:0.06 } },
  { id:'turf_cap', flow:'地盘', name:'地盘·清夜令', desc:'金卡：最大 HP +20，受伤 -10%', max:1, rar:'legend', mods:{ hpAdd:20, dr:0.10 } }
];
const CARD_MAP = {};
CARDS.forEach(function(c){ CARD_MAP[c.id] = c; });

/* ---------------- 遗物（12，唯一） ---------------- */
const RELICS = [
  { id:'relic_bell', name:'铜铃', desc:'每次击杀回复 1 点 HP', rar:'rare', unique:true, mods:{ hpPerKill:1 } },
  { id:'relic_umbrella', name:'油纸伞', desc:'受到的伤害 -10%', rar:'rare', unique:true, mods:{ dr:0.10 } },
  { id:'relic_badge', name:'码头腰牌', desc:'银元获取 +35%', rar:'rare', unique:true, mods:{ silver:0.35 } },
  { id:'relic_firestarter', name:'火折子', desc:'攻击会点燃敌人', rar:'epic', unique:true, mods:{ burn:2 } },
  { id:'relic_caltrop', name:'铁蒺藜', desc:'闪避路径留下尖刺', rar:'epic', unique:true, mods:{ trail:true } },
  { id:'relic_mask', name:'鬼面', desc:'每夜开始获得 25 点护盾', rar:'epic', unique:true, mods:{ shieldNight:1 } },
  { id:'relic_finger', name:'断指', desc:'全部伤害 +12%', rar:'epic', unique:true, mods:{ dmg:0.12 } },
  { id:'relic_ticket', name:'船票', desc:'本局多 1 次还魂，阵亡可原地复活', rar:'legend', unique:true, mods:{} },
  { id:'relic_lantern', name:'灯笼芯', desc:'技能冷却 -15%', rar:'epic', unique:true, mods:{ cooldown:-0.15 } },
  { id:'relic_fish', name:'咸鱼', desc:'物品效果 +30%', rar:'rare', unique:true, mods:{ itemPower:0.30 } },
  { id:'relic_dice', name:'骰子', desc:'银元获取 +10%，暴击 +5%', rar:'rare', unique:true, mods:{ silver:0.10, crit:0.05 } },
  { id:'relic_anchor', name:'旧船锚', desc:'近战范围 +15%，移速 -5%', rar:'epic', unique:true, mods:{ meleeRange:0.15, move:-0.05 } }
];
const RELIC_MAP = {};
RELICS.forEach(function(r){ RELIC_MAP[r.id] = r; });

/* ---------------- 诅咒（8，唯一，只从禁忌箱出） ---------------- */
const CURSES = [
  { id:'curse_greed', name:'贪', desc:'伤害 +30%，受伤 +15%', rar:'cursed', unique:true, mods:{ dmg:0.30, dr:-0.15 } },
  { id:'curse_wrath', name:'嗔', desc:'攻速 +25%，最大 HP -15', rar:'cursed', unique:true, mods:{ atkSpeed:0.25, hpAdd:-15 } },
  { id:'curse_fool', name:'痴', desc:'移速 +25%，闪避冷却 +30%', rar:'cursed', unique:true, mods:{ move:0.25, dodgeCd:0.30 } },
  { id:'curse_doubt', name:'疑', desc:'暴击 +25%，伤害 -10%', rar:'cursed', unique:true, mods:{ crit:0.25, dmg:-0.10 } },
  { id:'curse_debt', name:'血债', desc:'银元 +50%，每秒回复 -0.5', rar:'cursed', unique:true, mods:{ silver:0.50, regen:-0.5 } },
  { id:'curse_burden', name:'负重', desc:'最大 HP +40，移速 -12%', rar:'cursed', unique:true, mods:{ hpAdd:40, move:-0.12 } },
  { id:'curse_slow', name:'慢', desc:'移速 +10%，敌人生命 +10%', rar:'cursed', unique:true, mods:{ move:0.10, enemyHpMul:0.10 } },
  { id:'curse_nameless', name:'无名', desc:'伤害 +8%，银元 -20%', rar:'cursed', unique:true, mods:{ dmg:0.08, silver:-0.20 } }
];
const CURSE_MAP = {};
CURSES.forEach(function(c){ CURSE_MAP[c.id] = c; });

/* ---------------- 强化（8，可叠） ---------------- */
const BOOSTS = [
  { id:'boost_dmg', name:'磨刀', desc:'本局伤害 +10%', max:5, rar:'common', mods:{ dmg:0.10 } },
  { id:'boost_armor', name:'贴身甲', desc:'本局受伤 -8%', max:4, rar:'common', mods:{ dr:0.08 } },
  { id:'boost_boots', name:'快靴', desc:'本局移速 +8%', max:3, rar:'common', mods:{ move:0.08 } },
  { id:'boost_hp', name:'铁胃', desc:'最大 HP +20', max:4, rar:'common', mods:{ hpAdd:20 } },
  { id:'boost_regen', name:'血偿', desc:'每秒回复 +0.8', max:3, rar:'rare', mods:{ regen:0.8 } },
  { id:'boost_silver', name:'财运', desc:'银元获取 +20%', max:3, rar:'common', mods:{ silver:0.20 } },
  { id:'boost_crit', name:'眼力', desc:'暴击率 +6%', max:3, rar:'rare', mods:{ crit:0.06 } },
  { id:'boost_speed', name:'攻速', desc:'攻击速度 +8%', max:3, rar:'rare', mods:{ atkSpeed:0.08 } }
];
const BOOST_MAP = {};
BOOSTS.forEach(function(b){ BOOST_MAP[b.id] = b; });

/* ---------------- 技能（6） ---------------- */
const SKILLS = {
  zhan:  { id:'zhan',  name:'清夜斩', cd:6,  maxLv:2, desc:'前方大范围横斩并击退' },
  sweep: { id:'sweep', name:'枪火扫', cd:8,  maxLv:2, desc:'朝面向连射 5 发' },
  call:  { id:'call',  name:'喊小弟', cd:15, maxLv:2, desc:'召唤 2 个打手 10 秒' },
  step:  { id:'step',  name:'暗巷步', cd:10, maxLv:2, desc:'向前瞬移并短暂无敌' },
  shield:{ id:'shield',name:'铁伞',   cd:12, maxLv:2, desc:'获得护盾，吸收伤害' },
  oil:   { id:'oil',   name:'火油',   cd:14, maxLv:2, desc:'前方火海，点燃敌人' }
};
const SKILL_IDS = ['zhan','sweep','call','step','shield','oil'];

/* ---------------- 物品（7） ---------------- */
const ITEMS = {
  bomb:      { id:'bomb', name:'炸弹', short:'弹', max:9, kind:'throw', desc:'扔出去炸一片，离太近也会伤到自己' },
  missile:   { id:'missile', name:'导弹', short:'导', max:3, kind:'throw', desc:'最多 3 个，范围很大' },
  med:       { id:'med', name:'金创药', short:'药', max:9, kind:'use', desc:'回复 30 点 HP' },
  cards:     { id:'cards', name:'技能卡', short:'卡', max:9, kind:'use', desc:'用一片，随机得一张构筑卡' },
  oilflask:  { id:'oilflask', name:'火油瓶', short:'油', max:5, kind:'throw', desc:'砸出一片火，点燃敌人' },
  knifeitem: { id:'knifeitem', name:'飞刀', short:'刀', max:9, kind:'throw', desc:'一次甩出 3 把' },
  smoke:     { id:'smoke', name:'烟雾弹', short:'烟', max:3, kind:'throw', desc:'震住周围敌人并短暂无敌' }
};

/* ---------------- 帮手（4，可叠） ---------------- */
const HELPERS = {
  brawler: { id:'brawler', name:'打手', role:'melee', hp:70, dmg:12, cd:0.65, max:3, desc:'贴身砍人，皮实' },
  gunner:  { id:'gunner', name:'枪手', role:'ranged', hp:45, dmg:9, cd:1.1, max:3, desc:'远处点射，帮你压枪' },
  doctor:  { id:'doctor', name:'郎中', role:'heal', hp:38, heal:4, cd:2.6, max:2, desc:'每隔一会儿给你回血' },
  doorman: { id:'doorman', name:'门房', role:'tank', hp:120, dmg:7, cd:0.9, max:2, desc:'站在你身边，替你挡一点' }
};

/* ---------------- 敌人（8） ---------------- */
const ENEMY_TYPES = {
  melee:    { name:'刀客', hp:42, spd:104, dmg:8, r:16, h:54, color:'#b4473c', unlock:1, kind:'melee' },
  dog:      { name:'迅犬', hp:22, spd:150, dmg:9, r:13, h:30, color:'#8f4b6b', unlock:1, kind:'dog' },
  gunner:   { name:'枪手', hp:30, spd:96, dmg:7, r:15, h:52, color:'#c07a3a', unlock:2, kind:'gunner' },
  shield:   { name:'盾兵', hp:90, spd:72, dmg:9, r:18, h:56, color:'#5b7a8c', unlock:4, kind:'shield' },
  thrower:  { name:'投手', hp:38, spd:88, dmg:8, r:15, h:52, color:'#8a6a3a', unlock:6, kind:'thrower' },
  bomber:   { name:'自爆', hp:30, spd:120, dmg:22, r:15, h:48, color:'#a83c3c', unlock:7, kind:'bomber' },
  assassin: { name:'刺客', hp:52, spd:150, dmg:11, r:14, h:52, color:'#6a4a8c', unlock:9, kind:'assassin' },
  brute:    { name:'壮汉', hp:180, spd:62, dmg:16, r:22, h:70, color:'#6b3f2f', unlock:12, kind:'brute' }
};

/* ---------------- BOSS（8） ---------------- */
const BOSSES = [
  { id:'tangzhu', name:'堂主·陈魁', title:'堂口话事人', hp:850, dmg:16, color:'#7d2f2a', scale:1.15, desc:'冲撞、扇形连射、叫人。' },
  { id:'tieta', name:'铁塔·赵山', title:'码头力士', hp:1100, dmg:18, color:'#5a6470', scale:1.35, desc:'震地波、投石、近身重拳。' },
  { id:'shuigui', name:'水鬼·阿娘', title:'水里爬上来的', hp:780, dmg:15, color:'#3f6b6a', scale:1.05, desc:'潜水换位、水手抓脚、推浪。' },
  { id:'shuangdao', name:'双刀·阿七', title:'快刀', hp:720, dmg:17, color:'#7a3f6a', scale:1.0, desc:'闪身斩、十字刀气、假身。' },
  { id:'paowang', name:'炮王·独眼龙', title:'炮台', hp:950, dmg:19, color:'#6a5530', scale:1.2, desc:'迫击炮落点、散弹、转管连射。' },
  { id:'shetou', name:'蛇头·白婆', title:'蛇头', hp:900, dmg:14, color:'#4a6b3f', scale:1.1, desc:'长鞭、毒池、召犬。' },
  { id:'gouzi', name:'钩子·老鬼', title:'钩索', hp:820, dmg:16, color:'#4a5a7a', scale:1.05, desc:'钩索拉人、霰弹、灯笼雷。' },
  { id:'wuchang', name:'无常', title:'不该来的', hp:1300, dmg:20, color:'#8c2f4a', scale:1.45, desc:'瞬移、弹幕、召精英。' }
];
const BOSS_MAP = {};
BOSSES.forEach(function(b){ BOSS_MAP[b.id] = b; });

/* ---------------- 铺子（5 页签） ---------------- */
const SHOP_TABS = [
  { id:'blade', title:'兵刃', desc:'买刀买枪，每把可升到 Lv3', items:[] },
  { id:'cards', title:'起始卡', desc:'开局多带一张，每张最多 2 层', items:[] },
  { id:'skills', title:'技艺', desc:'解锁技能，可升到 Lv2', items:[] },
  { id:'gear', title:'行装', desc:'首夜补给，买一次永久生效', items:[] },
  { id:'talents', title:'根基', desc:'永久强化，越买越贵', items:[] }
];
(function buildShop(){
  // 兵刃：解锁 + 升级
  WEAPON_ORDER.forEach(function(k){
    const w = WEAPONS[k];
    SHOP_TABS[0].items.push({ id:'blade_' + k, kind:'weapon', weapon:k, name:w.name, desc:w.desc, price:w.price, rar:(k==='knife'||k==='dual')?'common':'rare' });
    for(let lv=2; lv<=3; lv++){
      SHOP_TABS[0].items.push({ id:'blade_' + k + '_lv' + lv, kind:'weaponUp', weapon:k, targetLv:lv, name:w.name + ' Lv' + lv,
        desc:'伤害和攻速提升，升至 Lv' + lv, price:w.upPrice * (lv - 1), rar: lv === 3 ? 'epic' : 'rare' });
    }
  });
  // 起始卡
  const startCards = [
    ['knife_slash','连斩'], ['knife_fury','狂刀'], ['minion_porter','黄包车夫'],
    ['minion_fight','打手'], ['turf_alley','暗巷'], ['turf_order','清夜令'],
    ['gun_crit','暴击'], ['turf_trap','陷阱']
  ];
  startCards.forEach(function(pair){
    const c = CARD_MAP[pair[0]]; if(!c) return;
    SHOP_TABS[1].items.push({ id:'card_' + c.id, kind:'card', card:c.id, name:pair[1], desc:c.desc, price:c.rar === 'epic' ? 80 : 60, max:2, rar:c.rar });
  });
  // 技艺
  SKILL_IDS.forEach(function(id){
    const s = SKILLS[id];
    SHOP_TABS[2].items.push({ id:'skill_' + id, kind:'skill', skill:id, name:s.name,
      desc:s.desc + '，冷却 ' + s.cd + 's', price:120 + (s.cd - 6) * 10, max:2, rar:'rare' });
  });
  // 行装
  SHOP_TABS[3].items = [
    { id:'gear_hp', kind:'gear', gear:'hp', name:'强身', desc:'最大 HP +20 / 级', price:60, max:3, rar:'common' },
    { id:'gear_revive', kind:'gear', gear:'revive', name:'还魂', desc:'每局多 1 次还魂，阵亡可原地复活', price:180, max:1, rar:'legend' },
    { id:'gear_ammo', kind:'gear', gear:'ammo', name:'弹药包', desc:'开局炸弹 +2、药 +1 / 级', price:50, max:3, rar:'common' },
    { id:'gear_silver', kind:'gear', gear:'silver', name:'现银', desc:'开局银元 +80 / 级', price:60, max:3, rar:'common' },
    { id:'gear_armor', kind:'gear', gear:'armor', name:'护身甲', desc:'受伤 -5% / 级', price:100, max:3, rar:'rare' },
    { id:'gear_bag', kind:'gear', gear:'bag', name:'行囊', desc:'物品格 +2 / 级', price:120, max:2, rar:'rare' }
  ];
  // 根基
  SHOP_TABS[4].items = [
    { id:'talent_power', kind:'talent', talent:'power', name:'腕力', desc:'伤害 +5% / 级', price:80, max:5, rar:'epic' },
    { id:'talent_agility', kind:'talent', talent:'agility', name:'身法', desc:'移速 +4% / 级', price:80, max:5, rar:'rare' },
    { id:'talent_life', kind:'talent', talent:'life', name:'命数', desc:'最大 HP +8 / 级', price:70, max:5, rar:'rare' },
    { id:'talent_eye', kind:'talent', talent:'eye', name:'眼力', desc:'暴击 +3% / 级', price:90, max:4, rar:'epic' },
    { id:'talent_wealth', kind:'talent', talent:'wealth', name:'财路', desc:'银元 +8% / 级', price:70, max:3, rar:'rare' },
    { id:'talent_luck', kind:'talent', talent:'luck', name:'箱运', desc:'宝箱稀有度权重 +1 / 级', price:110, max:3, rar:'legend' }
  ];
})();

/* ---------------- 宝箱 ---------------- */
const CHEST_TYPES = {
  normal:  { key:'normal', name:'普通宝箱', hint:'普通木箱', cost:0, hpCost:0, boost:0, fx:'common', sub:'挑一件带走' },
  ancient: { key:'ancient', name:'古老宝箱', hint:'需要 60 银元', cost:60, hpCost:0, boost:1, fx:'rare', sub:'花了 60 银元' },
  cursed:  { key:'cursed', name:'禁忌宝箱', hint:'扣 18% 上限血量', cost:0, hpCost:0.18, boost:2, fx:'epic', sub:'用血换的' }
};
const CHEST_DROP = 0.55;

/* ---------------- 危险堂口（4.0 · Katana ZERO 式挑战，第 20 夜后可选） ----------------
   规则：一击即倒（没有任何血条可扣）；倒下 → 2 秒「任务失败」→ 重开当前这一关；
   按住 右键 / L（手机：缓 键）减缓时间（世界 0.24×，自己 0.88×），耗能量、停手回能；
   5 关连战，每关 3 波，越往后越多人、越多枪手 / 盾卫 / 自爆 / 刺客。
   rooms[].waves[].push([类型, 数量]) —— 改这里即可调难度与人数。 */
const DANGER = {
  slowMul: 0.24,
  playerMul: 0.88,
  energyDrain: 0.34,
  energyRegen: 0.24,
  lockT: 0.55,
  deathDelay: 2000,
  rewardBase: 400,
  rankBonus: { S:300, A:200, B:120, C:60, D:0 },
  rooms: [
    { name:'前厅', sub:'看门的还没睡', waves:[
      [ ['gunner',1], ['melee',2] ],
      [ ['dog',2], ['melee',1] ],
      [ ['gunner',2], ['shield',1] ]
    ]},
    { name:'刀廊', sub:'刀比人还多', waves:[
      [ ['assassin',1], ['melee',2] ],
      [ ['dog',3], ['gunner',1] ],
      [ ['melee',2], ['shield',1], ['gunner',1] ]
    ]},
    { name:'账房', sub:'账本还摊在桌上', waves:[
      [ ['thrower',1], ['gunner',1], ['melee',2] ],
      [ ['bomber',2], ['dog',2] ],
      [ ['shield',2], ['gunner',2] ]
    ]},
    { name:'刀山', sub:'整条廊子都是人', waves:[
      [ ['assassin',2], ['melee',2] ],
      [ ['gunner',2], ['thrower',1], ['dog',2] ],
      [ ['brute',1], ['shield',1], ['gunner',1], ['melee',1] ]
    ]},
    { name:'堂口深处', sub:'东家就在里面', waves:[
      [ ['gunner',3], ['shield',2] ],
      [ ['assassin',2], ['dog',3], ['bomber',1] ],
      [ ['brute',2], ['gunner',2], ['thrower',1], ['melee',2] ]
    ]}
  ]
};

/* ---------------- 技能结印 ---------------- */
const QTE_CFG = { min:4, max:12, baseTime:4, perArrow:0.5, failCd:2.5, slowmo:0.35, wrongPenalty:0.55, maxPower:0.25 };

/* ---------------- 夜况 ---------------- */
const NIGHT_MODS = [
  { id:'tide', name:'涨潮', desc:'移速 -10%，银元 +25%' },
  { id:'blackout', name:'黑灯', desc:'灯笼变暗，敌人伤害 +10%' },
  { id:'gunfire', name:'枪火', desc:'枪手更多，银元 +15%' },
  { id:'crowd', name:'人潮', desc:'敌人 +20%，银元 +20%' }
];

/* ---------------- 剧情（4.0：10 夜，多轮分支对话；6 种结局） ---------------- */
const STORY = {
  guide: '陈九（老鸦）',
  nights: 10,
  cast: {
    chen: { name:'陈九（老鸦）', color:'#e0bd85' },
    shui: { name:'阿水', color:'#8fd9e8' },
    man:  { name:'堂口伙计', color:'#c9a15a' },
    kui:  { name:'陈魁', color:'#e0705a' },
    lan:  { name:'阿蓝', color:'#7fb8e8' },
    zhou: { name:'老周（账房）', color:'#b8a888' },
    wu:   { name:'无常', color:'#c05a7a' }
  },
  dialogue: [
    /* 第一夜 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'chen', text:'站住。清夜开堂，活人回避。你来做什么？', choices:[
          { say:'找人。', next:'a2' },
          { say:'缺钱。', next:'b2' },
          { say:'不知道。醒来就在码头。', next:'c2' }
        ]},
        a2:{ who:'chen', text:'找谁？', choices:[
          { say:'我妹。上月在这儿下的船。', next:'a3', flag:'sister' },
          { say:'记不清了。只知道该来。', next:'a4', flag:'lost' }
        ]},
        a3:{ who:'chen', text:'上月下船的那批人，一个都没上岸。', next:'d1' },
        a4:{ who:'chen', text:'记不清也好。记得太清的人，夜里睡不着。', next:'d1' },
        b2:{ who:'chen', text:'钱在堂口，命在水里。你要哪个？', choices:[
          { say:'都要。', next:'b3', flag:'greed' },
          { say:'命。', next:'b4' }
        ]},
        b3:{ who:'chen', text:'贪心。不过头一夜，贪心比胆小管用。', reward:{ silver:20 }, next:'d1' },
        b4:{ who:'chen', text:'那就别碰堂口的东西。拿着，先撑过今晚。', reward:{ silver:10 }, next:'d1' },
        c2:{ who:'chen', text:'不记得来路的人，码头见得多了。拿着，灯油钱。', reward:{ silver:15 }, next:'d1' },
        d1:{ who:'chen', text:'规矩三条。灯灭之前别回头；水里有人叫你名字，别答应；箱子只挑一样。', choices:[
          { say:'你是什么人？', next:'d2', flag:'knowChen' },
          { say:'记住了。', next:'d3', add:{ obey:1 } },
          { say:'不听呢？', next:'d4', add:{ defy:1 } }
        ]},
        d2:{ who:'chen', text:'收尸的。收了二十年，还没收完。', next:'e1' },
        d3:{ who:'chen', text:'记住就行。嘴紧的人活得久。', next:'e1' },
        d4:{ who:'chen', text:'不听也行。天亮我来收你，多一具不多。', next:'e1' },
        e1:{ who:'chen', text:'去吧。天亮前别停手。', end:true }
      }
    },
    /* 第二夜 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'chen', text:'活着回来了。水里那位没留你吃饭？', choices:[
          { say:'听见了。像有人在数铜板。', next:'a2', flag:'heard' },
          { say:'没听见。', next:'a3' },
          { say:'看见一只手扒着栈桥。', next:'a4', flag:'sawHand' }
        ]},
        a2:{ who:'chen', text:'数钱的是堂口。水里的东西，只捡掉下去的。', next:'b1' },
        a3:{ who:'chen', text:'没听见好。听见了还能回来，才麻烦。', next:'b1' },
        a4:{ who:'chen', text:'那它记住你了。今晚下水前，先看看自己的脚还在不在。', next:'b1' },
        b1:{ who:'shui', text:'两位大哥……你们看见我姐没有？蓝布衫，昨夜来送饭，一直没回家。', choices:[
          { say:'没看见。', next:'b2', add:{ obey:1 } },
          { say:'水里……有东西。你别靠近栈桥。', next:'b3', add:{ defy:1 }, flag:'toldShui' },
          { say:'你姐叫什么？', next:'b4' }
        ]},
        b2:{ who:'chen', text:'回去睡。天亮再来找。', next:'c1' },
        b3:{ who:'chen', text:'……你话太多了。', next:'b3n' },
        b3n:{ who:'shui', text:'这个给你。我姐配的金创药，能止血。', reward:{ item:'med', n:1 }, next:'b3m' },
        b3m:{ who:'chen', text:'回去。天亮再来。', next:'c1' },
        b4:{ who:'shui', text:'阿蓝。她左眉上有颗痣。', next:'b4n' },
        b4n:{ who:'chen', text:'回去睡。天亮再来找。', next:'c1' },
        c1:{ who:'chen', text:'你心太软。这码头上，心软的人活不到第三夜。', choices:[
          { say:'他姐可能还活着。', next:'c2', add:{ defy:1 }, flag:'mercy' },
          { say:'下次不说了。', next:'c3', add:{ obey:1 }, reward:{ silver:15 } },
          { say:'你怕他知道什么？', next:'c4', add:{ defy:1 }, flag:'suspect' }
        ]},
        c2:{ who:'chen', text:'活在夜里，比死了更难找。', next:'d1' },
        c3:{ who:'chen', text:'嘴上答应不算，手底下做到。', next:'d1' },
        c4:{ who:'chen', text:'我怕他下去找他姐，把你也带下去。', next:'d1' },
        d1:{ who:'chen', text:'今夜水涨，别走栈桥边。', end:true }
      }
    },
    /* 第三夜 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'chen', text:'今夜有人跟着你。脚步声跟你一样，对不对？', choices:[
          { say:'你怎么知道？', next:'a2' },
          { say:'没注意。', next:'a3' },
          { say:'是堂口的人？', next:'a4' }
        ]},
        a2:{ who:'chen', text:'你鞋底沾了他们的香灰。', next:'b1' },
        a3:{ who:'chen', text:'没注意就对了。注意到了，说明他离你太近。', next:'b1' },
        a4:{ who:'chen', text:'堂口不养闲人。跟着你的，是来谈生意的。', next:'b1' },
        b1:{ who:'man', text:'兄弟，借一步说话。堂口看上你了。', choices:[
          { say:'说。', next:'b2' },
          { say:'我跟你们不熟。', next:'b3' },
          { say:'谁让你们来的？', next:'b4' }
        ]},
        b2:{ who:'man', text:'陈九手上有本账，记着这些年谁沉了水。拿来，六十块银元，现结。', next:'c1' },
        b3:{ who:'man', text:'熟不熟无所谓。他给你的，堂口给双倍。', next:'c1' },
        b4:{ who:'man', text:'堂主陈魁。你点个头，以后这码头有你一口饭。', next:'c1' },
        c1:{ who:'man', text:'怎么样？', choices:[
          { say:'成交。', next:'c2', add:{ defy:1 }, flag:'deal' },
          { say:'我不卖人。', next:'c3', add:{ obey:1 }, flag:'loyal' },
          { say:'账本长什么样？', next:'c4', add:{ obey:1 }, flag:'probe' }
        ]},
        c2:{ who:'man', text:'爽快。定金先付，剩下的，事成之后。', reward:{ silver:30 }, next:'d1a' },
        c3:{ who:'man', text:'行。那你自己当心。夜里走路，别只盯前面。', next:'d1b' },
        c4:{ who:'man', text:'蓝皮，线装的，最后一页少了一角。', next:'d1c' },
        d1a:{ who:'chen', text:'你身上多了银元的味道。', choices:[
          { say:'输了点钱。', next:'d2', add:{ defy:1 }, flag:'lie' },
          { say:'关你什么事。', next:'d2', add:{ defy:1 } },
          { say:'堂口找我了。', next:'d2', add:{ obey:1 }, flag:'honest' }
        ]},
        d1b:{ who:'chen', text:'刚才那人，你该离远点。', choices:[
          { say:'他想买你的账本。', next:'d3', add:{ obey:1 }, flag:'told' },
          { say:'谁？我没看见。', next:'d2', add:{ obey:1 } },
          { say:'你还有账本？', next:'d4', add:{ defy:1 }, flag:'probe' }
        ]},
        d1c:{ who:'chen', text:'他跟你说了什么？', choices:[
          { say:'账本。', next:'d3', add:{ obey:1 }, flag:'told' },
          { say:'没什么。', next:'d2', add:{ defy:1 } }
        ]},
        d2:{ who:'chen', text:'我不问你聊了什么。只提醒一句：堂口给的钱，都是买命的。', next:'e1' },
        d3:{ who:'chen', text:'那本账记的不是名字，是日子。哪天谁被沉下去，哪天码头该给谁让路。', next:'e1' },
        d4:{ who:'chen', text:'有。记着我没收完的尸。', next:'e1' },
        e1:{ who:'chen', text:'进去吧。今夜他们的枪手会多。', end:true }
      }
    },
    /* 第四夜 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'chen', text:'你最近总盯着箱子。看出什么了？', choices:[
          { say:'箱子里的东西，看着像什么就是什么。', next:'a2' },
          { say:'你收的尸里，有没有活人？', next:'a3' },
          { say:'我在想阿水他姐。', next:'a4' }
        ]},
        a2:{ who:'chen', text:'那是规矩，也是陷阱。你想着是什么，它就会是什么。', next:'b1' },
        a3:{ who:'chen', text:'……你问这个做什么。', next:'b1' },
        a4:{ who:'chen', text:'蓝布衫。左眉有痣。', next:'b1' },
        b1:{ who:'chen', text:'二十年前，这码头归我管。堂口还没来。', next:'b2' },
        b2:{ who:'chen', text:'那年涨潮，闸门是我亲手关的。关晚了半炷香。', choices:[
          { say:'下面有人？', next:'b3' },
          { say:'关闸做什么？', next:'b4' },
          { say:'所以这二十年，你是在还债。', next:'b5', flag:'knowTruth' }
        ]},
        b3:{ who:'chen', text:'有。十七个。堂口的货，和没来得及跑的脚夫。', next:'c1' },
        b4:{ who:'chen', text:'海货要过堂口的手。闸门不放，船进不来。', next:'c1' },
        b5:{ who:'chen', text:'还债？我是在等他们也下去。', next:'c1' },
        c1:{ who:'chen', text:'堂主陈魁，当年就在那条船上。他负责点数。十七个人，他数成十六个。', next:'c2' },
        c2:{ who:'chen', text:'少掉的那个，是阿蓝。', choices:[
          { say:'阿水知道吗？', next:'c3' },
          { say:'你为什么现在才说？', next:'c4' },
          { say:'你打算怎么办？', next:'c5' }
        ]},
        c3:{ who:'chen', text:'不知道。', next:'d1' },
        c4:{ who:'chen', text:'因为你今晚会见到陈魁。他会拿这件事买你的命。拿着，今晚的工钱。', reward:{ silver:30 }, next:'d1' },
        c5:{ who:'chen', text:'天亮之前，把这批货截下来。堂口没了货，就养不起下一个陈九。', next:'d1' },
        d1:{ who:'chen', text:'最后一夜了。别信他说的每个字。', end:true }
      }
    },
    /* 第五夜 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'kui', text:'守夜的。听说你最近管得挺宽。', choices:[
          { say:'堂主。', next:'a2' },
          { say:'你数错了。是十七个。', next:'a3', add:{ defy:1 }, flag:'bold' },
          { say:'我只是讨口饭吃。', next:'a4' }
        ]},
        a2:{ who:'kui', text:'知道这码头为什么叫清夜吗？清夜开堂，天亮收尸。谁定的规矩，你问过吗？', next:'b1' },
        a3:{ who:'kui', text:'……陈九告诉你的？', next:'b1' },
        a4:{ who:'kui', text:'吃饭的人多，端碗的手少。我要你替我端。', next:'b1' },
        b1:{ who:'kui', text:'陈九那本账，记了他自己的罪，也记了我的。他给你看的那页，是撕剩的。', choices:[
          { say:'他至少留在了码头上。', next:'b2', add:{ obey:1 }, flag:'stay' },
          { say:'你想要什么？', next:'b3' },
          { say:'那本账我看过。最后一页少了一角。', next:'b4', add:{ defy:1 }, flag:'probe' }
        ]},
        b2:{ who:'kui', text:'留下的人，往往是因为走不了。', next:'c1' },
        b3:{ who:'kui', text:'简单。把陈九交给我。天亮以后，这码头照样有人收尸。', next:'c1' },
        b4:{ who:'kui', text:'那一角在我手里。你那本，不算数。', next:'c1' },
        c1:{ who:'kui', text:'我给你最后一次机会。现在走，我不追。', choices:[
          { say:'陈九的账，我来结。', next:'c2', add:{ obey:1 }, flag:'loyal' },
          { say:'你数错的人，我来对。', next:'c3', add:{ defy:1 }, flag:'bold' }
        ]},
        c2:{ who:'kui', text:'好。那就看你的刀，结不结得清。', next:'d1' },
        c3:{ who:'kui', text:'有种。那你先过我这关。', next:'d1' },
        d1:{ who:'chen', text:'别听他废话。他这辈子只会数人，不会记人。', choices:[
          { say:'你站远点。', next:'d2' },
          { say:'今晚一起把账结了。', next:'d3', add:{ obey:1 }, flag:'loyal' },
          { say:'你欠的十七条命，天亮再说。', next:'d4', add:{ defy:1 }, flag:'truth' }
        ]},
        d2:{ who:'chen', text:'我就在这儿看着。你倒下了，我收你。', next:'e1' },
        d3:{ who:'chen', text:'好。二十年了，总算有人陪我把这本账翻到底。', next:'e1' },
        d4:{ who:'chen', text:'行。只要天亮，你还在。', next:'e1' },
        e1:{ who:'kui', text:'遗言说完了？', end:true }
      }
    },
    /* 第六夜：蓝布衫 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'shui', text:'哥！我姐……她回来了。就在栈桥那头站着。', choices:[
          { say:'带我去。', next:'a2' },
          { say:'谁？', next:'a3' },
          { say:'别靠近水。', next:'a4' }
        ]},
        a2:{ who:'lan', text:'你杀了陈魁？', choices:[
          { say:'他该死。', next:'b1', add:{ defy:1 } },
          { say:'你是谁？', next:'a3' },
          { say:'阿水等了你很久。', next:'b3', add:{ obey:1 } }
        ]},
        a3:{ who:'lan', text:'阿蓝。二十年前他们把我数漏了，我就一直留在下面。', next:'b1' },
        a4:{ who:'shui', text:'她说她没死。可她一点都没老，哥。', next:'a3' },
        b1:{ who:'lan', text:'数漏的不是我。是陈九。', choices:[
          { say:'什么意思？', next:'c1' },
          { say:'他在哪？', next:'c2' },
          { say:'你想怎样？', next:'c3' }
        ]},
        b3:{ who:'lan', text:'我知道。所以我来还他一样东西。拿着，别问是什么。', reward:{ silver:30 }, next:'b1' },
        c1:{ who:'lan', text:'陈九二十年前就该在闸下。如今收尸的，是二十年前从水里爬回去的那个。', choices:[
          { say:'所以他是……', next:'d1', add:{ defy:1 }, flag:'knowChen' },
          { say:'我不信。', next:'d2', add:{ defy:1 } }
        ]},
        c2:{ who:'lan', text:'他在灯下等你，像等一口饭。', next:'d0' },
        c3:{ who:'lan', text:'把账本最后一角拿去，照照老周的脸。', reward:{ silver:15 }, next:'d0' },
        d0:{ who:'chen', text:'别听她的。她把名字卖给了水里的东西。', choices:[
          { say:'我只信账。', next:'e1', add:{ defy:1 }, flag:'believeLan' },
          { say:'你解释。', next:'e2' },
          { say:'今晚先过夜。', next:'e3', add:{ obey:1 } }
        ]},
        d1:{ who:'lan', text:'所以他记得每一个沉下去的人——包括他自己。', next:'d0' },
        d2:{ who:'lan', text:'不信就对了。活人从来不信账，只信灯。', next:'d0' },
        e1:{ who:'lan', text:'记住：账本最后一角写着「无常」二字。灯亮到天明，那东西就会来点数。', end:true },
        e2:{ who:'chen', text:'……先把今夜熬过去。天亮我在灯下等你。', end:true },
        e3:{ who:'lan', text:'过夜？行。只要灯还亮着，我就还在。', end:true }
      }
    },
    /* 第七夜：账房老周 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'zhou', text:'你就是那个活到第七夜的？', choices:[
          { say:'陈魁欠的字，我来要。', next:'a2' },
          { say:'账本拿来。', next:'a3' },
          { say:'你是谁？', next:'a4' }
        ]},
        a2:{ who:'zhou', text:'二十年前，闸门是陈九关的，账是我记的，点数的是陈魁。', next:'b1' },
        a3:{ who:'zhou', text:'拿账本没用。最后一页缺的那一角，记的是「无常」来收账的日子。拿着，买口热酒。', reward:{ silver:20 }, next:'b1' },
        a4:{ who:'zhou', text:'老周，堂口账房。记了三十年，只记明白一件事：账不能缺角。', next:'b1' },
        b1:{ who:'zhou', text:'今夜灯要灭一盏。灭了，水里的东西就会顺着灯影上码头。', choices:[
          { say:'怎么挡？', next:'b2' },
          { say:'谁点的灯？', next:'b3' },
          { say:'灭了就灭了。', next:'b4', add:{ defy:1 } }
        ]},
        b2:{ who:'zhou', text:'别让灯灭，也别信提灯的人。', next:'c1' },
        b3:{ who:'zhou', text:'阿蓝点的灯。她提灯，你砍人，陈九收尸。', next:'c1' },
        b4:{ who:'zhou', text:'灭了灯，今晚会多三个人来点数。', next:'c1' },
        c1:{ who:'zhou', text:'这份工钱你拿着。当年闸下的人，手里都攥着一样的。', reward:{ silver:40 }, choices:[
          { say:'谢了。', next:'d1', add:{ obey:1 } },
          { say:'我不拿死人东西。', next:'d2', add:{ defy:1 } },
          { say:'账本呢？', next:'d3' }
        ]},
        d1:{ who:'zhou', text:'活过今夜，明日我带你去见东家。', end:true },
        d2:{ who:'zhou', text:'行。那就空手去吧。手空的人，刀快。', end:true },
        d3:{ who:'zhou', text:'在阿蓝手里。她若肯给你，就说明她还想做人。', end:true }
      }
    },
    /* 第八夜：提灯的人 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'shui', text:'哥，灯油不够了。老周说，要拿活人的名字去添。', choices:[
          { say:'别添。', next:'a2' },
          { say:'谁让你点的？', next:'a3' },
          { say:'我去看看。', next:'a4' }
        ]},
        a2:{ who:'shui', text:'可不添，灯灭了，大家在雾里都看不见——', next:'b1' },
        a3:{ who:'shui', text:'堂口剩下的人。他们让我守到天亮。', next:'b1' },
        a4:{ who:'shui', text:'别去！灯房里……有个人坐在灯上。', next:'b1' },
        b1:{ who:'zhou', text:'灯芯要拿名字续。老的写完了，就差一个。', choices:[
          { say:'写我的。', next:'c1', add:{ defy:1 }, flag:'offeredName' },
          { say:'写你的。', next:'c2', add:{ defy:1 } },
          { say:'把阿水放了，我来守灯。', next:'c3', add:{ obey:1 }, flag:'guardLamp' }
        ]},
        c1:{ who:'zhou', text:'你的名字，水里的东西已经点过数了。再写一次，就真走不了了。', next:'d1' },
        c2:{ who:'zhou', text:'哈。记了三十年，头一回有人要写我。', next:'d2' },
        c3:{ who:'zhou', text:'你守不了的。灯要的是活人，不是活人的胆。', next:'d3' },
        d1:{ who:'lan', text:'别争了。名字我来写。二十年前他们就数漏了我，再数一次，正好。', choices:[
          { say:'你写了我砍谁？', next:'e1' },
          { say:'我替你写。', next:'e2', add:{ defy:1 }, flag:'tookLamp' },
          { say:'随你。', next:'e3', add:{ obey:1 } }
        ]},
        d2:{ who:'lan', text:'老周，你的名字早写过了。三十年前，第一笔。', choices:[
          { say:'你写了我砍谁？', next:'e1' },
          { say:'我替你写。', next:'e2', add:{ defy:1 }, flag:'tookLamp' },
          { say:'随你。', next:'e3', add:{ obey:1 } }
        ]},
        d3:{ who:'lan', text:'你守灯，我写字，阿水添油。天亮之前，谁也别回头。', choices:[
          { say:'你写了我砍谁？', next:'e1' },
          { say:'我替你写。', next:'e2', add:{ defy:1 }, flag:'tookLamp' },
          { say:'随你。', next:'e3', add:{ obey:1 } }
        ]},
        e1:{ who:'lan', text:'你砍该砍的。灯下站着的那位，不叫陈魁。拿着，夜里用得上。', reward:{ silver:25 }, end:true },
        e2:{ who:'lan', text:'……好。灯归你，账归我。别让它灭，也别让灯认出你。', end:true },
        e3:{ who:'chen', text:'让她写。她写字的时候，水里的东西才看得见她。', end:true }
      }
    },
    /* 第九夜：最后一页 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'chen', text:'阿蓝把最后一页给了我。缺的那一角，你猜是谁撕的？', choices:[
          { say:'你撕的。', next:'a2' },
          { say:'阿蓝？', next:'a3' },
          { say:'无常自己。', next:'a4' }
        ]},
        a2:{ who:'chen', text:'我撕的。那天我数到第十七个，忽然不想数了。', next:'b1' },
        a3:{ who:'chen', text:'她撕的。她撕了，我就不用还。', next:'b1' },
        a4:{ who:'chen', text:'……你倒是说到点子上。', next:'b1' },
        b1:{ who:'chen', text:'最后一页记着两个名字：一个是接位的收尸人，一个是来收账的「无常」。二十年前，这两个名字都是我。', choices:[
          { say:'那现在是？', next:'c1' },
          { say:'所以你怕他。', next:'c2' },
          { say:'账本烧了吧。', next:'c3', add:{ defy:1 }, flag:'bookBurned' }
        ]},
        c1:{ who:'chen', text:'现在收尸的是我，来收账的……是水里的我。', next:'d1' },
        c2:{ who:'chen', text:'怕。怕他上来把我也数进去。', next:'d1' },
        c3:{ who:'chen', text:'烧了？烧了它，码头就没人记得那十七个了。', choices:[
          { say:'我记得。', next:'e0', add:{ defy:1 } },
          { say:'那就记在我身上。', next:'e0', add:{ obey:1 } }
        ]},
        d1:{ who:'chen', text:'今夜灯一灭，他就来。你还有一回选择：拿灯，还是拿账。', choices:[
          { say:'拿灯。', next:'e1', add:{ obey:1 }, flag:'tookLamp' },
          { say:'拿账。', next:'e2', add:{ defy:1 }, flag:'keptBook' },
          { say:'都拿。', next:'e3', add:{ defy:1 }, flag:'keptBook' }
        ]},
        e0:{ who:'chen', text:'……好。烧完了，天亮的账由你来记。', end:true },
        e1:{ who:'chen', text:'提灯的人，天亮以后就是这码头的新收尸人。', end:true },
        e2:{ who:'chen', text:'账在你手里，你得自己一笔一笔还。', end:true },
        e3:{ who:'chen', text:'贪心。也好，贪心的人活得久。', end:true }
      }
    },
    /* 第十夜：无常 */
    {
      start: 'a1',
      nodes: {
        a1:{ who:'wu', text:'点数的来了。', choices:[
          { say:'陈九的账，我来结。', next:'a2', add:{ defy:1 } },
          { say:'你数错了。', next:'a3', add:{ defy:1 }, flag:'bold' },
          { say:'数吧。', next:'a4', add:{ obey:1 } }
        ]},
        a2:{ who:'wu', text:'你手里拿的，是账还是灯？', next:'b1' },
        a3:{ who:'wu', text:'十六个。二十年前我就数成十六个。', next:'b1' },
        a4:{ who:'wu', text:'痛快。那我先数你。', next:'b1' },
        b1:{ who:'chen', text:'别跟它谈。它只会数人。', choices:[
          { say:'我记得那十七个。', next:'c1', add:{ obey:1 } },
          { say:'我是来收账的。', next:'c2', add:{ defy:1 } },
          { say:'让阿水他们走。', next:'c3', add:{ obey:1 } }
        ]},
        c1:{ who:'wu', text:'记得？记得的人，都留在了水里。', next:'d1' },
        c2:{ who:'wu', text:'收账的？那你得先看看账本最后一角。', next:'d1' },
        c3:{ who:'shui', text:'哥，灯亮着呢。我们都不走。', next:'d1' },
        d1:{ who:'wu', text:'天快亮了。天亮之前，把刀放下。', choices:[
          { say:'你也配？', next:'e1', add:{ defy:1 } },
          { say:'你先数清你自己。', next:'e2', add:{ defy:1 } },
          { say:'放就放。', next:'e3', add:{ obey:1 } }
        ]},
        e1:{ who:'wu', text:'那就让我看看你的刀。它记不记得十七个人。', end:true },
        e2:{ who:'wu', text:'我数了二十年，只数出一个数。', end:true },
        e3:{ who:'wu', text:'……把刀捡起来。天亮之前，你还不算人。', end:true }
      }
    }
  ],
  endings: {
    obey:  { id:'obey',  name:'守夜人', desc:'你听完了每一句话，天亮了你还在码头上。',
      epilogue:['陈魁倒下后，陈九把账本一页页撕了，扔进水里。', '你留了下来。往后每年清夜，你替他把灯点完。'] },
    defy:  { id:'defy',  name:'独行',   desc:'你一句也没听，可你也活到了天亮。',
      epilogue:['你没听陈九的，也没听陈魁的。', '天亮了，你带着那本缺角的账离开码头。身后的灯一盏盏灭。'] },
    mixed: { id:'mixed', name:'清夜',   desc:'听了一半，留了一半，谁也没赢。',
      epilogue:['陈九没怪你，陈魁也没放过你。', '天亮以后，码头照常开堂，只是收尸的人换了名字。'] },
    clean: { id:'clean', name:'账清',   desc:'你把账本烧了，码头上从此只记得十七个名字。',
      epilogue:['火从最后一页烧起来，一直烧到第一笔。', '无常站在火里数了三遍，一个也没数出来。', '天亮以后，码头照常开堂——只是收尸的本子上，再没有缺角。'] },
    lamp:  { id:'lamp',  name:'点灯人', desc:'你提起了灯，成了这码头新的点灯人。',
      epilogue:['无常退进雾里，天亮时只剩一盏灯。', '你站在栈桥尽头，把灯举过头顶。', '往后的清夜，由你来替沉下去的人点灯。'] },
    dead:  { id:'dead',  name:'收尸',   desc:'天亮的时候，收的是你自己的尸。',
      epilogue:['你倒下的时候，潮水刚漫过栈桥。', '陈九合上账本，翻到新的一页。'] }
  }
};
const ENDLESS = { guide:'陈九（老鸦）', line:'崽子，前面是一场看不见尽头的深渊，祝你好运。', opt:'走' };

/* ---------------- 评级 ---------------- */
const RANK_ORDER = { D:0, C:1, B:2, A:3, S:4, MVP:5 };
const RANK_COLOR = { D:'#8d949c', C:'#e6e2d8', B:'#5b8fd6', A:'#a978d6', S:'#e8c85a', MVP:'#ff5a3c' };
const RANK_BONUS = { D:0, C:10, B:20, A:30, S:50, MVP:100 };
