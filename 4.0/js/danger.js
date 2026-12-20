/* =========================================================
   危险堂口（4.0）：第 20 夜后可选的「武士零」式挑战
   - 一击即倒：受任何伤害直接倒下（冲刺无敌帧仍可穿伤害）
   - 倒下 → 2 秒「任务失败」→ 重开当前这一关（不删档、不结算）
   - 按住 右键 / L（手机「缓」键）减缓时间：世界 0.24×、自己 0.88×，耗能量
   - 5 关连战、每关 3 波；清完最后一关 → 结算（评级 + 夜钱奖励）
   ========================================================= */
"use strict";

let dangerSlowHeld = false;    // 由 input.js 写入（右键 / L / 触屏「缓」按住）

function dangerActive(){ return !!(G && G.danger && G.danger.active); }

/* ---------------- 第 20 夜提示：下一夜 / 危险堂口 ---------------- */
function openNight20Choice(){
  if(!G || state !== 'game' || G.mode === 'story') return;
  paused = true;
  if(typeof setFreeView === 'function') setFreeView(false);
  const sub = document.getElementById('n20Sub');
  if(sub) sub.textContent = '继续「下一夜」，或拐进「危险堂口」：一击即倒，五关连战，倒下就重来';
  showScreen('night20');
}
function closeNight20Choice(){
  if(state === 'game' && G && !G.over){
    showScreen(null);
    paused = false;
    G.iframe = Math.max(G.iframe || 0, 0.35);
  }
}
function night20TakeNext(){
  if(!G || G.mode === 'story' || state !== 'game') return;
  audioInit(); SFX.pick();
  showScreen(null); paused = false;
  G.dangerChoiceMade = true;
  blackout(advanceNight);
}
function night20TakeDanger(){
  if(!G || G.mode === 'story' || state !== 'game') return;
  audioInit(); SFX.pick();
  showScreen(null); paused = false;
  G.dangerChoiceMade = true;
  startDanger();
}

/* ---------------- 开局 / 进关 ---------------- */
function startDanger(){
  if(!G) return;
  audioInit();
  showScreen(null);
  paused = false;
  G.over = false;
  G.won = false;
  G.cleared = false;
  G.boss = null;
  G.chests.length = 0;
  G.pickups.length = 0;
  G.marketUsed = true;
  G.dangerDone = false;
  G.danger = {
    active: true, room: 0, wave: 0, started: false, dead: false, deadT: 0, deaths: 0,
    energy: 1, lock: 0, slow: false, slowUsed: 0, waveGap: 0.6,
    startT: G.time || 0, killsStart: G.kills || 0, totalRooms: DANGER.rooms.length
  };
  G.iframe = 1.2;
  G.hp = G.maxHp;
  if(window.QTE && QTE.isActive()) QTE.cancel('danger');
  if(typeof setFreeView === 'function') setFreeView(false);
  document.body.classList.add('danger-on');
  dangerLoadRoom(0);
  gameNotice('危险堂口 · 一击即倒，倒下即重来', '#ff8a5a', 3200);
}

function dangerClearField(){
  if(!G) return;
  G.enemies.length = 0;
  G.ebullets.length = 0;
  G.bullets.length = 0;
  G.pickups.length = 0;
  G.spikes.length = 0;
  G.boss = null;
  const dg = G.danger;
  if(dg){ dg.dead = false; dg.deadT = 0; }
  const dd = document.getElementById('dangerDead');
  if(dd) dd.classList.remove('on');
}

function dangerLoadRoom(i){
  const dg = G && G.danger;
  if(!dg) return;
  dg.room = clamp(i | 0, 0, DANGER.rooms.length - 1);
  dg.wave = 0;
  dg.started = false;
  dg.waveGap = 0.6;
  dangerClearField();
  G.x = WORLD_W * 0.34;
  G.y = GROUND; G.vx = 0; G.vy = 0; G.onGround = true; G.facing = 1;
  G.cam.x = G.x;
  G.iframe = 1.1; G.dashT = 0; G.hurtT = 0; G.atkCd = 0; G.dodgeCd = 0;
  G.hp = G.maxHp;
  const r = DANGER.rooms[dg.room];
  G.banner = '危险堂口 · ' + r.name;
  G.bannerT = 1.9;
  SFX.boss();
  gameNotice('第 ' + (dg.room + 1) + ' / ' + DANGER.rooms.length + ' 关 · ' + r.name + ' — ' + r.sub, '#ff8a5a', 2400);
  dangerSyncHud();
}

function dangerSpawnWave(){
  const dg = G && G.danger;
  if(!dg || !dg.active) return;
  const room = DANGER.rooms[dg.room];
  const wv = room.waves[dg.wave] || [];
  let idx = 0;
  wv.forEach(function(pair){
    const type = pair[0], n = pair[1] | 0;
    for(let k = 0; k < n; k++){
      const side = (idx % 2 === 0) ? 1 : -1;
      const ring = Math.floor(idx / 2);
      const sx = clamp(G.x + side * (290 + ring * 58) + rand(-16, 16), AR.x + 30, AR.r - 30);
      const e = spawnEnemy(type, sx);
      if(e){
        e.danger = true;
        e.hp = 1; e.maxHp = 1;
        e.spd *= 1.12;
        e.atkCd = rand(0.15, 0.65);
        e.shotCd = rand(0.45, 1.05);
        e.chargeCd = rand(0.4, 1.0);
        e.t = 0;
        burst(e.x, e.y - 26, '#ff6a4a', 12, 220, 2.6);
      }
      idx++;
    }
  });
  addText(G.x, G.y - 98, '第 ' + (dg.wave + 1) + ' 波', '#ff8a5a', 15);
  if(SFX.throw) SFX.throw();
  if(typeof updateHud === 'function') updateHud();
}

/* ---------------- 阵亡 → 任务失败 2 秒 → 重开本关 ---------------- */
function dangerDeath(){
  const dg = G && G.danger;
  if(!dg || !dg.active || dg.dead) return;
  dg.dead = true;
  dg.deaths++;
  dg.deadT = (DANGER.deathDelay || 2000) / 1000;
  dg.slow = false;
  dangerSlowHeld = false;
  if(window.QTE && QTE.isActive()) QTE.cancel('death');
  SFX.death();
  if(typeof buzz === 'function') buzz(80);
  shake(14, 0.4);
  burst(G.x, G.y - 30, '#c0392b', 46, 420, 5.2, { ring: 220 });
  burst(G.x, G.y - 34, '#ffd9a0', 18, 260, 3.4, { noRing:true, grav:180 });
  G.flash = Math.max(G.flash || 0, 0.12);
  const dd = document.getElementById('dangerDead');
  if(dd){ dd.classList.add('on'); const bar = document.getElementById('ddBar'); if(bar) bar.style.width = '100%'; }
  document.body.classList.remove('danger-slow');
}

/* simulate 顶部调用：倒计时期间冻结世界；倒计时结束重开本关。返回 true 表示本帧跳过其余模拟 */
function dangerSimTick(dt){
  const dg = G && G.danger;
  if(!dg || !dg.active || !dg.dead) return false;
  const total = (DANGER.deathDelay || 2000) / 1000;
  dg.deadT -= dt;
  const bar = document.getElementById('ddBar');
  if(bar) bar.style.width = Math.max(0, Math.min(100, dg.deadT / total * 100)).toFixed(1) + '%';
  if(dg.deadT <= 0){
    const r = dg.room;
    dangerLoadRoom(r);
    dg.dead = false;
    dg.deadT = 0;
    gameNotice('重新来过 · 第 ' + (dg.room + 1) + ' 关', '#ffcf5a', 1800);
  }
  return true;
}

/* 减缓时间：每帧用真实 dt 更新能量；返回 {world, player} 时间倍率或 null */
function dangerSlowTick(dt){
  const dg = G && G.danger;
  if(!dg || !dg.active || dg.dead){
    if(dg) dg.slow = false;
    document.body.classList.remove('danger-slow');
    return null;
  }
  const held = !!dangerSlowHeld;
  if(dg.lock > 0){
    dg.lock = Math.max(0, dg.lock - dt);
    dg.slow = false;
  } else if(held && dg.energy > 0){
    dg.slow = true;
    dg.energy = Math.max(0, dg.energy - (DANGER.energyDrain || 0.34) * dt);
    dg.slowUsed = (dg.slowUsed || 0) + dt;
    if(dg.energy <= 0){ dg.slow = false; dg.lock = DANGER.lockT || 0.55; }
  } else {
    dg.slow = false;
    dg.energy = Math.min(1, dg.energy + (DANGER.energyRegen || 0.24) * dt);
  }
  document.body.classList.toggle('danger-slow', !!dg.slow);
  if(!dg.slow) return null;
  return { world: DANGER.slowMul || 0.24, player: DANGER.playerMul || 0.88 };
}

/* 每帧（世界时间）推进波次 / 关卡 */
function dangerTick(wdt, realDt){
  const dg = G && G.danger;
  if(!dg || !dg.active || dg.dead) return;
  if(G.enemies.length === 0){
    dg.waveGap -= realDt;
    if(dg.waveGap <= 0){
      const room = DANGER.rooms[dg.room];
      if(!dg.started){
        // 进关后的第一波
        dg.started = true;
        dg.wave = 0;
        dg.waveGap = 0.5;
        dangerSpawnWave();
      } else if(dg.wave < room.waves.length - 1){
        dg.wave++;
        dg.waveGap = 0.5;
        dangerSpawnWave();
      } else if(dg.room < DANGER.rooms.length - 1){
        dangerLoadRoom(dg.room + 1);
      } else {
        dangerFinish();
        return;
      }
    }
  }
  dangerSyncHud();
}

function dangerFinish(){
  const dg = G && G.danger;
  if(!dg || !dg.active) return;
  dg.active = false;
  dg.slow = false;
  document.body.classList.remove('danger-on', 'danger-slow');
  const dd = document.getElementById('dangerDead');
  if(dd) dd.classList.remove('on');
  dangerSlowHeld = false;
  G.dangerDone = true;
  G.dangerStats = {
    deaths: dg.deaths || 0,
    time: Math.max(0, (G.time || 0) - (dg.startT || 0)),
    slowUsed: dg.slowUsed || 0,
    rooms: DANGER.rooms.length
  };
  G.won = true;
  dangerSyncHud();
  gameNotice('危险堂口 · 通关', '#ffd36a', 2600);
  showResult(true);
}

/* ---------------- HUD ---------------- */
function fmtDangerTime(sec){
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60), r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}
function dangerSyncHud(){
  const dg = G && G.danger;
  const box = document.getElementById('dangerHud');
  if(!box) return;
  const on = !!(dg && dg.active);
  box.classList.toggle('hidden', !on);
  document.body.classList.toggle('danger-on', on);
  if(!on) return;
  const room = DANGER.rooms[dg.room] || DANGER.rooms[0];
  const set = function(id, txt){ const el = document.getElementById(id); if(el && el.textContent !== txt) el.textContent = txt; };
  set('dgRoom', '第 ' + (dg.room + 1) + ' / ' + DANGER.rooms.length + ' 关 · ' + room.name + ' · 第 ' + (dg.wave + 1) + '/' + room.waves.length + ' 波');
  set('dgDeaths', String(dg.deaths || 0));
  set('dgTime', fmtDangerTime((G.time || 0) - (dg.startT || 0)));
  set('dgKills', String(Math.max(0, (G.kills || 0) - (dg.killsStart || 0))));
  const e = document.getElementById('dgEnergy');
  if(e){
    e.style.width = Math.round(clamp(dg.energy, 0, 1) * 100) + '%';
    e.classList.toggle('low', dg.energy < 0.22);
  }
  box.classList.toggle('slowing', !!dg.slow);
}
