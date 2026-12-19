/* =========================================================
   Renderer3D：three.js r149 夜码头
   —— 3D 栈桥 / 水面 / 仓房 / 纸灯 / 雨雾 / 低多边形人物
   —— 相机严格跟角色位置（鼠标不参与）
   ========================================================= */
"use strict";

const Renderer3D = (function(){
  let renderer = null, scene = null, camera = null, canvasEl = null;
  let mode = 'menu';
  let quality = 'auto';
  let dpr = 1, W3 = 1280, H3 = 720, aspect = 16/9;
  let t = 0, last = 0, fps = 60, lowT = 0, autoScale = 1;
  let root = null, menuRoot = null, menuGuy = null, menuWalk = 600;
  let entityRoot = null;
  let rain = null, rainGeo = null, rainPos = null, rainBase = 420, rainMax = 700;
  let waterMat = null;
  let lanterns = [], lights = [], moon = null;
  let env = {};
  let bound = false;

  const groups = {
    enemies: new Map(), allies: new Map(), helpers: new Map(),
    bullets: new Map(), ebullets: new Map(), chests: new Map(),
    pickups: new Map(), spikes: new Map(), texts: new Map()
  };
  const parts = [];
  const PMAX = 600;
  let particlePts = null, particleGeo = null, particlePos = null, particleCol = null, particleSize = null, particleAlpha = null;
  const colorCache = {};
  const marks = [];
  let qteRing = null;
  let tutRoot = null, tutRing = null, tutBeam = null, tutArrow = null, tutTargetLabel = null;
  let tutDummy = null, tutDummyLabel = null, tutChest = null;
  let viewMode = 'side';
  let freeViewMode = false;
  const slashArcs = [];
  let muzzle = null;

  const raycaster = (typeof THREE !== 'undefined') ? new THREE.Raycaster() : null;
  const planeZ0 = (typeof THREE !== 'undefined') ? new THREE.Plane(new THREE.Vector3(0,0,1), 0) : null;

  /* ---------------- 程序化贴图 ---------------- */
  function texWood(){
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2e2318'; g.fillRect(0,0,512,256);
    for(let i=0;i<16;i++){
      const y = i*16;
      g.fillStyle = (i%2) ? '#382a1c' : '#302318';
      g.fillRect(0,y,512,15);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0,y+15,512,1);
      for(let k=0;k<24;k++){
        g.fillStyle = 'rgba(255,210,150,' + (0.015 + Math.random()*0.03) + ')';
        g.fillRect(Math.random()*512, y + Math.random()*14, 30 + Math.random()*60, 1);
      }
    }
    const tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(10, 2);
    tx.encoding = THREE.sRGBEncoding;
    return tx;
  }
  function texGlow(){
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64,64,2,64,64,64);
    gr.addColorStop(0,'rgba(255,255,255,1)');
    gr.addColorStop(.25,'rgba(255,236,190,.75)');
    gr.addColorStop(.6,'rgba(255,190,100,.18)');
    gr.addColorStop(1,'rgba(255,160,60,0)');
    g.fillStyle = gr; g.fillRect(0,0,128,128);
    return new THREE.CanvasTexture(c);
  }
  function texShadow(){
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64,64,4,64,64,62);
    gr.addColorStop(0,'rgba(0,0,0,.6)');
    gr.addColorStop(.6,'rgba(0,0,0,.28)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0,0,128,128);
    return new THREE.CanvasTexture(c);
  }
  function texSky(){
    const c = document.createElement('canvas'); c.width = 16; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0,0,0,256);
    gr.addColorStop(0,'#020507');
    gr.addColorStop(.45,'#071013');
    gr.addColorStop(.72,'#0d1b1e');
    gr.addColorStop(.9,'#142a2b');
    gr.addColorStop(1,'#1b3231');
    g.fillStyle = gr; g.fillRect(0,0,16,256);
    const tx = new THREE.CanvasTexture(c);
    tx.encoding = THREE.sRGBEncoding;
    return tx;
  }

  /* ---------------- 材质/几何工具 ---------------- */
  function lam(color, emissive, opts){
    const m = new THREE.MeshLambertMaterial({ color: color, emissive: emissive || 0x000000, flatShading: true });
    if(opts && opts.transparent){ m.transparent = true; m.opacity = opts.opacity == null ? 1 : opts.opacity; }
    return m;
  }
  function box(w,h,d,color,emissive,opts){
    return new THREE.Mesh(new THREE.BoxGeometry(w,h,d), lam(color, emissive, opts));
  }
  function boxBasic(w,h,d,color,opts){
    const m = new THREE.MeshBasicMaterial({ color: color, toneMapped: false });
    if(opts && opts.transparent){ m.transparent = true; m.opacity = opts.opacity == null ? 1 : opts.opacity; }
    return new THREE.Mesh(new THREE.BoxGeometry(w,h,d), m);
  }
  function cyl(rt,rb,h,seg,color,emissive){
    return new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||8), lam(color,emissive));
  }
  function sph(r,color,emissive,ws){
    return new THREE.Mesh(new THREE.SphereGeometry(r, ws||10, 8), lam(color,emissive));
  }
  function shadowMesh(size){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size*0.7),
      new THREE.MeshBasicMaterial({ map: env.shadow, transparent: true, depthWrite: false, opacity: .8 }));
    m.rotation.x = -Math.PI/2; m.position.y = 0.6;
    return m;
  }
  function glowSprite(color, scale, opacity){
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: env.glow, color: color || 0xffb45e,
      transparent: true, opacity: opacity == null ? 0.8 : opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(scale, scale, 1);
    return s;
  }

  /* ---------------- 场景 ---------------- */
  function buildWorld(){
    env.wood = texWood(); env.glow = texGlow(); env.shadow = texShadow(); env.sky = texSky();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04080a);
    scene.fog = new THREE.FogExp2(0x050b0d, 0.0005);
    const OX = WORLD_W / 2;

    camera = new THREE.PerspectiveCamera(45, aspect, 1, 5000);
    root = new THREE.Group(); scene.add(root);
    entityRoot = new THREE.Group(); root.add(entityRoot);
    menuRoot = new THREE.Group(); root.add(menuRoot);

    // 天空
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(9000, 4200),
      new THREE.MeshBasicMaterial({ map: env.sky, depthWrite: false, fog: false }));
    sky.position.set(OX, 1200, -1500); root.add(sky);

    // 月
    const moonSpr = glowSprite(0x9fb8d8, 320, .55);
    moonSpr.position.set(OX + 420, 1100, -1480); root.add(moonSpr);
    moon = moonSpr;

    // 水
    waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x061618) }, uLite: { value: new THREE.Color(0x1b4a4c) } },
      vertexShader: 'varying vec2 vUv; uniform float uTime; void main(){ vUv=uv; vec3 p=position; p.z += sin(p.x*0.018+uTime*1.1)*2.4 + cos(p.y*0.02+uTime*.8)*1.6; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform vec3 uDeep; uniform vec3 uLite; void main(){ float w=sin(vUv.x*90.0+uTime*1.2)*0.5+0.5; float w2=sin(vUv.y*40.0-uTime*.7)*0.5+0.5; float f=smoothstep(.55,1.,w*.6+w2*.4); vec3 c=mix(uDeep,uLite,f*.55); float streak=pow(max(0.,sin(vUv.x*160.0+uTime*.5)),22.0)*smoothstep(.8,.2,vUv.y); c+=vec3(1.0,.62,.28)*streak*.18; gl_FragColor=vec4(c,0.93); }'
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(7000, 2400, 48, 20), waterMat);
    water.rotation.x = -Math.PI/2; water.position.set(OX, -34, -720); root.add(water);

    // 栈桥
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4400, 44, 300), new THREE.MeshLambertMaterial({ map: env.wood }));
    deck.position.set(OX, -22, 0); root.add(deck);
    // 前缘木桩
    for(let x=-300; x<=3800; x+=140){
      const p = cyl(9, 11, 90, 7, 0x1b1410);
      p.position.set(x, -10, 152); root.add(p);
    }
    // 后方栏杆/桩
    for(let x=-300; x<=3800; x+=170){
      const p = cyl(7, 8, 130, 6, 0x17110e);
      p.position.set(x, 30, -148); root.add(p);
    }

    // 仓房
    const winMats = [], winCols = [];
    for(let i=0;i<11;i++){
      const x = 80 + i*330 + rand(-30,30);
      const h = 220 + Math.random()*320;
      const w = 240 + Math.random()*180;
      const d = 160 + Math.random()*160;
      const base = (i%2) ? 0x0a1315 : 0x0c181b;
      const b = box(w, h, d, base, 0x000000);
      b.position.set(x, h/2 - 40, -640 - Math.random()*260); root.add(b);
      // 屋顶/檐
      const roof = box(w+40, 20, d+40, 0x05090a);
      roof.position.set(b.position.x, h - 31, b.position.z); root.add(roof);
      const eave = box(w+20, 7, 8, 0x05090a);
      eave.position.set(b.position.x, h - 45, b.position.z + d/2 + 12); root.add(eave);
      // 门
      const door = box(56, 76, 4, 0x050a0b);
      door.position.set(b.position.x, 0, b.position.z + d/2 + 2); root.add(door);
      // 亮窗
      const cols = Math.max(2, Math.floor(w/72)), rows = Math.max(2, Math.floor(h/95));
      for(let rr=0;rr<rows;rr++) for(let cc=0;cc<cols;cc++){
        if(Math.random() < .36) continue;
        const mtx = new THREE.Matrix4();
        mtx.makeTranslation(b.position.x - w/2 + 40 + cc*((w-60)/Math.max(1,cols-1)), 46 + rr*((h-70)/Math.max(1,rows-1)), b.position.z + d/2 + 1);
        winMats.push(mtx);
        winCols.push(Math.random() < .55 ? new THREE.Color(0xffbf72) : new THREE.Color(0xc98d46));
      }
      // 红布幡
      if(i % 3 === 0){
        const banner = box(20, 62, 2, 0x6b1f1a);
        banner.position.set(b.position.x + w*0.32, 58, b.position.z + d/2 + 3);
        root.add(banner);
      }
    }
    if(winMats.length){
      const winGeo = new THREE.PlaneGeometry(16, 24);
      const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const wins = new THREE.InstancedMesh(winGeo, winMat, winMats.length);
      for(let i=0;i<winMats.length;i++){ wins.setMatrixAt(i, winMats[i]); if(wins.setColorAt) wins.setColorAt(i, winCols[i]); }
      wins.instanceMatrix.needsUpdate = true;
      if(wins.instanceColor) wins.instanceColor.needsUpdate = true;
      root.add(wins);
    }
    // 远岸与船
    const farBank = box(7000, 170, 160, 0x05090b);
    farBank.position.set(OX, 45, -1320); root.add(farBank);
    const boat = new THREE.Group();
    boat.add(box(280, 38, 74, 0x080d0e));
    boat.add(box(200, 10, 60, 0x0b1112));
    const mast = cyl(4,5,170,6,0x0a1011); mast.position.set(10, 90, 0); boat.add(mast);
    const sail = box(100, 120, 2, 0x111a1b); sail.position.set(60, 100, 2); boat.add(sail);
    const boatLamp = glowSprite(0xffb45e, 60, .45); boatLamp.position.set(-90, 30, 20); boat.add(boatLamp);
    boat.position.set(760, -12, -540); boat.rotation.y = -.18; root.add(boat);
    // 吊机
    for(let i=0;i<3;i++){
      const x = 250 + i*1100;
      const mast = box(20, 520, 20, 0x0a1214);
      mast.position.set(x, 260, -330); root.add(mast);
      const arm = box(420, 16, 16, 0x0a1214);
      arm.position.set(x + 150, 500, -330); root.add(arm);
      const rope = box(3, 220, 3, 0x150f0c);
      rope.position.set(x + 340, 390, -330); root.add(rope);
    }

    // 纸灯 + 灯柱
    const lanternXs = [200,500,800,1100,1400,1700,2000,2300,2600,2900,3200];
    for(let i=0;i<lanternXs.length;i++){
      const x = lanternXs[i];
      const pole = cyl(6, 8, 300, 6, 0x1a1310);
      pole.position.set(x, 140, -105); root.add(pole);
      const arm = box(90, 8, 8, 0x1a1310);
      arm.position.set(x + 40, 286, -105); root.add(arm);
      const lamp = new THREE.Group();
      const roof = new THREE.Mesh(new THREE.ConeGeometry(16, 7, 10), lam(0x1a1110));
      roof.position.y = 21;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 5, 10), lam(0x1a1110));
      capTop.position.y = 16;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(17, 13, 26, 12, 1, true), lam(0xe8a24e, 0xffb45e));
      const rib = new THREE.Mesh(new THREE.TorusGeometry(14.4, 0.9, 4, 10), lam(0x3a2414, 0x1a0e06));
      rib.rotation.x = Math.PI/2; rib.position.y = -11;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(10, 9, 4, 10), lam(0x1a1110));
      capBot.position.y = -14;
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2, 18, 5), lam(0x7a2620, 0x240a08));
      tassel.position.y = -25;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 5), lam(0xc9a227, 0x3a2a08));
      knot.position.y = -15.5;
      const lightC = sph(7, 0xffd08a, 0xffb45e, 8);
      const glow = glowSprite(0xffb45e, 170, .6);
      lamp.add(capTop, shade, capBot, lightC, glow, roof, rib, tassel, knot);
      lamp.position.set(x + 70, 252, -105);
      root.add(lamp);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(120, 70),
        new THREE.MeshBasicMaterial({ map: env.glow, color: 0xff9a4a, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending }));
      pool.rotation.x = -Math.PI/2; pool.position.set(x + 70, 0.6, -60); root.add(pool);
      lanterns.push({ x:x+70, mesh:lamp });
    }
    // 局部灯
    const lightCount = (isMobile() ? 3 : 4);
    for(let i=0;i<lightCount;i++){
      const pl = new THREE.PointLight(0xffb45e, 2.1, 1150, 2);
      pl.position.set(0, 260, -80); root.add(pl); lights.push(pl);
    }
    // 环境光
    scene.add(new THREE.HemisphereLight(0x5b7d88, 0x060b0d, .95));
    const moonLight = new THREE.DirectionalLight(0xa8c4dc, 1.05);
    moonLight.position.set(-500, 900, 300); scene.add(moonLight);

    // 道具（桶/箱）
    for(let i=0;i<16;i++){
      const x = -200 + Math.random()*3800;
      const z = (Math.random()<.5) ? 110 : -120;
      if(Math.random()<.5){
        const bar = cyl(14,16,32,8,0x241a12);
        bar.position.set(x, 16, z); root.add(bar);
        const band = cyl(15,15,4,8,0x120d09);
        band.position.set(x, 20, z); root.add(band);
      } else {
        const cr = box(36, 34, 36, 0x2b2016);
        cr.position.set(x, 17, z); cr.rotation.y = Math.random(); root.add(cr);
      }
    }
    // 绳圈
    for(let i=0;i<6;i++){
      const r = new THREE.Mesh(new THREE.TorusGeometry(20, 5, 6, 14), lam(0x3a2a1b));
      r.rotation.x = -Math.PI/2; r.position.set(-200+Math.random()*3800, 5, -140); root.add(r);
    }

    // 雨
    rainGeo = new THREE.BufferGeometry();
    rainPos = new Float32Array(rainMax * 6);
    for(let i=0;i<rainMax;i++){
      const x = rand(-1200,1200), y = rand(0,700), z = rand(-400,240);
      rainPos[i*6] = x; rainPos[i*6+1] = y; rainPos[i*6+2] = z;
      rainPos[i*6+3] = x + 3; rainPos[i*6+4] = y - 26; rainPos[i*6+5] = z;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color:0x9fb8c9, transparent:true, opacity:.20 }));
    rain.frustumCulled = false; root.add(rain);

    // 雾团
    for(let i=0;i<6;i++){
      const s = glowSprite(0x6f8f8a, 700 + Math.random()*300, .045);
      s.position.set(OX - 1200 + rand(0,2400), 40 + Math.random()*80, -260 - Math.random()*160);
      root.add(s);
    }

    // 粒子：单个 Points 绘制，避免每个粒子一个 draw call
    particleGeo = new THREE.BufferGeometry();
    particlePos = new Float32Array(PMAX * 3);
    particleCol = new Float32Array(PMAX * 3);
    particleSize = new Float32Array(PMAX);
    particleAlpha = new Float32Array(PMAX);
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(particleCol, 3));
    particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSize, 1));
    particleGeo.setAttribute('alpha', new THREE.BufferAttribute(particleAlpha, 1));
    particleGeo.setDrawRange(0, 0);
    const partMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: env.glow } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 color; attribute float size; attribute float alpha; varying vec3 vColor; varying float vAlpha; void main(){ vColor=color; vAlpha=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(size*(300.0/max(1.0,-mv.z)),1.0,160.0); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha; void main(){ vec4 t=texture2D(uMap,gl_PointCoord); gl_FragColor=vec4(vColor,1.0)*t; gl_FragColor.a*=vAlpha; }'
    });
    particlePts = new THREE.Points(particleGeo, partMat);
    particlePts.frustumCulled = false; particlePts.renderOrder = 4; entityRoot.add(particlePts);

    // 菜单人物
    menuGuy = makeHuman({ coat:0x0c1418, trim:0xc9a227, skin:0xb98a63, hat:0x1a2226, blade:0xcfd8e0 });
    menuGuy.position.set(0,0,0);
    menuRoot.add(menuGuy);
    const mgLight = new THREE.PointLight(0xffb45e, 2.2, 800, 2);
    mgLight.position.set(60, 160, 160); menuRoot.add(mgLight);


    // 新手教程三件套（初始隐藏，由 syncTutorial 控制）
    tutRoot = new THREE.Group();
    entityRoot.add(tutRoot);
    tutRoot.visible = false;

    tutRing = new THREE.Mesh(new THREE.TorusGeometry(42, 3, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: .8,
        depthWrite: false, blending: THREE.AdditiveBlending }));
    tutRing.rotation.x = -Math.PI/2; tutRoot.add(tutRing);

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: .07,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    tutBeam = new THREE.Mesh(new THREE.CylinderGeometry(34, 42, 150, 12, 1, true), beamMat);
    tutBeam.position.y = 75; tutRoot.add(tutBeam);

    tutArrow = new THREE.Mesh(new THREE.ConeGeometry(11, 22, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe9a3, transparent: true, opacity: .95 }));
    tutArrow.rotation.z = Math.PI; tutArrow.position.y = 102; tutRoot.add(tutArrow);

    tutTargetLabel = makeLabelSprite('走到这里', '#ffe9a3', 13);
    tutTargetLabel.position.y = 128; tutRoot.add(tutTargetLabel);

    // 木桩
    tutDummy = new THREE.Group();
    const dBase = cyl(18, 22, 12, 10, 0x3a2a1b); dBase.position.y = 6; tutDummy.add(dBase);
    const dPost = box(12, 50, 12, 0x6a4a2a); dPost.position.y = 36; tutDummy.add(dPost);
    const dArm = box(54, 8, 8, 0x5a3a20); dArm.position.y = 56; tutDummy.add(dArm);
    const dBody = box(30, 30, 12, 0xb8945a, 0x241808); dBody.position.y = 48; tutDummy.add(dBody);
    const dTarget = new THREE.Mesh(new THREE.RingGeometry(4, 10, 18),
      new THREE.MeshBasicMaterial({ color: 0xc04a3a, side: THREE.DoubleSide }));
    dTarget.position.set(0, 50, 7); tutDummy.add(dTarget);
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(30, 2, 6, 22),
      new THREE.MeshBasicMaterial({ color: 0xd8b45a, transparent: true, opacity: .5,
        depthWrite: false, blending: THREE.AdditiveBlending }));
    dRing.rotation.x = -Math.PI/2; dRing.position.y = 1.4; tutDummy.add(dRing);
    tutDummyLabel = makeLabelSprite('木桩', '#e8d8b0', 12); tutDummyLabel.position.y = 86; tutDummy.add(tutDummyLabel);
    tutDummy.visible = false; tutRoot.add(tutDummy);

    // 教程宝箱
    tutChest = makeChestModel({ type:'normal' }, { type:'tutorial', label:'开箱', labelColor:'#ffe9a3', glow:0xffcf5a, labelY:66 });
    tutChest.visible = false; tutRoot.add(tutChest);

    // 结印环
    qteRing = new THREE.Mesh(new THREE.TorusGeometry(52, 2.2, 6, 40), new THREE.MeshBasicMaterial({ color:0xffcf5a, transparent:true, opacity:.8 }));
    qteRing.rotation.x = -Math.PI/2; qteRing.visible = false; root.add(qteRing);

    // 刀光弧 + 枪口火光
    for(let i=0;i<3;i++){
      const arc = new THREE.Mesh(new THREE.RingGeometry(44 + i*7, 52 + i*7, 30, 1, 0, Math.PI*0.9),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0xfff4dc : 0xffcf5a, transparent: true, opacity: 0,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      arc.rotation.x = 0; arc.visible = false; root.add(arc); slashArcs.push(arc);
    }
    muzzle = glowSprite(0xffe0a0, 70, 0); muzzle.visible = false; root.add(muzzle);
    // BOSS 预警环池
    for(let i=0;i<10;i++){
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32),
        new THREE.MeshBasicMaterial({ color:0xff5a3c, transparent:true, opacity:.5, side:THREE.DoubleSide, depthWrite:false }));
      ring.rotation.x = -Math.PI/2; ring.visible = false; root.add(ring);
      marks.push(ring);
    }
  }

  function isMobile(){
    return typeof pmode !== 'undefined' && pmode === 'mobile';
  }

  /* ---------------- 人物模型（3.0 精修） ---------------- */
  function makeHuman(o){
    o = o || {};
    const coat = o.coat == null ? 0x11181b : o.coat;
    const trim = o.trim == null ? 0xb8933f : o.trim;
    const skin = o.skin == null ? 0xb98a63 : o.skin;
    const hat = o.hat == null ? 0x1a2226 : o.hat;
    const blade = o.blade == null ? 0xcfd8e0 : o.blade;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);

    // 腿：枢轴在胯部，髋以下分裤腿 + 靴 + 绑腿
    const pants = 0x151c20, boot = 0x0c1013;
    const legL = new THREE.Group(); legL.position.set(-5.2, 27, 0);
    const legR = new THREE.Group(); legR.position.set(5.2, 27, 0);
    function mkLeg(grp){
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.0, 21, 6), lam(pants));
      thigh.position.y = -10.5;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.5, 3, 6), lam(trim, 0x1a1408));
      cuff.position.y = -18.2;
      const bootM = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.4, 10.8), lam(boot));
      bootM.position.set(0, -22.8, 1.6);
      grp.add(thigh, cuff, bootM);
    }
    mkLeg(legL); mkLeg(legR);

    // 躯干：八棱长衫 + 下摆 + 腰带 + 交领
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 9.2, 27, 8), lam(coat));
    torso.position.set(0, 40.5, 0);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 13.2, 13, 8, 1, true), lam(coat));
    hem.position.set(0, 21.5, 0);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(21.2, 3.8, 14.2), lam(trim, 0x2a1e08));
    belt.position.set(0, 28.4, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 1.4), lam(0xe8c85a, 0x6a4a10));
    buckle.position.set(0, 28.4, 7.2);
    const lapelL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 22, 1.2), lam(trim, 0x221808));
    lapelL.position.set(-3.2, 41.2, 6.6); lapelL.rotation.z = 0.22;
    const lapelR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 22, 1.2), lam(trim, 0x221808));
    lapelR.position.set(3.2, 41.2, 6.6); lapelR.rotation.z = -0.22;
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(26.6, 4.4, 15.4), lam(coat));
    yoke.position.set(0, 52.2, 0);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(7.4, 2.2, 5, 10), lam(trim, 0x3a1a10));
    scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 55.4, 0);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(7.4, 8.2, 5), lam(0x2c1d12));
    pouch.position.set(-10.6, 29.4, -3.2);

    // 头：低面头骨 + 下颌 + 眼部微光 + 斗笠
    const head = new THREE.Mesh(new THREE.SphereGeometry(7.2, 10, 8), lam(skin));
    head.scale.set(1, 1.05, 0.95); head.position.set(0, 63.4, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5, 9.6), lam(skin));
    jaw.position.set(0, 59.8, 1.2);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.7, 1.2),
      new THREE.MeshLambertMaterial({ color: o.eye || 0xffcf5a, emissive: 0xff9a3a }));
    eye.position.set(0, 64.4, 6.5);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(10.4, 1.3, 1.2), lam(0x1b1512));
    brow.position.set(0, 66.8, 6.2);
    const hatBrim = new THREE.Mesh(new THREE.ConeGeometry(19.5, 5.2, 12), lam(hat));
    hatBrim.position.set(0, 70.3, 0);
    const hatTop = new THREE.Mesh(new THREE.ConeGeometry(9.6, 8.4, 12), lam(hat));
    hatTop.position.set(0, 75.4, 0);
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(10.2, 1.0, 4, 12), lam(trim, 0x221808));
    hatBand.rotation.x = Math.PI / 2; hatBand.position.set(0, 71.5, 0);

    // 手臂：肩部枢轴，袖 + 袖口 + 手
    function mkArm(side){
      const grp = new THREE.Group(); grp.position.set(side * 13.2, 51, 0.5);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.2, 17.5, 6), lam(coat));
      sleeve.position.y = -8.6;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 3, 6), lam(trim, 0x1a1408));
      cuff.position.y = -16.6;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(3.2, 6, 5), lam(skin));
      hand.position.y = -20.2;
      grp.add(sleeve, cuff, hand);
      return grp;
    }
    const armL = mkArm(-1), armR = mkArm(1);

    // 武器：握柄 + 护手 + 刀身 + 刀尖
    const bladeM = new THREE.Group();
    bladeM.position.set(14.6, 29.2, 4.6);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 9, 6), lam(0x2a1c14));
    grip.position.y = 4.5;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.2, 2.8), lam(trim, 0x2a1e08));
    guard.position.y = 9.2;
    const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 27, 1.3), lam(blade, 0x1c2226));
    bladeBody.position.y = 23.5;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.5, 7, 4), lam(blade, 0x1c2226));
    tip.position.y = 40.5; tip.rotation.y = Math.PI / 4;
    bladeM.add(grip, guard, bladeBody, tip);
    bladeM.rotation.x = 0.2;

    body.add(torso, hem, belt, buckle, lapelL, lapelR, yoke, scarf, pouch,
      head, jaw, eye, brow, hatBrim, hatTop, hatBand, legL, legR, armL, armR, bladeM);
    const sh = shadowMesh(72); g.add(sh);
    g.userData = { body:body, legL:legL, legR:legR, armL:armL, armR:armR, blade:bladeM, head:head, hat:hatBrim, eye:eye, shadow:sh, baseY:0 };
    g.scale.setScalar(o.scale || 1);
    return g;
  }
  function makeDog(color){
    const g = new THREE.Group();
    const c = color == null ? 0x8f4b6b : color;
    const b = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 13), lam(c));
    b.position.y = 20;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(8.2, 8, 6), lam(c));
    chest.scale.set(1.1, 1, 1); chest.position.set(9.5, 21, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 8, 6), lam(c));
    neck.rotation.z = -0.7; neck.position.set(16.5, 26.5, 0);
    const h = new THREE.Mesh(new THREE.BoxGeometry(12.5, 10.5, 10.5), lam(c));
    h.position.set(22, 30, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, 6.2), lam(0x2a1a1e));
    snout.position.set(29.4, 27.6, 0);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(2.8, 7, 4), lam(0x2a1a22));
    earL.position.set(20, 37, 3.6); earL.rotation.z = 0.25;
    const earR = earL.clone(); earR.position.z = -3.6; earR.rotation.z = -0.25;
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 1.4),
      new THREE.MeshLambertMaterial({ color: 0xffcf5a, emissive: 0xff8a3a }));
    e1.position.set(27.6, 32, 5.2);
    const e2 = e1.clone(); e2.position.z = -5.2;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(5.4, 1.4, 4, 8), lam(0x8a2e22, 0x2a0c08));
    collar.rotation.x = Math.PI / 2; collar.position.set(16.2, 26, 0);
    const t = new THREE.Mesh(new THREE.BoxGeometry(14, 3.6, 3.6), lam(c));
    t.position.set(-19, 25, 0); t.rotation.z = 0.45;
    // 前后腿分组，各带两条
    const mkLegs = function(x){
      const grp = new THREE.Group(); grp.position.set(x, 14, 0);
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(4, 13, 4), lam(0x2a1a22)); l1.position.set(0, -6, 4.2);
      const l2 = new THREE.Mesh(new THREE.BoxGeometry(4, 13, 4), lam(0x2a1a22)); l2.position.set(0, -6, -4.2);
      grp.add(l1, l2);
      return grp;
    };
    const l1 = mkLegs(-10), l2 = mkLegs(11);
    g.add(b, chest, neck, h, snout, earL, earR, e1, e2, collar, t, l1, l2, shadowMesh(50));
    g.userData = { body:b, legL:l1, legR:l2, head:h, shadow:g.children[g.children.length - 1], baseY:0 };
    return g;
  }
  function makeBossModel(b){
    const def = (typeof BOSS_MAP !== 'undefined' && BOSS_MAP[b.bossId]) || null;
    const color = b.color || (def && def.color) || 0x7d2f2a;
    const scale = (b.scale || (def && def.scale) || 1.1) * 1.15;
    const g = makeHuman({ coat: color, trim: 0xd8b45a, skin: 0x9a7050, hat: 0x1a1414, blade: 0xe8e2d0, scale: scale, eye: 0xff5a3c });
    // BOSS 标记：披风 + 肩甲
    const cape = box(31, 38, 3, 0x1a0f10); cape.position.set(0, 30, -12.4); g.userData.body.add(cape);
    const capeTrim = box(32, 4, 3.4, 0xb8933f, 0x241808); capeTrim.position.set(0, 11.4, -12.6); g.userData.body.add(capeTrim);
    const pauldronL = box(13, 7, 17, 0x2a1a1a); pauldronL.position.set(-14.5, 54, 0); g.userData.body.add(pauldronL);
    const pauldronR = box(13, 7, 17, 0x2a1a1a); pauldronR.position.set(14.5, 54, 0); g.userData.body.add(pauldronR);
    const glow = glowSprite(color, 180, .22); glow.position.set(0, 50, 0); g.add(glow);
    const B = g.userData.body;
    const id = b.bossId || '';
    if(id === 'tieta'){
      const hammer = box(36, 32, 28, 0x3a4248); hammer.position.set(24, 30, 12); B.add(hammer);
      const band = box(38, 6, 30, 0x59636a); band.position.set(24, 30, 12); B.add(band);
      const handle = box(5, 48, 5, 0x2a2018); handle.position.set(24, 46, 12); B.add(handle);
      const guard = box(56, 12, 28, 0x3a4248); guard.position.set(0, 58, 0); B.add(guard);
    } else if(id === 'shuigui'){
      const hair = box(24, 40, 8, 0x1a2220); hair.position.set(0, 52, -8); B.add(hair);
      const trident = box(4, 84, 4, 0x3f6b6a); trident.position.set(22, 40, 10); B.add(trident);
      const bar = box(22, 4, 4, 0x3f6b6a); bar.position.set(22, 82, 10); B.add(bar);
      const p1 = box(3, 18, 3, 0x6fd8b8, 0x1a4a3e); p1.position.set(12, 92, 10); B.add(p1);
      const p2 = box(3, 18, 3, 0x6fd8b8, 0x1a4a3e); p2.position.set(22, 94, 10); B.add(p2);
      const p3 = box(3, 18, 3, 0x6fd8b8, 0x1a4a3e); p3.position.set(32, 92, 10); B.add(p3);
      const robe = box(30, 22, 22, 0x214a48); robe.position.set(0, 16, 0); B.add(robe);
    } else if(id === 'shuangdao'){
      const blade2 = new THREE.Group(); blade2.position.set(-14.6, 29.2, 4.6);
      const b2 = box(3.4, 27, 1.3, 0xe8e2d0, 0x1c2226); b2.position.y = 23.5;
      const g2 = box(8.6, 2.2, 2.8, 0xd8b45a); g2.position.y = 9.2;
      blade2.add(b2, g2); blade2.rotation.x = 0.2; B.add(blade2);
      const scarf = box(24, 8, 14, 0x8a3f6a); scarf.position.set(0, 56, 1); B.add(scarf);
    } else if(id === 'paowang'){
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 38, 10), lam(0x2a2a24));
      cannon.rotation.z = Math.PI/2; cannon.position.set(30, 40, 10); B.add(cannon);
      const muzzleRing = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 4, 10), lam(0x4a443a));
      muzzleRing.rotation.z = Math.PI/2; muzzleRing.position.set(47, 40, 10); B.add(muzzleRing);
      const sight = box(10, 8, 4, 0xe8b46a); sight.position.set(20, 56, 12); B.add(sight);
      const pack = box(20, 24, 12, 0x3a3226); pack.position.set(0, 38, -13); B.add(pack);
    } else if(id === 'shetou'){
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(2, 3.4, 98, 6), lam(0x4a6b3f));
      whip.rotation.z = .5; whip.position.set(22, 34, 8); B.add(whip);
      const mask = box(14, 16, 3, 0x2a3a24); mask.position.set(0, 63, 6.6); B.add(mask);
      const hood = box(24, 18, 14, 0x3a5634); hood.position.set(0, 64, -1); B.add(hood);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(9, 7, 12, 8), lam(0x6a5a32));
      basket.position.set(-12, 30, 2); B.add(basket);
    } else if(id === 'gouzi'){
      const hook = new THREE.Mesh(new THREE.TorusGeometry(12, 3.2, 6, 12, Math.PI*1.4), lam(0x8a8a78));
      hook.position.set(26, 30, 10); B.add(hook);
      const chain = box(3, 34, 3, 0x4a5a6a); chain.position.set(26, 48, 10); B.add(chain);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(7, 8, 6), lam(0xffb45e, 0xff8a3a));
      lamp.position.set(-20, 42, 10); B.add(lamp);
      const rope = new THREE.Mesh(new THREE.TorusGeometry(8, 1.6, 4, 10), lam(0x6a5a42));
      rope.position.set(-20, 51, 10); B.add(rope);
    } else if(id === 'wuchang'){
      const hat = new THREE.Mesh(new THREE.ConeGeometry(14, 30, 12), lam(0x1a0f14)); hat.position.set(0, 88, 0); B.add(hat);
      const hatBrim2 = box(34, 3, 34, 0x1a0f14); hatBrim2.position.set(0, 74, 0); B.add(hatBrim2);
      const staff = box(4, 116, 4, 0x2a1f24); staff.position.set(26, 36, 6); B.add(staff);
      const staffHead = new THREE.Mesh(new THREE.TorusGeometry(7, 2, 4, 8), lam(0xd8c8b0, 0x3a2a22));
      staffHead.position.set(26, 96, 6); B.add(staffHead);
      const mask = box(13, 16, 3, 0xd8c8b0); mask.position.set(0, 63, 6.6); B.add(mask);
    } else {
      const bigBlade = box(9, 56, 2, 0xe8e2d0, 0x1c2226); bigBlade.position.set(18, 48, 6); bigBlade.rotation.x = .2; B.add(bigBlade);
      const mantle = box(34, 12, 22, 0x4a1a18); mantle.position.set(0, 54, -3); B.add(mantle);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 2, 4, 8), lam(0xd8b45a, 0x4a3410));
      ring.position.set(18, 70, 6); B.add(ring);
    }
    addTeamMarker(g, 'enemy', 0xff4a3a, (b.h || 96) + 48, 48);
    return g;
  }

  /* ---------------- 场景同步 ---------------- */

  /* ---------------- 头顶短标签 / 队伍标记 / 宝箱模型 ---------------- */
  function makeLabelSprite(txt, color, size){
    const sc = size || 12;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture(txt, color, sc), transparent: true, depthWrite: false, depthTest: false, toneMapped: false
    }));
    sp.scale.set(sc * 7.2, sc * 2.1, 1);
    sp.renderOrder = 6;
    return sp;
  }
  function makeIconSprite(ch, color, size){
    const sc = size || 16;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textTexture(ch, color, sc), transparent: true, depthWrite: false, depthTest: false, toneMapped: false
    }));
    sp.scale.set(sc * 1.9, sc * 1.9, 1);
    sp.renderOrder = 7;
    return sp;
  }
  function addTeamMarker(g, kind, color, iconY, radius){
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 3.2, 6, 26),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .82, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI/2; ring.position.y = 2.2;
    g.add(ring);
    let icon = null;
    if(kind === 'ally'){
      icon = makeLabelSprite('友', '#35e099', 15);
      icon.position.y = iconY || 66;
      g.add(icon);
    }
    g.userData.teamRing = ring;
    g.userData.teamIcon = icon;
    g.userData.teamIconY = iconY || 72;
    g.userData.teamKind = kind;
    g.userData.teamColor = color;
    return g;
  }
  function chestStyle(type){
    if(type === 'ancient') return { body:0x082b24, lid:0x0d3a30, band:0x37e6b8, gem:0x2fe0b0, glow:0x2fe0b0, ring:0x37e6b8, label:'古老' };
    if(type === 'cursed') return { body:0x260a36, lid:0x370f4a, band:0xe05088, gem:0xd06aff, glow:0xb184ff, ring:0xd06aff, label:'禁忌' };
    return { body:0x3a210c, lid:0x4a2a10, band:0xffb23c, gem:0xffa63c, glow:0xffb45e, ring:0xffb23c, label:'普通' };
  }
  function makeChestModel(c, opt){
    opt = opt || {};
    const st = chestStyle(c && c.type);
    const type = opt.type || (c && c.type) || 'normal';
    const g = new THREE.Group();

    // 底座滑木 + 箱体 + 包边
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(50, 4, 34), lam(0x140e09));
    plinth.position.y = 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(46, 22, 30), lam(st.body));
    base.position.y = 15;
    const bandL = boxBasic(4.6, 23, 31, st.band); bandL.position.set(-13.5, 15, 0);
    const bandR = boxBasic(4.6, 23, 31, st.band); bandR.position.set(13.5, 15, 0);
    const studs = new THREE.Group();
    [[-13.5, 27.2], [13.5, 27.2], [-13.5, 4.2], [13.5, 4.2]].forEach(function(p){
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.5, 5, 4), new THREE.MeshBasicMaterial({ color: st.gem, toneMapped: false }));
      s.position.set(p[0], p[1], 15.6); studs.add(s);
    });

    // 弧顶盖：以箱后沿为枢轴
    const lid = new THREE.Group();
    lid.position.set(0, 26, -15);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.2, 46.4, 10, 1, false, 0, Math.PI), lam(st.lid));
    arch.rotation.z = Math.PI / 2;
    arch.position.set(0, 0, 15);
    lid.add(arch);
    [-13.5, 13.5].forEach(function(bx){
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(15.5, 1.5, 4, 10, Math.PI), new THREE.MeshBasicMaterial({ color: st.band, toneMapped: false }));
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(bx, 0, 15);
      lid.add(hoop);
    });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(47, 2.2, 30.6), lam(st.band, 0x1a1206));
    rim.position.y = 0.8; lid.add(rim);

    // 锁扣 + 钥匙孔
    const lock = boxBasic(9.5, 12, 3.6, st.band); lock.position.set(0, 21.5, 15.6);
    const keyhole = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.4, 1.2), new THREE.MeshBasicMaterial({ color: 0x120d09, toneMapped: false }));
    keyhole.position.set(0, 21.2, 17.5);

    // 浮在箱顶的宝石
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(8.5, 0),
      new THREE.MeshBasicMaterial({ color: st.gem, toneMapped: false }));
    gem.position.set(0, 52, 0); gem.rotation.y = Math.PI / 4;

    g.add(plinth, base, bandL, bandR, studs, lid, lock, keyhole, gem, shadowMesh(76));
    if(type === 'ancient'){
      const cap = new THREE.Mesh(new THREE.CircleGeometry(7.5, 8), new THREE.MeshBasicMaterial({ color: st.gem, toneMapped: false }));
      cap.position.set(0, 44.5, 0); cap.rotation.x = -Math.PI / 2; g.add(cap);
      const capRing = new THREE.Mesh(new THREE.TorusGeometry(10.5, 1.3, 4, 12), new THREE.MeshBasicMaterial({ color: st.band, toneMapped: false }));
      capRing.position.set(0, 44.2, 0); capRing.rotation.x = -Math.PI / 2; g.add(capRing);
    } else if(type === 'cursed'){
      const spike = new THREE.Mesh(new THREE.ConeGeometry(6.5, 17, 4), lam(0x8a4ac0, 0x2a0a3a));
      spike.position.y = 46; g.add(spike);
      const spike2 = new THREE.Mesh(new THREE.ConeGeometry(5, 12, 4), lam(0xd06aff, 0x3a104a));
      spike2.position.set(-15, 40, 0); g.add(spike2);
      const spike3 = spike2.clone(); spike3.position.x = 15; g.add(spike3);
      const smoke = glowSprite(0xb184ff, 70, .18); smoke.position.y = 26; g.add(smoke);
    }
    const glow = glowSprite(opt.glow || st.glow, type === 'tutorial' ? 160 : 130, type === 'tutorial' ? .34 : .22);
    glow.position.y = 30; g.add(glow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(32, 3, 6, 26),
      new THREE.MeshBasicMaterial({ color: opt.glow || st.ring, transparent: true, opacity: .72,
        depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 2.0; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(14, 26, 120, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: opt.glow || st.glow, transparent: true, opacity: c && c.type === 'normal' ? .05 : .13,
        side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    beam.position.y = 60; g.add(beam);
    g.userData = { lid: lid, glow: glow, ring: ring, beam: beam, label: null, gem: gem, style: st, type: type };
    return g;
  }

  function setEntity(g, x, y, z){
    g.position.set(x, GROUND - y, z);
  }
  function animateHuman(g, e, dt, opt){
    const u = g.userData;
    if(!u) return;
    const jy = e.jy || 0;
    g.position.set(e.x, GROUND - e.y - jy, (opt && opt.z) || 0);
    if(u.shadow) u.shadow.position.y = 0.6 + jy;
    const f = (e.facing == null ? 1 : e.facing);
    g.rotation.y = f > 0 ? Math.PI/2 : -Math.PI/2;
    const air = jy > 2;
    const walk = !air && (Math.abs(e.vx || 0) > 8 || (e.state === 'charge') || (e.state === 'dash')) ? 1 : 0;
    const sp = (e.animT || 0) * (air ? 6 : 10);
    const swing = Math.sin(sp) * (walk ? .92 : .08);
    u.legL.rotation.x = swing;
    u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 1.05;
    u.armR.rotation.x = swing * .95;
    u.body.position.y = (walk ? Math.abs(Math.sin(sp)) * 3.1 : (air ? 0 : Math.sin((e.animT || 0) * 2) * 1.2));
    if(air){
      // 腾空：收腿、摆臂、身体前倾
      const k = clamp((e.jvy || 0) / 520, -1, 1);
      u.legL.rotation.x = -0.72 + k * 0.2; u.legR.rotation.x = 0.42 - k * 0.2;
      u.armL.rotation.x = -0.95 - k * 0.25; u.armR.rotation.x = 0.85 - k * 0.2;
      u.body.rotation.x = 0.16 * (k > 0 ? 1 : -0.4);
    } else if(u.body.rotation.x){ u.body.rotation.x *= 0.7; }
    // 攻击
    if(e.swing || (e.type === 'boss' && (e.mode === 'dash' || e.mode === 'charge'))){
      u.armR.rotation.x = -1.5 + Math.sin((e.animT || 0) * 24) * .5;
      u.blade.rotation.x = -1.1;
    } else {
      u.blade.rotation.x = 0.2;
    }
    // 受击闪白
    const flash = (e.flash || 0) > 0;
    const hurt = (e.hurtT || 0) > 0;
    u.body.children.forEach(function(m){
      if(!m.material) return;
      if(m.material.emissive) m.material.emissive.setHex(flash ? 0x665544 : (hurt ? 0x330000 : 0x000000));
    });
    if(u.eye && u.eye.material && u.eye.material.emissive) u.eye.material.emissive.setHex(0xff8a3a);
    if(u.teamRing){
      u.teamRing.material.opacity = .62 + (Math.sin(t * 3.2 + e.x * .01) * .5 + .5) * .24;
      u.teamRing.scale.setScalar(1 + Math.sin(t * 3.2 + e.x * .01) * .08);
    }
    if(u.teamIcon) u.teamIcon.position.y = u.teamIconY + Math.sin(t * 2.4 + e.x * .02) * 2;
    // 精英光环
    if(e.elite && !u.aura){
      u.aura = glowSprite(0xe0503c, 120, .25); u.aura.position.y = 20; g.add(u.aura);
    }
    if(u.aura) u.aura.visible = !!e.elite;
    // 死亡
    if(e.dead) g.visible = false;
    else g.visible = true;
  }

  function animateDog(g, e, dt){
    const u = g.userData; if(!u) return;
    const jy = e.jy || 0;
    g.position.set(e.x, GROUND - e.y - jy, 0);
    if(u.shadow) u.shadow.position.y = 0.6 + jy;
    g.rotation.y = (e.facing == null ? 1 : e.facing) > 0 ? Math.PI/2 : -Math.PI/2;
    const sp = (e.animT || 0) * 16;
    if(jy > 2){
      const k = clamp((e.jvy || 0) / 520, -1, 1);
      u.legL.rotation.x = -0.65 + k * 0.2; u.legR.rotation.x = 0.55 - k * 0.2;
      u.body.position.y = 2.5;
    } else {
      u.legL.rotation.x = Math.sin(sp) * .5; u.legR.rotation.x = -Math.sin(sp) * .5;
      u.body.position.y = Math.abs(Math.sin(sp)) * 1.4;
    }
    if(u.teamRing){ u.teamRing.material.opacity = .62 + (Math.sin(t * 3.5 + e.x*.01)*.5+.5)*.24; u.teamRing.scale.setScalar(1 + Math.sin(t*3.5)*.07); }
    if(u.teamIcon) u.teamIcon.position.y = u.teamIconY + Math.sin(t*2.2)*2;
    if(e.dead) g.visible = false;
  }

  function syncMap(list, map, make, update){
    const seen = new Set();
    for(let i=0;i<list.length;i++){
      const e = list[i];
      if(!e || e.dead){ continue; }
      seen.add(e);
      let g = map.get(e);
      if(!g){ g = make(e); if(!g) continue; map.set(e, g); entityRoot.add(g); }
      update(g, e, i);
    }
    map.forEach(function(g, e){
      if(!seen.has(e)){ entityRoot.remove(g); map.delete(e); disposeTree(g); }
    });
  }

  function makeBulletMesh(color){
    const m = new THREE.Mesh(new THREE.SphereGeometry(3.2, 6, 5), new THREE.MeshBasicMaterial({ color: color || 0xffd9a0 }));
    return m;
  }

  /* ---------------- 每帧同步 ---------------- */
  function sync(G, dt){
    if(!scene) return;
    last = dt;
    t += dt;
    const mobile = isMobile();
    rainBase = (quality === 'low') ? 160 : (mobile ? 300 : 620);
    if(rainBase > rainMax) rainBase = rainMax;

    // 世界元素动画
    if(waterMat) waterMat.uniforms.uTime.value = t;
    if(moon){ moon.position.x = (camX == null ? 1700 : camX) + 430; moon.position.y = 980; moon.material.opacity = .5 + Math.sin(t*.3)*.06; }
    updateRain(dt, G);
    updateLanterns(G);

    if(mode === 'menu' || !G){
      entityRoot.visible = false;
      menuRoot.visible = true;
      for(const arc of slashArcs) arc.visible = false;
      if(muzzle) muzzle.visible = false;
      if(qteRing) qteRing.visible = false;
      animateMenu(dt);
      updateLights(null);
      return;
    }
    entityRoot.visible = true;
    menuRoot.visible = false;

    // 相机（严格跟角色位置，鼠标不参与）
    const vx = G.vx || 0;
    let freeNx = 0, freeNy = 0;
    if(freeViewMode && (typeof pmode === 'undefined' || pmode === 'desktop')){
      const sw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
      const sh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 720;
      freeNx = clamp(((pointer.sx || sw/2) / sw - .5) * 2, -1, 1);
      freeNy = clamp(((pointer.sy || sh/2) / sh - .5) * 2, -1, 1);
    }
    let targetX = G.x + clamp(vx * 0.26, -100, 100);
    if(freeViewMode) targetX = G.x + freeNx * 620;
    if(camX === null) camX = targetX;
    camX += (targetX - camX) * Math.min(1, dt * 4.2);
    // 背后视角的朝向只跟「持续移动方向」走：站着原地转身不甩镜头，换向要按住一小会儿才绕到背后
    const mvDir = (vx > 35) ? 1 : (vx < -35 ? -1 : 0);
    if(mvDir && mvDir !== followTgt){
      walkHold += dt;
      if(walkHold > 0.24){ followTgt = mvDir; walkHold = 0; }
    } else walkHold = 0;
    followDir += (followTgt - followDir) * Math.min(1, dt * 2.6);
    const jumpY = clamp((GROUND - (G.y || GROUND)) * 0.22, 0, 90);
    camY = 380 + jumpY;
    const shake = (G.shakeT > 0) ? G.shakeMag : 0;
    const sx = shake ? rand(-shake, shake) : 0;
    const sy = shake ? rand(-shake, shake) : 0;
    const hitZoom = (G.hitstop > 0) ? 8 : 0;
    const dm = (aspect < 1) ? clamp(1.1 / aspect, 1, 1.45) : 1;
    let swingKick = 0, swingPunch = 0;
    if(G.swing && (typeof shakeOn === 'undefined' || shakeOn)){
      const k = clamp((G.swing.t || 0) / Math.max(0.05, G.swing.dur || .17), 0, 1);
      const power = G.swing.big ? 1.6 : 1;
      swingKick = (G.swing.dir || 1) * (1 - k) * 22 * power;
      swingPunch = (1 - k) * 14 * power;
    }
    // 三种视角：平行视角 / 背后视角（跟随移动方向）/ 第一人称
    let px, py, pz, lx, ly, lz;
    if(viewMode === 'back'){
      px = camX - followDir * 560 * dm; py = 315; pz = 420 * dm;
      lx = camX + followDir * 260; ly = 110; lz = -40;
      py += jumpY * 0.4;
      if(freeViewMode){ py += freeNy * 150; ly += freeNy * 55; }
      camera.position.set(px + sx + swingKick, py + sy, pz - hitZoom - swingPunch);
      camera.lookAt(lx + sx*0.3 + swingKick*0.5, ly + sy*0.2, lz);
    } else if(viewMode === 'first'){
      // 第一人称：镜头贴在主角眼睛位置，朝面朝方向看；主角身体隐藏
      const fdir = (G.facing || 1);
      const lift = GROUND - (G.y || GROUND);
      px = G.x + fdir * 18; py = lift + 68; pz = 42;
      lx = G.x + fdir * 900; ly = lift + 22; lz = 16;
      if(freeViewMode){ py += freeNy * 150; ly += freeNy * 55; }
      camera.position.set(px + swingKick * 0.4, py + sy * 0.5, pz - hitZoom * 0.5);
      camera.lookAt(lx + swingKick * 0.5, ly + sy * 0.2, lz);
    } else {
      px = camX + 30; py = 330 + jumpY; pz = 1000 * dm;
      lx = camX + 110; ly = 150; lz = -40;
      if(freeViewMode){ py += freeNy * 150; ly += freeNy * 55; }
      camera.position.set(px + sx + swingKick, py + sy, pz - hitZoom - swingPunch);
      camera.lookAt(lx + sx*0.3 + swingKick*0.5, ly + sy*0.2, lz);
    }
    camera.updateProjectionMatrix();

    updateLights(G);

    // 玩家
    if(!playerMesh){
      playerMesh = makeHuman({ coat:0x10181b, trim:0xc9a227, skin:0xb98a63, hat:0x1a2226, blade:0xdce6ee });
      addTeamMarker(playerMesh, 'player', 0xffcf5a, 0, 26);
    }
    entityRoot.add(playerMesh);
    playerMesh.visible = !G.over || G.hp > 0;
    playerMesh.userData.body.visible = (viewMode !== 'first');
    animateHuman(playerMesh, {
      x:G.x, y:G.y, facing:G.facing, vx:G.vx, animT:G.time,
      flash:G.flash, hurtT:G.hurtT, swing:G.swing, state:G.dashT > 0 ? 'charge' : ''
    }, dt, { z:0 });
    playerMesh.userData.shadow.visible = true;
    // 冲刺残影
    playerMesh.userData.body.rotation.z = (G.dashT > 0) ? -0.25 * G.facing : (G.hurtT > 0 ? -0.12 : 0);
    // 刀光弧 / 枪口火光
    const sw = G.swing;
    for(let i=0;i<slashArcs.length;i++){
      const arc = slashArcs[i];
      if(sw && !sw.gun){
        const k = clamp((sw.t || 0) / Math.max(0.05, sw.dur || .17), 0, 1);
        arc.visible = true;
        arc.position.set(G.x, GROUND - G.y + 34, 18 + i*2);
        arc.rotation.z = (sw.dir || 1) > 0 ? (-1.25 + k * 2.4) : (Math.PI + 1.25 - k * 2.4);
        const sc = (sw.big ? 1.5 : 1) * (0.55 + k * 1.05) * (1 + i*0.12);
        arc.scale.setScalar(sc);
        arc.material.opacity = (1 - k) * (i === 0 ? .95 : .55);
      } else arc.visible = false;
    }
    if(muzzle){
      const gun = sw && sw.gun && (sw.t || 0) < 0.09;
      muzzle.visible = !!gun;
      if(gun){
        muzzle.position.set(G.x + (G.facing||1)*34, GROUND - G.y + 40, 24);
        muzzle.scale.setScalar(58 + Math.random()*22);
        muzzle.material.opacity = .95;
      }
    }
    // 结印环
    if(qteRing){
      const on = window.QTE && QTE.isActive();
      qteRing.visible = !!on;
      if(on){ qteRing.position.set(G.x, 1.5, 0); qteRing.rotation.z = t * 1.2; qteRing.scale.setScalar(1 + Math.sin(t*6)*.05); }
    }

    syncTutorial(G);

    // 敌人
    syncMap(G.enemies || [], groups.enemies,
      function(e){
        let g;
        if(e.type === 'boss'){ g = makeBossModel(e); }
        else if(e.kind === 'dog'){ g = makeDog(e.color || 0x8f4b6b); addTeamMarker(g, 'enemy', 0xff4a3a, 58, 26); }
        else {
          g = makeHuman({ coat:e.color || 0xb4473c, trim:0x2a1a1a, skin:0x8a6a52, hat:0x15181a, blade:0xd8c8b0, scale: e.kind === 'brute' ? 1.35 : 1 });
          const B = g.userData.body;
          if(e.kind === 'shield'){
            const sh = box(8, 46, 36, 0x4a5a66); sh.position.set(15, 34, 7); B.add(sh);
            const rim = box(2, 48, 38, 0x8a9aa4); rim.position.set(18, 34, 7); B.add(rim);
          } else if(e.kind === 'gunner'){
            const rifle = box(4, 4, 40, 0x2a2018); rifle.position.set(15, 42, 16); B.add(rifle);
          } else if(e.kind === 'thrower'){
            const bag = new THREE.Mesh(new THREE.SphereGeometry(9, 8, 6), lam(0x5a4a2a)); bag.position.set(-10, 34, -6); B.add(bag);
          } else if(e.kind === 'bomber'){
            const belly = new THREE.Mesh(new THREE.SphereGeometry(12, 8, 6), lam(0xa83c3c)); belly.position.set(0, 34, 6); B.add(belly);
            const fuse = box(3, 12, 3, 0xe8b46a); fuse.position.set(0, 68, 0); B.add(fuse);
          } else if(e.kind === 'assassin'){
            const hood = new THREE.Mesh(new THREE.ConeGeometry(14, 14, 10), lam(0x2a1a34)); hood.position.set(0, 66, 0); B.add(hood);
            const blade2 = box(2, 26, 1.4, 0xd8c8b0); blade2.position.set(-12, 38, 5); B.add(blade2);
          } else if(e.kind === 'brute'){
            const fistL = box(12, 12, 12, 0x5a3428); fistL.position.set(-15, 26, 6); B.add(fistL);
            const fistR = box(12, 12, 12, 0x5a3428); fistR.position.set(15, 26, 6); B.add(fistR);
          }
          addTeamMarker(g, 'enemy', 0xff4a3a, (e.h || 54) + 26, 30);
        }
        g.userData.entity = e;
        return g;
      },
      function(g, e){
        if(e.type === 'boss'){
          animateHuman(g, e, dt, { z:0 });
          g.scale.setScalar((e.scale || 1.1) * 1.15 * (e.phase >= 2 ? 1.08 : 1));
          // BOSS 起手预警
          if(e.telegraph > 0){
            if(!g.userData.warn){ g.userData.warn = glowSprite(0xff5a3c, 160, .28); g.userData.warn.position.y = 40; g.add(g.userData.warn); }
            g.userData.warn.visible = true; g.userData.warn.material.opacity = .20 + .30 * (1 - clamp(e.telegraph/0.7,0,1));
          } else if(g.userData.warn){ g.userData.warn.visible = false; }
          // 地面预警圈 marks
          syncMarks(e.marks || []);
        } else if(e.kind === 'dog'){
          animateDog(g, e, dt);
        } else {
          animateHuman(g, e, dt, { z:0 });
          if(g.userData.warn) g.userData.warn.visible = false;
          g.scale.setScalar(e.kind === 'brute' ? 1.25 : 1);
        }
        if(e.dead) g.visible = false;
      });
    // 清理 marks（无 boss 时隐藏）
    if(!G.boss) syncMarks([]);

    // 帮手 / 临时帮手
    syncMap((G.helpers || []).concat(G.allies || []), groups.helpers,
      function(h){
        const g = makeHuman({ coat: h.role === 'heal' ? 0x2f5a4a : (h.role === 'ranged' ? 0x4a4a2a : 0x2a3f4a),
          trim:0x6fd8b8, skin:0x9a7658, hat:0x162022, blade:0xb8d8d0, scale:0.82 });
        addTeamMarker(g, 'ally', 0x5ff0b0, 70, 28);
        return g;
      },
      function(g, h){
        animateHuman(g, { x:h.x, y:h.y, facing:h.facing, vx:0, animT:(t + h.x*0.01), flash:h.flash || 0, hurtT:0, swing:h.swing }, dt, { z:-16 });
        if(h.dead) g.visible = false;
      });

    // 宝箱（普通/古老/禁忌三型明显区分）
    syncMap(G.chests || [], groups.chests,
      function(c){ return makeChestModel(c); },
      function(g, c){
        g.position.set(c.x, 0, -6);
        g.rotation.y = Math.sin((c.t || t) + c.x) * .06;
        g.userData.lid.rotation.x = -0.02;
        g.userData.glow.material.opacity = .20 + Math.sin(t*2 + c.x)*.07;
        if(g.userData.ring){
          g.userData.ring.rotation.z = t * (c.type === 'cursed' ? 1.4 : .55);
          g.userData.ring.material.opacity = .34 + (Math.sin(t*2.6 + c.x)*.5+.5)*.22;
        }
        if(g.userData.beam){
          g.userData.beam.material.opacity = (c.type === 'normal' ? .035 : .085) + (Math.sin(t*1.8 + c.x)*.5+.5)*.03;
        }
        if(g.userData.gem){ g.userData.gem.rotation.y = t * 1.6; g.userData.gem.position.y = 46 + Math.sin(t*2.2 + c.x)*2; }
        if(g.userData.label) g.userData.label.position.y = 68 + Math.sin(t*2 + c.x)*2.5;
      });

    // 拾取物
    syncMap(G.pickups || [], groups.pickups,
      function(){
        const m = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 2.4, 10), lam(0xffcf5a, 0x6a4a10));
        m.rotation.z = Math.PI/2;
        return m;
      },
      function(g, p){ g.position.set(p.x, GROUND - p.y, -10); g.rotation.y = t * 4; g.rotation.z = Math.PI/2; });

    // 子弹
    syncMap(G.bullets || [], groups.bullets,
      function(b){ return makeBulletMesh(b.parry ? 0xffe9a3 : 0xffd9a0); },
      function(g, b){ g.position.set(b.x, GROUND - b.y, -8); });
    syncMap(G.ebullets || [], groups.ebullets,
      function(b){ return makeBulletMesh(b.color || 0xff7b4a); },
      function(g, b){ g.position.set(b.x, GROUND - b.y, -8); });

    // 尖刺
    syncMap(G.spikes || [], groups.spikes,
      function(){ return new THREE.Mesh(new THREE.ConeGeometry(7, 18, 5), lam(0x8a7a5a)); },
      function(g, s){ g.position.set(s.x, 9, -4); g.rotation.y = t*2; });

    syncParts(G);
    syncTexts(G);
  }

  function syncMarks(list){
    if(!marks.length) return;
    for(let i=0;i<marks.length;i++) marks[i].visible = false;
    for(let i=0;i<Math.min(list.length, marks.length); i++){
      const m = list[i], ring = marks[i];
      ring.visible = true;
      ring.position.set(m.x, 1.4, -4);
      const s = (m.r || 60) * (m.pulse ? (1 + Math.sin(t*12)*.08) : 1);
      ring.scale.setScalar(s);
      ring.material.opacity = .25 + .35 * clamp((m.t || 0) / .8, 0, 1);
      ring.material.color.setHex(m.color || 0xff5a3c);
    }
  }


  function syncTutorial(G){
    if(!tutRoot) return;
    if(!G || !G.tut){ tutRoot.visible = false; return; }
    tutRoot.visible = true;
    const tx = (G.tut.target && G.tut.target.x) || (G.x + 300);
    const pulse = 1 + Math.sin(t * 4.2) * .07;
    tutRing.position.set(tx, 1.6, -2);
    tutRing.scale.setScalar(pulse);
    tutRing.material.opacity = .55 + Math.sin(t * 4.2) * .18;
    tutBeam.position.set(tx, 75, -6);
    tutBeam.material.opacity = .05 + (Math.sin(t * 2.2) * .5 + .5) * .04;
    tutArrow.position.set(tx, 102 + Math.sin(t * 3) * 6, -4);
    tutArrow.rotation.y = t * 1.1;
    tutTargetLabel.position.set(tx, 130 + Math.sin(t * 2) * 3, -4);
    if(G.dummy && G.dummy.hp > 0){
      tutDummy.visible = true;
      tutDummy.position.set(G.dummy.x, 0, -8);
      const l = tutDummyLabel;
      if(l) l.position.y = 86 + Math.sin(t * 2 + 1) * 2;
    } else {
      tutDummy.visible = false;
    }
    if(G.tutChest){
      tutChest.visible = true;
      tutChest.position.set(G.tutChest.x, 0, -8);
      const ready = !!G.tut.ready;
      tutChest.userData.glow.material.opacity = ready ? .50 : .28;
      tutChest.userData.glow.scale.setScalar(ready ? 190 : 150);
      tutChest.userData.ring.material.opacity = ready ? .7 : .38;
      tutChest.userData.ring.rotation.z = t * .7;
      if(tutChest.userData.label) tutChest.userData.label.position.y = 66 + Math.sin(t * 2.4) * 3;
    } else {
      tutChest.visible = false;
    }
  }

  function hexRgb(hex){
    const h = (typeof hex === 'string') ? hex : '#ffffff';
    if(colorCache[h]) return colorCache[h];
    let v = h.replace('#','');
    if(v.length === 3) v = v[0]+v[0]+v[1]+v[1]+v[2]+v[2];
    const n = parseInt(v,16);
    const out = [((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255];
    colorCache[h] = out; return out;
  }
  function syncParts(G){
    if(!particlePts || !particleGeo) return;
    const src = G.parts || [];
    const n = Math.min(src.length, PMAX);
    for(let i=0;i<n;i++){
      const p = src[i];
      particlePos[i*3] = p.x;
      particlePos[i*3+1] = GROUND - p.y;
      particlePos[i*3+2] = 4;
      const rgb = hexRgb(p.color);
      particleCol[i*3] = rgb[0]; particleCol[i*3+1] = rgb[1]; particleCol[i*3+2] = rgb[2];
      const sizeWorld = (p.kind === 'ring') ? ((p.r0 || 6) + (p.grow || 120) * (1 - p.life/(p.max||.36))) : ((p.size || 3) * 3.2);
      particleSize[i] = (p.kind === 'ring') ? sizeWorld * 0.9 : sizeWorld * 2.6;
      particleAlpha[i] = clamp(p.life / (p.max || .9), 0, 1) * .9;
    }
    particleGeo.setDrawRange(0, n);
    particleGeo.attributes.position.needsUpdate = true;
    particleGeo.attributes.color.needsUpdate = true;
    particleGeo.attributes.size.needsUpdate = true;
    particleGeo.attributes.alpha.needsUpdate = true;
    particlePts.visible = n > 0;
  }

  function textTexture(txt, color, size){
    if(!env.textCache) env.textCache = new Map();
    const key = txt + '|' + color + '|' + size;
    if(env.textCache.has(key)) return env.textCache.get(key);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.font = 'bold ' + Math.round(30 + size) + 'px "Microsoft YaHei", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.75)';
    g.strokeText(txt, 128, 34); g.fillStyle = color; g.fillText(txt, 128, 34);
    const tx = new THREE.CanvasTexture(c);
    tx.encoding = THREE.sRGBEncoding;
    env.textCache.set(key, tx);
    if(env.textCache.size > 180) env.textCache.delete(env.textCache.keys().next().value);
    return tx;
  }
  function syncTexts(G){
    const src = G.texts || [];
    const seen = new Set();
    for(let i=0;i<src.length;i++){
      const p = src[i]; seen.add(p);
      let s = groups.texts.get(p);
      if(!s){
        s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(p.txt, p.color, p.size), transparent:true, depthWrite:false }));
        s.scale.set(150, 38, 1);
        groups.texts.set(p, s); entityRoot.add(s);
      }
      s.position.set(p.x, GROUND - p.y, 12);
      s.material.opacity = clamp(p.life / (p.max || .9), 0, 1);
    }
    groups.texts.forEach(function(s, p){
      if(!seen.has(p)){ entityRoot.remove(s); groups.texts.delete(p); }
    });
  }

  /* ---------------- 雨 / 灯 / 菜单 ---------------- */
  function updateRain(dt, G){
    if(!rain || !rainPos) return;
    const camx = camX == null ? 0 : camX;
    const n = rainBase;
    for(let i=0;i<n;i++){
      rainPos[i*6+1] -= 620 * dt;
      rainPos[i*6+4] = rainPos[i*6+1] - 26;
      if(rainPos[i*6+1] < -60){
        const x = camx + rand(-900, 900);
        const y = rand(420, 760);
        const z = rand(-400, 260);
        rainPos[i*6] = x; rainPos[i*6+1] = y; rainPos[i*6+2] = z;
        rainPos[i*6+3] = x + 3; rainPos[i*6+4] = y - 26; rainPos[i*6+5] = z;
      }
    }
    rainGeo.setDrawRange(0, n*2);
    rainGeo.attributes.position.needsUpdate = true;
    rain.position.x = 0;
  }
  function updateLanterns(G){
    const camx = camX == null ? 0 : camX;
    let near = [];
    for(let i=0;i<lanterns.length;i++){
      const d = Math.abs(lanterns[i].x - camx);
      if(d < 800) near.push(lanterns[i]);
    }
    near.sort(function(a,b){ return Math.abs(a.x-camx) - Math.abs(b.x-camx); });
    for(let i=0;i<lights.length;i++){
      const l = lights[i];
      if(near[i]){ l.position.set(near[i].x, 250, -90); l.intensity = 1.15; }
      else l.intensity = 0.2;
    }
    for(let i=0;i<lanterns.length;i++){
      const on = (G && G.nightMod && G.nightMod.id === 'blackout') ? (i % 3 === 0) : true;
      lanterns[i].mesh.visible = true;
      lanterns[i].mesh.children[1].material.emissiveIntensity = on ? 1 : .2;
      lanterns[i].mesh.children[1].material.color.setHex(on ? 0xffc06a : 0x6a4a24);
    }
  }
  function updateLights(G){
    const dark = G && G.nightMod && G.nightMod.id === 'blackout';
    scene.fog = new THREE.FogExp2(0x050b0d, dark ? 0.00075 : 0.0005);
  }
  let camX = null, camY = 340, followDir = 1, followTgt = 1, walkHold = 0;
  function animateMenu(dt){
    menuWalk += Math.max(0, dt || 0) * 30;
    if(menuWalk > 2850) menuWalk = 520;
    const x = menuWalk;
    camX = x;
    camera.position.set(x + 180, 440 + Math.sin(t*.2)*14, 980);
    camera.lookAt(x + 260, 190, -120);
    if(menuGuy){
      menuGuy.position.set(x, 0, 20);
      menuGuy.rotation.y = Math.PI/2;          // 面向 +x，向前走
      const u = menuGuy.userData;
      const sp = t * 9;
      u.legL.rotation.x = Math.sin(sp) * .85;
      u.legR.rotation.x = -Math.sin(sp) * .85;
      u.armL.rotation.x = -Math.sin(sp) * .95;
      u.armR.rotation.x = Math.sin(sp) * .95;
      u.body.position.y = Math.abs(Math.sin(sp)) * 2.6;
      if(u.blade) u.blade.rotation.x = .2 + Math.sin(sp) * .05;
    }
  }

  function disposeTree(g){
    if(!g) return;
    g.traverse(function(o){
      if(o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
      if(o.material){
        if(Array.isArray(o.material)) o.material.forEach(function(m){ m.dispose(); });
        else o.material.dispose();
      }
    });
  }

  /* ---------------- 初始化 / 渲染 ---------------- */
  function init(canvas){
    if(typeof THREE === 'undefined') return false;
    try{
      canvasEl = canvas;
      const mobile = isMobile();
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !mobile, powerPreference: 'high-performance' });
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.55;
      renderer.setClearColor(0x04080a, 1);
      aspect = window.innerWidth / window.innerHeight;
      W3 = window.innerWidth; H3 = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      if(quality === 'low') dpr = 1;
      renderer.setPixelRatio(dpr);
      renderer.setSize(W3, H3, false);
      entityRoot = null; playerMesh = null;
      buildWorld();
      env.textCache = new Map();
      resize();
      if(!bound){
        bound = true;
        canvas.addEventListener('webglcontextlost', function(e){ e.preventDefault(); }, false);
        canvas.addEventListener('webglcontextrestored', function(){ try{ resize(); }catch(err){} }, false);
      }
      return true;
    }catch(e){
      console.error('[3D] init failed', e);
      return false;
    }
  }
  let playerMesh = null;

  function resize(){
    if(!renderer || !camera || !canvasEl) return;
    W3 = Math.max(320, window.innerWidth);
    H3 = Math.max(320, window.innerHeight);
    aspect = W3 / H3;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(W3, H3, false);
  }

  function setFreeView(on){
    freeViewMode = !!on;
  }
  function setView(v){
    viewMode = (v === 'back' || v === 'first') ? v : 'side';
  }
  function setMode(m){
    const prev = mode;
    mode = m || 'menu';
    if(mode === 'menu'){ camX = null; }
    if(mode === 'game' && prev !== 'game' && typeof G !== 'undefined' && G){ followDir = followTgt = G.facing || 1; walkHold = 0; }
  }
  function render(dt){
    if(!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    if(dt > 0){
      fps = fps * .92 + (1/dt) * .08;
      if(fps < 46 && autoScale > .72){ lowT += dt; if(lowT > 2.2){ autoScale = Math.max(.72, autoScale - .12); renderer.setPixelRatio(dpr * autoScale); lowT = 0; } }
      else if(fps > 56 && autoScale < 1){ autoScale = Math.min(1, autoScale + .04); renderer.setPixelRatio(dpr * autoScale); }
    }
  }
  function setQuality(q){
    quality = q || 'auto';
    if(!renderer) return;
    const mobile = isMobile();
    let base = mobile ? 1.5 : 2;
    if(quality === 'high') base = 2;
    if(quality === 'low') base = 1;
    if(quality === 'auto') base = mobile ? 1.5 : 2;
    dpr = Math.min(window.devicePixelRatio || 1, base);
    autoScale = 1;
    renderer.setPixelRatio(dpr);
    resize();
  }
  function screenToWorld(clientX, clientY){
    if(!camera || !canvasEl || !raycaster) return null;
    const r = canvasEl.getBoundingClientRect();
    const nx = ((clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const ny = -((clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    raycaster.setFromCamera({ x:nx, y:ny }, camera);
    const pt = new THREE.Vector3();
    if(raycaster.ray.intersectPlane(planeZ0, pt)) return { x: pt.x, y: GROUND - pt.y };
    return null;
  }
  function shake(){}
  function debugModels(){
    const out = {};
    if(playerMesh){ out.player = playerMesh.userData.body.children.map(function(m){ return (m.material&&m.material.color?m.material.color.getHexString():'?') + '/' + (m.material&&m.material.emissive?m.material.emissive.getHexString():'?'); }); }
    const eg = groups.enemies.values().next();
    if(!eg.done && eg.value && eg.value.userData && eg.value.userData.body){ out.enemy = eg.value.userData.body.children.map(function(m){ return (m.material&&m.material.color?m.material.color.getHexString():'?') + '/' + (m.material&&m.material.emissive?m.material.emissive.getHexString():'?'); }); }
    out.flash = (typeof G !== 'undefined' && G) ? G.flash : null;
    out.hurt = (typeof G !== 'undefined' && G) ? G.hurtT : null;
    return out;
  }
  function debugMenu(){
    if(!menuGuy) return null;
    return { walk:+menuWalk.toFixed(1), x:+menuGuy.position.x.toFixed(1), rot:+menuGuy.rotation.y.toFixed(2),
      legL:+menuGuy.userData.legL.rotation.x.toFixed(2), legR:+menuGuy.userData.legR.rotation.x.toFixed(2),
      camX:+camera.position.x.toFixed(1), visible:menuRoot.visible };
  }
  function debugTeams(){
    const out = { enemies:[], helpers:[], player:null };
    groups.enemies.forEach(function(g){
      const u=g.userData||{}; if(!u.teamRing) return;
      out.enemies.push({kind:u.teamKind, ring:'#'+(u.teamRing.material.color.getHexString()), iconY:u.teamIcon?Math.round(u.teamIcon.position.y):null, iconVis:u.teamIcon?u.teamIcon.visible:null});
    });
    groups.helpers.forEach(function(g){
      const u=g.userData||{}; if(!u.teamRing) return;
      out.helpers.push({kind:u.teamKind, ring:'#'+(u.teamRing.material.color.getHexString()), iconY:u.teamIcon?Math.round(u.teamIcon.position.y):null, iconVis:u.teamIcon?u.teamIcon.visible:null});
    });
    if(playerMesh){ const u=playerMesh.userData; out.player={ring:u.teamRing?'#'+u.teamRing.material.color.getHexString():null, icon:!!u.teamIcon}; }
    return out;
  }
  function debugFX(){
    return { swing: (typeof G !== 'undefined' && G && G.swing) ? {t:G.swing.t,dur:G.swing.dur,dir:G.swing.dir,gun:!!G.swing.gun} : null,
      arcs: slashArcs.map(function(a){ const v=a.position.clone().project(camera); return {v:a.visible,o:+(a.material.opacity||0).toFixed(2),s:+(a.scale.x||0).toFixed(2),p:[Math.round(a.position.x),Math.round(a.position.y),Math.round(a.position.z)], ndc:[+v.x.toFixed(2),+v.y.toFixed(2)], parent:!!a.parent, rootVis:root?root.visible:null, frust:a.frustumCulled}; }),
      muzzle: muzzle ? muzzle.visible : null, parts: (typeof G !== 'undefined' && G) ? G.parts.length : 0, enemies: (typeof G !== 'undefined' && G) ? G.enemies.length : 0 };
  }
  function debugMetrics(){
    if(!renderer) return { fps:0, calls:0, triangles:0, dpr:dpr, autoScale:autoScale };
    return { fps: Math.round(fps), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr:dpr, autoScale:autoScale, quality:quality,
      view: viewMode, followDir: +followDir.toFixed(2), bodyVis: playerMesh ? playerMesh.userData.body.visible : null,
      cam: camera ? { x:Math.round(camera.position.x), y:Math.round(camera.position.y), z:Math.round(camera.position.z) } : null,
      camX: camX==null?null:Math.round(camX), mode: mode, sceneKids: scene ? scene.children.length : 0 };
  }

  return {
    init, setMode, setView, setFreeView, sync, render, resize, setQuality, screenToWorld,
    shake, debugMetrics, debugModels, debugFX, debugTeams, debugMenu,
    get ready(){ return !!renderer; }
  };
})();

window.Renderer3D = Renderer3D;
