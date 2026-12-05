/* =========================================================
   战斗：横版物理、挥刀、格挡、敌人 AI、技能、逐帧模拟
   ========================================================= */
"use strict";

/* ---------------- 特效 ---------------- */
function addText(x, y, txt, color, size){
  G.texts.push({ x:x, y:y, txt:txt, color: color || '#fff', size: size || 14, life:0.9, max:0.9, vy:-38 });
}
function burst(x, y, color, n, spd, size, opt){
  opt = opt || {};
  const base = size || rand(2.2, 4.2);
  for(let i=0;i<n;i++){
    const a = Math.random()*TAU, s = rand(spd*0.22, spd);
    G.parts.push({
      x: x + rand(-3, 3), y: y + rand(-3, 3),
      vx: Math.cos(a)*s, vy: Math.sin(a)*s - (opt.up || 40),
      life: rand(0.45, 0.95), max: 0.95,
      size: base * rand(0.75, 1.4),
      color: color,
      drag: opt.drag || 0.955,
      grav: (opt.grav != null) ? opt.grav : 330
    });
  }
  // 绽放光环：一层慢、一层快
  if(!opt.noRing){
    G.parts.push({ kind:'ring', x:x, y:y, vx:0, vy:0,
      life: 0.36, max: 0.36, r0: 6, grow: opt.ring || 120, color: color });
    G.parts.push({ kind:'ring', x:x, y:y, vx:0, vy:0,
      life: 0.22, max: 0.22, r0: 2, grow: (opt.ring || 120) * 0.55, color: color });
  }
}
function shake(mag, t){
  if(!shakeOn) return;
  G.shakeMag = Math.max(G.shakeMag, mag);
  G.shakeT = Math.max(G.shakeT, t);
}
function hitstop(t){ G.hitstop = Math.max(G.hitstop, t); }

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
  if(G.bonus && G.bonus.dr > 0) dmg = dmg * (1 - G.bonus.dr);
  G.hp -= dmg;
  G.damageTaken++;
  G.iframe = 0.52;
  G.hurtT = 0.3;
  G.vx = -G.facing * 210;             // 被打退半步
  if(G.onGround) G.vy = -170;
  shake(9, 0.22);
  hitstop(0.06);
  SFX.hurt();
  burst(G.x, G.y - 26, '#c04a3a', 24, 330, 4.4, { ring: 150 });
  burst(G.x, G.y - 30, '#f0c090', 10, 190, 3.2, { noRing:true, grav:180 });

  if(G.hp <= 0){
    G.hp = 0;
    if(G.reviveLeft > 0){
      G.reviveLeft--;
      G.usedRevive = true;
      G.hp = Math.round(G.maxHp * 0.5);
      G.iframe = 1.8;
      addText(G.x, G.y - 60, '还魂', '#6fd8b8', 20);
      burst(G.x, G.y - 24, '#7fb8a8', 34, 330, 4.6, { ring: 170 });
      SFX.win();
    } else {
      G.over = true;
      SFX.death();
      setTimeout(function(){
        if(G && G.over && state === 'game') showResult(false);
      }, 700);
    }
  }
}

function damageEnemy(e, dmg, dirX, crit){
  if(!e || e.dead) return;
  e.hp -= dmg;
  e.flash = 0.16;
  if(dirX){
    const kb = (e.type === 'boss') ? 12 : 74;
    e.kx += dirX * kb;
  }
  // 打击感：顿帧 + 单帧白闪 + 双层火花
  hitstop(crit ? 0.06 : 0.038);
  G.flash = Math.max(G.flash, crit ? 0.055 : 0.03);
  burst(e.x, e.y - e.h*0.55, crit ? '#ffe2a8' : '#e8c48a',
        crit ? 26 : 15, crit ? 380 : 280, crit ? 4.6 : 3.6, { ring: crit ? 150 : 100 });
  burst(e.x, e.y - e.h*0.55, '#fff4dc', crit ? 8 : 5, 460, 3.2, { noRing:true, grav:160 });
  for(let i=0;i<4;i++){
    G.parts.push({
      x:e.x, y:e.y - e.h*0.55,
      vx: dirX * rand(240, 520) + rand(-70,70),
      vy: rand(-220, 40),
      life: rand(0.3, 0.6), max:0.6,
      size: rand(2.4, 4.6), color: crit ? '#fff0b8' : '#ffe2b8',
      drag:0.94, grav:260
    });
  }
  if(crit) addText(e.x, e.y - e.h - 10, '暴击', '#ffe9a3', 13);
  SFX.hit();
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
    burst(e.x, e.y - 40, '#e8965a', 90, 520, 6, { ring: 300, up: 90 });
    addText(e.x, e.y - 90, '堂口清了', '#e8b46a', 26);
    SFX.win();

    if(G.mode === 'story'){
      G.won = true;
      setTimeout(function(){
        if(G && G.won && !G.over && state === 'game') showResult(true);
      }, 1500);
    } else {
      // 无尽：Boss 只是这一夜的最后一件事，清场后等 L；必掉一个古老箱
      G.cleared = true;
      dropChest(e.x, e.y, 'ancient');
    }
    return;
  }

  G.kills++;
  G.streak++;
  G.streakT = 2.2;
  burst(e.x, e.y - e.h*0.5, e.color, 20, 280, 4, { ring: 120 });
  if(G.streak >= 5) addText(e.x, e.y - 40, G.streak + ' 连', '#e8b46a', 15);

  const gain = Math.max(1, Math.round((e.type === 'dog' ? 2 : 3) * ST.silver));
  G.pickups.push({ x:e.x, y:e.y - 20, v:gain, life:14 });

  // 每个敌人 60% 掉一个宝箱，一夜不设上限
  if(Math.random() < CHEST_DROP) dropChest(e.x, e.y);

  if(ST.lifesteal > 0) G.hp = Math.min(G.maxHp, G.hp + ST.lifesteal);
  if(ST.hpPerKill > 0) G.hp = Math.min(G.maxHp, G.hp + ST.hpPerKill);

  if(G.enemies.length === 0 && !G.won && !G.tut){
    onCleared();
  }
}

/* 清场：只标记清场，底部亮起「下一夜」小字（宝箱改为按击杀掉落） */
function onCleared(){
  if(G.cleared) return;
  G.cleared = true;
  G.clearT = 0;
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 宝箱掉落 ---------------- */
function pickChestType(){
  const r = Math.random();
  return (r < 0.68) ? 'normal' : (r < 0.90 ? 'ancient' : 'cursed');
}

function dropChest(x, y, type){
  if(!G) return;
  const t = type || pickChestType();
  let cx = clamp(x + rand(-36, 36), AR.x + 60, AR.r - 60);
  // 别和已有的箱子叠在一起
  for(let k = 0; k < 8; k++){
    const clash = G.chests.some(function(c){ return Math.abs(c.x - cx) < 54; });
    if(!clash) break;
    cx = clamp(cx + (cx >= x ? 60 : -60), AR.x + 60, AR.r - 60);
  }
  G.chests.push({ x: cx, y: GROUND, r: 22, type: t });

  const def = CHEST_TYPES[t];
  addText(cx, GROUND - 64, def.name,
    t === 'cursed' ? '#b184ff' : (t === 'ancient' ? '#7fc8aa' : '#e8b46a'), 15);
  burst(cx, GROUND - 20, '#e8b46a', 5, 90, 1.6, { noRing:true });
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 挥刀 / 格挡 ---------------- */
function playerAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  const w = WEAPONS[G.weapon];
  const px = G.x, py = G.y, f = G.facing;

  if(w.type === 'melee'){
    const range = w.range * ST.meleeRange;
    const box = { x1: px + Math.min(0, f*16) - 10, x2: px + Math.max(0, f*range) + 10, y1: py - G.h - 14, y2: py + 6 };
    if(f < 0){ box.x1 = px - range - 10; box.x2 = px + 10; }
    else { box.x1 = px - 10; box.x2 = px + range + 10; }

    let hit = false;
    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit(box, bodyBox(e))) continue;
      const crit = Math.random() < ST.crit;
      damageEnemy(e, w.dmg * ST.dmg * (crit ? 2 : 1), f, crit);
      hit = true;
    }
    // 教程木桩
    if(G.dummy && G.dummy.hp > 0 && boxHit(box, bodyBox({ x:G.dummy.x, y:G.dummy.y, h:58, r:16 }))){
      G.dummy.hp = 0;
      G.dummy.flash = 0.2;
      burst(G.dummy.x, G.dummy.y - 30, '#8d7857', 20, 260, 3);
      hit = true;
    }

    // 格挡：把正面子弹弹回去
    G.blockT = 0.16;
    for(const b of G.ebullets.slice()){
      if(Math.abs(b.y - (py - 30)) > 60) continue;
      if((b.x - px) * f < -20 || (b.x - px) * f > range + 30) continue;
      G.ebullets.splice(G.ebullets.indexOf(b), 1);
      G.bullets.push({
        x: b.x, y: b.y, vx: -b.vx * 1.5, vy: -b.vy * 1.5,
        r: 5, dmg: 26 * ST.dmg, life: 1.4, pierce: 1, hits: 0, crit: true, parry: true
      });
      burst(b.x, b.y, '#f6d9a4', 10, 240, 3, { noRing:true, grav:120 });
      addText(b.x, b.y - 16, '弹', '#f7dcae', 13);
      SFX.crit();
      hit = true;
    }

    // 出刀前冲：站地上跨半步，空中轻推
    G.vx += f * (G.onGround ? 300 : 150);
    if(G.onGround) G.squash = 0.94;
    shake(hit ? 3.2 : 1.4, 0.06);
    G.swing = { t:0, dur:0.17, dir:f, range:range, big:hit };
    if(hit){ G.flash = Math.max(G.flash, 0.035); SFX.crit(); } else SFX.hit();
  } else {
    const ang = Math.atan2(G.aim.y, G.aim.x);
    const shots = 1 + ST.extraShot;
    for(let i=0;i<shots;i++){
      const off = (i - (shots-1)/2) * 0.09;
      G.bullets.push({
        x: px + Math.cos(ang)*26, y: py - 34 + Math.sin(ang)*20,
        vx: Math.cos(ang+off)*w.speed, vy: Math.sin(ang+off)*w.speed,
        r: 4, dmg: w.dmg * ST.dmg, life: 1.3,
        pierce: ST.pierce, hits: 0,
        crit: Math.random() < ST.crit
      });
    }
    G.swing = { t:0, dur:0.1, dir:f, range:0, big:false, gun:true };
    SFX.shoot();
  }

  if(ST.trail){
    G.spikes.push({ x: px, y: GROUND, r:20, dmg:18, life:3.5, tick:0 });
  }
}

/* ---------------- 技能 ---------------- */
function castSkill(i){
  if(!G || state !== 'game' || paused || G.over) return;
  const s = G.skills[i];
  if(!s || s.cd > 0) return;
  const def = SKILLS[s.id];
  s.cd = def.cd;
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
      damageEnemy(e, (66 + s.lvl*22) * ST.dmg, f, false);
      if(!e.dead) e.kx += f * 260;
    }
    G.swing = { t:0, dur:0.34, dir:f, range:range, big:true };
    G.blockT = 0.3;
    shake(8, 0.2);
  }

  if(s.id === 'sweep'){
    for(let k=0;k<5;k++){
      setTimeout(function(){
        if(!G || G.over || state !== 'game') return;
        const a = (G.facing > 0 ? 0 : Math.PI) + rand(-0.05, 0.05);
        G.bullets.push({
          x:G.x + G.facing*22, y:G.y - 34,
          vx:Math.cos(a)*1150, vy:Math.sin(a)*1150,
          r:5, dmg:(20 + s.lvl*8)*ST.dmg, life:1.2,
          pierce:ST.pierce, hits:0, crit:false
        });
        G.swing = { t:0, dur:0.08, dir:G.facing, range:0, gun:true };
        SFX.shoot();
      }, k*85);
    }
  }

  if(s.id === 'call'){
    for(let k=0;k<2;k++){
      G.allies.push(makeAlly(G.x + rand(-40,40), 10));
    }
    addText(G.x, G.y - 70, '上！', '#6fd8b8', 16);
  }

  if(s.id === 'step'){
    const far = (200 + s.lvl*40) * G.facing;
    const tx = clamp(G.x + far, AR.x+20, AR.r-20);
    burst(G.x, G.y - 24, '#6fd8b8', 14, 220, 2.4);
    G.x = tx;
    G.iframe = Math.max(G.iframe, 0.55);
    burst(G.x, G.y - 24, '#6fd8b8', 14, 220, 2.4);
    SFX.dodge();
  }
}

/* ---------------- 逐帧模拟 ---------------- */
function simulate(dt){
  if(!G || state !== 'game' || paused || G.over) return;

  // 命中顿帧
  if(G.hitstop > 0){
    G.hitstop -= dt;
    G.time += dt;
    return;
  }

  G.time += dt;
  if(G.hurtT > 0) G.hurtT -= dt;
  if(G.iframe > 0) G.iframe -= dt;
  if(G.shakeT > 0) G.shakeT -= dt; else G.shakeMag = 0;
  if(G.bannerT > 0) G.bannerT -= dt;
  if(G.blockT > 0) G.blockT -= dt;
  if(G.streakT > 0){ G.streakT -= dt; if(G.streakT <= 0) G.streak = 0; }

  for(const s of G.skills){ if(s && s.cd > 0) s.cd = Math.max(0, s.cd - dt); }
  if(G.dodgeCd > 0) G.dodgeCd = Math.max(0, G.dodgeCd - dt);
  if(ST.regen > 0) G.hp = Math.min(G.maxHp, G.hp + ST.regen*dt);

  updatePlayer(dt);
  updateEnemies(dt);
  updateAllies(dt);
  updateBullets(dt);
  updatePickups(dt);
  updateFx(dt);
  updateTutorial(dt);
  updateCamera(dt);

}

function updateCamera(dt){
  const target = clamp(G.x - W*0.42 + G.facing*90, 0, WORLD_W - W);
  G.cam.x += (target - G.cam.x) * Math.min(1, dt*6.5);
}

function updatePlayer(dt){
  let mx = 0;
  if(pmode === 'mobile' && joy.active){
    mx = joy.nx;
    if(joy.ny < -0.55 && !joy.jumpSent){ joy.jumpSent = true; edge.jump = true; }
    if(joy.ny > -0.3) joy.jumpSent = false;
  } else {
    if(keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if(keys['KeyD'] || keys['ArrowRight']) mx += 1;
  }
  mx = clamp(mx, -1, 1);

  if(mx !== 0) G.facing = mx > 0 ? 1 : -1;

  // 水平速度
  const targetV = mx * G.speed * ST.move;
  const accel = (G.dashT > 0) ? 0 : (G.onGround ? 2600 : 1700);
  if(G.dashT <= 0){
    if(G.vx < targetV) G.vx = Math.min(targetV, G.vx + accel*dt);
    else if(G.vx > targetV) G.vx = Math.max(targetV, G.vx - accel*dt);
  }
  G.x += G.vx * dt;

  // 重力
  G.vy += GRAV * dt;
  G.y += G.vy * dt;

  // 冲刺
  if(G.dashT > 0){
    G.dashT -= dt;
    G.vx = G.dashDir * 900;
  } else {
    G.airDash = false;
  }

  // 落地判定（地面 + 平台）
  const wasGround = G.onGround;
  G.onGround = false;
  const prevY = G.y - G.vy*dt;

  if(G.y >= GROUND){
    G.y = GROUND; G.vy = 0; G.onGround = true;
  } else if(G.vy > 0){
    for(const p of PLATFORMS){
      if(G.x < p.x1 - 6 || G.x > p.x2 + 6) continue;
      // 上一帧脚底在平台之上，这一帧穿过
      if(prevY <= p.y + 2 && G.y >= p.y){
        G.y = p.y; G.vy = 0; G.onGround = true;
        break;
      }
    }
  }

  // 落地：砸出尘环 + 轻微顿挫
  if(G.onGround && !wasGround){
    const impact = Math.min(1, Math.abs(G.lastVy || 0) / 900);
    G.squash = 1 - 0.22 * impact;
    if(impact > 0.22){
      shake(3.5 * impact, 0.1);
      for(let i=0;i<8 + Math.round(impact*8);i++){
        const a = rand(-Math.PI, 0);
        G.parts.push({
          x: G.x + rand(-10, 10), y: G.y - 1,
          vx: Math.cos(a)*rand(70, 210), vy: rand(-50, -6),
          life: rand(0.2, 0.42), max: 0.42, size: rand(1.8, 3.4),
          color: '#94a290', drag: 0.9, grav: 420
        });
      }
      G.parts.push({ kind:'ring', x:G.x, y:G.y - 2, vx:0, vy:0,
        life:0.26, max:0.26, r0:6, grow:38 + impact*44, color:'#c8d2c2' });
    }
  }

  if(G.onGround){
    G.coyote = 0.1;
    G.jumpsLeft = 1;
  } else if(!wasGround){
    G.coyote = Math.max(0, G.coyote - dt);
  }
  G.lastVy = G.vy;

  // 挤压回弹
  G.squash += (1 - G.squash) * Math.min(1, dt*13);

  // 冲刺残影
  if(G.dashT > 0){
    G.ghosts.push({ x:G.x, y:G.y, facing:G.facing, st:'dash', life:0.22 });
    if(G.ghosts.length > 8) G.ghosts.shift();
  }
  for(const g of G.ghosts) g.life -= dt;
  G.ghosts = G.ghosts.filter(function(g){ return g.life > 0; });

  if(G.flash > 0) G.flash -= dt;

  // 跳跃（含土狼时间与输入缓冲）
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
      G.squash = 1.16;                 // 起跳拉长
      SFX.dodge();
      // 脚下尘：向外一炸
      for(let i=0;i<10;i++){
        const a = Math.PI + rand(-0.9, 0.9);
        G.parts.push({
          x: G.x + rand(-6, 6), y: G.y - 1,
          vx: Math.cos(a)*rand(60, 190), vy: rand(-90, -20),
          life: rand(0.25, 0.45), max: 0.45, size: rand(2, 3.6),
          color: '#9aa896', drag: 0.9, grav: 500
        });
      }
      G.parts.push({ kind:'ring', x:G.x, y:G.y - 2, vx:0, vy:0,
        life:0.24, max:0.24, r0:4, grow:46, color:'#b8c4b0' });
    }
  }
  // 下平台（按下 + 跳）
  if((keys['KeyS'] || keys['ArrowDown']) && edge.jump){
    edge.jump = false;
    if(G.onGround && G.y < GROUND){
      G.y += 6; G.vy = 60; G.onGround = false;
    }
  }

  G.x = clamp(G.x, AR.x, AR.r);

  // 朝向 / 瞄准：跑动时朝跑向，站定时朝鼠标
  if(pmode === 'mobile'){
    G.aim = { x: G.facing, y: 0 };
  } else {
    const dx = pointer.x + G.cam.x - G.x;
    const dy = pointer.y - (G.y - 30);
    const n = norm(dx, dy);
    G.aim = { x: n.x, y: n.y };
    if(mx === 0 && Math.abs(dx) > 12) G.facing = dx > 0 ? 1 : -1;
  }

  // 攻击
  if(G.atkCd > 0) G.atkCd -= dt;
  if(attackState.held && G.atkCd <= 0){
    playerAttack();
    G.atkCd = WEAPONS[G.weapon].cd / ST.atkSpeed;
  }

  // 闪避冲刺
  if(edge.dodge){
    edge.dodge = false;
    if(G.dodgeCd <= 0 && G.dashT <= 0 && (G.onGround || !G.airDash)){
      G.dodgeCd = 2 * ST.dodgeCd;
      G.dashT = 0.16;
      G.dashDir = mx !== 0 ? (mx > 0 ? 1 : -1) : G.facing;
      if(!G.onGround) G.airDash = true;
      G.iframe = Math.max(G.iframe, 0.24);
      SFX.dodge();
      burst(G.x, G.y - 24, '#9fd8ff', 10, 170, 2);
    }
  }
  if(edge.sk1){ edge.sk1 = false; castSkill(0); }
  if(edge.sk2){ edge.sk2 = false; castSkill(1); }
  if(edge.sk3){ edge.sk3 = false; castSkill(2); }
  if(edge.e){ edge.e = false; useItem(); }
}

function updateEnemies(dt){
  for(const e of G.enemies.slice()){
    if(e.dead) continue;
    if(e.flash > 0) e.flash -= dt;
    e.animT += dt;

    // 击退
    e.x += e.kx * dt;
    e.kx *= Math.pow(0.0015, dt);

    const dx = G.x - e.x;
    const adx = Math.abs(dx);

    if(e.type !== 'boss'){
      e.facing = dx > 0 ? 1 : -1;
    }

    if(e.type === 'boss'){
      updateBoss(e, dt);
    } else if(e.type === 'melee'){
      if(e.state === 'wind'){
        e.stateT -= dt;
        if(e.stateT <= 0){
          e.state = 'idle';
          e.atkCd = 1.2;
          const box = e.facing > 0
            ? { x1:e.x, x2:e.x + 62, y1:e.y - e.h - 10, y2:e.y + 4 }
            : { x1:e.x - 62, x2:e.x, y1:e.y - e.h - 10, y2:e.y + 4 };
          if(boxHit(box, bodyBox(G))) hitPlayer(e.dmg);
          G.slashEnemy = { x:e.x, y:e.y - e.h*0.5, dir:e.facing, life:0.16, max:0.16 };
        }
      } else {
        if(adx > 44){
          e.x += e.facing * e.spd * dt;
        }
        e.atkCd -= dt;
        if(adx < 50 && Math.abs(G.y - e.y) < 70 && e.atkCd <= 0){
          e.state = 'wind'; e.stateT = 0.38;
        }
      }
    } else if(e.type === 'gunner'){
      if(adx > 300) e.x += e.facing * e.spd * dt;
      else if(adx < 190) e.x -= e.facing * e.spd * 0.9 * dt;
      e.shotCd -= dt;
      if(e.shotCd <= 0 && adx < 620){
        e.shotCd = rand(1.7, 2.3);
        const ang = Math.atan2((G.y - 32) - (e.y - 32), G.x - e.x) + rand(-0.05, 0.05);
        ebulletsPush(e.x + e.facing*16, e.y - 34, { x:Math.cos(ang), y:Math.sin(ang) }, 470, e.dmg, '#e0a15a');
      }
    } else if(e.type === 'dog'){
      e.t += dt;
      if(e.state === 'idle'){
        if(adx > 130) e.x += e.facing * e.spd * dt;
        e.chargeCd -= dt;
        if(e.chargeCd <= 0 && adx < 360){
          e.state = 'wind'; e.stateT = 0.3;
        }
      } else if(e.state === 'wind'){
        e.stateT -= dt;
        if(e.stateT <= 0){
          e.state = 'charge'; e.stateT = 0.34;
          SFX.hit();
        }
      } else if(e.state === 'charge'){
        e.stateT -= dt;
        e.x += e.facing * 520 * dt;
        if(boxHit(bodyBox(e), bodyBox(G))){ hitPlayer(e.dmg); e.state='idle'; e.chargeCd = rand(1.6,2.6); }
        if(e.stateT <= 0){ e.state = 'idle'; e.chargeCd = rand(1.4,2.2); }
      }
    }

    e.x = clamp(e.x, AR.x + e.r, AR.r - e.r);
    e.y = GROUND;
  }
}

function updateBoss(b, dt){
  b.t += dt;
  b.facing = (G.x > b.x) ? 1 : -1;

  if(b.phase === 1 && b.hp < b.maxHp*0.5){
    b.phase = 2;
    b.spd = 132;
    addText(b.x, b.y - b.h - 20, '堂口发狠', '#ff8a5c', 18);
    shake(12, 0.4);
  }

  if(b.mode === 'chase'){
    const adx = Math.abs(G.x - b.x);
    if(adx > 84){
      b.x += b.facing * b.spd * dt;
    }
    if(adx < 96 && Math.abs(G.y - b.y) < 100) hitPlayer(b.dmg);
    b.modeT -= dt;
    if(b.modeT <= 0){
      const r = Math.random();
      if(r < 0.38){
        b.mode = 'wind'; b.modeT = 0.5;
        b.dashDir = b.facing;
      } else if(r < 0.76){
        b.mode = 'volley'; b.telegraph = 0.55;
      } else if(!b.summoned){
        b.summoned = true;
        for(let i=0;i<2;i++){
          G.enemies.push({
            type:'dog', x: b.x + (i?90:-90), y:GROUND, r:13, h:30,
            hp:22*(1+(G.night-1)*0.15), maxHp:22*(1+(G.night-1)*0.15),
            spd:150, dmg:9, color:'#8f4b6b', flash:0, kx:0, facing:1,
            atkCd:1, shotCd:1, state:'idle', stateT:0, t:0, chargeCd:1.2, animT:0
          });
        }
        addText(b.x, b.y - b.h - 20, '叫人！', '#ff8a5c', 18);
        b.modeT = 1.1;
      } else {
        b.mode = 'volley'; b.telegraph = 0.5;
      }
    }
  } else if(b.mode === 'wind'){
    b.modeT -= dt;
    if(b.modeT <= 0){ b.mode = 'dash'; b.modeT = 0.36; }
  } else if(b.mode === 'dash'){
    b.x += b.dashDir * 1050 * dt;
    b.modeT -= dt;
    if(boxHit(bodyBox(b), bodyBox(G))) hitPlayer(b.dmg * 1.2);
    if(b.modeT <= 0){ b.mode = 'chase'; b.modeT = rand(1.2, 1.9); }
  } else if(b.mode === 'volley'){
    b.telegraph -= dt;
    if(b.telegraph <= 0){
      const cnt = b.phase === 2 ? 5 : 3;
      for(let i=0;i<cnt;i++){
        const ang = Math.atan2((G.y - 30) - (b.y - 50), G.x - b.x) + (i - (cnt-1)/2) * 0.17;
        ebulletsPush(b.x + b.facing*20, b.y - 52, { x:Math.cos(ang), y:Math.sin(ang) }, 430, 10, '#ff7b4a', 7);
      }
      SFX.boss();
      b.mode = 'chase';
      b.modeT = rand(1.3, 2.1);
    }
  }

  b.x = clamp(b.x, AR.x + b.r, AR.r - b.r);
  b.y = GROUND;
}

function ebulletsPush(x, y, n, spd, dmg, color, r){
  G.ebullets.push({
    x:x, y:y, vx:n.x*spd, vy:n.y*spd,
    r: r || 5, dmg:dmg, color: color || '#e05a4a', life:3
  });
}

function updateAllies(dt){
  for(const a of G.allies.slice()){
    a.life -= dt;
    if(a.life <= 0){ G.allies.splice(G.allies.indexOf(a),1); continue; }
    if(a.flash > 0) a.flash -= dt;

    let best = null, bd = 1e9;
    for(const e of G.enemies){
      if(e.dead) continue;
      const d = Math.abs(e.x - a.x);
      if(d < bd){ bd = d; best = e; }
    }

    if(best){
      a.facing = best.x > a.x ? 1 : -1;
      if(bd > 34) a.x += a.facing * 200 * dt;
      a.atkCd -= dt;
      if(bd < 44 && a.atkCd <= 0){
        a.atkCd = 0.62;
        damageEnemy(best, 9*ST.allyDmg, a.facing, false);
        a.swing = { t:0, dir:a.facing };
      }
    } else {
      if(Math.abs(a.x - G.x) > 80){
        a.facing = G.x > a.x ? 1 : -1;
        a.x += a.facing * 240 * dt;
      }
    }
    a.x = clamp(a.x, AR.x + a.r, AR.r - a.r);
    a.y = GROUND;
  }
}

function updateBullets(dt){
  // 玩家子弹
  for(const b of G.bullets.slice()){
    b.life -= dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if(b.life <= 0 || b.x < AR.x-60 || b.x > AR.r+60 || b.y < -60 || b.y > H+80){
      G.bullets.splice(G.bullets.indexOf(b),1);
      continue;
    }
    let dead = false;

    if(G.dummy && G.dummy.hp > 0 && boxHit(bodyBox({ x:G.dummy.x, y:G.dummy.y, h:58, r:16 }), { x1:b.x-b.r, x2:b.x+b.r, y1:b.y-b.r, y2:b.y+b.r })){
      G.dummy.hp = 0;
      burst(G.dummy.x, G.dummy.y - 30, '#8d7857', 18, 260, 3);
      G.bullets.splice(G.bullets.indexOf(b),1);
      continue;
    }

    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(!boxHit(bodyBox(e), { x1:b.x-b.r, x2:b.x+b.r, y1:b.y-b.r, y2:b.y+b.r })) continue;

      const dmg = b.dmg * (b.crit ? 2 : 1);
      damageEnemy(e, dmg, Math.sign(b.vx) || 1, b.crit);

      if(ST.explode > 0){
        burst(b.x, b.y, '#e8965a', 12, 250, 3.4, { noRing:true, grav:140 });
        for(const e2 of G.enemies.slice()){
          if(e2 === e || e2.dead) continue;
          if(Math.hypot(e2.x-b.x, (e2.y-e2.h/2)-b.y) < 64){
            damageEnemy(e2, dmg*0.4, Math.sign(b.vx) || 1, false);
          }
        }
      }

      b.hits++;
      if(b.hits > b.pierce) dead = true;
      break;
    }
    if(dead) G.bullets.splice(G.bullets.indexOf(b),1);
  }

  // 敌方子弹
  const pb = bodyBox(G);
  for(const b of G.ebullets.slice()){
    b.life -= dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if(b.life <= 0 || b.x < AR.x-80 || b.x > AR.r+80 || b.y < -80 || b.y > H+90){
      G.ebullets.splice(G.ebullets.indexOf(b),1);
      continue;
    }
    if(boxHit(pb, { x1:b.x-b.r, x2:b.x+b.r, y1:b.y-b.r, y2:b.y+b.r })){
      if(G.blockT > 0){
        // 挥刀帧挡住：反弹
        G.ebullets.splice(G.ebullets.indexOf(b),1);
        G.bullets.push({ x:b.x, y:b.y, vx:-b.vx*1.5, vy:-b.vy*1.5, r:5, dmg:26*ST.dmg, life:1.4, pierce:1, hits:0, crit:true, parry:true });
        burst(b.x, b.y, '#f6d9a4', 12, 260, 3.2, { noRing:true, grav:140 });
        SFX.crit();
        continue;
      }
      hitPlayer(b.dmg);
      G.ebullets.splice(G.ebullets.indexOf(b),1);
    }
  }

  // 陷阱
  for(const s of G.spikes.slice()){
    s.life -= dt; s.tick -= dt;
    if(s.life <= 0){ G.spikes.splice(G.spikes.indexOf(s),1); continue; }
    if(s.tick <= 0){
      for(const e of G.enemies.slice()){
        if(Math.abs(e.x - s.x) < s.r + e.r && e.y <= GROUND + 2){
          damageEnemy(e, s.dmg, Math.sign(e.x - s.x) || 1, false);
          s.tick = 0.5;
          break;
        }
      }
    }
  }
}

function updatePickups(dt){
  for(const p of G.pickups.slice()){
    p.life -= dt;
    if(p.life <= 0){ G.pickups.splice(G.pickups.indexOf(p),1); continue; }
    const dx = (G.x - 6*G.facing) - p.x, dy = (G.y - 30) - p.y;
    const d = Math.hypot(dx, dy);
    if(d < 190){
      const n = norm(dx, dy);
      const sp = 520 * (1 - d/220);
      p.x += n.x*sp*dt;
      p.y += n.y*sp*dt;
    }
    if(d < 26){
      G.silver += p.v;
      SFX.coin();
      G.pickups.splice(G.pickups.indexOf(p),1);
    }
  }
}

function updateFx(dt){
  for(const p of G.parts.slice()){
    p.life -= dt;
    if(p.life <= 0){ G.parts.splice(G.parts.indexOf(p),1); continue; }
    if(p.kind === 'ring') continue;
    p.x += p.vx*dt; p.y += p.vy*dt;
    p.vy += (p.grav != null ? p.grav : 420)*dt;
    const dg = p.drag || 0.96;
    p.vx *= dg; p.vy *= (dg + 0.02 > 1 ? 1 : dg + 0.02);
  }
  for(const t of G.texts.slice()){
    t.life -= dt;
    t.y += t.vy*dt;
    t.vy *= 0.94;
    if(t.life <= 0) G.texts.splice(G.texts.indexOf(t),1);
  }
  if(G.swing){
    G.swing.t += dt;
    if(G.swing.t >= G.swing.dur) G.swing = null;
  }
  if(G.slashEnemy){
    G.slashEnemy.life -= dt;
    if(G.slashEnemy.life <= 0) G.slashEnemy = null;
  }
}

function updateTutorial(dt){
  if(!G.tut) return;
  if(G.tut.step === 0){
    if(Math.abs(G.x - G.tut.target.x) < 60 && G.y > GROUND - 40){
      G.tut.step = 1;
      SFX.pick();
      updateTutorialText();
    }
  } else if(G.tut.step === 1){
    if(!G.dummy || G.dummy.hp <= 0){
      G.dummy = null;
      G.tut.step = 2;
      SFX.pick();
      updateTutorialText();
    }
  } else {
    if(!G.tut.dodged && G.dodgeCd > 0.1) G.tut.dodged = true;
    if(G.tut.dodged && G.tutChest && Math.abs(G.x - G.tutChest.x) < 80 && edge.use){
      edge.use = false;
      openChestPanel(true);
    }
  }
}
