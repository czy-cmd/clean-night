/* =========================================================
   渲染：横版侧面 · 水墨纸灯夜码头
   —— 墨青天 / 昏黄油纸灯 / 湿木栈桥 / 笔锋剪影
   ========================================================= */
"use strict";

/* 像素块基准（仅用于小物件，角色改用笔锋路径） */
const PX = 2;
const q = function(v){ return Math.round(v / PX) * PX; };

/* 墨色表 */
const INK = {
  sky0:'#04090a', sky1:'#081112', sky2:'#0d1c1e', sky3:'#142629',
  far1:'#101d1e', far2:'#122022', far3:'#081213',
  deck0:'#0b1113', deck1:'#111a1c', deck2:'#162124',
  lamp:'#e8b46a', lamp2:'#f7dcae', lampDeep:'#c07a3a',
  pale:'#e9e2cf', jade:'#6fa79b', verm:'#c04a3a', verm2:'#e06a52'
};

function pr(x, y, w, h, color){
  ctx.fillStyle = color;
  ctx.fillRect(q(x), q(y), Math.max(PX, q(w)), Math.max(PX, q(h)));
}

function h32(n){
  n = (n ^ 61) ^ (n >>> 16);
  n = n + (n << 3);
  n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}

/* 视野内的纸灯（世界坐标），用于照亮甲板与水面反光 */
function lanternList(cam){
  const out = [];
  const step = 340;
  const start = Math.floor((cam - 200) / step);
  const end = Math.ceil((cam + W + 200) / step);
  for(let i=start;i<=end;i++){
    const r1 = h32(i*977+13), r2 = h32(i*313+7);
    const n = 2 + (r2 > 0.55 ? 1 : 0);
    for(let k=0;k<n;k++){
      const x = i*step + 60 + k*96 + r1*40;
      const y = 292 + h32(i*57+k*29)*96;
      out.push({ x:x, y:y, s: (h32(i*71+k*11) > 0.7) ? 1.15 : 0.92, seed: i*9+k });
    }
  }
  return out;
}

const _lampCache = new Map();
function lampsFor(cam){
  const key = Math.floor(cam/340);
  if(!_lampCache.has(key)) _lampCache.set(key, lanternList(cam));
  return _lampCache.get(key);
}

function render(){
  // 暂停/面板冻结时，模拟不再推进 → 震屏与白闪会永远停在最后一帧，必须在这里清零
  if(G && paused){
    G.shakeT = 0; G.shakeMag = 0;
    G.flash = 0; G.hitstop = 0;
    if(G.squash) G.squash = 1;
  }
  const sh = (G && G.shakeT > 0) ? G.shakeMag : 0;
  const t = performance.now() / 1000;
  const cam = G ? G.cam.x : 0;

  ctx.save();
  if(sh) ctx.translate(rand(-sh, sh), rand(-sh, sh));

  drawSky(t);
  drawFarBank(cam, t);
  drawMidDock(cam, t);

  drawDeck(cam, t);
  drawPlatforms(cam, t);

  if(G && (state === 'game' || state === 'result')){
    drawSpikes(cam);
    for(let ci = 0; ci < G.chests.length; ci++) drawChest(G.chests[ci], cam, false, t);
    if(G.tutChest) drawChest(G.tutChest, cam, true, t);
    if(G.tut && G.tut.step === 0) drawTutRing(G.tut.target, cam, t);
    drawPickups(cam);
    drawAllies(cam, t);
    if(G.dummy) drawDummy(cam, t);
    drawEnemies(cam, t);
    drawBullets(cam, t);
    drawPlayer(cam, t);
    drawFx(cam, t);
    drawBanner();
  }

  ctx.restore();

  drawPost(t);
}

/* ---------------- 天 ---------------- */
function drawSky(t){
  const g = ctx.createLinearGradient(0, 0, 0, GROUND + 40);
  g.addColorStop(0, INK.sky0);
  g.addColorStop(0.45, INK.sky1);
  g.addColorStop(0.82, INK.sky2);
  g.addColorStop(1, INK.sky3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 疏星
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(214,226,214,.55)';
  for(let i=0;i<26;i++){
    const x = h32(i*311)*W, y = h32(i*97)*300;
    const tw = 0.4 + 0.6*Math.abs(Math.sin(t*0.7 + i));
    ctx.globalAlpha = 0.12 + tw*0.22;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.restore();

  // 昏月（薄云后）
  const mx = W*0.70, my = 112, mr = 30;
  ctx.save();
  const mg = ctx.createRadialGradient(mx, my, mr*0.4, mx, my, mr*6);
  mg.addColorStop(0, 'rgba(240,228,192,.20)');
  mg.addColorStop(0.28, 'rgba(226,208,168,.09)');
  mg.addColorStop(1, 'rgba(200,190,150,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(mx, my, mr*6, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(238,228,198,.20)';
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(238,230,205,.16)';
  ctx.beginPath(); ctx.arc(mx - mr*0.22, my - mr*0.16, mr*0.92, 0, TAU); ctx.fill();

  // 横过的云带（遮月）
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#0b191b';
  for(let i=0;i<3;i++){
    const y = 96 + i*26;
    const w = 300 + i*120;
    const x = ((t*(5+i*2) + i*470) % (W+520)) - 240;
    ctx.beginPath();
    ctx.ellipse(x, y, w/2, 11 + i*3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // 江雾（水平漂）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(let i=0;i<4;i++){
    const y = 250 + i*70;
    const w = 520 + i*180;
    const x = ((t*(9 + i*4) * 10 + i*640) % (W+800)) - 400;
    const fg = ctx.createLinearGradient(x - w/2, 0, x + w/2, 0);
    fg.addColorStop(0, 'rgba(150,186,176,0)');
    fg.addColorStop(0.5, 'rgba(150,186,176,.05)');
    fg.addColorStop(1, 'rgba(150,186,176,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(x - w/2, y, w, 26 + i*8);
  }
  ctx.restore();
}

/* ---------------- 对岸：屋檐 / 桅杆 / 渔火 ---------------- */
function drawFarBank(cam, t){
  const base = GROUND - 60;

  /* 最远：低矮屋檐 */
  {
    const par = cam*0.07, off = par, step = 190;
    const start = Math.floor(off/step) - 1, cnt = Math.ceil(W/step) + 3;
    ctx.fillStyle = INK.far1;
    for(let i=0;i<cnt;i++){
      const idx = start + i;
      const x = idx*step - off;
      const r1 = h32(idx*733+5), r2 = h32(idx*197+31);
      const w = step*(0.66 + r1*0.3);
      const h = 62 + r2*58;
      const top = base - h;
      // 墙
      ctx.fillStyle = INK.far1;
      ctx.fillRect(x, top, w, h + 20);
      ctx.fillStyle = 'rgba(150,176,158,.06)';
      ctx.fillRect(x, top, w, 3);
      // 瓦顶（两端翘）
      ctx.beginPath();
      ctx.moveTo(x - 10, top + 4);
      ctx.quadraticCurveTo(x + w*0.12, top - 14, x + w*0.5, top - 20);
      ctx.quadraticCurveTo(x + w*0.88, top - 14, x + w + 10, top + 4);
      ctx.quadraticCurveTo(x + w*0.86, top + 8, x + w*0.5, top + 9);
      ctx.quadraticCurveTo(x + w*0.14, top + 8, x - 10, top + 4);
      ctx.closePath();
      ctx.fill();
      // 檐角挑起
      ctx.strokeStyle = INK.far1;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 10, top + 4);
      ctx.quadraticCurveTo(x - 18, top - 2, x - 14, top - 9);
      ctx.moveTo(x + w + 10, top + 4);
      ctx.quadraticCurveTo(x + w + 18, top - 2, x + w + 14, top - 9);
      ctx.stroke();
      // 渔火
      if(r2 > 0.42){
        const fy = base + 16 + r1*24;
        const fx = x + w*(0.3 + h32(idx*89)*0.5);
        const a = 0.22 + 0.14*Math.sin(t*1.4 + idx);
        const fg2 = ctx.createRadialGradient(fx, fy, 0, fx, fy, 22);
        fg2.addColorStop(0, 'rgba(240,188,110,' + a + ')');
        fg2.addColorStop(1, 'rgba(240,180,100,0)');
        ctx.fillStyle = fg2;
        ctx.beginPath(); ctx.arc(fx, fy, 22, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(250,210,150,.35)';
        ctx.fillRect(fx - 1, fy - 1, 2, 2);
      }
    }
  }

  /* 中远：桅杆林 + 吊脚楼 */
  {
    const par = cam*0.14, off = par, step = 132;
    const start = Math.floor(off/step) - 1, cnt = Math.ceil(W/step) + 3;
    for(let i=0;i<cnt;i++){
      const idx = start + i;
      const x = idx*step - off;
      const r1 = h32(idx*457+71), r2 = h32(idx*661+17), r3 = h32(idx*281+99);
      ctx.strokeStyle = INK.far2;
      ctx.fillStyle = INK.far2;

      if(r1 > 0.42){
        // 桅杆
        const mh = 130 + r2*180, top = base + 6 - mh;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x, base + 10); ctx.lineTo(x, top); ctx.stroke();
        ctx.strokeStyle = 'rgba(140,170,160,.10)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 1, base + 10); ctx.lineTo(x + 1, top); ctx.stroke();
        ctx.strokeStyle = INK.far2;
        ctx.lineWidth = 1.2;
        // 横杆
        const y1 = top + mh*0.22, y2 = top + mh*0.46;
        ctx.beginPath();
        ctx.moveTo(x - 30 - r3*22, y1); ctx.lineTo(x + 30 + r3*22, y1);
        ctx.moveTo(x - 24 - r3*14, y2); ctx.lineTo(x + 24 + r3*14, y2);
        ctx.stroke();
        // 索
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - 30 - r3*22, y1); ctx.lineTo(x, top - 6);
        ctx.moveTo(x + 30 + r3*22, y1); ctx.lineTo(x, top - 6);
        ctx.stroke();
        // 小旗
        if(r3 > 0.62){
          ctx.fillStyle = 'rgba(150,58,44,.5)';
          ctx.beginPath();
          ctx.moveTo(x + 1, top + 6);
          ctx.lineTo(x + 16, top + 11);
          ctx.lineTo(x + 1, top + 18);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = INK.far2;
        }
      } else {
        // 吊脚楼
        const bw = 74 + r2*46, bh = 54 + r3*40;
        const top = base - 30 - bh;
        ctx.fillRect(x, top, bw, bh);
        // 柱
        ctx.fillRect(x + 8, top + bh, 3, 30);
        ctx.fillRect(x + bw - 11, top + bh, 3, 30);
        // 瓦顶
        ctx.beginPath();
        ctx.moveTo(x - 12, top + 2);
        ctx.quadraticCurveTo(x + bw*0.5, top - 18, x + bw + 12, top + 2);
        ctx.lineTo(x + bw - 2, top + 7);
        ctx.lineTo(x + 2, top + 7);
        ctx.closePath(); ctx.fill();
      }
    }
  }

}

/* ---------------- 中景：码头设施（渔网 / 布幡 / 缆盘） ---------------- */
function drawMidDock(cam, t){
  const par = cam*0.55;

  // 吊灯绳 + 纸灯（世界坐标，与地面倒影对齐）
  const lamps = lampsFor(cam);
  ctx.save();
  ctx.strokeStyle = 'rgba(120,116,96,.22)';
  ctx.lineWidth = 1.2;
  for(let i=0;i<lamps.length;i+=3){
    const a = lamps[i], b = lamps[Math.min(i+2, lamps.length-1)];
    const ax = a.x - cam, bx = b.x - cam;
    if(bx < -120 || ax > W + 120) continue;
    ctx.beginPath();
    ctx.moveTo(ax, a.y - 34);
    ctx.quadraticCurveTo((ax+bx)/2, a.y - 18, bx, b.y - 34);
    ctx.stroke();
  }
  ctx.restore();
  for(const L of lamps){
    const sx = L.x - cam;
    if(sx < -140 || sx > W + 140) continue;
    paperLantern(sx, L.y, L.s, t + L.seed);
  }

  /* 布幡 */
  const flags = [{ wx: 470, ch:'清' }, { wx: 1580, ch:'夜' }, { wx: 2680, ch:'堂' }];
  for(let i=0;i<flags.length;i++){
    const f = flags[i];
    const x = f.wx - par;
    if(x < -160 || x > W + 160) continue;
    const topY = 118;
    // 旗杆
    ctx.fillStyle = '#08100f';
    ctx.fillRect(x, topY, 5, GROUND - 10 - topY);
    ctx.fillRect(x - 16, topY, 22, 5);
    // 布
    const sway = Math.sin(t*0.8 + i)*2.6;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#241b18';
    ctx.beginPath();
    ctx.moveTo(x + 6, topY + 8);
    ctx.lineTo(x + 52 + sway, topY + 8);
    ctx.lineTo(x + 48 + sway*1.4, topY + 118);
    ctx.quadraticCurveTo(x + 28, topY + 128, x + 6, topY + 118);
    ctx.closePath(); ctx.fill();
    // 褪色的字
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(196,86,66,.55)';
    ctx.font = '600 30px "Songti SC","STSong","SimSun",serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.ch, x + 28, topY + 62);
    ctx.textAlign = 'left';
    ctx.restore();
    // 杆顶小灯
    if(i === 0 || i === 2){
      paperLantern(x + 4, topY - 2, 0.5, t + i);
    }
  }

  /* 渔网 */
  const nets = [{ wx: 980, s:1 }, { wx: 2200, s:1 }];
  for(const n of nets){
    const x = n.wx - par;
    if(x < -220 || x > W + 220) continue;
    const y = 330, w = 150, h = 150;
    ctx.strokeStyle = 'rgba(126,146,134,.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 18); ctx.quadraticCurveTo(x + w/2, y + 4, x + w - 8, y - 18);
    ctx.stroke();
    // 网体（上窄下宽，略鼓）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 16);
    ctx.quadraticCurveTo(x + w/2, y + 6, x + w - 8, y - 16);
    ctx.lineTo(x + w + 6, y + h);
    ctx.quadraticCurveTo(x + w/2, y + h + 16, x - 6, y + h);
    ctx.closePath();
    ctx.clip();
    for(let gx = x - 10; gx < x + w + 20; gx += 16){
      ctx.beginPath(); ctx.moveTo(gx, y - 30); ctx.lineTo(gx + 26, y + h + 20); ctx.stroke();
    }
    for(let gy = y - 10; gy < y + h + 20; gy += 16){
      ctx.beginPath(); ctx.moveTo(x - 20, gy); ctx.lineTo(x + w + 20, gy + 6); ctx.stroke();
    }
    ctx.restore();
    // 网坠
    ctx.fillStyle = 'rgba(140,150,138,.20)';
    for(let k=0;k<6;k++) ctx.fillRect(x + 8 + k*(w-10)/5, y + h + 2, 3, 6);
  }

  /* 缆盘 / 木桶剪影 */
  const barrels = [620, 1340, 2450, 3120];
  for(const bx of barrels){
    const x = bx - par;
    if(x < -60 || x > W + 60) continue;
    ctx.fillStyle = '#08100f';
    ctx.fillRect(x - 13, GROUND - 34, 26, 34);
    ctx.fillStyle = 'rgba(120,130,118,.13)';
    ctx.fillRect(x - 13, GROUND - 30, 26, 2);
    ctx.fillRect(x - 13, GROUND - 18, 26, 2);
  }
}

/* 纸灯（屏幕坐标） */
function paperLantern(x, y, s, t){
  s = s || 1;
  const sway = Math.sin(t*0.9 + x*0.013) * 2.4;
  const lx = x + sway, ly = y + Math.abs(sway)*0.3;

  // 光晕
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = 118 * s;
  const g = ctx.createRadialGradient(lx, ly + 6, 0, lx, ly + 6, R);
  g.addColorStop(0, 'rgba(247,206,142,' + (0.22*s) + ')');
  g.addColorStop(0.34, 'rgba(232,168,92,' + (0.10*s) + ')');
  g.addColorStop(1, 'rgba(226,150,70,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(lx, ly + 6, R, 0, TAU); ctx.fill();
  ctx.restore();

  // 吊绳
  ctx.strokeStyle = 'rgba(40,42,36,.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 26*s); ctx.lineTo(lx, ly - 12*s);
  ctx.stroke();

  // 灯体
  const rx = 7.5*s, ry = 9.5*s;
  const bg = ctx.createLinearGradient(lx - rx, ly, lx + rx, ly);
  bg.addColorStop(0, 'rgba(150,86,44,.9)');
  bg.addColorStop(0.45, 'rgba(240,182,112,.98)');
  bg.addColorStop(1, 'rgba(168,96,48,.9)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(lx, ly, rx, ry, 0, 0, TAU); ctx.fill();
  // 内芯
  ctx.fillStyle = 'rgba(255,232,190,.85)';
  ctx.beginPath(); ctx.ellipse(lx, ly + 1*s, rx*0.36, ry*0.5, 0, 0, TAU); ctx.fill();
  // 竹骨
  ctx.strokeStyle = 'rgba(92,52,26,.42)';
  ctx.lineWidth = 0.8;
  for(let i=-1;i<=1;i++){
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx*Math.abs(i)*0.5 + 1.2, ry, 0, 0, TAU);
    ctx.stroke();
  }
  // 上下箍
  ctx.fillStyle = '#241a12';
  ctx.fillRect(lx - 3.4*s, ly - ry - 2*s, 6.8*s, 2.4*s);
  ctx.fillRect(lx - 3.4*s, ly + ry - 0.4*s, 6.8*s, 2.4*s);
  // 流苏
  ctx.strokeStyle = 'rgba(160,58,44,.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx, ly + ry + 2*s); ctx.lineTo(lx + 1, ly + ry + 8*s);
  ctx.stroke();
}

/* ---------------- 甲板 ---------------- */
function drawDeck(cam, t){
  // 木板面
  const g = ctx.createLinearGradient(0, GROUND, 0, H);
  g.addColorStop(0, INK.deck1);
  g.addColorStop(0.4, INK.deck0);
  g.addColorStop(1, '#050a0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, GROUND, W, H - GROUND);

  // 板缝（横向）
  ctx.strokeStyle = 'rgba(84,102,92,.13)';
  ctx.lineWidth = 1;
  for(let y = GROUND + 15; y < H; y += 24){
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // 板头（纵向，透视斜）
  const off = cam % 132;
  ctx.strokeStyle = 'rgba(66,84,76,.16)';
  for(let x = -off; x < W; x += 132){
    ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 14, H); ctx.stroke();
  }
  // 木纹
  ctx.strokeStyle = 'rgba(140,150,132,.05)';
  for(let i=0;i<40;i++){
    const x = ((h32(i*59)*W) + cam*0.3) % W;
    const y = GROUND + 8 + h32(i*31)*80;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + h32(i*17)*40, y); ctx.stroke();
  }

  // 纸灯在湿木板上的倒影
  const lamps = lampsFor(cam);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(const L of lamps){
    const sx = L.x - cam;
    if(sx < -140 || sx > W + 140) continue;
    const alpha = 0.10 * L.s;
    const rg = ctx.createLinearGradient(0, GROUND, 0, GROUND + 120);
    rg.addColorStop(0, 'rgba(247,206,142,' + alpha + ')');
    rg.addColorStop(0.5, 'rgba(226,160,88,' + (alpha*0.45) + ')');
    rg.addColorStop(1, 'rgba(200,130,60,0)');
    ctx.fillStyle = rg;
    const wob = Math.sin(t*1.3 + L.seed)*4;
    ctx.fillRect(sx - 22 + wob, GROUND + 2, 44, 118);
    // 亮斑
    ctx.fillStyle = 'rgba(255,222,170,.10)';
    ctx.fillRect(sx - 9 + wob, GROUND + 6, 18, 26);
  }
  ctx.restore();

  // 甲板边缘：断续的灯照，不是一条霓虹
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(const L of lamps){
    const sx = L.x - cam;
    if(sx < -180 || sx > W + 180) continue;
    const near = 1 - Math.min(1, Math.abs(sx - W*0.5) / (W*0.9));
    const rg2 = ctx.createLinearGradient(0, GROUND - 8, 0, GROUND + 18);
    rg2.addColorStop(0, 'rgba(232,180,106,0)');
    rg2.addColorStop(0.5, 'rgba(240,196,132,' + (0.10 + 0.08*near) + ')');
    rg2.addColorStop(1, 'rgba(200,140,70,0)');
    ctx.fillStyle = rg2;
    ctx.fillRect(sx - 120, GROUND - 8, 240, 26);
  }
  ctx.restore();
  // 湿木高光（断续）
  ctx.fillStyle = 'rgba(240,214,170,.34)';
  for(let x = 0; x < W; x += 74){
    const w = 26 + h32(x + Math.floor(cam/74))*40;
    ctx.fillRect(x, GROUND - 1, w, 1);
  }
  ctx.fillStyle = 'rgba(180,150,110,.18)';
  ctx.fillRect(0, GROUND + 1, W, 1);

  // 甲板下的暗水
  const wg = ctx.createLinearGradient(0, GROUND + 30, 0, H);
  wg.addColorStop(0, 'rgba(4,9,10,0)');
  wg.addColorStop(1, 'rgba(2,5,6,.92)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, GROUND + 30, W, H - GROUND - 30);
}

/* 无吊台：drawPlatforms 保留空实现 */
function drawPlatforms(){}

/* ---------------- 笔锋人物 ---------------- */
function taper(x1, y1, x2, y2, w1, w2, color){
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = w1;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  if(w1 !== w2){
    ctx.lineWidth = w2;
    const mx = (x1+x2)/2, my = (y1+y2)/2;
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(x2, y2); ctx.stroke();
  }
}

/* 通用侧视剪影：斗笠 / 长衫 / 短打 由 pal 决定 */
function drawFighter(sx, sy, dir, hgt, fstate, pal, t, opt){
  opt = opt || {};
  const h = hgt;
  const headR = h * 0.098;
  const headY = sy - h + headR + 2;
  const shoulderY = headY + headR * 1.7;
  const hipY = sy - h * 0.44;

  let legA = 0, bob = 0, armA = 0;
  if(fstate === 'run'){
    const ph = t*14;
    legA = Math.sin(ph) * h*0.15;
    bob = -Math.abs(Math.cos(ph)) * h*0.026;
    armA = Math.sin(ph) * 3;
  } else if(fstate === 'jump'){
    legA = h*0.10; bob = -2;
  } else if(fstate === 'fall'){
    legA = -h*0.08;
  } else if(fstate === 'dash'){
    legA = h*0.16; bob = 1;
  } else {
    bob = Math.sin(t*2.2) * 1.2;
  }
  bob = Math.round(bob*2)/2;

  // 后腿（先画）
  taper(sx - dir*2, hipY, sx - dir*2 - legA, sy - h*0.04, 4.6, 3.4, pal.legBack);

  // 围巾 / 衣摆
  if(opt.scarf){
    const back = -dir;
    for(let i=0;i<3;i++){
      const ph = Math.sin(t*8 + i*1.3) * 3.6;
      const ex = sx + back*(9 + i*8 + (i>1?2:0));
      const ey = shoulderY + 6 + i*5 + ph + (i>1 ? 2 : 0);
      taper(sx + back*4, shoulderY + 4 + i*1.2, ex, ey, 5.2 - i*0.9, 2.2, i === 0 ? pal.scarf : pal.scarf2);
    }
  }

  // 长衫 / 短打 躯干
  ctx.save();
  ctx.beginPath();
  const shW = (pal.broad ? 10.5 : 8) + (h/54 - 1)*2;
  const hemW = pal.robe ? 13.5 : 10;
  const hemY = pal.robe ? sy - h*0.16 : hipY + 2;
  ctx.moveTo(sx - shW, shoulderY + bob);
  ctx.quadraticCurveTo(sx - shW - 1.4, (shoulderY + hemY)/2, sx - hemW, hemY + bob*0.4);
  ctx.quadraticCurveTo(sx - hemW*0.4, hemY + 4 + bob*0.4, sx, hemY + 2 + bob*0.4);
  ctx.quadraticCurveTo(sx + hemW*0.4, hemY + 4 + bob*0.4, sx + hemW, hemY + bob*0.4);
  ctx.quadraticCurveTo(sx + shW + 1.4, (shoulderY + hemY)/2, sx + shW, shoulderY + bob);
  ctx.quadraticCurveTo(sx, shoulderY - 3 + bob, sx - shW, shoulderY + bob);
  ctx.closePath();
  ctx.fillStyle = pal.body;
  ctx.fill();

  // 面向侧的灯照边缘
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = pal.rim || INK.lamp;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(sx + dir*shW, shoulderY + bob);
  ctx.quadraticCurveTo(sx + dir*(shW + 1.4), (shoulderY + hemY)/2, sx + dir*hemW, hemY + bob*0.4);
  ctx.stroke();
  // 背侧的冷边
  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = pal.rim2 || INK.jade;
  ctx.beginPath();
  ctx.moveTo(sx - dir*shW, shoulderY + bob);
  ctx.quadraticCurveTo(sx - dir*(shW + 1.4), (shoulderY + hemY)/2, sx - dir*hemW, hemY + bob*0.4);
  ctx.stroke();
  ctx.restore();

  // 腰带
  if(!pal.robe){
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx - shW*0.85, hipY - 1 + bob);
    ctx.lineTo(sx + shW*0.85, hipY - 1 + bob);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 前腿（后画，压在上面）
  taper(sx + dir*2, hipY, sx + dir*2 + legA, sy - h*0.04, 4.8, 3.4, pal.legFront);
  // 鞋
  ctx.fillStyle = pal.boot;
  ctx.beginPath();
  ctx.ellipse(sx + dir*2 + legA + dir*1.6, sy - 2, 4.4, 2.6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx - dir*2 - legA, sy - 2, 4.2, 2.4, 0, 0, TAU);
  ctx.fill();

  // 头
  ctx.fillStyle = pal.body;
  ctx.beginPath(); ctx.arc(sx + dir*1.2, headY + bob, headR, 0, TAU); ctx.fill();
  // 面向侧脸的光
  ctx.fillStyle = pal.lit || pal.bodyLit;
  ctx.beginPath();
  ctx.arc(sx + dir*1.2 + dir*headR*0.34, headY + bob, headR*0.62, 0, TAU);
  ctx.fill();

  // 斗笠
  if(pal.hat){
    ctx.fillStyle = '#211d17';
    ctx.beginPath();
    ctx.moveTo(sx - headR*3.1, headY + bob - 1);
    ctx.quadraticCurveTo(sx + dir*0.5, headY + bob - headR*3.6, sx + headR*3.1, headY + bob - 1);
    ctx.quadraticCurveTo(sx, headY + bob + 2.4, sx - headR*3.1, headY + bob - 1);
    ctx.closePath(); ctx.fill();
    // 笠沿暖光
    ctx.strokeStyle = 'rgba(232,180,106,.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(sx + dir*headR*3.0, headY + bob - 1);
    ctx.quadraticCurveTo(sx + dir*headR*1.2, headY + bob + 1.6, sx, headY + bob + 2.4);
    ctx.stroke();
    // 笠尖
    ctx.fillStyle = '#2c2620';
    ctx.beginPath(); ctx.arc(sx + dir*0.5, headY + bob - headR*1.5, 1.6, 0, TAU); ctx.fill();
  } else if(pal.bun){
    // 发髻
    ctx.fillStyle = '#15100e';
    ctx.beginPath(); ctx.arc(sx - dir*headR*0.15, headY + bob - headR*1.15, headR*0.55, 0, TAU); ctx.fill();
  }

  // 眼（一线红光）
  if(pal.eye){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.eye;
    ctx.fillRect(sx + dir*headR*0.55, headY + bob - 1.6, 3.2, 1.4);
    ctx.restore();
  }

  // 前臂
  const handY = shoulderY + 13 + bob + armA;
  const handX = sx + dir*(shW - 1.5);
  taper(sx + dir*shW*0.6, shoulderY + 6 + bob, handX, handY, 4.2, 3.6, pal.lit || pal.bodyLit);

  // 兵器
  if(opt.blade){
    const sw = opt.swing;
    let ang;
    if(sw && sw.dir === dir){
      const k = clamp(sw.t / sw.dur, 0, 1);
      ang = (dir > 0 ? -1.25 : Math.PI + 1.25) + dir * k * 2.5;
    } else {
      ang = dir > 0 ? -0.30 : Math.PI + 0.30;
    }
    const bx = handX + dir*1.5, by = handY + 2;
    const len = (pal.bladeLen || 26);
    // 刀身：渐进变细
    const tipX = bx + Math.cos(ang)*len, tipY = by + Math.sin(ang)*len;
    ctx.strokeStyle = pal.blade || 'rgba(236,226,198,.92)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang)*len*0.55, by + Math.sin(ang)*len*0.55); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bx + Math.cos(ang)*len*0.4, by + Math.sin(ang)*len*0.4); ctx.lineTo(tipX, tipY); ctx.stroke();
    // 护手
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(ang+1.57)*4, by + Math.sin(ang+1.57)*4);
    ctx.lineTo(bx - Math.cos(ang+1.57)*4, by - Math.sin(ang+1.57)*4);
    ctx.stroke();

    if(sw && sw.dir === dir){
      const k = clamp(sw.t / sw.dur, 0, 1);
      drawSlashArc(bx, by - 4, (sw.range || 78) * 0.92, dir, k, sw.big, pal);
    }
  }

  // 人物周身的一点暖光（把剪影从黑底里托出来）
  if(!opt.ghost){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createRadialGradient(sx, sy - h*0.55, 0, sx, sy - h*0.55, h*0.95);
    hg.addColorStop(0, 'rgba(232,180,106,.10)');
    hg.addColorStop(1, 'rgba(232,180,106,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(sx - h, sy - h*1.5, h*2, h*2);
    ctx.restore();
  }

  // 提灯（照着自己）
  if(opt.lamp){
    paperLantern(handX + dir*8, handY + 6, 0.5, t);
  }
}

/* 笔锋弧光：三层渐隐 + 墨点 */
function drawSlashArc(cx, cy, r, dir, k, big, pal){
  const total = big ? Math.PI*1.2 : Math.PI*0.92;
  const a0 = dir > 0 ? -Math.PI*0.60 : Math.PI + Math.PI*0.60;
  const sweep = dir > 0 ? 1 : -1;
  const head = a0 + sweep * total * (0.18 + k*0.82);
  const tail = a0 + sweep * total * Math.max(0, k*0.82 - 0.34);
  const fade = (1 - k);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // 宽笔锋
  for(let layer=0; layer<3; layer++){
    const rr = r * (1 - layer*0.10);
    ctx.strokeStyle = layer === 0 ? 'rgba(232,180,106,' + (0.30*fade) + ')'
                    : layer === 1 ? 'rgba(247,220,174,' + (0.55*fade) + ')'
                    : 'rgba(255,250,235,' + (0.85*fade) + ')';
    ctx.lineWidth = layer === 0 ? 16 : (layer === 1 ? 7 : 2.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 18;
    for(let i=0;i<=steps;i++){
      const tt = i/steps;
      const a = tail + (head - tail)*tt;
      const w = rr + Math.sin(tt*Math.PI) * (big ? 10 : 6);
      const px = cx + Math.cos(a)*w, py = cy + Math.sin(a)*w;
      if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- 玩家 ---------------- */
function drawPlayer(cam, t){
  const sx = G.x - cam, sy = G.y;

  // 影
  const airH = Math.max(0, GROUND - G.y);
  ctx.save();
  ctx.globalAlpha = clamp(0.42 - airH/700, 0.08, 0.42);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(sx, G.y + 3, 16 - airH*0.02, 3.6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  if(G.iframe > 0 && Math.floor(t*20) % 2 === 0) ctx.globalAlpha = 0.5;

  const moving = Math.abs(G.vx) > 24;
  const st = !G.onGround ? (G.vy < -40 ? 'jump' : 'fall')
           : (G.dashT > 0 ? 'dash' : (moving ? 'run' : 'idle'));

  const pal = {
    body:'#1c2723', lit:'#31413a', bodyLit:'#31413a',
    legFront:'#23302a', legBack:'#121a17',
    boot:'#080d0b', accent:'#c8563c',
    rim:'#e8b46a', rim2:'#5d938a',
    hat:true, bladeLen:27, blade:'rgba(238,228,200,.95)',
    scarf:'#b8402f', scarf2:'#e07155'
  };

  // 冲刺残影
  if(G.ghosts && G.ghosts.length){
    ctx.save();
    for(const g of G.ghosts){
      const k = clamp(g.life/0.22, 0, 1);
      ctx.globalAlpha = 0.20 * k;
      drawFighter(g.x - cam, g.y, g.facing, G.h, 'dash', {
        body:'#3c5a52', lit:'#587a70', legFront:'#33504a', legBack:'#223a35',
        boot:'#0d1715', accent:'#c8563c', rim:'#e8b46a', rim2:'#6fa79b', hat:true, bladeLen:0
      }, t, { blade:false });
    }
    ctx.restore();
  }

  // 挤压拉伸（以脚底为轴）
  const sq = G.squash || 1;
  ctx.save();
  if(Math.abs(sq - 1) > 0.004){
    ctx.translate(sx, sy);
    ctx.scale(2 - sq, sq);
    ctx.translate(-sx, -sy);
  }
  drawFighter(sx, sy, G.facing, G.h, st, pal, t, {
    blade:true, scarf:true, swing:G.swing
  });
  ctx.restore();

  if(G.iframe > 0){
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(232,180,106,.30)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, G.y - G.h*0.5, 20, G.h*0.60, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------------- 敌人 ---------------- */
function drawEnemies(cam, t){
  for(const e of G.enemies){
    if(e.dead) continue;
    if(e.type === 'boss'){ drawBoss(e, cam, t); continue; }

    const sx = e.x - cam;
    if(sx < -140 || sx > W + 140) continue;

    // 影子
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sx, GROUND + 3, e.r + 2, 3.6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;

    let pal, st = 'idle';

    if(e.type === 'melee'){
      pal = {
        body:'#5a2a21', lit:'#7c3a2b', legFront:'#472019', legBack:'#301410',
        boot:'#120907', accent:'#c04a3a',
        rim:'#d9784f', rim2:'#7a4a3a', bun:true, broad:true, bladeLen:24,
        blade:'rgba(226,206,180,.85)', eye:'rgba(255,120,80,.75)'
      };
      if(e.state === 'wind') st = 'jump';
      else if(Math.abs(e.x - G.x) > 46) st = 'run';
      drawFighter(sx, e.y, e.facing, e.h, st, pal, e.animT, { blade:true });
      if(e.state === 'wind'){
        ctx.save();
        ctx.globalAlpha = 0.5 + 0.4*Math.sin(t*26);
        ctx.fillStyle = 'rgba(224,90,60,.9)';
        ctx.beginPath(); ctx.arc(sx, e.y - e.h - 10, 2.6, 0, TAU); ctx.fill();
        ctx.restore();
      }
    } else if(e.type === 'gunner'){
      pal = {
        body:'#31463f', lit:'#456054', legFront:'#253630', legBack:'#172622',
        boot:'#080e0d', accent:'#6b8b7e',
        rim:'#9fb8a8', rim2:'#4f6e66', robe:true, bun:true, bladeLen:0,
        eye:'rgba(140,220,190,.7)'
      };
      if(Math.abs(e.x - G.x) > 260) st = 'run';
      drawFighter(sx, e.y, e.facing, e.h, st, pal, e.animT, { blade:false });
      // 鸟铳（长管）
      const gy = e.y - e.h*0.60;
      ctx.strokeStyle = '#141d1b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx + e.facing*4, gy + 2);
      ctx.lineTo(sx + e.facing*34, gy - 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,214,200,.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + e.facing*10, gy + 0.5);
      ctx.lineTo(sx + e.facing*32, gy - 2.5);
      ctx.stroke();
      // 枪口余温
      ctx.fillStyle = 'rgba(232,180,106,.5)';
      ctx.fillRect(sx + e.facing*33, gy - 3.4, 2, 2);
    } else {
      drawDog(sx, e, t);
    }

    // 血条（一小截墨线）
    if(e.hp < e.maxHp){
      const w = e.r*2.4;
      const yy = e.y - e.h - 12;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(sx - w/2, yy, w, 3);
      ctx.fillStyle = '#c04a3a';
      ctx.fillRect(sx - w/2, yy, w*clamp(e.hp/e.maxHp,0,1), 3);
    }
  }

  if(G.slashEnemy){
    const s = G.slashEnemy;
    drawSlashArc(s.x - cam, s.y - 14, 62, s.dir, 1 - clamp(s.life/s.max,0,1), false, {});
  }
}

/* 犬：墨黑细犬 */
function drawDog(sx, e, t){
  const y = e.y;
  const run = Math.sin(e.animT*16) * 2.6;
  const bodyY = y - 24;
  const f = e.facing;

  ctx.fillStyle = '#26241f';
  // 躯干
  ctx.beginPath();
  ctx.moveTo(sx - 19*f, bodyY + 12);
  ctx.quadraticCurveTo(sx - 4*f, bodyY - 6, sx + 14*f, bodyY + 2);
  ctx.quadraticCurveTo(sx + 25*f, bodyY + 8, sx + 22*f, bodyY + 14);
  ctx.quadraticCurveTo(sx + 4*f, bodyY + 20, sx - 19*f, bodyY + 12);
  ctx.closePath(); ctx.fill();
  // 头
  ctx.beginPath();
  ctx.moveTo(sx + 14*f, bodyY + 4);
  ctx.quadraticCurveTo(sx + 28*f, bodyY - 4, sx + 34*f, bodyY + 2);
  ctx.quadraticCurveTo(sx + 30*f, bodyY + 10, sx + 16*f, bodyY + 12);
  ctx.closePath(); ctx.fill();
  // 耳
  ctx.beginPath();
  ctx.moveTo(sx + 18*f, bodyY + 1);
  ctx.lineTo(sx + 20*f, bodyY - 8);
  ctx.lineTo(sx + 25*f, bodyY - 1);
  ctx.closePath(); ctx.fill();
  // 腿
  ctx.strokeStyle = '#26241f';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for(let i=0;i<2;i++){
    const px = sx + (i === 0 ? -13 : 8)*f;
    ctx.beginPath(); ctx.moveTo(px, bodyY + 14); ctx.lineTo(px + (i? run : -run), y - 2); ctx.stroke();
    const px2 = px + 6*f;
    ctx.beginPath(); ctx.moveTo(px2, bodyY + 14); ctx.lineTo(px2 - (i? run : -run), y - 2); ctx.stroke();
  }
  // 尾
  ctx.strokeStyle = 'rgba(30,28,30,.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(sx - 18*f, bodyY + 8);
  ctx.quadraticCurveTo(sx - 32*f, bodyY + 2 + Math.sin(t*4)*3, sx - 38*f, bodyY - 6);
  ctx.stroke();
  // 红眼
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(224,90,70,.9)';
  ctx.fillRect(sx + 27*f - (f>0?0:3), bodyY + 2, 3, 2);
  ctx.restore();

  if(e.state === 'wind'){
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.4*Math.sin(t*28);
    ctx.fillStyle = 'rgba(224,90,60,.9)';
    ctx.beginPath(); ctx.arc(sx, y - 46, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/* ---------------- Boss：堂主 ---------------- */
function drawBoss(b, cam, t){
  const sx = b.x - cam;
  if(sx < -220 || sx > W + 220) return;

  // 油灯光晕（暗红）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(sx, b.y - 50, 0, sx, b.y - 50, 180);
  rg.addColorStop(0, 'rgba(180,70,44,.16)');
  rg.addColorStop(1, 'rgba(180,70,44,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sx-180, b.y-230, 360, 360);
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.beginPath(); ctx.ellipse(sx, b.y + 4, 52, 6.5, 0, 0, TAU); ctx.fill();

  const flash = b.flash > 0;
  const ink = flash ? '#ffffff' : '#2a1517';
  const lit = flash ? '#ffffff' : '#4a2224';

  // 长袍
  ctx.beginPath();
  ctx.moveTo(sx - 20, b.y - 108);
  ctx.quadraticCurveTo(sx - 40, b.y - 74, sx - 40, b.y - 8);
  ctx.quadraticCurveTo(sx - 12, b.y + 2, sx, b.y);
  ctx.quadraticCurveTo(sx + 12, b.y + 2, sx + 40, b.y - 8);
  ctx.quadraticCurveTo(sx + 40, b.y - 74, sx + 20, b.y - 108);
  ctx.quadraticCurveTo(sx, b.y - 118, sx - 20, b.y - 108);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  // 面向侧灯照
  ctx.strokeStyle = 'rgba(224,150,96,.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + b.facing*20, b.y - 106);
  ctx.quadraticCurveTo(sx + b.facing*38, b.y - 70, sx + b.facing*38, b.y - 10);
  ctx.stroke();

  // 大袖
  const sw = Math.sin(t*2.6) * 3;
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.moveTo(sx - 20, b.y - 106);
  ctx.quadraticCurveTo(sx - 52, b.y - 92 + sw, sx - 46, b.y - 52 + sw);
  ctx.quadraticCurveTo(sx - 30, b.y - 58, sx - 18, b.y - 70);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + 20, b.y - 106);
  ctx.quadraticCurveTo(sx + 52, b.y - 92 - sw, sx + 46, b.y - 52 - sw);
  ctx.quadraticCurveTo(sx + 30, b.y - 58, sx + 18, b.y - 70);
  ctx.closePath(); ctx.fill();

  // 头 / 斗笠式的黑帽
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(sx + b.facing*2, b.y - 124, 16, 0, TAU); ctx.fill();
  ctx.fillStyle = '#180d0e';
  ctx.beginPath();
  ctx.moveTo(sx - 26, b.y - 132);
  ctx.quadraticCurveTo(sx, b.y - 152, sx + 26, b.y - 132);
  ctx.quadraticCurveTo(sx, b.y - 126, sx - 26, b.y - 132);
  ctx.closePath(); ctx.fill();
  // 眼
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = flash ? '#fff' : 'rgba(240,140,90,.9)';
  ctx.fillRect(sx + b.facing*4, b.y - 126, 9, 2.4);
  ctx.restore();

  // 关刀
  const by = b.y - 84;
  const ang = (b.mode === 'wind') ? (b.facing>0 ? -1.15 : Math.PI+1.15) : (b.facing>0 ? -0.25 : Math.PI+0.25);
  const ex = sx + b.facing*22, ey = by;
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ex - Math.cos(ang)*34, ey - Math.sin(ang)*34);
  ctx.lineTo(ex + Math.cos(ang)*46, ey + Math.sin(ang)*46);
  ctx.stroke();
  // 刀头
  ctx.fillStyle = 'rgba(208,196,168,.85)';
  ctx.beginPath();
  const tx = ex + Math.cos(ang)*48, ty = ey + Math.sin(ang)*48;
  ctx.moveTo(tx, ty);
  ctx.quadraticCurveTo(tx + Math.cos(ang+0.9)*20, ty + Math.sin(ang+0.9)*20,
                       tx + Math.cos(ang+0.35)*30, ty + Math.sin(ang+0.35)*30);
  ctx.quadraticCurveTo(tx + Math.cos(ang)*16, ty + Math.sin(ang)*16, tx, ty);
  ctx.closePath(); ctx.fill();

  // 起手警示
  if((b.mode === 'wind' || b.mode === 'volley') && b.telegraph >= 0){
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.35*Math.sin(t*20);
    ctx.strokeStyle = 'rgba(224,90,60,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, b.y - 62, 60, 74, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 血条
  const w = 440, x = (W-w)/2, y = 22;
  ctx.fillStyle = 'rgba(6,10,9,.55)';
  ctx.fillRect(x, y, w, 8);
  ctx.fillStyle = '#8e3327';
  ctx.fillRect(x, y, w*clamp(b.hp/b.maxHp,0,1), 8);
  ctx.strokeStyle = 'rgba(232,180,106,.30)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 8);
  ctx.fillStyle = 'rgba(226,208,178,.80)';
  ctx.font = '600 12px "Songti SC","STSong","SimSun",serif';
  ctx.textAlign = 'center';
  ctx.fillText('堂　主', W/2, y + 26);
  ctx.textAlign = 'left';
}

/* ---------------- 其它实体 ---------------- */
function drawDummy(cam, t){
  const d = G.dummy;
  const sx = d.x - cam, sy = d.y;
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 3, 20, 4, 0, 0, TAU); ctx.fill();

  const col = d.flash > 0 ? '#ffffff' : '#3c3126';
  // 木桩
  ctx.fillStyle = col;
  ctx.fillRect(sx - 13, sy - 56, 26, 56);
  ctx.fillStyle = d.flash > 0 ? '#fff' : '#54452f';
  ctx.fillRect(sx - 13, sy - 56, 26, 5);
  // 草绳
  ctx.strokeStyle = 'rgba(160,130,80,.45)';
  ctx.lineWidth = 2;
  for(let y = sy - 46; y < sy - 8; y += 12){
    ctx.beginPath(); ctx.moveTo(sx - 14, y); ctx.lineTo(sx + 14, y + 2); ctx.stroke();
  }
  // 靶心
  ctx.strokeStyle = 'rgba(192,80,60,.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy - 38, 7, 0, TAU); ctx.stroke();
}

function drawChest(c, cam, isTut, t){
  const sx = c.x - cam;
  if(sx < -140 || sx > W + 140) return;
  const type = c.type || 'normal';
  const def = CHEST_TYPES[type] || CHEST_TYPES.normal;
  const hue = type === 'ancient' ? '#6fa79b' : (type === 'cursed' ? '#b184ff' : '#e8b46a');
  const gl = 0.5 + 0.5*Math.sin(t*2.2);

  // 光晕
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(sx, c.y - 16, 0, sx, c.y - 16, 96);
  rg.addColorStop(0, 'rgba(240,198,136,' + (0.10 + 0.10*gl) + ')');
  rg.addColorStop(1, 'rgba(240,190,120,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sx-96, c.y-112, 192, 192);
  ctx.restore();

  const bob = Math.sin(t*2.0)*1.6;
  // 箱身（旧木）
  ctx.fillStyle = '#221a10';
  ctx.fillRect(sx - 21, c.y - 30 + bob, 42, 28);
  ctx.fillStyle = '#2b2115';
  ctx.fillRect(sx - 21, c.y - 30 + bob, 42, 4);
  // 铜箍
  ctx.fillStyle = hue;
  ctx.fillRect(sx - 21, c.y - 9 + bob, 42, 3);
  ctx.fillRect(sx - 4, c.y - 30 + bob, 8, 21);
  // 盖
  ctx.fillStyle = '#2d2316';
  ctx.beginPath();
  ctx.moveTo(sx - 22, c.y - 30 + bob);
  ctx.quadraticCurveTo(sx, c.y - 42 + bob, sx + 22, c.y - 30 + bob);
  ctx.quadraticCurveTo(sx, c.y - 26 + bob, sx - 22, c.y - 30 + bob);
  ctx.closePath(); ctx.fill();
  // 顶光
  ctx.fillStyle = 'rgba(247,220,174,.55)';
  ctx.fillRect(sx - 20, c.y - 31 + bob, 40, 1.4);

  // 类型特征
  if(type === 'ancient'){
    ctx.strokeStyle = 'rgba(111,167,155,.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(sx-23, c.y-22+bob); ctx.lineTo(sx+23, c.y-22+bob); ctx.stroke();
    // 铜锁
    ctx.fillStyle = '#6fa79b';
    ctx.beginPath(); ctx.arc(sx, c.y - 18 + bob, 3.6, 0, TAU); ctx.fill();
  } else if(type === 'cursed'){
    ctx.fillStyle = 'rgba(150,90,220,.40)';
    ctx.fillRect(sx - 14, c.y - 2 + bob, 28, 3);
    ctx.fillRect(sx - 8, c.y + 2 + bob, 16, 2.4);
    // 渗黑气
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(150,90,220,.16)';
    for(let i=0;i<3;i++){
      const ph = (t*0.7 + i*0.33) % 1;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(t*1.4 + i)*9, c.y - 6 - ph*34, 5 + ph*7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  if(G && !paused && Math.abs(G.x - c.x) < 96){
    const tip = (pmode === 'mobile') ? '点「开箱」' : '按 F 开箱';
    const extra = (type === 'ancient') ? (def.cost + ' 银元') : (type === 'cursed' ? '割 ' + Math.round(def.hpCost*100) + '% 血' : '');
    ctx.font = '600 13px "Songti SC","STSong","Microsoft YaHei",serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(240,214,170,.92)';
    ctx.fillText(tip + (extra ? ' · ' + extra : ''), sx, c.y - 50);
    ctx.textAlign = 'left';
  }
}

function drawTutRing(tg, cam, t){
  const sx = tg.x - cam;
  const r = 46 + Math.sin(t*2.0)*5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(sx, GROUND, 0, sx, GROUND, r*1.7);
  rg.addColorStop(0, 'rgba(240,198,136,.13)');
  rg.addColorStop(1, 'rgba(240,190,120,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sx-r*1.7, GROUND-r*1.7, r*3.4, r*3.4);
  ctx.strokeStyle = 'rgba(240,198,136,.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(sx, GROUND - 4, r, r*0.27, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,198,136,.22)';
  ctx.beginPath(); ctx.ellipse(sx, GROUND - 4, r+11, (r+11)*0.27, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawAllies(cam, t){
  for(const a of G.allies){
    const sx = a.x - cam;
    if(sx < -120 || sx > W + 120) continue;
    const pal = {
      body:'#1a2a22', lit:'#2b4236', legFront:'#16241d', legBack:'#0e1814',
      boot:'#080d0b', accent:'#7fae94', rim:'#c8a06a', rim2:'#4f7d6c',
      bun:true, bladeLen:22, blade:'rgba(214,214,190,.8)'
    };
    drawFighter(sx, a.y, a.facing, a.h, Math.abs(a.vx || 0) > 10 ? 'run' : 'idle', pal, t + a.x*0.01,
      { blade:true });
  }
}

function drawPickups(cam){
  for(const p of G.pickups){
    const sx = p.x - cam;
    if(sx < -40 || sx > W + 40) continue;
    const blink = 0.55 + 0.45*Math.sin(performance.now()/140 + p.x);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(sx, p.y, 0, sx, p.y, 16);
    g.addColorStop(0, 'rgba(247,220,174,' + (0.7*blink) + ')');
    g.addColorStop(1, 'rgba(232,180,106,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx-16, p.y-16, 32, 32);
    ctx.fillStyle = 'rgba(255,238,200,' + blink + ')';
    ctx.beginPath(); ctx.arc(sx, p.y, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawBullets(cam, t){
  // 玩家：金色短光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(const b of G.bullets){
    const sx = b.x - cam;
    if(sx < -70 || sx > W + 70) continue;
    const dx = b.vx, dy = b.vy;
    const d = Math.hypot(dx, dy) || 1;
    const len = b.parry ? 20 : 15;
    ctx.strokeStyle = b.crit ? 'rgba(255,242,200,.95)' : 'rgba(247,214,160,.9)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, b.y);
    ctx.lineTo(sx - dx/d*len, b.y - dy/d*len);
    ctx.stroke();
    ctx.fillStyle = b.crit ? '#fff6da' : '#ffeccc';
    ctx.beginPath(); ctx.arc(sx, b.y, 2.8, 0, TAU); ctx.fill();
  }
  // 敌方：朱砂
  for(const b of G.ebullets){
    const sx = b.x - cam;
    if(sx < -70 || sx > W + 70) continue;
    const d = Math.hypot(b.vx, b.vy) || 1;
    const g = ctx.createRadialGradient(sx, b.y, 0, sx, b.y, 14);
    g.addColorStop(0, 'rgba(230,110,86,.45)');
    g.addColorStop(1, 'rgba(230,90,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx-14, b.y-14, 28, 28);
    ctx.strokeStyle = 'rgba(224,90,70,.6)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, b.y);
    ctx.lineTo(sx - b.vx/d*16, b.y - b.vy/d*16);
    ctx.stroke();
    ctx.fillStyle = b.color || '#e06a52';
    ctx.beginPath(); ctx.arc(sx, b.y, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,210,.9)';
    ctx.beginPath(); ctx.arc(sx, b.y, 1.4, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawSpikes(cam){
  for(const s of G.spikes){
    const sx = s.x - cam;
    if(sx < -60 || sx > W + 60) continue;
    const a = clamp(s.life/3.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = a*0.8;
    ctx.fillStyle = 'rgba(190,170,120,.55)';
    for(let i=-2;i<=2;i++){
      ctx.beginPath();
      ctx.moveTo(sx + i*8 - 2, GROUND);
      ctx.lineTo(sx + i*8, GROUND - 14);
      ctx.lineTo(sx + i*8 + 2, GROUND);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

/* ---------------- 粒子（大幅绽放） ---------------- */
function drawFx(cam, t){
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(const p of G.parts){
    const sx = p.x - cam;
    if(sx < -120 || sx > W + 120) continue;
    const k = clamp(p.life/p.max, 0, 1);

    if(p.kind === 'ring'){
      const rr = (p.r0 || 10) + (1 - k) * (p.grow || 90);
      ctx.globalAlpha = k * 0.55;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4 * k + 0.6;
      ctx.beginPath();
      ctx.ellipse(sx, p.y, rr, rr*0.72, 0, 0, TAU);
      ctx.stroke();
      continue;
    }

    const sz = p.size || 2;
    ctx.globalAlpha = k;
    // 外圈光晕
    const g = ctx.createRadialGradient(sx, p.y, 0, sx, p.y, sz*4.2);
    g.addColorStop(0, p.color);
    g.addColorStop(0.34, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - sz*4.2, p.y - sz*4.2, sz*8.4, sz*8.4);
    // 芯
    ctx.globalAlpha = k * 0.95;
    ctx.fillStyle = p.core || '#fffaf0';
    ctx.beginPath(); ctx.arc(sx, p.y, sz*0.55, 0, TAU); ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'center';
  for(const t2 of G.texts){
    const sx = t2.x - cam;
    ctx.globalAlpha = clamp(t2.life/t2.max, 0, 1);
    ctx.fillStyle = t2.color;
    ctx.font = '600 ' + t2.size + 'px "Songti SC","STSong","Microsoft YaHei",serif';
    ctx.fillText(t2.txt, sx, t2.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawBanner(){
  if(!G || G.bannerT <= 0) return;
  const total = 2.4;
  const a = clamp(Math.min(G.bannerT, total - G.bannerT) * 2.2, 0, 1);

  ctx.save();
  ctx.globalAlpha = a;
  // 墨带
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(4,9,9,0)');
  g.addColorStop(0.28, 'rgba(4,9,9,.78)');
  g.addColorStop(0.72, 'rgba(4,9,9,.78)');
  g.addColorStop(1, 'rgba(4,9,9,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H*0.42, W, 82);

  // 上下两道细金线
  ctx.fillStyle = 'rgba(232,180,106,.30)';
  ctx.fillRect(W*0.30, H*0.42, W*0.40, 1);
  ctx.fillRect(W*0.30, H*0.42 + 81, W*0.40, 1);

  // 红色小印
  ctx.strokeStyle = 'rgba(200,86,60,.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(W/2 + 96, H*0.42 + 26, 20, 26);

  ctx.fillStyle = '#eee6d2';
  ctx.font = '400 26px "Songti SC","STSong","SimSun",serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(232,180,106,.45)';
  ctx.shadowBlur = 16;
  ctx.fillText(G.banner, W/2 - 14, H*0.42 + 50);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawJoystick(){
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = 'rgba(232,198,150,.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(joy.bx, joy.by, 64, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(232,190,130,.22)';
  ctx.beginPath(); ctx.arc(joy.x, joy.y, 25, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---------------- 后处理：纸纹 / 江雾 / 暖暗角 ---------------- */
let _grain = null;
function grainCanvas(){
  if(_grain) return _grain;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for(let i=0;i<img.data.length;i+=4){
    const v = 220 + Math.floor(Math.random()*70);
    img.data[i] = v; img.data[i+1] = v; img.data[i+2] = v;
    img.data[i+3] = Math.random() < 0.5 ? 10 : 0;
  }
  g.putImageData(img, 0, 0);
  // 纸纤维
  g.strokeStyle = 'rgba(240,236,220,.10)';
  g.lineWidth = 1;
  for(let i=0;i<26;i++){
    g.beginPath();
    const x = Math.random()*256, y = Math.random()*256;
    g.moveTo(x, y);
    g.lineTo(x + 6 + Math.random()*22, y + (Math.random()-0.5)*4);
    g.stroke();
  }
  _grain = c;
  return c;
}

function drawPost(t){
  // 纸纹
  ctx.save();
  ctx.globalAlpha = 0.30;
  const pat = ctx.createPattern(grainCanvas(), 'repeat');
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 近处江雾
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(let i=0;i<3;i++){
    const y = GROUND - 30 + i*34;
    const w = 620 + i*220;
    const x = ((t*(14 + i*6) + i*520) % (W+900)) - 460;
    const fg = ctx.createLinearGradient(x-w/2, 0, x+w/2, 0);
    fg.addColorStop(0, 'rgba(160,190,180,0)');
    fg.addColorStop(0.5, 'rgba(160,190,180,.045)');
    fg.addColorStop(1, 'rgba(160,190,180,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(x - w/2, y, w, 20);
  }
  ctx.restore();

  // 命中白闪
  if(G && G.flash > 0){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,242,214,' + clamp(G.flash*1.6, 0, 0.16) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // 暖墨暗角
  const vg = ctx.createRadialGradient(W/2, H*0.48, Math.min(W,H)*0.30, W/2, H*0.52, Math.max(W,H)*0.78);
  vg.addColorStop(0, 'rgba(3,7,7,0)');
  vg.addColorStop(0.68, 'rgba(3,7,7,.28)');
  vg.addColorStop(1, 'rgba(2,5,5,.74)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // 低血红边
  if(G && state === 'game' && G.hp / G.maxHp < 0.35){
    const pulse = 0.16 + 0.10*Math.sin(t*5);
    const rg = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)*0.24, W/2, H/2, Math.max(W,H)*0.7);
    rg.addColorStop(0, 'rgba(170,40,30,0)');
    rg.addColorStop(1, 'rgba(170,40,30,' + pulse + ')');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
}
