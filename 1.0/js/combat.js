/* =========================================================
   战斗：特效、伤害、攻击、技能、逐帧模拟
   ========================================================= */
"use strict";

/* ---------------- 特效 ---------------- */
function addText(x, y, txt, color, size){
  G.texts.push({ x:x, y:y, txt:txt, color: color || '#fff', size: size || 14, life:0.9, max:0.9, vy:-34 });
}
function burst(x, y, color, n, spd, size){
  for(let i=0;i<n;i++){
    const a = Math.random()*TAU, s = rand(spd*0.3, spd);
    G.parts.push({
      x:x, y:y, vx:Math.cos(a)*s, vy:Math.sin(a)*s,
      life: rand(0.22, 0.5), max:0.5,
      size: size || rand(1.6, 3.4), color: color
    });
  }
}
function shake(mag, t){
  G.shakeMag = Math.max(G.shakeMag, mag);
  G.shakeT = Math.max(G.shakeT, t);
}

/* ---------------- 受伤 / 死亡 ---------------- */
function hitPlayer(dmg){
  if(!G || G.iframe > 0 || G.over) return;
  G.hp -= dmg;
  G.damageTaken++;
  G.iframe = 0.42;
  shake(5, 0.16);
  SFX.hurt();
  burst(G.x, G.y, '#e0574a', 8, 190, 2.4);

  if(G.hp <= 0){
    G.hp = 0;
    if(G.reviveLeft > 0){
      G.reviveLeft--;
      G.usedRevive = true;
      G.hp = Math.round(G.maxHp * 0.5);
      G.iframe = 1.8;
      addText(G.x, G.y - 40, '还魂', '#6fd8b8', 20);
      burst(G.x, G.y, '#6fd8b8', 26, 260, 3);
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

function damageEnemy(e, dmg, dir, crit){
  if(!e || e.dead) return;
  e.hp -= dmg;
  e.flash = 0.12;
  if(dir){
    const kb = (e.type === 'boss') ? 14 : 62;
    e.kx += dir.x * kb;
    e.ky += dir.y * kb;
  }
  burst(e.x, e.y, crit ? '#ffe9a3' : '#e0d7c4', crit ? 8 : 4, 150, 2);
  if(crit) addText(e.x, e.y - e.r - 8, '暴击', '#ffe9a3', 13);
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
    G.won = true;
    shake(16, 0.6);
    burst(e.x, e.y, '#ff9a5c', 60, 420, 4);
    addText(e.x, e.y - 60, '堂口清了', '#e8c85a', 26);
    SFX.win();
    setTimeout(function(){
      if(G && G.won && !G.over && state === 'game') showResult(true);
    }, 1500);
    return;
  }

  G.kills++;
  G.streak++;
  G.streakT = 2.2;
  burst(e.x, e.y, e.color, 10, 210, 2.6);
  if(G.streak >= 5) addText(e.x, e.y - 26, G.streak + ' 连', '#e8c85a', 15);

  const gain = Math.max(1, Math.round((e.type === 'dog' ? 2 : 3) * ST.silver));
  G.pickups.push({ x:e.x, y:e.y, v:gain, life:14 });

  if(ST.lifesteal > 0) G.hp = Math.min(G.maxHp, G.hp + ST.lifesteal);
  if(ST.hpPerKill > 0) G.hp = Math.min(G.maxHp, G.hp + ST.hpPerKill);

  if(G.enemies.length === 0 && !G.chest && !G.won && !G.tut){
    G.chest = { x: AR.x + AR.w/2, y: AR.y + AR.h/2, r:20 };
    addText(G.chest.x, G.chest.y - 46, '宝箱', '#e8c85a', 16);
  }
}

/* ---------------- 手动攻击 ---------------- */
function playerAttack(){
  if(!G || state !== 'game' || paused || G.over) return;
  const w = WEAPONS[G.weapon];
  const ang = Math.atan2(G.aim.y, G.aim.x);

  if(w.type === 'melee'){
    const range = w.range * ST.meleeRange;
    let hit = false;

    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      const dx = e.x - G.x, dy = e.y - G.y, d = Math.hypot(dx,dy);
      if(d > range + e.r) continue;
      if(Math.abs(angDiff(Math.atan2(dy,dx), ang)) > w.arc/2) continue;
      const crit = Math.random() < ST.crit;
      damageEnemy(e, w.dmg * ST.dmg * (crit ? 2 : 1), norm(dx,dy), crit);
      hit = true;
    }
    // 教程木桩
    if(G.dummy && G.dummy.hp > 0){
      const dx = G.dummy.x - G.x, dy = G.dummy.y - G.y, d = Math.hypot(dx,dy);
      if(d < range + G.dummy.r && Math.abs(angDiff(Math.atan2(dy,dx), ang)) <= w.arc/2){
        G.dummy.hp = 0;
        G.dummy.flash = 0.2;
        burst(G.dummy.x, G.dummy.y, '#8d7857', 18, 260, 3);
        hit = true;
      }
    }
    G.slash = { x:G.x, y:G.y, ang:ang, range:range, arc:w.arc, life:0.15, max:0.15 };
    if(hit) SFX.crit(); else SFX.hit();
  } else {
    const shots = 1 + ST.extraShot;
    for(let i=0;i<shots;i++){
      const off = (i - (shots-1)/2) * 0.12;
      G.bullets.push({
        x: G.x + Math.cos(ang)*18, y: G.y + Math.sin(ang)*18,
        vx: Math.cos(ang+off)*w.speed, vy: Math.sin(ang+off)*w.speed,
        r: 4, dmg: w.dmg * ST.dmg, life: 1.2,
        pierce: ST.pierce, hits: 0,
        crit: Math.random() < ST.crit
      });
    }
    SFX.shoot();
  }

  if(ST.trail){
    G.spikes.push({ x:G.x, y:G.y, r:22, dmg:18, life:3.5, tick:0 });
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

  const ang = Math.atan2(G.aim.y, G.aim.x);

  if(s.id === 'zhan'){
    const range = 160 + s.lvl*24, arc = 2.0 + s.lvl*0.2;
    for(const e of G.enemies.slice()){
      const dx = e.x-G.x, dy = e.y-G.y, d = Math.hypot(dx,dy);
      if(d > range + e.r) continue;
      if(Math.abs(angDiff(Math.atan2(dy,dx), ang)) > arc/2) continue;
      const dir = norm(dx,dy);
      damageEnemy(e, (66 + s.lvl*22) * ST.dmg, dir, false);
      if(!e.dead){ e.kx += dir.x*220; e.ky += dir.y*220; }
    }
    G.slash = { x:G.x, y:G.y, ang:ang, range:range, arc:arc, life:0.3, max:0.3, big:true };
    shake(7, 0.2);
  }

  if(s.id === 'sweep'){
    for(let k=0;k<5;k++){
      setTimeout(function(){
        if(!G || G.over || state !== 'game') return;
        const a = Math.atan2(G.aim.y, G.aim.x) + rand(-0.06, 0.06);
        G.bullets.push({
          x:G.x + Math.cos(a)*18, y:G.y + Math.sin(a)*18,
          vx:Math.cos(a)*920, vy:Math.sin(a)*920,
          r:5, dmg:(20 + s.lvl*8)*ST.dmg, life:1.1,
          pierce:ST.pierce, hits:0, crit:false
        });
        SFX.shoot();
      }, k*90);
    }
  }

  if(s.id === 'call'){
    for(let k=0;k<2;k++){
      G.allies.push(makeAlly(G.x + rand(-24,24), G.y + rand(-24,24), 10));
    }
    addText(G.x, G.y - 44, '上！', '#6fd8b8', 16);
  }

  if(s.id === 'step'){
    const far = 170 + s.lvl*30;
    const tx = clamp(G.x + Math.cos(ang)*far, AR.x+18, AR.r-18);
    const ty = clamp(G.y + Math.sin(ang)*far, AR.y+18, AR.b-18);
    burst(G.x, G.y, '#6fd8b8', 12, 200, 2.4);
    G.x = tx; G.y = ty;
    G.iframe = Math.max(G.iframe, 0.5);
    burst(G.x, G.y, '#6fd8b8', 12, 200, 2.4);
    SFX.dodge();
  }
}

/* ---------------- 逐帧模拟 ---------------- */
function simulate(dt){
  if(!G || state !== 'game' || paused || G.over) return;

  G.time += dt;
  if(G.iframe > 0) G.iframe -= dt;
  if(G.shakeT > 0) G.shakeT -= dt; else G.shakeMag = 0;
  if(G.bannerT > 0) G.bannerT -= dt;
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
}

function updatePlayer(dt){
  let mx = 0, my = 0;
  if(pmode === 'mobile' && joy.active){
    mx = joy.nx; my = joy.ny;
  } else {
    if(keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if(keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if(keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if(keys['KeyS'] || keys['ArrowDown']) my += 1;
  }
  const len = Math.hypot(mx,my);
  if(len > 1){ mx /= len; my /= len; }

  if(G.dashT > 0){
    G.dashT -= dt;
    const sp = 620 * (G.dashT > 0.05 ? 1 : 0.4);
    G.x += G.dashDir.x * sp * dt;
    G.y += G.dashDir.y * sp * dt;
  } else {
    const sp = G.speed * ST.move;
    G.x += mx * sp * dt;
    G.y += my * sp * dt;
  }
  G.x = clamp(G.x, AR.x+G.r, AR.r-G.r);
  G.y = clamp(G.y, AR.y+G.r, AR.b-G.r);

  if(pmode === 'mobile'){
    if(attackState.active) G.aim = norm(attackState.x - G.x, attackState.y - G.y);
    else if(len > 0.15) G.aim = norm(mx, my);
  } else {
    G.aim = norm(pointer.x - G.x, pointer.y - G.y);
  }

  if(G.atkCd > 0) G.atkCd -= dt;
  if(attackState.held && G.atkCd <= 0){
    playerAttack();
    G.atkCd = WEAPONS[G.weapon].cd / ST.atkSpeed;
  }

  if(edge.dodge){
    edge.dodge = false;
    if(G.dodgeCd <= 0 && G.dashT <= 0){
      G.dodgeCd = 2 * ST.dodgeCd;
      G.dashT = 0.18;
      G.iframe = Math.max(G.iframe, 0.22);
      const d = (len > 0.15) ? { x:mx, y:my } : G.aim;
      G.dashDir = norm(d.x, d.y);
      SFX.dodge();
      burst(G.x, G.y, '#9fd8ff', 8, 160, 2);
    }
  }
  if(edge.q){ edge.q = false; castSkill(0); }
  if(edge.e){ edge.e = false; castSkill(1); }
}

function updateEnemies(dt){
  for(const e of G.enemies.slice()){
    if(e.dead) continue;
    if(e.flash > 0) e.flash -= dt;

    e.x += e.kx * dt; e.y += e.ky * dt;
    e.kx *= Math.pow(0.001, dt);
    e.ky *= Math.pow(0.001, dt);

    if(e.type === 'boss'){
      updateBoss(e, dt);
    } else if(e.type === 'melee'){
      const d = dist(e, G);
      const n = norm(G.x-e.x, G.y-e.y);
      if(d > e.r + G.r - 2){
        e.x += n.x * e.spd * dt;
        e.y += n.y * e.spd * dt;
      }
      e.atkCd -= dt;
      if(d < e.r + G.r + 2 && e.atkCd <= 0){ e.atkCd = 1.25; hitPlayer(e.dmg); }
    } else if(e.type === 'gunner'){
      const d = dist(e, G);
      const n = norm(G.x-e.x, G.y-e.y);
      if(d > 300){ e.x += n.x*e.spd*dt; e.y += n.y*e.spd*dt; }
      else if(d < 200){ e.x -= n.x*e.spd*0.85*dt; e.y -= n.y*e.spd*0.85*dt; }
      e.shotCd -= dt;
      if(e.shotCd <= 0 && d < 560){
        e.shotCd = rand(1.7, 2.3);
        ebulletsPush(e.x, e.y, n, 420, e.dmg, '#e0a15a');
      }
    } else if(e.type === 'dog'){
      e.t += dt;
      const d = dist(e, G);
      const n = norm(G.x-e.x, G.y-e.y);
      if(e.state === 'idle'){
        e.x += n.x*e.spd*0.55*dt;
        e.y += n.y*e.spd*0.55*dt;
        e.chargeCd -= dt;
        if(e.chargeCd <= 0 && d < 420){ e.state = 'wind'; e.stateT = 0.28; }
      } else if(e.state === 'wind'){
        e.stateT -= dt;
        if(e.stateT <= 0){
          e.state = 'charge';
          e.stateT = 0.42;
          e.cdir = n;
          SFX.hit();
        }
      } else if(e.state === 'charge'){
        e.stateT -= dt;
        e.x += e.cdir.x*430*dt;
        e.y += e.cdir.y*430*dt;
        if(dist(e,G) < e.r + G.r + 4){ hitPlayer(e.dmg); e.state='idle'; e.chargeCd = rand(1.6,2.6); }
        if(e.stateT <= 0){ e.state = 'idle'; e.chargeCd = rand(1.4,2.2); }
      }
    }

    e.x = clamp(e.x, AR.x+e.r, AR.r-e.r);
    e.y = clamp(e.y, AR.y+e.r, AR.b-e.r);
  }
}

function updateBoss(b, dt){
  b.t += dt;
  if(b.phase === 1 && b.hp < b.maxHp*0.5){
    b.phase = 2;
    b.spd = 112;
    addText(b.x, b.y-70, '堂口发狠', '#ff8a5c', 18);
    shake(10, 0.4);
  }

  if(b.mode === 'chase'){
    const n = norm(G.x-b.x, G.y-b.y);
    b.x += n.x*b.spd*dt;
    b.y += n.y*b.spd*dt;
    if(dist(b,G) < b.r + G.r + 4) hitPlayer(b.dmg);
    b.modeT -= dt;
    if(b.modeT <= 0){
      const r = Math.random();
      if(r < 0.4){
        b.mode = 'wind'; b.modeT = 0.45;
        b.dashDir = norm(G.x-b.x, G.y-b.y);
      } else if(r < 0.78){
        b.mode = 'ring'; b.telegraph = 0.6;
      } else if(!b.summoned){
        b.summoned = true;
        for(let i=0;i<3;i++) spawnEnemy('dog');
        addText(b.x, b.y-70, '叫人！', '#ff8a5c', 18);
        b.modeT = 1.0;
      } else {
        b.mode = 'ring'; b.telegraph = 0.5;
      }
    }
  } else if(b.mode === 'wind'){
    b.modeT -= dt;
    if(b.modeT <= 0){ b.mode = 'dash'; b.modeT = 0.4; }
  } else if(b.mode === 'dash'){
    b.x += b.dashDir.x * 900 * dt;
    b.y += b.dashDir.y * 900 * dt;
    b.modeT -= dt;
    if(dist(b,G) < b.r + G.r + 6) hitPlayer(b.dmg*1.2);
    if(b.modeT <= 0){ b.mode = 'chase'; b.modeT = rand(1.2, 2.0); }
  } else if(b.mode === 'ring'){
    b.telegraph -= dt;
    if(b.telegraph <= 0){
      const cnt = b.phase === 2 ? 14 : 10;
      for(let i=0;i<cnt;i++){
        const a = (i/cnt)*TAU + b.t;
        ebulletsPush(b.x, b.y, { x:Math.cos(a), y:Math.sin(a) }, 300, 10, '#ff7b4a', 7);
      }
      SFX.boss();
      b.mode = 'chase';
      b.modeT = rand(1.4, 2.2);
    }
  }

  b.x = clamp(b.x, AR.x+b.r, AR.r-b.r);
  b.y = clamp(b.y, AR.y+b.r, AR.b-b.r);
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
      const d = dist(a,e);
      if(d < bd){ bd = d; best = e; }
    }

    if(best){
      const n = norm(best.x-a.x, best.y-a.y);
      if(bd > 26){ a.x += n.x*150*dt; a.y += n.y*150*dt; }
      a.atkCd -= dt;
      if(bd < 34 && a.atkCd <= 0){
        a.atkCd = 0.7;
        damageEnemy(best, 9*ST.allyDmg, n, false);
      }
    } else {
      const d = dist(a, G);
      if(d > 70){
        const n = norm(G.x-a.x, G.y-a.y);
        a.x += n.x*170*dt; a.y += n.y*170*dt;
      }
    }
    a.x = clamp(a.x, AR.x+a.r, AR.r-a.r);
    a.y = clamp(a.y, AR.y+a.r, AR.b-a.r);
  }
}

function updateBullets(dt){
  for(const b of G.bullets.slice()){
    b.life -= dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if(b.life <= 0 || b.x < AR.x-20 || b.x > AR.r+20 || b.y < AR.y-20 || b.y > AR.b+20){
      G.bullets.splice(G.bullets.indexOf(b),1);
      continue;
    }
    let dead = false;

    // 教程木桩
    if(G.dummy && G.dummy.hp > 0 && Math.hypot(G.dummy.x-b.x, G.dummy.y-b.y) < G.dummy.r + b.r){
      G.dummy.hp = 0;
      burst(G.dummy.x, G.dummy.y, '#8d7857', 18, 260, 3);
      G.bullets.splice(G.bullets.indexOf(b),1);
      continue;
    }

    for(const e of G.enemies.slice()){
      if(e.dead) continue;
      if(Math.hypot(e.x-b.x, e.y-b.y) > e.r + b.r) continue;

      const dmg = b.dmg * (b.crit ? 2 : 1);
      damageEnemy(e, dmg, norm(b.vx,b.vy), b.crit);

      if(ST.explode > 0){
        burst(b.x, b.y, '#ffb45c', 10, 220, 3);
        for(const e2 of G.enemies.slice()){
          if(e2 === e || e2.dead) continue;
          if(Math.hypot(e2.x-b.x, e2.y-b.y) < 60){
            damageEnemy(e2, dmg*0.4, norm(e2.x-b.x, e2.y-b.y), false);
          }
        }
      }

      b.hits++;
      if(b.hits > b.pierce) dead = true;
      break;
    }
    if(dead) G.bullets.splice(G.bullets.indexOf(b),1);
  }

  for(const b of G.ebullets.slice()){
    b.life -= dt;
    b.x += b.vx*dt; b.y += b.vy*dt;
    if(b.life <= 0 || b.x < AR.x-30 || b.x > AR.r+30 || b.y < AR.y-30 || b.y > AR.b+30){
      G.ebullets.splice(G.ebullets.indexOf(b),1);
      continue;
    }
    if(Math.hypot(G.x-b.x, G.y-b.y) < G.r + b.r){
      hitPlayer(b.dmg);
      G.ebullets.splice(G.ebullets.indexOf(b),1);
    }
  }

  for(const s of G.spikes.slice()){
    s.life -= dt; s.tick -= dt;
    if(s.life <= 0){ G.spikes.splice(G.spikes.indexOf(s),1); continue; }
    if(s.tick <= 0){
      for(const e of G.enemies.slice()){
        if(Math.hypot(e.x-s.x, e.y-s.y) < s.r + e.r){
          damageEnemy(e, s.dmg, norm(e.x-s.x, e.y-s.y), false);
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
    const d = Math.hypot(G.x-p.x, G.y-p.y);
    if(d < 170){
      const n = norm(G.x-p.x, G.y-p.y);
      const sp = 420 * (1 - d/210);
      p.x += n.x*sp*dt;
      p.y += n.y*sp*dt;
    }
    if(d < 22){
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
    p.x += p.vx*dt; p.y += p.vy*dt;
    p.vx *= 0.94; p.vy *= 0.94;
  }
  for(const t of G.texts.slice()){
    t.life -= dt;
    t.y += t.vy*dt;
    t.vy *= 0.94;
    if(t.life <= 0) G.texts.splice(G.texts.indexOf(t),1);
  }
  if(G.slash){
    G.slash.life -= dt;
    if(G.slash.life <= 0) G.slash = null;
  }
}

function updateTutorial(dt){
  if(!G.tut) return;
  if(G.tut.step === 0){
    if(dist(G, G.tut.target) < 52){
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
    if(G.tut.dodged && G.tutChest && dist(G, G.tutChest) < 70 && edge.use){
      edge.use = false;
      openChestPanel(true);
    }
  }
}
