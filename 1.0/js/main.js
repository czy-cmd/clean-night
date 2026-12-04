/* =========================================================
   入口：主循环
   ========================================================= */
"use strict";

let lastT = 0;

function frame(t){
  if(!lastT) lastT = t;
  let dt = (t - lastT) / 1000;
  lastT = t;
  if(dt > 0.06) dt = 0.06;

  if(state === 'game' && G){
    if(!paused && !G.over) simulate(dt);
    updateHud();
  }

  render();

  if(joy.active && state === 'game' && !paused) drawJoystick();

  requestAnimationFrame(frame);
}

setupInput();
bindUI();
boot();
requestAnimationFrame(frame);
