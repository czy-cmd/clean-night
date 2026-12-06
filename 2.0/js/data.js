/* =========================================================
   数据层 2.0：6 武器 / 36 卡 / 12 遗物 / 8 诅咒 / 8 强化 /
                6 技能 / 7 物品 / 4 帮手 / 8 敌人 / 8 BOSS /
                5 页铺子 / 4 夜况 / 结印 / 剧情
   ========================================================= */
"use strict";

/* 版本：每次更新只改 RC_NO 一个数字 */
const RC_NO = 2;
const RC_VERSION = 'r.c. ' + RC_NO;
const GAME_VERSION = 'v2.0 - ' + RC_VERSION;

const W = 1280, H = 720;
const WORLD_W = 3400;
const GROUND = 618;
const AR = { x: 70, r: WORLD_W - 70, y: 300, b: GROUND, w: WORLD_W - 140, h: GROUND - 300 };
const GRAV = 2350, JUMP_V = -760;
const ITEM_SLOTS = 8;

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
  knife:       { id:'knife', name:'砍刀', type:'melee', range:84, dmg:24, cd:0.42, price:0, upPrice:120, maxLv:3, desc:'平衡，一刀一格' },
  dual:        { id:'dual', name:'双持短刃', type:'melee', range:62, dmg:13, cd:0.24, price:0, upPrice:120, maxLv:3, desc:'极快，贴身乱刀' },
  gun:         { id:'gun', name:'手枪', type:'ranged', dmg:15, cd:0.33, speed:980, price:80, upPrice:140, maxLv:3, desc:'远程点射' },
  dao:         { id:'dao', name:'长刀', type:'melee', range:118, dmg:36, cd:0.66, price:100, upPrice:160, maxLv:3, desc:'范围大，出刀慢' },
  hook:        { id:'hook', name:'铁钩', type:'melee', range:150, dmg:30, cd:0.72, price:140, upPrice:180, maxLv:3, desc:'长钩，远处也能劈到' },
  blunderbuss: { id:'blunderbuss', name:'火铳', type:'ranged', dmg:9, cd:0.85, speed:760, price:180, upPrice:200, maxLv:3, desc:'近距散射，一枪五丸' }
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
  { id:'relic_ticket', name:'船票', desc:'本局多 1 次还魂', rar:'legend', unique:true, mods:{} },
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
  { id:'curse_slow', name:'慢', desc:'敌我速度都变快？移速 +10%，敌血 +10%', rar:'cursed', unique:true, mods:{ move:0.10, enemyHpMul:0.10 } },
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
  bomb:      { id:'bomb', name:'炸弹', short:'弹', max:9, kind:'throw', desc:'抡出去，炸一片；离太近也炸自己' },
  missile:   { id:'missile', name:'导弹', short:'导', max:3, kind:'throw', desc:'一局最多 3 个，轰塌一大片' },
  med:       { id:'med', name:'金创药', short:'药', max:9, kind:'use', desc:'回复 30 点 HP' },
  cards:     { id:'cards', name:'技能卡', short:'卡', max:9, kind:'use', desc:'用 1 片，随机得 1 张构筑卡' },
  oilflask:  { id:'oilflask', name:'火油瓶', short:'油', max:5, kind:'throw', desc:'砸出一片火，点燃敌人' },
  knifeitem: { id:'knifeitem', name:'飞刀', short:'刀', max:9, kind:'throw', desc:'一次甩出 3 把飞刀' },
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
  { id:'blade', title:'兵刃', desc:'买刀买枪 · 每把可升到 Lv3', items:[] },
  { id:'cards', title:'起始卡', desc:'开局多带一张 · 每张最多 2 层', items:[] },
  { id:'skills', title:'技艺', desc:'解锁技能 · 可升到 Lv2', items:[] },
  { id:'gear', title:'行装', desc:'首夜补给 · 一次购买永久生效', items:[] },
  { id:'talents', title:'根基', desc:'永久强化 · 越买越贵', items:[] }
];
(function buildShop(){
  // 兵刃：解锁 + 升级
  WEAPON_ORDER.forEach(function(k){
    const w = WEAPONS[k];
    SHOP_TABS[0].items.push({ id:'blade_' + k, kind:'weapon', weapon:k, name:w.name, desc:w.desc, price:w.price, rar:(k==='knife'||k==='dual')?'common':'rare' });
    for(let lv=2; lv<=3; lv++){
      SHOP_TABS[0].items.push({ id:'blade_' + k + '_lv' + lv, kind:'weaponUp', weapon:k, targetLv:lv, name:w.name + ' · Lv' + lv,
        desc:'伤害/攻速提升 · 升至 Lv' + lv, price:w.upPrice * (lv - 1), rar: lv === 3 ? 'epic' : 'rare' });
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
      desc:s.desc + ' · 冷却 ' + s.cd + 's', price:120 + (s.cd - 6) * 10, max:2, rar:'rare' });
  });
  // 行装
  SHOP_TABS[3].items = [
    { id:'gear_hp', kind:'gear', gear:'hp', name:'强身', desc:'最大 HP +20 / 级', price:60, max:3, rar:'common' },
    { id:'gear_revive', kind:'gear', gear:'revive', name:'还魂', desc:'每局多 1 次还魂', price:180, max:1, rar:'legend' },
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
  normal:  { key:'normal', name:'普通宝箱', hint:'木箱，钉着两枚铜钉', cost:0, hpCost:0, boost:0, fx:'common', sub:'挑一件带走' },
  ancient: { key:'ancient', name:'古老宝箱', hint:'箱子很老，锁是新的', cost:60, hpCost:0, boost:1, fx:'rare', sub:'花了 60 银元' },
  cursed:  { key:'cursed', name:'禁忌宝箱', hint:'箱缝里在渗黑水', cost:0, hpCost:0.18, boost:2, fx:'epic', sub:'割了血才打开' }
};
const CHEST_DROP = 0.55;

/* ---------------- 技能结印 ---------------- */
const QTE_CFG = { min:4, max:12, baseTime:4, perArrow:0.5, failCd:2.5, slowmo:0.35, wrongPenalty:0.55, maxPower:0.25 };

/* ---------------- 夜况 ---------------- */
const NIGHT_MODS = [
  { id:'tide', name:'涨潮', desc:'移速 -10%，银元 +25%' },
  { id:'blackout', name:'黑灯', desc:'灯笼变暗，敌人伤害 +10%' },
  { id:'gunfire', name:'枪火', desc:'枪手更多，银元 +15%' },
  { id:'crowd', name:'人潮', desc:'敌人 +20%，银元 +20%' }
];

/* ---------------- 剧情 ---------------- */
const STORY = {
  guide: '陈九（老鸦）',
  nights: 5,
  openers: [
    '第一夜。别下甲板，水里那东西会拽你的脚。',
    '第二夜。别回头。灯灭之前，别回头。',
    '第三夜。有人在学你的脚步声，别答应。',
    '第四夜。箱子里的东西，看着像什么就是什么。',
    '最后一夜。堂口来人了。你现在走，还来得及。'
  ],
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
const ENDLESS = { guide:'陈九（老鸦）', line:'崽子，前面是一场看不见尽头的深渊，祝你好运。', opt:'走' };

/* ---------------- 评级 ---------------- */
const RANK_ORDER = { D:0, C:1, B:2, A:3, S:4, MVP:5 };
const RANK_COLOR = { D:'#8d949c', C:'#e6e2d8', B:'#5b8fd6', A:'#a978d6', S:'#e8c85a', MVP:'#ff5a3c' };
const RANK_BONUS = { D:0, C:10, B:20, A:30, S:50, MVP:100 };
