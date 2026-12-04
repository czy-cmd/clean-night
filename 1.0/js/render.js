/* =========================================================
   渲染：码头场景、角色、敌人、特效、横幅、摇杆
   ========================================================= */
"use strict";

function render(){
  const sh = (G && G.shakeT > 0) ? G.shakeMag : 0;
  ctx.save();
  if(sh) ctx.translate(rand(-sh, sh), rand(-sh, sh));

  drawWorld();

  if(G && state === 'game'){
    drawSpikes();
    if(G.chest) drawChest(G.chest, false);
    if(G.tutChest) drawChest(G.tutChest, true);
    drawPickups();
    drawBullets();
    drawAllies();
    if(G.dummy) drawDummy();
    drawEnemies();
    drawPlayer();
    drawFx();
    if(G.tut && G.tut.step === 0) drawTutRing();
    drawBanner();
  }

  ctx.restore();
}

function drawWorld(){
  ctx.fillStyle = '#070a0e';
  ctx.fillRect(0, 0, W, H);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1017');
  g.addColorStop(0.5, '#0b1219');
  g.addColorStop(1, '#060a0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 远处灯影
  for(let i=0;i<3;i++){
    const x = 200 + i*440, y = 70;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, 190);
    rg.addColorStop(0, 'rgba(201,150,50,.10)');
    rg.addColorStop(1, 'rgba(201,150,50,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, 190, 0, TAU); ctx.fill();
  }

  // 甲板
  ctx.fillStyle = '#151a20';
  ctx.fillRect(AR.x, AR.y, AR.w, AR.h);

  ctx.strokeStyle = '#20272f';
  ctx.lineWidth = 1;
  for(let y = AR.y + 22; y < AR.b; y += 34){
    ctx.beginPath(); ctx.moveTo(AR.x, y); ctx.lineTo(AR.r, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  for(let x = AR.x + 60; x < AR.r; x += 120){
    ctx.beginPath(); ctx.moveTo(x, AR.y); ctx.lineTo(x, AR.b); ctx.stroke();
  }

  ctx.strokeStyle = '#2b333d';
  ctx.lineWidth = 2;
  ctx.strokeRect(AR.x, AR.y, AR.w, AR.h);

  // 系缆桩
  for(let x = AR.x + 20; x < AR.r; x += 150){
    ctx.fillStyle = '#1d242c';
    ctx.fillRect(x-5, AR.y-7, 10, 7);
    ctx.fillRect(x-5, AR.b, 10, 7);
  }

  // 角落灯笼
  const lamps = [[AR.x+34,AR.y+34],[AR.r-34,AR.y+34],[AR.x+34,AR.b-34],[AR.r-34,AR.b-34]];
  for(const l of lamps){
    const rg = ctx.createRadialGradient(l[0], l[1], 0, l[0], l[1], 110);
    rg.addColorStop(0, 'rgba(224,150,70,.20)');
    rg.addColorStop(1, 'rgba(224,150,70,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(l[0], l[1], 110, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9a04a';
    ctx.beginPath(); ctx.arc(l[0], l[1], 4, 0, TAU); ctx.fill();
  }

  // 暗角
  const vg = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)*0.35, W/2, H/2, Math.max(W,H)*0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawPlayer(){
  const x = G.x, y = G.y;

  if(G.iframe > 0){
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, G.r+9, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y+15, 13, 5, 0, 0, TAU); ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(G.aim.y, G.aim.x));
  ctx.fillStyle = '#dfe9e4';
  ctx.fillRect(-10, -9, 20, 18);
  ctx.fillStyle = '#6fd8b8';
  ctx.fillRect(4, -4, 10, 8);
  ctx.restore();
}

function drawEnemies(){
  for(const e of G.enemies){
    if(e.dead) continue;
    if(e.type === 'boss'){ drawBoss(e); continue; }

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = (e.flash > 0) ? '#fff' : e.color;
    if(e.type === 'melee'){
      ctx.fillRect(-e.r, -e.r*0.9, e.r*2, e.r*1.8);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(-e.r, 0, e.r*2, 3);
    } else if(e.type === 'gunner'){
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(e.r-2, -2, 10, 4);
    } else {
      ctx.beginPath();
      ctx.moveTo(-e.r, -e.r*0.7);
      ctx.lineTo(e.r, 0);
      ctx.lineTo(-e.r, e.r*0.7);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    if(e.hp < e.maxHp){
      const w = e.r*2.2;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(e.x-w/2, e.y-e.r-10, w, 3);
      ctx.fillStyle = '#d0533f';
      ctx.fillRect(e.x-w/2, e.y-e.r-10, w*clamp(e.hp/e.maxHp,0,1), 3);
    }

    if(e.type === 'dog' && e.state === 'wind'){
      ctx.strokeStyle = 'rgba(255,120,90,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r+6, 0, TAU); ctx.stroke();
    }
  }
}

function drawBoss(b){
  ctx.save();
  ctx.translate(b.x, b.y);
  const rg = ctx.createRadialGradient(0,0,0,0,0,110);
  rg.addColorStop(0, 'rgba(180,50,40,.25)');
  rg.addColorStop(1, 'rgba(180,50,40,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(0, 0, 110, 0, TAU); ctx.fill();

  ctx.fillStyle = (b.flash > 0) ? '#fff' : '#8d3730';
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#d0755f';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, b.r-6, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#f0d6c8';
  ctx.fillRect(-12, -6, 8, 6);
  ctx.fillRect(4, -6, 8, 6);

  if((b.mode === 'ring' || b.mode === 'wind') && b.telegraph > 0){
    ctx.strokeStyle = 'rgba(255,140,90,' + (0.45 + 0.45*Math.sin(performance.now()/60)) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, b.r+16, 0, TAU); ctx.stroke();
  }
  ctx.restore();

  const w = 420, x = (W-w)/2, y = 18;
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x, y, w, 8);
  ctx.fillStyle = '#a83a30';
  ctx.fillRect(x, y, w*clamp(b.hp/b.maxHp,0,1), 8);
  ctx.strokeStyle = '#463029';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 8);
}

function drawAllies(){
  for(const a of G.allies){
    ctx.fillStyle = (a.flash > 0) ? '#fff' : '#4fbf9a';
    ctx.fillRect(a.x-7, a.y-7, 14, 14);
    ctx.fillStyle = 'rgba(111,216,184,.35)';
    ctx.fillRect(a.x-7, a.y+8, 14, 2);
  }
}

function drawDummy(){
  const d = G.dummy;
  ctx.fillStyle = (d.flash > 0) ? '#fff' : '#6d5a42';
  ctx.fillRect(d.x-14, d.y-26, 28, 52);
  ctx.strokeStyle = '#8d7857';
  ctx.lineWidth = 2;
  ctx.strokeRect(d.x-14, d.y-26, 28, 52);
  ctx.fillStyle = '#3a3126';
  ctx.fillRect(d.x-22, d.y-8, 44, 4);
}

function drawChest(c, isTut){
  const t = performance.now()/500;
  const gl = 0.5 + 0.5*Math.sin(t);

  const rg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 80);
  rg.addColorStop(0, 'rgba(232,200,90,' + (0.16 + 0.12*gl) + ')');
  rg.addColorStop(1, 'rgba(232,200,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(c.x, c.y, 80, 0, TAU); ctx.fill();

  ctx.fillStyle = '#4a3a1c';
  ctx.fillRect(c.x-20, c.y-14, 40, 28);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(c.x-20, c.y-14, 40, 6);
  ctx.fillRect(c.x-4, c.y-2, 8, 8);

  if(G && !paused && dist(G, c) < 80){
    ctx.fillStyle = 'rgba(232,200,90,.95)';
    ctx.font = '13px system-ui, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((pmode === 'mobile') ? '点「开箱」' : '按 F 开箱', c.x, c.y - 34);
    ctx.textAlign = 'left';
  }
}

function drawTutRing(){
  const t = performance.now()/400;
  const r = 46 + Math.sin(t)*5;
  ctx.strokeStyle = 'rgba(232,200,90,.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(G.tut.target.x, G.tut.target.y, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,200,90,.22)';
  ctx.beginPath(); ctx.arc(G.tut.target.x, G.tut.target.y, r+10, 0, TAU); ctx.stroke();
}

function drawPickups(){
  for(const p of G.pickups){
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,90,.3)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, TAU); ctx.stroke();
  }
}

function drawBullets(){
  for(const b of G.bullets){
    ctx.fillStyle = b.crit ? '#ffe9a3' : '#ffe0c0';
    ctx.fillRect(b.x-b.r, b.y-b.r, b.r*2, b.r*2);
  }
  for(const b of G.ebullets){
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
  }
}

function drawSpikes(){
  for(const s of G.spikes){
    ctx.fillStyle = 'rgba(201,162,39,' + (clamp(s.life/3.5, 0, 1)*0.5) + ')';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
}

function drawFx(){
  for(const p of G.parts){
    ctx.globalAlpha = clamp(p.life/p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x-p.size/2, p.y-p.size/2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  if(G.slash){
    const s = G.slash, k = clamp(s.life/s.max, 0, 1);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.ang);
    ctx.globalAlpha = k*0.85;
    const grd = ctx.createRadialGradient(0, 0, 10, 0, 0, s.range);
    grd.addColorStop(0, 'rgba(255,255,255,.85)');
    grd.addColorStop(1, 'rgba(160,230,210,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, s.range, -s.arc/2, s.arc/2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  ctx.textAlign = 'center';
  for(const t of G.texts){
    ctx.globalAlpha = clamp(t.life/t.max, 0, 1);
    ctx.fillStyle = t.color;
    ctx.font = '600 ' + t.size + 'px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawBanner(){
  if(!G || G.bannerT <= 0) return;
  const total = 2.4;
  const a = clamp(Math.min(G.bannerT, total - G.bannerT) * 2.4, 0, 1) * 0.95;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(0, H/2 - 46, W, 78);
  ctx.fillStyle = '#e8e2d4';
  ctx.font = '600 24px system-ui, "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(G.banner, W/2, H/2);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawJoystick(){
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#7f8b99';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(joy.bx, joy.by, 70, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(120,140,160,.35)';
  ctx.beginPath(); ctx.arc(joy.x, joy.y, 28, 0, TAU); ctx.fill();
  ctx.restore();
}
