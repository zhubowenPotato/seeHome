import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky, buildEnvironment } from './render/sky.js';
import { createPipeline, QUALITY } from './render/pipeline.js';
import { buildCourtyard } from './world/courtyard.js';
import { buildNature } from './world/nature.js';
import { loadProps } from './world/props.js';
import { createInput } from './game/input.js';
import { createPlayer } from './game/player.js';
import { collectColliders, resolveCircle } from './game/collision.js';
import { createChores, TOTAL_TIME } from './game/tasks.js';
import { createChoreWorld } from './game/choreWorld.js';
import { createHud } from './ui/hud.js';

/** 启动失败时给用户可见的提示，而不是留一个黑屏。 */
function showError(err) {
  const el = document.getElementById('err');
  if (el) {
    el.hidden = false;
    el.textContent = '启动失败：' + (err?.message ?? err);
  }
  console.error(err);
}

async function start() {
  /* ---------------- 渲染器 ---------------- */
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  /* ---------------- 场景与天空 ---------------- */
  const scene = new THREE.Scene();
  const sunDir = new THREE.Vector3(-0.62, 0.2, -0.76);       // 低角度夕阳方向
  const { mesh: skyMesh, material: skyMaterial } = createSky(sunDir);
  scene.add(skyMesh);
  scene.environment = buildEnvironment(renderer, skyMaterial);
  scene.environmentIntensity = 0.9;
  scene.fog = new THREE.FogExp2(0xc98f66, 0.008);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 600);
  // 预设机位：?view=yard|overview|stove|gate
  const VIEWS = {
    yard: { pos: [6.8, 3.6, 7.6], target: [-1.2, 1.1, -3.2] },
    overview: { pos: [0, 26, 21], target: [0, 0, -1.5] },
    stove: { pos: [4.0, 1.9, 8.4], target: [6.4, 0.9, 5.4] },
    gate: { pos: [1.2, 2.4, 15.5], target: [0, 1.3, 4.0] }
  };
  const params = new URLSearchParams(location.search);
  const viewName = params.get('view');
  const followCam = !viewName;                 // 不指定 ?view= 时用跟随相机
  const view = VIEWS[viewName] ?? VIEWS.yard;
  camera.position.set(...view.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...view.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  /* ---------------- 光照 ---------------- */
  const sun = new THREE.DirectionalLight(0xffb070, 3.0);
  sun.position.copy(sunDir).multiplyScalar(30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x7a86a8, 0x4a3828, 0.25));

  /* ---------------- 地面 ---------------- */
  function makeGroundTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#8a6f4d';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const v = Math.random() * 36 - 18;
      g.fillStyle = `rgba(${138 + v},${111 + v},${77 + v},${0.25 + Math.random() * 0.3})`;
      g.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.strokeStyle = 'rgba(60,45,30,0.35)';
    g.lineWidth = 9;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(-10, 150 + k * 70);
      g.bezierCurveTo(150, 160 + k * 60, 360, 190 + k * 40, 530, 200 + k * 50);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(40, 72),
    new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 0.95, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------------- 场景装配 ---------------- */
  const yard = buildCourtyard(scene);
  const nature = buildNature(scene);
  const props = await loadProps(scene);

  /* ---------------- 角色、碰撞与操控 ---------------- */
  const player = createPlayer();
  const START = { x: 0, z: 4.2 };
  player.root.position.set(START.x, 0, START.z);
  player.root.rotation.y = Math.PI;            // 面朝北屋（-Z）
  scene.add(player.root);

  const choreWorld = createChoreWorld({ yard, player });   // 水缸、灶火、手上的东西
  scene.add(choreWorld.group);

  const { boxes } = collectColliders([yard, nature, props, choreWorld.group]);
  // 兜底：即使墙体碰撞盒失效，角色也出不了院子
  const BOUNDS = { minX: -10.9, maxX: 10.9, minZ: -11.0, maxZ: 9.0 };
  const input = createInput();

  /* ---------------- 家务循环 ---------------- */
  const chores = createChores();
  const hud = createHud(() => restart());
  let yaw = player.root.rotation.y;

  function restart() {
    chores.restart();
    choreWorld.reset();
    player.root.position.set(START.x, 0, START.z);
    yaw = Math.PI;
    player.root.rotation.y = yaw;
    hud.invalidate();
    applyDusk(0);
  }

  /* ---------------- 天色：随剩余时间从黄昏走到天黑 ---------------- */
  const DUSK = {
    top: [new THREE.Color(0x243252), new THREE.Color(0x0e1528)],
    mid: [new THREE.Color(0xd07a4e), new THREE.Color(0x5c3340)],
    bot: [new THREE.Color(0xf2b47a), new THREE.Color(0x7a4038)],
    fog: [new THREE.Color(0xc98f66), new THREE.Color(0x4a3a44)]
  };
  function applyDusk(p) {
    const u = skyMaterial.uniforms;
    u.top.value.lerpColors(DUSK.top[0], DUSK.top[1], p);
    u.mid.value.lerpColors(DUSK.mid[0], DUSK.mid[1], p);
    u.bot.value.lerpColors(DUSK.bot[0], DUSK.bot[1], p);
    u.sunDisc.value = 3.0 * Math.pow(1 - p, 1.5);
    sunDir.set(-0.62, 0.2 - 0.17 * p, -0.76).normalize();   // 太阳下沉
    u.sunDir.value.copy(sunDir);
    sun.position.copy(sunDir).multiplyScalar(30);
    sun.intensity = 3.0 - 2.2 * p;
    scene.environmentIntensity = 0.9 - 0.35 * p;
    scene.fog.color.lerpColors(DUSK.fog[0], DUSK.fog[1], p);
    renderer.toneMappingExposure = 1.0 - 0.22 * p;
  }

  if (followCam) {
    camera.position.set(START.x, 2.6, START.z + 4.4);
    controls.target.set(START.x, 1.25, START.z);
  }

  /* ---------------- 后期与画质档位 ---------------- */
  const pipeline = createPipeline(renderer, scene, camera);
  let quality = QUALITY.high;
  function setQuality(name) {
    quality = QUALITY[name] ?? QUALITY.high;
    pipeline.applyQuality(quality);
    sun.shadow.mapSize.set(quality.shadow, quality.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    document.querySelectorAll('#q button').forEach(b => b.classList.toggle('on', b.dataset.q === name));
  }

  /* ---------------- 性能监测与自动降档 ----------------
     不指定 ?q= 时启用：每 2 秒算一次真实帧率，连续两个窗口低于 28 fps 就降一档
     （高 → 中 → 低），只降不升，避免来回抖动。手动点画质按钮或带 ?q= 会关闭自动。 */
  const ORDER = ['high', 'med', 'low'];
  const LABEL = { high: '高', med: '中', low: '低' };
  const perf = {
    quality: 'high',
    auto: !params.get('q'),
    fps: 0,
    frames: 0,
    acc: 0,
    slowWindows: 0,
    warmup: 2,          // 跳过着色器编译阶段
    last: performance.now(),
    downgrades: []
  };
  function noteAuto(text) {
    const el = document.getElementById('auto');
    if (el) { el.hidden = false; el.textContent = text; }
  }
  function trackPerf(now) {
    const real = (now - perf.last) / 1000;
    perf.last = now;
    if (perf.warmup > 0) { perf.warmup -= real; return; }
    perf.frames++;
    perf.acc += real;
    if (perf.acc < 2) return;
    perf.fps = perf.frames / perf.acc;
    perf.frames = 0;
    perf.acc = 0;
    if (!perf.auto) return;
    perf.slowWindows = perf.fps < 28 ? perf.slowWindows + 1 : 0;
    if (perf.slowWindows < 2) return;
    perf.slowWindows = 0;
    const i = ORDER.indexOf(perf.quality);
    if (i >= ORDER.length - 1) return;              // 已经是最低档
    perf.quality = ORDER[i + 1];
    perf.downgrades.push({ to: perf.quality, fps: +perf.fps.toFixed(1) });
    setQuality(perf.quality);
    noteAuto(`帧率偏低（${perf.fps.toFixed(0)} fps），已自动降到「${LABEL[perf.quality]}」画质`);
  }

  document.querySelectorAll('#q button').forEach(b => {
    b.onclick = () => {
      perf.auto = false;                            // 手动选择后不再自动降档
      perf.quality = b.dataset.q;
      setQuality(b.dataset.q);
      noteAuto('已手动固定画质，自动降档关闭');
    };
  });
  perf.quality = params.get('q') ?? 'high';
  setQuality(perf.quality);

  addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    pipeline.composer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------------- 循环 ---------------- */
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const offset = new THREE.Vector3(), goal = new THREE.Vector3();
  let elapsed = 0;

  renderer.setAnimationLoop(() => {
    trackPerf(performance.now());
    const dt = Math.min(clock.getDelta(), 0.05);
    for (const m of props.userData.mixers ?? []) m.update(dt);

    /* 操控：方向相对相机朝向 */
    const ax = input.axis();
    let vx = 0, vz = 0;
    if (ax.x || ax.z) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, UP);
      vx = fwd.x * ax.z + right.x * ax.x;
      vz = fwd.z * ax.z + right.z * ax.x;
      const len = Math.hypot(vx, vz) || 1;
      vx /= len; vz /= len;
    }
    const speed = (vx || vz) ? (input.running ? 4.2 : 2.1) : 0;
    const pos = player.root.position;
    if (speed > 0) {
      const r = resolveCircle(pos.x + vx * speed * dt, pos.z + vz * speed * dt, player.radius, boxes);
      pos.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, r.x));
      pos.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, r.z));
      // 平滑转向移动方向
      let d = Math.atan2(vx, vz) - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 12);
      player.root.rotation.y = yaw;
    }
    player.animate(dt, speed);

    /* 家务：交互、天色、结算 */
    elapsed += dt;
    chores.update(dt);
    if (input.wasPressed('interact')) {
      for (const ev of chores.interact(pos.x, pos.z)) choreWorld.apply(ev);
    }
    if (input.wasPressed('restart')) restart();
    const snap = chores.snapshot();
    applyDusk(snap.dusk);
    choreWorld.update(dt, elapsed);
    hud.render(snap, chores.promptAt(pos.x, pos.z), chores.fmt);
    input.endFrame();

    /* 相机跟随：目标点跟着角色，保留鼠标拖动环绕 */
    if (followCam) {
      offset.subVectors(camera.position, controls.target);
      goal.set(pos.x, 1.25, pos.z);
      controls.target.lerp(goal, 1 - Math.exp(-dt * 10));
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    pipeline.composer.render(dt);
  });
  window.__ready = true;
  window.__propsFailed = props.userData.failed ?? [];
  window.__game = {
    player: { x: () => player.root.position.x, z: () => player.root.position.z, yaw: () => yaw },
    colliders: boxes.length,
    boxes,                                      // 仅供自动化验证读取
    followCam,
    chores,                                     // 家务逻辑（验证用）
    choreWorld,
    perf,                                        // 帧率与自动降档记录
    teleport: (x, z) => player.root.position.set(x, 0, z)   // 仅供自动化验证
  };
}

start().catch(showError);
