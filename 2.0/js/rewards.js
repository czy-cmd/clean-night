/* =========================================================
   宝箱奖励池：36 卡 + 12 遗物 + 8 诅咒 + 8 强化 + 6 技能
                + 7 物品 + 4 帮手 + 银元/回血兜底
   规则：唯一物品拥有即剔除；可叠物品到上限剔除；三选一不重复
   ========================================================= */
"use strict";

const Reward = (function(){

  const RAR_WEIGHT = {
    normal:  { common:62, rare:30, epic:7,  legend:1,  cursed:0  },
    ancient: { common:24, rare:46, epic:25, legend:5,  cursed:0  },
    cursed:  { common:14, rare:30, epic:36, legend:10, cursed:10 }
  };
  const RAR_ORDER = ['legend','epic','rare','common'];

  function catOf(id){ return id; }

  function inSet(arr, id){ return arr && arr.indexOf(id) >= 0; }

  function buildPool(G, chestType){
    const pool = [];
    const type = chestType || 'normal';

    /* 构筑卡 */
    if(G && G.cards){
      CARDS.forEach(function(c){
        const cur = G.cards[c.id] || 0;
        const max = c.max || 3;
        if(cur >= max) return;
        pool.push({
          id:'card:' + c.id, cat:'card', tag:'构筑 · ' + c.flow,
          name:c.name,
          desc:c.desc + '（' + cur + '/' + max + '）',
          levelText:(cur ? ('已有 ' + cur + '/' + max) : ('可叠至 ' + max)),
          rar:c.rar || 'rare', weight:5,
          apply:function(){ addCard(c.id); },
          seenKey:c.id
        });
      });
    }

    /* 遗物（唯一） */
    RELICS.forEach(function(r){
      if(!G || inSet(G.relics, r.id)) return;
      pool.push({
        id:'relic:' + r.id, cat:'relic', tag:'遗物 · 唯一',
        name:r.name, desc:r.desc,
        levelText:'唯一 · 拥有后不再出现',
        rar:r.rar || 'rare', weight:3,
        apply:function(){ addRelic(r.id); },
        seenKey:r.id
      });
    });

    /* 诅咒（唯一，只从禁忌箱出） */
    if(type === 'cursed'){
      CURSES.forEach(function(c){
        if(!G || inSet(G.curses, c.id)) return;
        pool.push({
          id:'curse:' + c.id, cat:'curse', tag:'诅咒 · 唯一',
          name:c.name, desc:c.desc,
          levelText:'诅咒 · 代价与收益',
          rar:'cursed', weight:4,
          apply:function(){ addCurse(c.id); },
          seenKey:c.id
        });
      });
    }

    /* 即时强化 */
    BOOSTS.forEach(function(b){
      const cur = (G && G.boosts && G.boosts[b.id]) || 0;
      const max = b.max || 5;
      if(cur >= max) return;
      pool.push({
        id:'boost:' + b.id, cat:'boost', tag:'强化 · 可叠',
        name:b.name,
        desc:b.desc + '（' + cur + '/' + max + '）',
        levelText:'Lv.' + (cur + 1) + ' / ' + max,
        rar:b.rar || 'common', weight:6,
        apply:function(){ addBoost(b.id); },
        seenKey:b.id
      });
    });

    /* 技能：未拥有则解锁，已拥有则升级；无空槽时不提供新技能 */
    const freeSlot = G && G.skills.some(function(s){ return !s; });
    SKILL_IDS.forEach(function(id){
      const s = G && G.skills.find(function(x){ return x && x.id === id; });
      if(s && s.lvl >= 2) return;
      if(!s && !freeSlot) return;
      const def = SKILLS[id];
      pool.push({
        id:'skill:' + id, cat:'skill', tag:s ? '技能升级' : '技能解锁',
        name:def.name,
        desc:s ? ('升至 Lv2 · ' + def.desc) : def.desc,
        levelText:s ? 'Lv.' + s.lvl + ' → 2' : '新技能',
        rar:s ? 'epic' : 'rare', weight:3,
        apply:function(){ grantSkill(id); },
        seenKey:id
      });
    });

    /* 消耗品（可叠） */
    ITEMS_KEYS.forEach(function(id){
      const def = ITEMS[id];
      if(!def) return;
      const n = (id === 'missile') ? 1 : (id === 'cards' ? 3 : 2);
      pool.push({
        id:'item:' + id, cat:'item', tag:'物品 · 可叠',
        name:def.name + ' ×' + n,
        desc:def.desc,
        levelText:'可叠',
        rar:(id === 'missile' ? 'epic' : (id === 'cards' ? 'rare' : 'common')),
        weight:5,
        apply:function(){ addItem(id, n); },
        seenKey:id
      });
    });

    /* 帮手（可叠，真实上场） */
    if(G){
      const total = helperTotal();
      if(total < 6){
        HELPERS_KEYS.forEach(function(id){
          const h = HELPERS[id];
          const cur = (G.helperCounts && G.helperCounts[id]) || 0;
          if(cur >= (h.max || 3)) return;
          pool.push({
            id:'helper:' + id, cat:'helper', tag:'帮手 · 可叠',
            name:h.name + ' +1',
            desc:h.desc,
            levelText:'已有 ' + cur + ' / ' + (h.max || 3) + ' · 总 ' + total + '/6',
            rar:'rare', weight:4,
            apply:function(){ addHelper(id); },
            seenKey:id
          });
        });
      }
    }

    /* 兜底：银元 / 回血 */
    const silverGain = 70 + (G ? G.night : 1) * 9;
    pool.push({
      id:'cash:silver', cat:'cash', tag:'资源 · 兜底',
      name:'银元 ' + silverGain, desc:'局内黑市用现银', levelText:'永远可选',
      rar:'common', weight:8,
      apply:function(){ G.silver += silverGain; addText(G.x, G.y - 70, '+' + silverGain + ' 银元', '#e8b46a', 15); },
      seenKey:'silver'
    });
    pool.push({
      id:'cash:heal', cat:'cash', tag:'补给 · 兜底',
      name:'金创药', desc:'回复 28 点 HP', levelText:'永远可选',
      rar:'common', weight:8,
      apply:function(){ G.hp = Math.min(G.maxHp, G.hp + 28); addText(G.x, G.y - 70, '+28 HP', '#9fd0b8', 15); },
      seenKey:'heal'
    });

    return pool;
  }

  function weightOf(p, rarTable, seenBonus, luck){
    let w = p.weight || 3;
    const rw = rarTable[p.rar] == null ? 10 : rarTable[p.rar];
    w *= (rw / 30 + 0.2);
    if(luck){
      if(p.rar === 'legend') w *= (1 + .35 * luck);
      else if(p.rar === 'epic') w *= (1 + .22 * luck);
      else if(p.rar === 'rare') w *= (1 + .10 * luck);
      else if(p.rar === 'cursed') w *= (1 + .12 * luck);
    }
    if(seenBonus && p.seenKey && seen[ p.cat ]){
      if(!seen[p.cat][p.seenKey]) w *= 3;
    }
    return Math.max(0.01, w);
  }

  // 每局“见过/拿过”的 key（由 apply 更新；roll 时用于加权）
  const seen = { card:{}, relic:{}, curse:{}, boost:{}, skill:{}, item:{}, helper:{}, cash:{} };

  function noteSeen(p){
    if(!p || !p.seenKey) return;
    if(!seen[p.cat]) seen[p.cat] = {};
    seen[p.cat][p.seenKey] = true;
  }

  function roll(G, chestType, n){
    n = n || 3;
    const type = chestType || 'normal';
    const rarTable = RAR_WEIGHT[type] || RAR_WEIGHT.normal;
    const pool = buildPool(G, type);
    const out = [];
    const used = {};
    const cats = {};
    const maxTry = 300;
    let guard = 0;

    while(out.length < n && guard++ < maxTry){
      // 剩余候选
      const cands = pool.filter(function(p){ return !used[p.id]; });
      if(!cands.length) break;

      // 类别分散：本轮还没出现过的类别加权
      let total = 0;
      const weights = cands.map(function(p){
        let w = weightOf(p, rarTable, true, G ? (G.luck || 0) : 0);
        if(!cats[p.cat] && out.length > 0) w *= 2.2;
        // 稀有度优先按 table：用累积权重再筛
        total += w;
        return w;
      });
      if(total <= 0) break;
      let r = Math.random() * total;
      let idx = 0;
      for(let i=0;i<cands.length;i++){
        r -= weights[i];
        if(r <= 0){ idx = i; break; }
      }
      const p = cands[idx];
      used[p.id] = true;
      cats[p.cat] = true;
      out.push(p);
    }

    // 兜底（极端情况下池子被拿空）
    while(out.length < n){
      const gain = 60 + (G ? G.night : 1) * 8;
      out.push({
        id:'cash:fallback' + out.length, cat:'cash', tag:'资源',
        name:'银元 ' + gain, desc:'池子见底了，拿点现银', levelText:'兜底',
        rar:'common', weight:1,
        apply:function(){ G.silver += gain; },
        seenKey:'silver'
      });
    }

    // 包装：记录“见过”并标记等级
    return out.map(function(p){
      return {
        id:p.id, tag:p.tag, name:p.name, desc:p.desc,
        levelText:p.levelText, rar:p.rar,
        apply:function(){
          try{
            p.apply();
            noteSeen(p);
            if(G && p.seenKey){
              const kind = (p.cat === 'skill') ? 'skills'
                : (p.cat === 'card') ? 'cards'
                : (p.cat === 'relic') ? 'relics'
                : (p.cat === 'curse') ? 'curses'
                : (p.cat === 'boost' || p.cat === 'item' || p.cat === 'cash') ? null
                : (p.cat === 'helper') ? null : null;
              if(kind) SAVE.markSeen(kind, p.seenKey);
            }
          }catch(e){ console.error('[reward]', e); }
        }
      };
    });
  }

  function resetSeen(){
    for(const k in seen) seen[k] = {};
  }

  return { buildPool:buildPool, roll:roll, resetSeen:resetSeen, RAR_WEIGHT:RAR_WEIGHT };
})();

const Rewards = Reward;

/* data.js 里应该提供的键数组；容错，缺了也能跑 */
const ITEMS_KEYS = (typeof ITEMS === 'object') ? Object.keys(ITEMS) : [];
const HELPERS_KEYS = (typeof HELPERS === 'object') ? Object.keys(HELPERS) : [];
