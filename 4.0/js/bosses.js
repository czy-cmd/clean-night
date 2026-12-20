/* =========================================================
   BOSS AI：8 种 BOSS，全部先预警后出招
   ========================================================= */
"use strict";

const BOSS_AI = (function(){
  const D = {
    tangzhu:  { spd:104, dmg2:1.08 },
    tieta:    { spd:66,  dmg2:1.05 },
    shuigui:  { spd:118, dmg2:1.06 },
    shuangdao:{ spd:150, dmg2:1.08 },
    paowang:  { spd:78,  dmg2:1.10 },
    shetou:   { spd:96,  dmg2:1.05 },
    gouzi:    { spd:92,  dmg2:1.06 },
    wuchang:  { spd:112, dmg2:1.10 }
  };

  function pre(b, dt, G){
    b.t = (b.t || 0) + dt;
    b.animT = (b.animT || 0) + dt;
    if(!b.marks) b.marks = [];
    if(b.telegraph > 0) b.telegraph = Math.max(0, b.telegraph - dt);
    b.facing = (G.x >= b.x) ? 1 : -1;
    if(b.phase === 1 && b.hp <= b.maxHp * 0.5){
      b.phase = 2;
      b.spd *= 1.15;
      b.mode = 'recover'; b.modeT = 0.8; b.telegraph = 0;
      addText(b.x, b.y - b.h - 24, (BOSS_MAP[b.bossId] ? BOSS_MAP[b.bossId].name : 'BOSS') + ' 发狠了', '#ff8a5c', 18);
      burst(b.x, b.y - b.h*0.5, '#ff7a4a', 30, 280, 4, { ring: 180 });
      shake(12, .4); SFX.boss();
    }
    tickMarks(b, dt, G);
  }
  function tickMarks(b, dt, G){
    if(!b.marks || !b.marks.length) return;
    for(let i=b.marks.length-1;i>=0;i--){
      const m = b.marks[i];
      m.t -= dt;
      if(m.t <= 0){
        if(Math.abs(G.x - m.x) < (m.r || 70) && G.y > GROUND - 90) hitPlayer(b.dmg * (m.mul || 1));
        burst(m.x, GROUND - 10, m.color || '#ff8a4a', 24, 260, 4, { ring: m.r || 80 });
        shake(7, .22);
        b.marks.splice(i, 1);
      }
    }
  }
  function pushMark(b, x, delay, r, mul, color){
    b.marks.push({ x:x, t:delay, r:r || 70, mul:mul || 1, color:color || '#ff8a4a' });
    burst(x, GROUND - 6, color || '#ff8a4a', 6, 80, 2, { noRing:true });
  }
  function chaseMove(b, dt, G, near, far, spd){
    const dx = G.x - b.x, adx = Math.abs(dx);
    if(adx > far) b.x += Math.sign(dx) * (spd || b.spd) * dt;
    else if(adx < near) b.x -= Math.sign(dx) * (spd || b.spd) * 0.6 * dt;
  }
  function end(b, t){ b.mode = 'recover'; b.modeT = (t == null ? .7 : t); b.telegraph = 0; }
  function chase(b, dt, next){
    b.modeT = (b.modeT || 0) - dt;
    if(b.modeT <= 0){ next(); }
  }
  function wind(b, time, txt, col){
    b.mode = 'wind'; b.modeT = time; b.telegraph = time;
    if(txt) addText(b.x, b.y - b.h - 20, txt, col || '#ff8a5c', 15);
  }
  function fan(b, x, y, base, n, spread, spd, dmg, color){
    for(let i=0;i<n;i++){
      const ang = base + (i - (n-1)/2) * spread;
      ebulletsPush(x, y, { x:Math.cos(ang), y:Math.sin(ang) }, spd, dmg, color, 7);
    }
  }
  function addSafe(type, x){
    if(typeof spawnAdd === 'function' && G && G.enemies.length < 22) spawnAdd(type, x);
  }

  /* ---------------- 1. 堂主 ---------------- */
  function tangzhu(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 120, 260);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .45, '冲撞', '#ff5a3c');
        else if(b.atkCount === 1) wind(b, .5, '连射', '#ffb45e');
        else wind(b, .55, '叫人！', '#ff8a5c');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){ b.mode = 'dash'; b.dashT = .34; b.dashDir = b.facing; }
        else if(b.atkCount === 1){
          const base = Math.atan2((G.y - 30) - (b.y - 52), G.x - b.x);
          fan(b, b.x + b.facing*20, b.y - 52, base, b.phase >= 2 ? 5 : 3, .16, 430, b.dmg * .55, '#ff7b4a');
          SFX.boss(); end(b, .8);
        } else {
          addSafe('melee', b.x - 70); addSafe('melee', b.x + 70);
          if(b.phase >= 2) addSafe('gunner', b.x + 40);
          end(b, 1.1);
        }
      }
    } else if(b.mode === 'dash'){
      b.x += b.dashDir * 980 * dt; b.dashT -= dt;
      if(boxHit(bodyBox(b), bodyBox(G))) hitPlayer(b.dmg * 1.15);
      burst(b.x, b.y - 20, '#e8b46a', 2, 100, 2, { noRing:true });
      if(b.dashT <= 0) end(b, .6);
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 2. 铁塔 ---------------- */
  function tieta(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 150, 340, 66);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .6, '震地', '#ff8a5c');
        else if(b.atkCount === 1) wind(b, .65, '投石', '#c9a15a');
        else wind(b, .35, '重拳', '#ff5a3c');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){
          ebulletsPush(b.x, GROUND - 16, { x:1, y:0 }, 420, b.dmg*.8, '#c9a15a', 12);
          ebulletsPush(b.x, GROUND - 16, { x:-1, y:0 }, 420, b.dmg*.8, '#c9a15a', 12);
          if(b.phase >= 2){ ebulletsPush(b.x, GROUND - 40, { x:1, y:0 }, 480, b.dmg*.6, '#c9a15a', 10); ebulletsPush(b.x, GROUND - 40, { x:-1, y:0 }, 480, b.dmg*.6, '#c9a15a', 10); }
          if(Math.abs(G.x - b.x) < 120 && G.y > GROUND - 60) hitPlayer(b.dmg*.9);
          burst(b.x, GROUND - 8, '#c9a15a', 40, 360, 5, { ring: 160 }); shake(12, .35); SFX.boss(); end(b, .9);
        } else if(b.atkCount === 1){
          const n = b.phase >= 2 ? 3 : 2;
          for(let i=0;i<n;i++) pushMark(b, G.x + (i - (n-1)/2) * 150, .9 + i*.1, 82, 1.05, '#ff8a4a');
          end(b, .7);
        } else {
          if(boxHit(bodyBox({x:b.x + b.facing*40, y:b.y, r:55, h:b.h}), bodyBox(G))) hitPlayer(b.dmg*1.35);
          burst(b.x + b.facing*50, b.y - 40, '#ffb45e', 28, 260, 4, { ring: 120 }); shake(10, .3); end(b, .8);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 3. 水鬼 ---------------- */
  function shuigui(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 90, 220, 118);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .4, '潜水', '#5fb8ff');
        else if(b.atkCount === 1) wind(b, .5, '水手', '#5fb8ff');
        else wind(b, .5, '推浪', '#6fd8b8');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){
          b.intangible = true; b.mode = 'dive'; b.diveT = .8;
          burst(b.x, b.y - 20, '#3f6b6a', 30, 200, 4, { ring: 140 });
        } else if(b.atkCount === 1){
          const n = b.phase >= 2 ? 3 : 2;
          for(let i=0;i<n;i++) pushMark(b, G.x + rand(-90,90), .65 + i*.18, 46, .8, '#5fb8ff');
          end(b, .7);
        } else {
          for(let k=0;k<(b.phase>=2?4:3);k++){
            ebulletsPush(b.x + b.facing*30, GROUND - 14 - k*24, { x:b.facing, y:0 }, 380, b.dmg*.55, '#6fd8b8', 9);
          }
          end(b, .8); SFX.boss();
        }
      }
    } else if(b.mode === 'dive'){
      b.diveT -= dt;
      if(b.diveT <= 0){
        b.intangible = false;
        b.x = clamp(G.x + (Math.random()<.5?-1:1)*(130+Math.random()*60), AR.x+b.r, AR.r-b.r);
        burst(b.x, b.y - 20, '#5fb8ff', 30, 240, 4, { ring: 150 });
        if(Math.abs(G.x-b.x) < 70) hitPlayer(b.dmg*.9);
        end(b, .5);
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 4. 双刀 ---------------- */
  function shuangdao(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 80, 240, 150);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .28, '闪身', '#b18aff');
        else if(b.atkCount === 1) wind(b, .42, '十字', '#b18aff');
        else wind(b, .38, '假身', '#8a6ab8');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){
          const side = Math.random() < .5 ? -1 : 1;
          const nx = clamp(G.x + side * 70, AR.x+b.r, AR.r-b.r);
          burst(b.x, b.y - 20, '#8a6ab8', 16, 180, 3);
          b.x = nx; burst(b.x, b.y - 20, '#b18aff', 20, 220, 3);
          if(Math.abs(G.x-b.x) < 100) hitPlayer(b.dmg*1.1);
          if(b.phase >= 2) setTimeout(function(){ if(G && !G.over && b.hp > 0 && Math.abs(G.x-b.x)<110) hitPlayer(b.dmg*.7); }, 180);
          end(b, .55);
        } else if(b.atkCount === 1){
          const base = Math.atan2((G.y - 30) - (b.y - 40), G.x - b.x);
          fan(b, b.x, b.y - 40, base, b.phase >= 2 ? 6 : 4, .18, 380, b.dmg*.55, '#b18aff');
          fan(b, b.x, b.y - 40, base + .8, 2, .2, 300, b.dmg*.4, '#8a6ab8');
          end(b, .7);
        } else {
          addSafe('assassin', b.x);
          b.x -= b.facing * 220;
          addText(b.x, b.y - b.h - 18, '看走眼了？', '#b18aff', 15);
          end(b, .8);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 5. 炮王 ---------------- */
  function paowang(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 200, 520, 78);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % (b.phase >= 2 ? 3 : 2);
        if(b.atkCount === 0) wind(b, .65, '迫击炮', '#ff8a4a');
        else if(b.atkCount === 1) wind(b, .45, '散弹', '#ffb45e');
        else wind(b, .4, '转管', '#ff5a3c');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){
          const n = b.phase >= 2 ? 3 : 2;
          for(let i=0;i<n;i++) pushMark(b, G.x + (i - (n-1)/2)*130 + rand(-30,30), .95 + i*.08, 85, 1.15, '#ff8a4a');
          end(b, .8); SFX.boss();
        } else if(b.atkCount === 1){
          const base = Math.atan2((G.y-30)-(b.y-50), G.x-b.x);
          fan(b, b.x + b.facing*20, b.y - 50, base, b.phase >= 2 ? 9 : 7, .12, 520, b.dmg*.5, '#e0a15a');
          end(b, .7);
        } else {
          for(let i=0;i<8;i++){
            const base = Math.atan2((G.y-30)-(b.y-50), G.x-b.x) + rand(-.06,.06);
            ebulletsPush(b.x + b.facing*20, b.y - 50, { x:Math.cos(base), y:Math.sin(base) }, 640, b.dmg*.38, '#ff5a3c', 5);
          }
          shake(5, .2); end(b, .9);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 6. 蛇头 ---------------- */
  function shetou(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 120, 360, 96);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .55, '长鞭', '#6fd8b8');
        else if(b.atkCount === 1) wind(b, .5, '毒池', '#4a6b3f');
        else wind(b, .55, '召犬', '#8a6a3a');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.atkCount === 0){
          const box = b.facing > 0 ? { x1:b.x, x2:b.x+300, y1:b.y-b.h-20, y2:b.y+10 } : { x1:b.x-300, x2:b.x, y1:b.y-b.h-20, y2:b.y+10 };
          if(boxHit(box, bodyBox(G))) hitPlayer(b.dmg*1.05);
          burst(b.x + b.facing*160, b.y - 40, '#6fd8b8', 20, 220, 3, { ring: 100 });
          end(b, .75);
        } else if(b.atkCount === 1){
          pushMark(b, G.x, .55, 90, .5, '#6f8f4a');
          pushMark(b, G.x + rand(-100,100), .9, 90, .5, '#6f8f4a');
          if(b.phase >= 2) pushMark(b, G.x + rand(-140,140), 1.2, 90, .5, '#6f8f4a');
          end(b, .9);
        } else {
          addSafe('dog', b.x - 70); addSafe('dog', b.x + 70);
          if(b.phase >= 2) addSafe('assassin', b.x);
          end(b, .9);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 7. 钩子 ---------------- */
  function gouzi(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 180, 520, 92);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 3;
        if(b.atkCount === 0) wind(b, .5, '钩索', '#5b8fd6');
        else if(b.atkCount === 1) wind(b, .4, '霰弹', '#e0a15a');
        else wind(b, .5, '灯笼雷', '#ff8a4a');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        const dx = Math.abs(G.x - b.x);
        if(b.atkCount === 0){
          if(dx > 110 && dx < 640){
            if(typeof pullPlayer === 'function') pullPlayer(-b.facing, 230);
            hitPlayer(b.dmg*.9);
            burst(G.x, G.y - 30, '#5b8fd6', 20, 220, 3, { ring: 100 });
          }
          if(b.phase >= 2 && dx < 700){ setTimeout(function(){ if(G && !G.over) hitPlayer(b.dmg*.5); }, 260); }
          end(b, .7);
        } else if(b.atkCount === 1){
          const base = Math.atan2((G.y-30)-(b.y-50), G.x-b.x);
          fan(b, b.x + b.facing*20, b.y - 50, base, b.phase >= 2 ? 8 : 6, .14, 540, b.dmg*.5, '#e0a15a');
          end(b, .7);
        } else {
          const n = b.phase >= 2 ? 3 : 2;
          for(let i=0;i<n;i++) pushMark(b, G.x + (i-(n-1)/2)*120, .85 + i*.12, 64, 1.1, '#ff8a4a');
          end(b, .8);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  /* ---------------- 8. 无常 ---------------- */
  function wuchang(b, dt, G){
    pre(b, dt, G);
    if(b.mode === 'chase'){
      chaseMove(b, dt, G, 140, 420, 112);
      chase(b, dt, function(){
        b.atkCount = ((b.atkCount || 0) + 1) % 5;
        const seq = b.phase >= 2 ? ['tp','ring','sweep','summon','ring'] : ['tp','ring','sweep','summon'];
        const which = b.phase >= 2 ? seq[b.atkCount % 5] : ['tp','ring','sweep','summon'][b.atkCount % 4];
        b.next = which;
        if(which === 'tp') wind(b, .32, '瞬移', '#b184ff');
        else if(which === 'ring') wind(b, .58, '弹幕', '#ff5a3c');
        else if(which === 'sweep') wind(b, .48, '横扫', '#ff8a5c');
        else wind(b, .58, '召人', '#8c2f4a');
      });
    } else if(b.mode === 'wind'){
      b.modeT -= dt;
      if(b.modeT <= 0){
        if(b.next === 'tp'){
          burst(b.x, b.y-30, '#8a6ab8', 24, 240, 4);
          b.x = clamp(G.x + (Math.random()<.5?-1:1)*(160+Math.random()*70), AR.x+b.r, AR.r-b.r);
          burst(b.x, b.y-30, '#b184ff', 24, 240, 4);
          end(b, .45);
        } else if(b.next === 'ring'){
          const n = b.phase >= 2 ? 18 : 14;
          for(let i=0;i<n;i++){
            const a = (i/n)*TAU + rand(-.02,.02);
            ebulletsPush(b.x, b.y - 50, { x:Math.cos(a), y:Math.sin(a) }, 300, b.dmg*.55, '#ff5a3c', 6);
          }
          if(b.phase >= 2) setTimeout(function(){ if(G && !G.over && b.hp>0){ for(let i=0;i<10;i++){ const a=(i/10)*TAU+.2; ebulletsPush(b.x, b.y-50, {x:Math.cos(a),y:Math.sin(a)}, 340, b.dmg*.4, '#b184ff', 5); } } }, 320);
          SFX.boss(); end(b, .8);
        } else if(b.next === 'sweep'){
          const box = b.facing > 0 ? { x1:b.x, x2:b.x+220, y1:b.y-b.h-30, y2:b.y+10 } : { x1:b.x-220, x2:b.x, y1:b.y-b.h-30, y2:b.y+10 };
          if(boxHit(box, bodyBox(G))) hitPlayer(b.dmg*1.3);
          burst(b.x + b.facing*120, b.y-40, '#ff8a5c', 30, 300, 4, { ring: 160 });
          shake(8, .3); end(b, .7);
        } else {
          addSafe(Math.random()<.5?'brute':'shield', b.x - 80);
          if(b.phase >= 2) addSafe('assassin', b.x + 80);
          end(b, .9);
        }
      }
    } else if(b.mode === 'recover'){
      b.modeT -= dt; if(b.modeT <= 0) b.mode = 'chase';
    }
  }

  return { tangzhu, tieta, shuigui, shuangdao, paowang, shetou, gouzi, wuchang };
})();
