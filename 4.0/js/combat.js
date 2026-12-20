/* =========================================================
   战斗：横版物理、攻击、格挡、8 类敌人、8 BOSS 调度、
        6 技能、7 物品、帮手、逐帧模拟
   ========================================================= */
"use strict";

/* ---------------- 特效 ---------------- */
function addText(x, y, txt, color, size){
  if(!G) return;
  G.texts.push({ x:x, y:y, txt:txt, color: color || '#fff', size: size || 14, life:0.95, max:0.95, vy:-38 });
  if(G.texts.length > 60) G.texts.shift();
}
function burst(x, y, color, n, spd, size, opt){
  if(!G) return;
  opt = opt || {};
  const scale = (pmode === 'mobile') ? 0.7 : 1;
  n = Math.max(1, Math.round(n * scale));
  const base = size || rand(2.2, 4.2);
  for(let i=0;i<n;i++){
    const a = Math.random()*TAU, s = rand(spd*0.22, spd);
    G.parts.push({
      x: x + rand(-3, 3), y: y + rand(-3, 3),
      vx: Math.cos(a)*s, vy: Math.sin(a)*s - (opt.up || 40),
      life: rand(0.4, 0.9), max: 0.9,
      size: base * rand(0.75, 1.4),
      color: color,
      drag: opt.drag || 0.955,
      grav: (opt.grav != null) ? opt.grav : 330
    });
  }
  if(!opt.noRing){
    G.parts.push({ kind:'ring', x:x, y:y, vx:0, vy:0, life:0.36, max:0.36, r0:6, grow: opt.ring || 120, color: color });
    G.parts.push({ kind:'ring', x:x, y:y, vx:0, vy:0, life:0.22, max:0.22, r0:2, grow: (opt.ring || 120)*0.55, color: color });
  }
  const cap = (pmode==='mobile') ? 440 : 800;
  if(G.parts.length > cap) G.parts.splice(0, G.parts.length - cap);
}
function shake(mag, t){
  if(!shakeOn || !G) return;
  G.shakeMag = Math.max(G.shakeMag, mag);
  G.shakeT = Math.max(G.shakeT, t);
}
function hitstop(t){ if(G) G.hitstop = Math.max(G.hitstop, t); }

/* 身体包围盒 */
function bodyBox(o){
  const h = o.h || 50, r = o.r || 14;
  return { x1:o.x-r, x2:o.x+r, y1:o.y-h, y2:o.y };
}
function boxHit(a, b){
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}

/* ---------------- 受伤 / 死亡 ---------------- */
function hitPlayer(dmg){
  if(!G || G.iframe > 0 || G.over) return;
  // 4.0 危险堂口：一击即倒（护盾 / 减伤 / 血量都不算数；冲刺无敌帧仍有效）
  if(G.danger && G.danger.active){
    if(G.danger.dead) return;
    dangerDeath();
    return;
  }
  if(G.nightMod && G.nightMod.id === 'blackout') dmg *= 1.1;
  if(G.tankGuard) dmg *= 0.9;
  if(G.shieldHp > 0){
    const absorb = Math.min(G.shieldHp, dmg);
    G.shieldHp -= absorb;
    dmg -= absorb;
    burst(G.x, G.y - 28, '#8fd8ff', 8, 160, 2.4, { noRing:true });
    if(dmg <= 0){ G.iframe = 0.2; SFX.shield(); return; }
  }
  dmg = dmg * (1 - (ST ? ST.dr : 0));
  G.hp -= dmg;
  G.damageTaken++;
  G.iframe = 0.52;
  G.hurtT = 0.3;
  G.vx = -G.facing * 210;
  if(G.onGround) G.vy = -170;
  shake(9, 0.22);
  hitstop(0.06);
  SFX.hurt();
  buzz(14);
  burst(G.x, G.y - 26, '#c04a3a', 34, 360, 4.6, { ring: 170 });
  burst(G.x, G.y - 30, '#f0c090', 14, 220, 3.4, { noRing:true, grav:180 });

  if(G.hp <= 0){
    G.hp = 0;
    // r.c.4：阵亡先进结算页，由玩家选「使用道具复活 / 复活 / 再来一局 / 回到主页」
    // 有还魂或船票 → 原地满状态继续；非 XHigh 无道具 → 保留物品（剧情除外）从第一夜重来；XHigh 无道具 → 只能离开并删档
    G.over = true;
    SFX.death();
    if(window.QTE && QTE.isActive()) QTE.cancel('death');
    if(typeof buzz === 'function') buzz(60);
    setTimeout(function(){
      if(G && G.over && state === 'game') showResult(false);
    }, 700);
  }
}

function damageEnemy(e, dmg, dirX, crit){
  if(!e || e.dead || e.hp <= 0) return;
  if(e.intangible) return;
  if(e.dr) dmg *= (1 - e.dr);
  // 盾兵：普通模式正面减伤；危险堂口的盾卫正面完全格挡（转身有 0.42 秒延迟，绕背 / 冲刺穿到背后才砍得动）
  if(e.kind === 'shield'){
    if(e.danger){
      const front = dirX && (((G.x - e.x) * (e.facing || 1)) >= 0);
      if(front){
        addText(e.x, e.y - e.h - 6, '当', '#cfd8e0', 14);
        SFX.hit();
        e.kx += (dirX || 1) * 24;
        return;
      }
    } else {
      const fromBehind = dirX && ((G.x - e.x) * dirX < 0);
      if(!fromBehind) dmg *= 0.45;
    }
  }
  const prevHp = e.hp;
  e.hp -= dmg;
  e.flash = 0.16;
  const dealt = Math.max(1, Math.round(Math.min(dmg, prevHp)));
  if(G.rate){ G.rate.dmg += dealt; G.rate.t = 2.6; }
  addText(e.x + rand(-10, 10), e.y - e.h - 4, String(dealt), crit ? '#ffe08a' : '#fff1d2', crit ? 18 : 13);
  if(dirX){
    const kb = (e.type === 'boss') ? 10 : (e.kind === 'brute' ? 34 : 74);
    e.kx += dirX * kb;
  }
  if(e.type !== 'boss' && e.kind !== 'brute' && e.kind !== 'shield'){
    e.state = 'stagger'; e.stateT = Math.max(e.stateT || 0, 0.12);
  }
  hitstop(crit ? 0.06 : 0.038);
  G.flash = Math.max(G.flash, crit ? 0.055 : 0.03);
  const hy = e.y - e.h*0.55;
  burst(e.x, hy, crit ? '#ffe2a8' : '#e8c48a',
        crit ? 74 : 48, crit ? 540 : 430, crit ? 5.8 : 4.8, { ring: crit ? 260 : 190 });
  burst(e.x, hy, '#fff4dc', crit ? 36 : 24, 640, 4.0, { noRing:true, grav:160 });
  burst(e.x, hy, crit ? '#fff0b8' : '#ffd9a0', crit ? 26 : 18, 300, 3.0, { noRing:true, ring: 100 });
  // 朝受击方向甩出的刀火花
  const sx = (dirX || 1);
  for(let k=0;k<(crit ? 26 : 16);k++){
    const a = (sx > 0 ? 0 : Math.PI) + rand(-0.9, 0.9);
    const sp = rand(200, 620);
    G.parts.push({ x:e.x + rand(-6, 6), y:hy + rand(-8, 8), vx:Math.cos(a)*sp + sx*120, vy:Math.sin(a)*sp - rand(20, 100),
      life:rand(0.16, 0.38), max:0.38, size:rand(2.2, 4.4), color:crit ? '#ffe08a' : '#ffd08a', drag:0.92, grav:220 });
  }
  if(crit){
    burst(e.x, hy, '#ffe9a3', 24, 250, 3.4, { noRing:true, ring: 150 });
    burst(e.x, hy, '#ff9a4a', 14, 420, 3.8, { noRing:true, grav:260 });
  }
  if(ST && ST.burn > 0 && e.type !== 'boss'){ e.burn = Math.max(e.burn || 0, 2.2); e.burnDmg = ST.burn * 2; }
  if(crit) addText(e.x, e.y - e.h - 10, '暴击', '#ffe9a3', 13);
  SFX.hit();
  buzz(6);
  if(e.hp <= 0) killEnemy(e);
}

function killEnemy(e){
  if(!e || e.dead) return;
  e.dead = true;
  const idx = G.enemies.indexOf(e);
  if(idx >= 0) G.enemies.splice(idx, 1);

  if(e.type === 'boss'){
    G.boss = null;
    shake(18, 0.6);
    G.flash = 0.1;
    burst(e.x, e.y - 40, '#e8965a', 80, 520, 6, { ring: 300, up: 90 });
    addText(e.x, e.y - 90, '堂口清了', '#e8b46a', 26);
    SFX.win();
    if(G.mode === 'story' && G.night >= G.totalNights){
      G.won = true;
      setTimeout(function(){
        if(G && G.won && !G.over && state === 'game') showResult(true);
      }, 1400);
    } else {
      // 剧情第 5 夜的堂主只是中段 BOSS；无尽 BOSS 同理：清场掉箱继续
      G.cleared = true;
      dropChest(e.x, e.y, 'ancient');
      if(G.mode === 'story' || G.night >= 12) dropChest(e.x + 70, e.y, 'cursed');
      if(typeof updateHud === 'function') updateHud();
    }
    return;
  }

  G.kills++;
  G.streak++;
  G.streakT = 2.2;
  const col = e.color || '#b4473c';
  const ky = e.y - e.h*0.5;
  burst(e.x, ky, col, 44, 380, 4.8, { ring: 200 });
  burst(e.x, ky, '#ffd9a0', 18, 280, 3.2, { noRing:true, grav:150 });
  burst(e.x, ky, '#ffcf5a', 16, 420, 3.4, { noRing:true, grav:120 });
  burst(e.x, ky, '#fff4dc', 10, 560, 2.8, { noRing:true, grav:80 });
  if(G.streak >= 5) addText(e.x, e.y - 40, G.streak + ' 连', '#e8b46a', 15);

  let silverMul = ST.silver;
  if(G.nightMod && (G.nightMod.id === 'tide' || G.nightMod.id === 'gunfire' || G.nightMod.id === 'crowd')) silverMul *= 1.2;
  const gain = Math.max(1, Math.round((e.kind === 'dog' ? 2 : (e.elite ? 6 : 3)) * silverMul));
  G.pickups.push({ x:e.x, y:e.y - 20, v:gain, life:14, t:0 });

  if(Math.random() < CHEST_DROP && !(G.danger && G.danger.active)) dropChest(e.x, e.y);

  if(ST.lifesteal > 0) G.hp = Math.min(G.maxHp, G.hp + ST.lifesteal);
  if(ST.hpPerKill > 0) G.hp = Math.min(G.maxHp, G.hp + ST.hpPerKill);
  if(e.burn > 0) burst(e.x, e.y - e.h*0.4, '#ff8a4a', 10, 180, 3, { noRing:true });

  if(G.enemies.length === 0 && !G.won && !G.tut && G.spawned >= G.budget) onCleared();
  if(typeof updateHud === 'function') updateHud();
}

/* 清场 */
function onCleared(){
  if(!G || G.cleared) return;
  G.cleared = true;
  G.clearT = 0;
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 宝箱掉落 ---------------- */
function pickChestType(){
  const r = Math.random();
  return (r < 0.66) ? 'normal' : (r < 0.89 ? 'ancient' : 'cursed');
}
function dropChest(x, y, type){
  if(!G) return;
  const t = type || pickChestType();
  let cx = clamp(x + rand(-36, 36), AR.x + 60, AR.r - 60);
  for(let k=0;k<8;k++){
    const clash = G.chests.some(function(c){ return Math.abs(c.x - cx) < 54; });
    if(!clash) break;
    cx = clamp(cx + (cx >= x ? 60 : -60), AR.x + 60, AR.r - 60);
  }
  G.chests.push({ x: cx, y: GROUND, r: 22, type: t, t:0 });
  const def = CHEST_TYPES[t] || CHEST_TYPES.normal;
  burst(cx, GROUND - 20, t === 'cursed' ? '#b184ff' : (t === 'ancient' ? '#7fc8aa' : '#e8b46a'), 6, 90, 1.8, { noRing:true });
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 挥刀 / 格挡 ---------------- */
function weaponLevel(){
  return Math.max(1, SAVE.weaponLevel(G.weapon) || 1);
}
function playerAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  if(typeof freeView !== 'undefined' && freeView) return;
  if(G.qte || (window.QTE && QTE.isActive())) return;
  const w = WEAPONS[G.weapon];
  if(!w) return;
  const lv = weaponLevel();
  const lvMul = 1 + 0.18 * (lv - 1);
  const cdMul = 1 + 0.08 * (lv - 1);
  const px = G.x, py = G.y, f = G.facing;

  if(w.type === 'melee'){
    const range = w.range * ST.meleeRange;
    const box = f > 0
      ? { x1:px - 10, x2:px + range + 10, y1:py - G.h - 14, y2:py + 6 }
      : { x1:px - range - 10, x2:px + 10, y1:py - G.h - 14, y2:py + 6 };
    let hit = false, critHit = false;
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit(box, bodyBox(e))) continue;
      const crit = Math.random() < ST.crit;
      if(crit) critHit = true;
      damageEnemy(e, w.dmg * lvMul * ST.dmg * (crit ? 2 : 1), f, crit);
      hit = true;
    }
    if(G.dummy && G.dummy.hp > 0 && boxHit(box, bodyBox({ x:G.dummy.x, y:G.dummy.y, h:58, r:16 }))){
      G.dummy.hp = 0;
      G.dummy.flash = 0.2;
      burst(G.dummy.x, G.dummy.y - 30, '#8d7857', 20, 260, 3);
      hit = true;
    }
    // 格挡子弹并弹回
    G.blockT = 0.16;
    for(const b of G.ebullets.slice()){
      if(Math.abs(b.y - (py - 30)) > 60) continue;
      if((b.x - px) * f < -20 || (b.x - px) * f > range + 30) continue;
      G.ebullets.splice(G.ebullets.indexOf(b), 1);
      G.bullets.push({
        x:b.x, y:b.y, vx:-b.vx * 1.5, vy:-b.vy * 1.5,
        r:5, dmg:26 * ST.dmg * lvMul, life:1.4, pierce:1, hits:0, crit:true, parry:true, grav:0
      });
      burst(b.x, b.y, '#f6d9a4', 10, 240, 3, { noRing:true, grav:120 });
      addText(b.x, b.y - 16, '弹', '#f7dcae', 13);
      SFX.crit();
      hit = true;
    }
    G.vx += f * (G.onGround ? 300 : 150);
    if(G.onGround) G.squash = 0.94;
    shake(hit ? 7.5 : 4.2, 0.13);
    if(hit){
      const hx = px + f*Math.min(range, 88);
      burst(hx, py - 34, '#ffe9b8', 40, 380, 3.8, { ring: Math.min(200, range*1.45), up: 20 });
      burst(hx, py - 38, '#fff4dc', 16, 480, 3.2, { noRing:true, grav:120 });
      burst(hx, py - 34, critHit ? '#ffcf5a' : '#ffb45e', 14, 520, 3.2, { noRing:true, grav:220 });
      // 沿刀锋方向甩出的弧形火花
      for(let k=0;k<(critHit ? 22 : 14);k++){
        const a = (f > 0 ? 0 : Math.PI) + rand(-0.55, 0.55);
        const sp = rand(240, 600);
        G.parts.push({ x:hx + rand(-6, 6), y:py - 34 + rand(-10, 10), vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - rand(20, 80),
          life:rand(0.14, 0.34), max:0.34, size:rand(2, 4), color:critHit ? '#ffe08a' : '#ffd08a', drag:0.92, grav:200 });
      }
      G.flash = Math.max(G.flash, critHit ? 0.075 : 0.05);
    } else {
      burst(px + f*Math.min(range,70), py - 34, '#c9b78a', 18, 230, 2.6, { noRing:true });
    }
    G.swing = { t:0, dur:0.17, dir:f, range:range, big:hit };
    if(hit){ G.flash = Math.max(G.flash, 0.035); SFX.crit(); } else SFX.hit();
  } else {
    const ang = Math.atan2(G.aim.y, G.aim.x);
    if(w.id === 'blunderbuss'){
      const shots = 5;
      for(let i=0;i<shots;i++){
        const off = (i - (shots-1)/2) * 0.10;
        G.bullets.push({
          x: px + Math.cos(ang)*26, y: py - 34 + Math.sin(ang)*20,
          vx: Math.cos(ang+off)*760, vy: Math.sin(ang+off)*760,
          r:5, dmg: w.dmg * lvMul * ST.dmg * 0.62, life:0.32,
          pierce:0, hits:0, crit: Math.random()<ST.crit, grav:0
        });
      }
    } else {
      const shots = 1 + ST.extraShot;
      for(let i=0;i<shots;i++){
        const off = (i - (shots-1)/2) * 0.09;
        G.bullets.push({
          x: px + Math.cos(ang)*26, y: py - 34 + Math.sin(ang)*20,
          vx: Math.cos(ang+off)*w.speed, vy: Math.sin(ang+off)*w.speed,
          r:4, dmg: w.dmg * lvMul * ST.dmg, life:1.3,
          pierce: ST.pierce, hits:0,
          crit: Math.random() < ST.crit, grav:0
        });
      }
    }
    G.swing = { t:0, dur:0.1, dir:f, range:0, big:false, gun:true };
    shake(3.2, 0.07);
    burst(px + f*30, py - 37, '#ffe0a0', 18, 320, 2.8, { noRing:true });
    for(let k=0;k<10;k++){
      const a = Math.atan2(G.aim.y, G.aim.x) + rand(-0.4, 0.4);
      const sp = rand(160, 420);
      G.parts.push({ x:px + f*28, y:py - 37 + rand(-4, 4), vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:rand(0.1, 0.24), max:0.24, size:rand(1.8, 3.4), color:'#ffe6b0', drag:0.9, grav:120 });
    }
    SFX.shoot();
  }

  if(ST.trail){
    G.spikes.push({ x: px, y: GROUND, r:20, dmg:18, life:3.5, tick:0 });
  }
  G.atkCd = w.cd / (ST.atkSpeed * cdMul);
}

/* ---------------- 技能 ---------------- */
function requestSkill(i){
  if(!G || state !== 'game' || paused || G.over) return;
  const s = G.skills[i];
  if(!s || s.cd > 0 || (s.failCd || 0) > 0) return;
  if(pmode === 'desktop' && window.QTE && QTE.start){
    QTE.start(i);
  } else {
    castSkill(i, 1);
  }
}
function castSkill(i, power){
  if(!G || state !== 'game' || paused || G.over) return;
  const s = G.skills[i];
  if(!s) return;
  const def = SKILLS[s.id];
  if(!def) return;
  power = power || 1;
  s.cd = def.cd * ST.cooldown;
  s.failCd = 0;
  SFX.skill();
  const f = G.facing;

  if(s.id === 'zhan'){
    const range = 210 + s.lvl*40;
    const box = f > 0
      ? { x1:G.x - 14, x2:G.x + range, y1:G.y - G.h - 30, y2:G.y + 10 }
      : { x1:G.x - range, x2:G.x + 14, y1:G.y - G.h - 30, y2:G.y + 10 };
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit(box, bodyBox(e))) continue;
      damageEnemy(e, (66 + s.lvl*22) * ST.dmg * power, f, false);
      if(!e.dead) e.kx += f * 260;
    }
    G.swing = { t:0, dur:0.34, dir:f, range:range, big:true };
    G.blockT = 0.3;
    shake(8, 0.2);
    burst(G.x + f*90, G.y - 40, '#ffe2a8', 36, 360, 4.4, { ring: 220 });
  }

  if(s.id === 'sweep'){
    const shots = 5;
    for(let k=0;k<shots;k++){
      setTimeout(function(){
        if(!G || G.over || state !== 'game') return;
        const a = (G.facing > 0 ? 0 : Math.PI) + rand(-0.05, 0.05);
        G.bullets.push({
          x:G.x + G.facing*22, y:G.y - 34,
          vx:Math.cos(a)*1150, vy:Math.sin(a)*1150,
          r:5, dmg:(20 + s.lvl*8) * ST.dmg * power, life:1.2,
          pierce:ST.pierce, hits:0, crit:false, grav:0
        });
        G.swing = { t:0, dur:0.08, dir:G.facing, range:0, gun:true };
        SFX.shoot();
      }, k*85);
    }
  }

  if(s.id === 'call'){
    for(let k=0;k<2;k++){
      const h = makeHelper('brawler', G.x + rand(-40, 40), 10);
      h.temp = true;
      G.allies.push(h);
    }
    noticeAt(G.x, G.y - 70, '上！', '#6fd8b8', 16);
  }

  if(s.id === 'step'){
    const far = (200 + s.lvl*40) * G.facing;
    const tx = clamp(G.x + far, AR.x+20, AR.r-20);
    burst(G.x, G.y - 24, '#6fd8b8', 20, 250, 2.6);
    G.x = tx;
    G.iframe = Math.max(G.iframe, 0.55);
    burst(G.x, G.y - 24, '#6fd8b8', 20, 250, 2.6);
    SFX.dodge();
  }

  if(s.id === 'shield'){
    G.shieldHp = (40 + s.lvl*25) * power;
    G.shieldT = 6;
    G.iframe = Math.max(G.iframe, 0.25);
    burst(G.x, G.y - 30, '#8fd8ff', 34, 280, 3.6, { ring: 180 });
    noticeAt(G.x, G.y - 70, '铁伞', '#8fd8ff', 16);
    SFX.shield();
  }

  if(s.id === 'oil'){
    const range = 220 + s.lvl*50;
    const box = f > 0
      ? { x1:G.x + 10, x2:G.x + range, y1:G.y - 70, y2:G.y + 8 }
      : { x1:G.x - range, x2:G.x - 10, y1:G.y - 70, y2:G.y + 8 };
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit(box, bodyBox(e))) continue;
      damageEnemy(e, (40 + s.lvl*15) * ST.dmg * power, f, false);
      if(!e.dead){ e.burn = 3.5; e.burnDmg = 8 * ST.dmg * power; }
    }
    for(let k=0;k<10;k++){
      const bx = G.x + f * rand(20, range);
      G.parts.push({ kind:'ring', x:bx, y:GROUND-4, vx:0, vy:0, life:rand(0.3,0.8), max:0.8, r0:3, grow:rand(30,70), color:'#ff8a4a' });
    }
    burst(G.x + f*range*0.6, G.y - 20, '#ff8a4a', 48, 310, 4.8, { ring: range*1.2, up: 30 });
    noticeAt(G.x + f*80, G.y - 70, '火油', '#ff9a5a', 16);
    SFX.fire();
  }
}

/* ---------------- 逐帧模拟 ---------------- */
function simulate(dt){
  if(!G || state !== 'game' || paused || G.over) return;

  // 4.0 危险堂口：倒计时冻结（返回 true 时本帧不做其它模拟）
  if(typeof dangerSimTick === 'function' && dangerSimTick(dt)) return;

  // 4.0 危险堂口：减缓时间 —— 世界 wdt（0.24×），玩家 pdt（0.88×）
  let wdt = dt, pdt = dt;
  if(typeof dangerSlowTick === 'function'){
    const sm = dangerSlowTick(dt);
    if(sm){ wdt = dt * sm.world; pdt = dt * sm.player; }
  }

  if(G.hitstop > 0){
    G.hitstop -= wdt;
    G.time += wdt;
    return;
  }
  G.time += wdt;
  if(G.hurtT > 0) G.hurtT -= wdt;
  if(G.iframe > 0) G.iframe -= wdt;
  if(G.shakeT > 0) G.shakeT -= wdt; else G.shakeMag = 0;
  if(G.bannerT > 0) G.bannerT -= wdt;
  if(G.blockT > 0) G.blockT -= wdt;
  if(G.shieldT > 0){ G.shieldT -= wdt; if(G.shieldT <= 0) G.shieldHp = 0; }
  if(G.streakT > 0){ G.streakT -= wdt; if(G.streakT <= 0) G.streak = 0; }
  if(G.rate && G.rate.t > 0){
    G.rate.t -= wdt;
    if(G.rate.t <= 0){ G.rate.dmg = 0; G.rate.rank = -1; }
  }
  if(G.dodgeCd > 0) G.dodgeCd = Math.max(0, G.dodgeCd - pdt);
  if(ST.regen > 0) G.hp = Math.min(G.maxHp, G.hp + ST.regen*wdt);

  for(const s of G.skills){
    if(!s) continue;
    if(s.cd > 0) s.cd = Math.max(0, s.cd - wdt);
    if(s.failCd > 0) s.failCd = Math.max(0, s.failCd - wdt);
  }

  updatePlayer(pdt);
  updateEnemies(wdt);
  updateAllies(wdt);
  updateBullets(wdt);
  updatePickups(wdt);
  updateSpawns(wdt);
  updateFx(wdt);
  updateTutorial(wdt);
  updateCamera(dt);
  if(typeof dangerTick === 'function') dangerTick(wdt, dt);
}

function updateCamera(dt){
  // 镜头只跟人：目标就是角色位置，速度前视交给 3D 渲染层
  if(!G) return;
  const target = clamp(G.x - W*0.42, 0, WORLD_W - W);
  G.cam.x += (target - G.cam.x) * Math.min(1, dt*6.5);
}

function nearestEnemy(maxD){
  let best = null, bd = maxD || 1e9;
  for(const e of G.enemies){
    if(e.dead) continue;
    const d = Math.abs(e.x - G.x);
    if(d < bd){ bd = d; best = e; }
  }
  return best;
}

function updatePlayer(dt){
  const qteOn = !!(window.QTE && QTE.isActive());
  let mx = 0;
  if(!qteOn){
    if(pmode === 'mobile' && joy.active){
      mx = joy.nx;
    } else {
      if(keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
      if(keys['KeyD'] || keys['ArrowRight']) mx += 1;
    }
  }
  mx = clamp(mx, -1, 1);
  if(qteOn){
    mx = 0;
    edge.jump = false; edge.dodge = false;
    edge.sk1 = false; edge.sk2 = false; edge.sk3 = false;
    edge.e = false; G.jumpBuf = 0;
  }
  const modMove = (G.nightMod && G.nightMod.id === 'tide') ? 0.9 : 1;
  if(mx !== 0) G.facing = mx > 0 ? 1 : -1;

  const targetV = mx * G.speed * ST.move * modMove;
  const accel = (G.dashT > 0) ? 0 : (G.onGround ? 2600 : 1700);
  if(G.dashT <= 0){
    if(G.vx < targetV) G.vx = Math.min(targetV, G.vx + accel*dt);
    else if(G.vx > targetV) G.vx = Math.max(targetV, G.vx - accel*dt);
  }
  G.x += G.vx * dt;

  G.vy += GRAV * dt;
  G.y += G.vy * dt;

  if(G.dashT > 0){
    G.dashT -= dt;
    G.vx = G.dashDir * 900;
  } else {
    G.airDash = false;
  }

  const wasGround = G.onGround;
  G.onGround = false;
  if(G.y >= GROUND){
    G.y = GROUND; G.vy = 0; G.onGround = true;
  }

  if(G.onGround && !wasGround){
    const impact = Math.min(1, Math.abs(G.lastVy || 0) / 900);
    G.squash = 1 - 0.22 * impact;
    if(impact > 0.22){
      shake(3.5 * impact, 0.1);
      for(let i=0;i<8 + Math.round(impact*8);i++){
        const a = rand(-Math.PI, 0);
        G.parts.push({ x:G.x + rand(-10,10), y:G.y - 1, vx:Math.cos(a)*rand(70,210), vy:rand(-50,-6), life:rand(0.2,0.42), max:0.42, size:rand(1.8,3.4), color:'#94a290', drag:0.9, grav:420 });
      }
    }
  }

  if(G.onGround){ G.coyote = 0.1; G.jumpsLeft = 1; }
  else if(!wasGround){ G.coyote = Math.max(0, G.coyote - dt); }
  G.lastVy = G.vy;
  G.squash += (1 - G.squash) * Math.min(1, dt*13);

  if(G.dashT > 0){
    G.ghosts.push({ x:G.x, y:G.y, facing:G.facing, st:'dash', life:0.22 });
    if(G.ghosts.length > 8) G.ghosts.shift();
  }
  for(const g of G.ghosts) g.life -= dt;
  G.ghosts = G.ghosts.filter(function(g){ return g.life > 0; });

  if(G.flash > 0) G.flash -= dt;

  if(edge.jump){
    edge.jump = false;
    G.jumpBuf = 0.14;
  }
  if(G.jumpBuf > 0){
    G.jumpBuf -= dt;
    if(G.coyote > 0 || G.jumpsLeft > 0){
      G.vy = JUMP_V;
      G.onGround = false;
      G.coyote = 0;
      G.jumpsLeft--;
      G.jumpBuf = 0;
      G.squash = 1.16;
      SFX.dodge();
      for(let i=0;i<10;i++){
        const a = Math.PI + rand(-0.9, 0.9);
        G.parts.push({ x:G.x + rand(-6,6), y:G.y - 1, vx:Math.cos(a)*rand(60,190), vy:rand(-90,-20), life:rand(0.25,0.45), max:0.45, size:rand(2,3.6), color:'#9aa896', drag:0.9, grav:500 });
      }
    }
  }

  G.x = clamp(G.x, AR.x, AR.r);

  // 朝向 / 瞄准
  if(pmode === 'mobile'){
    let aimTarget = null;
    if(SAVE.opt('aimAssist')) aimTarget = nearestEnemy(320);
    if(aimTarget && (G.weapon === 'gun' || G.weapon === 'blunderbuss')){
      const n = norm(aimTarget.x - G.x, (aimTarget.y - aimTarget.h*0.55) - (G.y - 34));
      G.aim = n;
      G.facing = n.x >= 0 ? 1 : -1;
    } else {
      G.aim = { x:G.facing, y:0 };
      if(aimTarget && Math.abs(aimTarget.x - G.x) < 220) G.facing = aimTarget.x > G.x ? 1 : -1;
    }
  } else {
    const dx = pointer.x - G.x;
    const dy = pointer.y - (G.y - 30);
    const n = norm(dx, dy);
    G.aim = n;
    if(mx === 0 && Math.abs(dx) > 12) G.facing = dx > 0 ? 1 : -1;
  }

  // 教程第二步：自动面向木桩，避免鼠标方向导致打不到
  if(G.tut && G.tut.step === 1 && G.dummy && G.dummy.hp > 0 && Math.abs(G.dummy.x - G.x) < 150){
    G.facing = G.dummy.x > G.x ? 1 : -1;
  }

  // 攻击（结印期间禁用普通攻击）
  if(G.atkCd > 0) G.atkCd -= dt;
  if(attackHeld && G.atkCd <= 0 && !qteOn && !G.qte){
    playerAttack();
  }

  // 闪避
  if(edge.dodge){
    edge.dodge = false;
    if(G.dodgeCd <= 0 && G.dashT <= 0 && (G.onGround || !G.airDash)){
      if(qteOn && window.QTE) QTE.cancel('dodge');
      G.dodgeCd = 2 * ST.dodgeCd;
      G.dashT = 0.16;
      G.dashDir = mx !== 0 ? (mx > 0 ? 1 : -1) : G.facing;
      if(!G.onGround) G.airDash = true;
      G.iframe = Math.max(G.iframe, 0.24);
      SFX.dodge();
      buzz(8);
      burst(G.x, G.y - 24, '#9fd8ff', 16, 200, 2.2);
      if(G.tut) G.tut.dodged = true;
    }
  }
  if(edge.sk1){ edge.sk1 = false; requestSkill(0); }
  if(edge.sk2){ edge.sk2 = false; requestSkill(1); }
  if(edge.sk3){ edge.sk3 = false; requestSkill(2); }
  if(edge.e){ edge.e = false; useItem(); }
}

/* ---------------- 敌人 ---------------- */
function enemyJump(e, cd){
  if(!e || e.dead || e.type === 'boss') return false;
  if((e.jy || 0) > 0 || (e.jvy || 0) > 0) return false;
  if((e.jCd || 0) > 0) return false;
  e.jvy = rand(480, 620);
  e.jy = 0.01;
  e.jCd = cd || rand(1.3, 2.6);
  return true;
}
function updateEnemies(dt){
  G.tankGuard = false;
  for(const e of G.enemies.slice()){
    if(e.dead) continue;
    if(e.flash > 0) e.flash -= dt;
    if(e.stun > 0){ e.stun -= dt; continue; }
    e.animT += dt;
    const px0 = e.x;
    if(e.jCd > 0) e.jCd -= dt;
    if((e.jy || 0) > 0 || (e.jvy || 0) > 0){
      e.jvy -= 2200 * dt;
      e.jy = (e.jy || 0) + e.jvy * dt;
      if(e.jy <= 0){
        e.jy = 0; e.jvy = 0;
        if(e.type !== 'boss') burst(e.x, GROUND - 3, '#8a7a62', 5, 110, 2.0, { noRing:true });
      }
    }

    // 燃烧
    if(e.burn > 0){
      e.burn -= dt;
      e.hp -= (e.burnDmg || 6) * dt;
      if(e.hp <= 0){ killEnemy(e); continue; }
    }

    e.x += e.kx * dt;
    e.kx *= Math.pow(0.0015, dt);

    const dx = G.x - e.x;
    const adx = Math.abs(dx);
    // 危险堂口盾卫转身慢（0.42 秒），其它敌人照旧即时面向玩家
    if(e.type !== 'boss' && !(e.danger && e.kind === 'shield')) e.facing = dx > 0 ? 1 : -1;

    if(e.type === 'boss'){
      const ai = (typeof BOSS_AI !== 'undefined' && BOSS_AI[e.bossId]) ? BOSS_AI[e.bossId] : null;
      if(ai) ai(e, dt, G);
      else fallbackBoss(e, dt);
    } else if(e.kind === 'melee'){
      if(e.state === 'wind'){
        e.stateT -= dt;
        if(e.stateT <= 0){
          e.state = 'idle'; e.atkCd = e.danger ? 0.85 : 1.2;
          const reach = e.danger ? 76 : 62;
          const box = e.facing > 0
            ? { x1:e.x, x2:e.x + reach, y1:e.y - e.h - 10, y2:e.y + 4 }
            : { x1:e.x - reach, x2:e.x, y1:e.y - e.h - 10, y2:e.y + 4 };
          if(boxHit(box, bodyBox(G))) hitPlayer(e.dmg);
          G.slashEnemy = { x:e.x, y:e.y - e.h*0.5, dir:e.facing, life:0.16, max:0.16 };
        }
      } else {
        if(adx > 44) e.x += e.facing * e.spd * ((e.jy || 0) > 2 ? 1.4 : 1) * (e.danger ? 1.1 : 1) * dt;
        e.atkCd -= dt;
        if(adx < (e.danger ? 60 : 50) && Math.abs(G.y - e.y) < 70 && e.atkCd <= 0){ e.state = 'wind'; e.stateT = e.danger ? 0.27 : 0.38; }
      }
    } else if(e.kind === 'dog'){
      e.t += dt;
      if(e.state === 'idle'){
        if(adx > 130) e.x += e.facing * e.spd * ((e.jy || 0) > 2 ? 1.5 : 1) * dt;
        e.chargeCd -= dt;
        if(e.chargeCd <= 0 && adx < 380){ e.state = 'wind'; e.stateT = e.danger ? 0.2 : 0.3; }
      } else if(e.state === 'wind'){
        e.stateT -= dt;
        if(e.stateT <= 0){ e.state = 'charge'; e.stateT = e.danger ? 0.4 : 0.34; SFX.hit(); }
      } else if(e.state === 'charge'){
        e.stateT -= dt;
        e.x += e.facing * (e.danger ? 640 : 520) * dt;
        if(boxHit(bodyBox(e), bodyBox(G))){ hitPlayer(e.dmg); e.state='idle'; e.chargeCd = e.danger ? rand(0.9,1.5) : rand(1.6,2.6); }
        if(e.stateT <= 0){ e.state = 'idle'; e.chargeCd = e.danger ? rand(0.8,1.4) : rand(1.4,2.2); }
      }
    } else if(e.kind === 'gunner'){
      if(adx > 300) e.x += e.facing * e.spd * dt;
      else if(adx < 190) e.x -= e.facing * e.spd * 0.9 * dt;
      e.shotCd -= dt;
      if(e.shotCd <= 0 && adx < 640){
        if(e.danger){
          // 危险堂口：三连发（微散射）
          e.shotCd = rand(1.25, 1.7);
          for(let k=0;k<3;k++){
            const ang = Math.atan2((G.y - 32) - (e.y - 32), G.x - e.x) + rand(-0.07, 0.07);
            ebulletsPush(e.x + e.facing*16, e.y - 34, { x:Math.cos(ang), y:Math.sin(ang) }, 560, e.dmg, '#ffd36a', 5.5);
          }
          e.flash = 0.2;
          addText(e.x, e.y - e.h - 6, '三连', '#ffd36a', 12);
          SFX.shoot();
        } else {
          e.shotCd = rand(1.7, 2.3);
          const ang = Math.atan2((G.y - 32) - (e.y - 32), G.x - e.x) + rand(-0.05, 0.05);
          ebulletsPush(e.x + e.facing*16, e.y - 34, { x:Math.cos(ang), y:Math.sin(ang) }, 470, e.dmg, '#e0a15a', 6);
          SFX.shoot();
        }
      }
    } else if(e.kind === 'shield'){
      if(e.danger){
        const want = dx > 0 ? 1 : -1;
        if(e.facing == null) e.facing = want;
        if(want !== e.facing){
          e.turnHold = (e.turnHold || 0) + dt;
          if(e.turnHold >= 0.42){ e.facing = want; e.turnHold = 0; }
        } else e.turnHold = 0;
      }
      if(adx > 46) e.x += e.facing * e.spd * ((e.jy || 0) > 2 ? 1.35 : 1) * dt;
      e.atkCd -= dt;
      if(adx < 54 && Math.abs(G.y - e.y) < 70 && e.atkCd <= 0){
        e.atkCd = e.danger ? 1.15 : 1.6;
        const box = e.facing > 0
          ? { x1:e.x, x2:e.x + 56, y1:e.y - e.h, y2:e.y + 4 }
          : { x1:e.x - 56, x2:e.x, y1:e.y - e.h, y2:e.y + 4 };
        if(boxHit(box, bodyBox(G))) hitPlayer(e.dmg);
        G.slashEnemy = { x:e.x, y:e.y - e.h*0.5, dir:e.facing, life:0.16, max:0.16 };
      }
    } else if(e.kind === 'thrower'){
      if(adx > 360) e.x += e.facing * e.spd * dt;
      else if(adx < 220) e.x -= e.facing * e.spd * 0.8 * dt;
      e.shotCd -= dt;
      if(e.shotCd <= 0 && adx < 520){
        e.shotCd = e.danger ? rand(1.35, 1.9) : rand(2.2, 3.0);
        const cnt = e.danger ? 2 : 1;
        for(let k=0;k<cnt;k++){
          const tx = G.x + rand(-40, 40) + (cnt > 1 ? (k ? 60 : -60) : 0);
          const dir = norm(tx - e.x, -1);
          ebulletsPush(e.x + e.facing*14, e.y - 40, dir, 420, e.dmg, '#c9a15a', 7, { grav: 900, lob: true, landX: tx });
        }
        SFX.throw();
      }
    } else if(e.kind === 'bomber'){
      if(adx > 30) e.x += e.facing * (e.spd * (e.danger ? 1.25 : 1)) * dt;
      if(adx < 56 || e.hp < e.maxHp * 0.3){
        e.dead = true;
        const i = G.enemies.indexOf(e); if(i >= 0) G.enemies.splice(i, 1);
        const r = e.danger ? 150 : 120;
        if(Math.abs(G.x - e.x) < r) hitPlayer(e.dmg);
        burst(e.x, e.y - 24, '#ff7a4a', 60, 400, 5.8, { ring: r*1.15 });
        shake(7, 0.24);
        if(!(G.danger && G.danger.active)) dropChest(e.x, e.y);
        G.kills++;
      }
    } else if(e.kind === 'assassin'){
      e.t += dt;
      if(e.t > (e.danger ? 1.9 : 3.2) && adx > 40){
        e.t = 0;
        const side = Math.random() < 0.5 ? -1 : 1;
        const nx = clamp(G.x + side * rand(50, 90), AR.x+20, AR.r-20);
        burst(e.x, e.y - 20, '#8a6ab8', 10, 160, 2.4);
        e.x = nx;
        burst(e.x, e.y - 20, '#b18aff', 12, 190, 2.6);
        e.facing = G.x > e.x ? 1 : -1;
      }
      if(adx > 40) e.x += e.facing * e.spd * ((e.jy || 0) > 2 ? 1.4 : 1) * dt;
      e.atkCd -= dt;
      if(adx < 52 && e.atkCd <= 0){
        e.atkCd = e.danger ? 0.75 : 1.1;
        hitPlayer(e.dmg);
        G.slashEnemy = { x:e.x, y:e.y - e.h*0.5, dir:e.facing, life:0.16, max:0.16 };
      }
    } else if(e.kind === 'brute'){
      if(adx > 60) e.x += e.facing * e.spd * ((e.jy || 0) > 2 ? 1.3 : 1) * dt;
      e.atkCd -= dt;
      if(adx < 76 && e.atkCd <= 0){
        e.atkCd = e.danger ? 1.6 : 2.4;
        if(boxHit(bodyBox(e), bodyBox(G))) hitPlayer(e.dmg);
        ebulletsPush(e.x, e.y - 20, { x:1, y:0 }, e.danger ? 420 : 340, e.dmg*0.7, '#c9a15a', 9);
        ebulletsPush(e.x, e.y - 20, { x:-1, y:0 }, e.danger ? 420 : 340, e.dmg*0.7, '#c9a15a', 9);
        if(e.danger){
          ebulletsPush(e.x, e.y - 40, { x:0.7, y:-0.7 }, 380, e.dmg*0.6, '#e0a15a', 8);
          ebulletsPush(e.x, e.y - 40, { x:-0.7, y:-0.7 }, 380, e.dmg*0.6, '#e0a15a', 8);
        }
        shake(8, 0.3);
        burst(e.x, e.y - 6, '#c9a15a', 38, 320, 4.4, { ring: 140 });
        G.slashEnemy = { x:e.x, y:e.y - e.h*0.5, dir:e.facing, life:0.2, max:0.2 };
      }
    }

    // 跑跳：追击时频繁起跳，被挡在后面会跳过去；玩家腾空时更想跟着跳
    if(e.type !== 'boss' && !(e.jCd > 0) && adx < 620 && e.state !== 'wind'){
      const eager = (G.onGround === false && adx < 260) ? 2.2 : 1;
      if(e.kind === 'dog' || e.kind === 'melee' || e.kind === 'shield' || e.kind === 'assassin' || e.kind === 'brute'){
        const hop = (adx > 40) ? 0.85 : 0.22;
        if(Math.random() < dt * hop * eager * (e.kind === 'dog' ? 1.4 : 1)) enemyJump(e);
      } else if((e.kind === 'gunner' || e.kind === 'thrower') && adx < 300){
        if(Math.random() < dt * 0.6) enemyJump(e);
      }
    }

    e.vx = dt > 0 ? (e.x - px0) / dt : 0;
    e.x = clamp(e.x, AR.x + e.r, AR.r - e.r);
    e.y = GROUND;
  }

  // 互相让位：任何情况下都不重叠（默认 20 只，25 遍足够把边界处的一串全部推开）
  const list = G.enemies.slice().sort(function(p, q){ return p.x - q.x; });
  for(let pass=0; pass<25; pass++){
    let moved = false;
    for(let i=0;i<list.length;i++){
      const a = list[i];
      if(a.dead) continue;
      for(let j=i+1;j<list.length;j++){
        const b = list[j];
        if(b.dead) continue;
        const minD = (a.r || 16) + (b.r || 16) + 10;
        const d = b.x - a.x;
        const ad = Math.abs(d);
        if(ad >= minD) continue;
        moved = true;
        const dir = ad < 0.01 ? (((i + j) % 2) ? 1 : -1) : (d > 0 ? 1 : -1);
        const push = minD - ad;
        const wa = (a.type === 'boss') ? 0.12 : ((b.type === 'boss') ? 0.88 : 0.5);
        const aMin = AR.x + (a.r || 16), aMax = AR.r - (a.r || 16);
        const bMin = AR.x + (b.r || 16), bMax = AR.r - (b.r || 16);
        a.x = clamp(a.x - dir * push * wa, aMin, aMax);
        b.x = clamp(b.x + dir * push * (1 - wa), bMin, bMax);
        // 贴边被挤住时把余量让给另一只，保证边界处也不重叠
        const rem = minD - Math.abs(b.x - a.x);
        if(rem > 0.01){
          if(b.x >= a.x){
            const db = Math.min(rem, bMax - b.x); b.x += db;
            a.x = Math.max(aMin, a.x - (rem - db));
          } else {
            const db = Math.min(rem, b.x - bMin); b.x -= db;
            a.x = Math.min(aMax, a.x + (rem - db));
          }
        }
      }
    }
    if(!moved) break;
  }
  // 4.0：再做几趟从左到右 / 从右到左的贪心扫掠，彻底消掉推挤后的残余重叠（24~30 只满编也保证 0 重叠）
  for(let sw=0; sw<5; sw++){
    for(let i=1;i<list.length;i++){
      const a = list[i-1], b = list[i];
      if(a.dead || b.dead) continue;
      const need = (a.r || 16) + (b.r || 16) + 10;
      const minX = a.x + need;
      if(b.x < minX) b.x = Math.min(AR.r - (b.r || 16), minX);
    }
    for(let i=list.length-2;i>=0;i--){
      const a = list[i], b = list[i+1];
      if(a.dead || b.dead) continue;
      const need = (a.r || 16) + (b.r || 16) + 10;
      const maxX = b.x - need;
      if(a.x > maxX) a.x = Math.max(AR.x + (a.r || 16), maxX);
    }
  }
  for(const e of list){
    if(e.dead) continue;
    e.x = clamp(e.x, AR.x + e.r, AR.r - e.r);
  }
}

/* BOSS 兜底（bosses.js 未加载时的简单 AI） */
function spawnAdd(type, x){
  if(!G) return null;
  const e = spawnEnemy(type || 'melee', x);
  return e;
}
function pullPlayer(dir, dist){
  if(!G || G.over) return;
  G.x = clamp(G.x + (dir || 1) * (dist || 200), AR.x, AR.r);
  G.vx = (dir || 1) * (dist || 200) * 2;
  shake(5, .16);
  burst(G.x, G.y - 24, '#5b8fd6', 12, 160, 2.4, { noRing:true });
}

function fallbackBoss(b, dt){
  b.t += dt;
  b.facing = (G.x > b.x) ? 1 : -1;
  if(b.phase === 1 && b.hp < b.maxHp * 0.5){ b.phase = 2; b.spd = 132; addText(b.x, b.y - b.h - 20, '堂口发狠', '#ff8a5c', 18); shake(12, 0.4); }
  const adx = Math.abs(G.x - b.x);
  if(adx > 84) b.x += b.facing * b.spd * dt;
  if(adx < 96 && Math.abs(G.y - b.y) < 100 && (b.atkCd || 0) <= 0){ b.atkCd = 1.2; hitPlayer(b.dmg); }
  b.atkCd = (b.atkCd || 0) - dt;
  if(b.mode === 'volley'){
    b.telegraph -= dt;
    if(b.telegraph <= 0){
      const cnt = b.phase === 2 ? 5 : 3;
      for(let i=0;i<cnt;i++){
        const ang = Math.atan2((G.y - 30) - (b.y - 50), G.x - b.x) + (i - (cnt-1)/2) * 0.17;
        ebulletsPush(b.x + b.facing*20, b.y - 52, { x:Math.cos(ang), y:Math.sin(ang) }, 430, 10, '#ff7b4a', 7);
      }
      b.mode = 'chase'; b.modeT = 1.5;
    }
  } else if(b.mode === 'dash'){
    b.x += b.facing * 900 * dt;
    b.modeT -= dt;
    if(boxHit(bodyBox(b), bodyBox(G))) hitPlayer(b.dmg * 1.2);
    if(b.modeT <= 0){ b.mode = 'chase'; b.modeT = 1.3; }
  } else {
    b.modeT -= dt;
    if(b.modeT <= 0){
      b.mode = (Math.random() < 0.5) ? 'volley' : 'dash';
      b.telegraph = 0.5; b.modeT = 0.4;
    }
  }
  b.x = clamp(b.x, AR.x + b.r, AR.r - b.r);
  b.y = GROUND;
}

/* ---------------- 帮手 ---------------- */
function updateAllies(dt){
  const all = [];
  for(const h of G.helpers) all.push(h);
  for(const a of G.allies) all.push(a);
  G.tankGuard = false;

  for(const a of all){
    if(a.dead) continue;
    if(a.life < 900){ a.life -= dt; if(a.life <= 0){ a.dead = true; continue; } }
    if(a.flash > 0) a.flash -= dt;
    if(a.atkCd > 0) a.atkCd -= dt;

    const def = HELPERS[a.id] || HELPERS.brawler;
    if(a.role === 'heal'){
      if(a.atkCd <= 0){
        a.atkCd = a.cd || 2.6;
        if(G.hp < G.maxHp){
          G.hp = Math.min(G.maxHp, G.hp + (a.heal || 4) * ST.allyDmg * 2);
          burst(G.x, G.y - 30, '#9fd0b8', 6, 100, 2, { noRing:true });
        }
      }
      a.x += ((G.x - a.x) * Math.min(1, dt*1.6));
      a.facing = (G.facing);
      continue;
    }

    let best = null, bd = 1e9;
    for(const e of G.enemies){
      if(e.dead) continue;
      const d = Math.abs(e.x - a.x);
      if(d < bd){ bd = d; best = e; }
    }
    if(best){
      a.facing = best.x > a.x ? 1 : -1;
      if(a.role === 'ranged'){
        if(bd < 120) a.x -= a.facing * 120 * dt;
        else if(bd > 300) a.x += a.facing * 150 * dt;
        if(bd < 460 && a.atkCd <= 0){
          a.atkCd = a.cd || 1.1;
          const ang = Math.atan2((best.y - best.h*0.55) - (a.y - 26), best.x - a.x);
          ebulletsPush(a.x + a.facing*12, a.y - 26, { x:Math.cos(ang), y:Math.sin(ang) }, 620, (a.dmg||9)*ST.allyDmg, '#8fd8b8', 5);
          SFX.shoot();
        }
      } else {
        if(bd > 34) a.x += a.facing * 200 * dt;
        if(bd < 46 && a.atkCd <= 0){
          a.atkCd = a.cd || 0.65;
          damageEnemy(best, (a.dmg||10)*ST.allyDmg, a.facing, false);
          a.swing = { t:0, dir:a.facing };
        }
      }
      if(a.role === 'tank' && Math.abs(a.x - G.x) < 90) G.tankGuard = true;
    } else {
      if(Math.abs(a.x - G.x) > 80){
        a.facing = G.x > a.x ? 1 : -1;
        a.x += a.facing * 240 * dt;
      }
      if(a.role === 'tank' && Math.abs(a.x - G.x) < 90) G.tankGuard = true;
    }
    a.x = clamp(a.x, AR.x + a.r, AR.r - a.r);
    a.y = GROUND;
  }
  // 清理临时帮手
  G.allies = G.allies.filter(function(a){ return !a.dead; });
  G.helpers = G.helpers.filter(function(a){ return !a.dead; });
}

/* ---------------- 子弹 ---------------- */
function ebulletsPush(x, y, dir, spd, dmg, color, r, opt){
  if(!G) return;
  opt = opt || {};
  G.ebullets.push({
    x:x, y:y, vx:dir.x*spd, vy:dir.y*spd,
    r: r || 5, dmg:dmg, color: color || '#e05a4a', life:3,
    grav: opt.grav || 0, lob: !!opt.lob, landX: opt.landX, explodeR: opt.explodeR || 0
  });
}

function explodeAt(x, y, r, dmg, color){
  if(!G) return;
  burst(x, y, color || '#ff8a4a', 40, 380, 5, { ring: r, up: 50 });
  shake(9, 0.26);
  if(Math.abs(G.x - x) < r && Math.abs((G.y - 30) - y) < r + 40) hitPlayer(dmg);
  for(const e of G.enemies.slice()){
    if(e.dead) continue;
    if(Math.hypot(e.x - x, (e.y - e.h*0.5) - y) < r + e.r){
      damageEnemy(e, dmg * 0.7, e.x >= x ? 1 : -1, false);
    }
  }
}

function updateBullets(dt){
  for(const b of G.bullets.slice()){
    b.life -= dt;
    if(b.grav) b.vy += b.grav * dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if(b.life <= 0 || b.x < AR.x-80 || b.x > AR.r+80 || b.y < -80 || b.y > GROUND+40){
      G.bullets.splice(G.bullets.indexOf(b),1);
      continue;
    }
    let dead = false;
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit({ x1:b.x-b.r, x2:b.x+b.r, y1:b.y-b.r, y2:b.y+b.r }, bodyBox(e))) continue;
      damageEnemy(e, b.dmg, Math.sign(b.vx) || 1, b.crit);
      if(ST.explode > 0){
        for(let k=0;k<ST.explode;k++){
          burst(b.x, b.y, '#ffb35a', 8, 200, 2.6, { ring: 50 });
          for(const e2 of G.enemies.slice()){
            if(e2 === e || e2.dead) continue;
            if(Math.abs(e2.x - b.x) < 70 && Math.abs((e2.y - e2.h*0.5) - b.y) < 70) damageEnemy(e2, b.dmg * 0.35, Math.sign(b.vx)||1, false);
          }
        }
      }
      b.hits = (b.hits||0) + 1;
      if(b.hits > (b.pierce||0)){ dead = true; break; }
    }
    if(dead) G.bullets.splice(G.bullets.indexOf(b),1);
  }

  for(const b of G.ebullets.slice()){
    b.life -= dt;
    if(b.grav) b.vy += b.grav * dt;
    b.x += b.vx*dt; b.y += b.vy*dt;

    if(b.lob && b.y >= GROUND){
      explodeAt(b.x, GROUND - 8, 92, b.dmg * 1.2, b.color);
      G.ebullets.splice(G.ebullets.indexOf(b),1);
      continue;
    }
    if(b.life <= 0 || b.x < AR.x-100 || b.x > AR.r+100 || b.y < -100 || b.y > GROUND+60){
      G.ebullets.splice(G.ebullets.indexOf(b),1);
      continue;
    }
    if(G.iframe <= 0 && boxHit({ x1:b.x-b.r, x2:b.x+b.r, y1:b.y-b.r, y2:b.y+b.r }, bodyBox(G))){
      hitPlayer(b.dmg);
      G.ebullets.splice(G.ebullets.indexOf(b),1);
    }
  }

  // 玩家留下的尖刺
  for(const s of G.spikes){
    s.tick -= dt;
    if(s.tick > 0) continue;
    s.tick = 0.45;
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(Math.abs(e.x - s.x) < s.r + e.r && e.y <= GROUND) damageEnemy(e, s.dmg * ST.dmg, 0, false);
    }
  }
  G.spikes = G.spikes.filter(function(s){ return s.life > 0 && (s.life -= dt) > 0; });
}

function updatePickups(dt){
  for(const p of G.pickups.slice()){
    p.life -= dt;
    p.t = (p.t || 0) + dt;
    const d = Math.hypot(p.x - G.x, p.y - (G.y - 30));
    if(d < 120 || p.t > 0.5){
      const spd = 620;
      const n = norm(G.x - p.x, (G.y - 30) - p.y);
      p.x += n.x * spd * dt;
      p.y += n.y * spd * dt;
    }
    if(d < 26){
      G.silver += p.v;
      SFX.coin();
      addText(G.x + rand(-8, 8), G.y - 52, '+' + p.v, '#ffcf5a', 12);
      G.pickups.splice(G.pickups.indexOf(p),1);
      continue;
    }
    if(p.life <= 0) G.pickups.splice(G.pickups.indexOf(p),1);
  }
}

function updateFx(dt){
  for(const p of G.parts){
    p.life -= dt;
    if(p.kind === 'ring') continue;
    p.x += p.vx*dt; p.y += p.vy*dt;
    p.vy += (p.grav || 0)*dt;
    p.vx *= Math.pow(p.drag || 0.95, dt*60);
  }
  G.parts = G.parts.filter(function(p){ return p.life > 0; });
  for(const t of G.texts){
    t.life -= dt;
    t.y += t.vy*dt;
  }
  G.texts = G.texts.filter(function(t){ return t.life > 0; });
  if(G.slashEnemy){ G.slashEnemy.life -= dt; if(G.slashEnemy.life <= 0) G.slashEnemy = null; }
  if(G.swing){ G.swing.t += dt; if(G.swing.t > G.swing.dur) G.swing = null; }
}

/* ---------------- 教程 ---------------- */
function updateTutorial(dt){
  if(!G || !G.tut) return;
  const tut = G.tut;
  if(tut.step === 0){
    if(Math.abs(G.x - tut.target.x) < 46){
      tut.step = 1;
      updateTutorialText();
      SFX.pick();
    }
  } else if(tut.step === 1){
    if(G.dummy && G.dummy.hp <= 0){
      tut.step = 2;
      updateTutorialText();
      SFX.pick();
    }
  } else if(tut.step === 2){
    if(tut.dodged && G.tutChest && Math.abs(G.x - G.tutChest.x) < 90 && G.y > GROUND - 50){
      // 开箱由 F/开箱键走 UI 的 openChestPanel(tut)
      tut.ready = true;
    }
  }
}

/* ---------------- 物品 ---------------- */
function addItem(id, n){
  if(!G || !ITEMS[id]) return;
  n = n || 1;
  let left = n;
  const max = ITEMS[id].max || 9;
  for(const slot of G.items){
    if(left <= 0) break;
    if(slot && slot.id === id){
      const can = Math.min(left, max - slot.n);
      slot.n += can; left -= can;
    }
  }
  for(let i=0;i<G.items.length && left>0;i++){
    if(!G.items[i]){
      const can = Math.min(left, max);
      G.items[i] = { id:id, n:can }; left -= can;
    }
  }
  if(typeof renderItems === 'function') renderItems();
  if(left < n) noticeAt(G.x, G.y - 74, ITEMS[id].name + ' +' + (n-left), '#e8b46a', 14);
  return left;
}
function useItem(){
  if(!G || state !== 'game' || paused || G.over) return;
  let i = G.itemSel;
  if(!G.items[i]){
    i = G.items.findIndex(function(x){ return !!x; });
    if(i < 0){ noticeAt(G.x, G.y - 70, '没有物品', '#8b9791', 14); return; }
    G.itemSel = i;
  }
  useItemAt(i);
}
function useItemAt(i){
  if(!G || state !== 'game' || paused || G.over) return;
  const it = G.items[i];
  if(!it) return;
  const def = ITEMS[it.id];
  if(!def) return;
  audioInit();
  const power = ST.itemPower || 1;

  if(it.id === 'bomb' || it.id === 'missile'){
    const big = (it.id === 'missile');
    const ex = clamp(G.x + G.facing * (big ? 130 : 92), AR.x, AR.r);
    const ey = G.y - 16;
    const radius = big ? 250 : 132;
    const dmg = (big ? 260 : 95) * ST.dmg * power;
    for(const e of G.enemies.slice()){
      const d = Math.hypot(e.x - ex, e.y - ey);
      if(d > radius) continue;
      const fall = 1 - 0.5 * (d / radius);
      damageEnemy(e, dmg * fall, e.x >= ex ? 1 : -1, false);
    }
    if(Math.abs(G.x - ex) < radius * 0.55){
      G.hp = Math.max(1, G.hp - (big ? 26 : 12));
      G.hurtT = 0.3;
      G.iframe = Math.max(G.iframe, 0.35);
      shake(8, 0.24);
    }
    burst(ex, ey, big ? '#e06a52' : '#e8b46a', big ? 60 : 36, big ? 520 : 400, big ? 6.5 : 5, { ring: radius, up: 60 });
    G.flash = Math.max(G.flash, big ? 0.12 : 0.07);
    shake(big ? 16 : 9, big ? 0.4 : 0.24);
    SFX.crit();
    addText(ex, ey - 40, big ? '轰' : '炸', '#f0cf94', big ? 24 : 18);
  } else if(it.id === 'med'){
    G.hp = Math.min(G.maxHp, G.hp + 30 * power);
    burst(G.x, G.y - 30, '#9fd0b8', 18, 220, 3.4, { ring: 90 });
    noticeAt(G.x, G.y - 64, '+' + Math.round(30*power) + ' HP', '#9fd0b8', 16);
    SFX.pick();
  } else if(it.id === 'cards'){
    const c = pick(CARDS);
    if(c) addCard(c.id);
    SFX.chest();
  } else if(it.id === 'oilflask'){
    const ex = clamp(G.x + G.facing * 150, AR.x, AR.r);
    for(const e of G.enemies.slice()){
      if(Math.abs(e.x - ex) > 130) continue;
      damageEnemy(e, 35 * ST.dmg * power, G.facing, false);
      if(!e.dead){ e.burn = 4; e.burnDmg = 7 * ST.dmg * power; }
    }
    burst(ex, G.y - 10, '#ff8a4a', 40, 300, 4.6, { ring: 130 });
    SFX.fire();
  } else if(it.id === 'knifeitem'){
    const ang = Math.atan2(G.aim.y, G.aim.x);
    for(let k=0;k<3;k++){
      const off = (k-1) * 0.11;
      G.bullets.push({ x:G.x + Math.cos(ang)*20, y:G.y - 34 + Math.sin(ang)*12,
        vx:Math.cos(ang+off)*1100, vy:Math.sin(ang+off)*1100,
        r:4, dmg:22 * ST.dmg * power, life:0.9, pierce:1, hits:0, crit:false, grav:0 });
    }
    SFX.throw();
  } else if(it.id === 'smoke'){
    for(const e of G.enemies){
      if(e.type === 'boss') continue;
      if(Math.abs(e.x - G.x) < 230) e.stun = Math.max(e.stun||0, 1.8);
    }
    G.iframe = Math.max(G.iframe, 0.7);
    burst(G.x, G.y - 26, '#a9b0b9', 30, 180, 5, { ring: 220 });
    SFX.smoke();
    noticeAt(G.x, G.y - 70, '烟雾弹', '#cfd6de', 15);
  }

  it.n--;
  if(it.n <= 0) G.items[i] = null;
  if(typeof renderItems === 'function') renderItems();
  if(typeof updateHud === 'function') updateHud();
}
