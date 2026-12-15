import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky, buildEnvironment } from './render/sky.js';
import { createPipeline, QUALITY } from './render/pipeline.js';
import { buildCourtyard } from './world/courtyard.js';
import { buildNature } from './world/nature.js';
import { loadProps } from './world/props.js';
import { createInput } from './game/input.js';
import { createPlayer, attachPlayerModel } from './game/player.js';
import { collectColliders, resolveCircle } from './game/collision.js';
import { createChores, TOTAL_TIME } from './game/tasks.js';
import { createChoreWorld } from './game/choreWorld.js';
import { createHud } from './ui/hud.js';
import { createMenus } from './ui/menus.js';
import { createSfx } from './audio/sfx.js';
import { createSettings, loadBest, saveBest, isTutorialDone, markTutorialDone } from './game/settings.js';
import { createGuide } from './game/guide.js';
import { createMarkers } from './game/markers.js';
import { createCameraRig } from './game/cameraRig.js';
import { createParticles } from './game/particles.js';
import { createCampaign } from './game/campaign.js';
import { createDucks } from './game/ducks.js';
import { createWorkPoses } from './game/workPoses.js';
import { createDayDecor } from './world/dayDecor.js';
import { saveDayProgress, loadDayProgress, clearDayProgress } from './game/progress.js';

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
  // 阴影按需更新：静态院子不需要每帧重算，按画质档位隔帧刷新（见主循环末尾）
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const SHADOW_EVERY = { high: 1, med: 2, low: 3 };     // 每隔几帧刷新一次阴影
  const shadow = { frame: 0, updates: 0, dirty: true };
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
  // 预设机位：?view=yard|overview|stove|gate|gateIn
  const VIEWS = {
    yard: { pos: [6.8, 3.6, 7.6], target: [-1.2, 1.1, -3.2] },
    overview: { pos: [0, 26, 21], target: [0, 0, -1.5] },
    stove: { pos: [4.0, 1.9, 8.4], target: [6.4, 0.9, 5.4] },
    gate: { pos: [1.2, 2.4, 15.5], target: [0, 1.3, 4.0] },
    gateIn: { pos: [0.6, 2.2, 3.6], target: [0, 1.5, 9.6] },     // 从院里看院门（春联、红灯笼在这一面）
    ducks: { pos: [3.6, 1.1, 7.0], target: [1.95, 0.2, 4.9] }      // 鸭子近景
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

  // 载入带骨骼动画的 CC0 角色（Quaternius Farmer）；失败则保留程序化角色
  try {
    await attachPlayerModel(player, '/assets/models/farmer.gltf');
  } catch (e) {
    console.warn('角色模型加载失败，改用程序化角色：', e.message);
  }
  // 程序化劳作姿态（提水 / 抱衣 / 添柴）：叠在骨骼动画之上
  const workPoses = createWorkPoses(player);

  const particles = createParticles(scene);
  const choreWorld = createChoreWorld({ yard, player, particles });   // 水缸、灶火、手上的东西
  scene.add(choreWorld.group);

  const { boxes } = collectColliders([yard, nature, props, choreWorld.group]);
  // 每天的视觉差异（纯程序化装饰）：会临时往碰撞列表里加盒子，所以要放在收集之后
  const decor = createDayDecor({ scene, particles, boxes });
  // 兜底：即使墙体碰撞盒失效，角色也出不了院子
  const BOUNDS = { minX: -10.9, maxX: 10.9, minZ: -11.0, maxZ: 9.0 };
  const input = createInput();

  /* ---------------- 家务循环与多日进度 ---------------- */
  const settings = createSettings();
  const campaign = createCampaign();
  // ?day=N 可以直接跳到第 N 天（调试/验证用，不受解锁限制）
  const urlDay = Number(params.get('day'));
  if (urlDay >= 1 && urlDay <= campaign.total) campaign.debugSelect(urlDay);
  let day = campaign.day(campaign.current);
  let chores = createChores(day.time, day.tasks);
  const hud = createHud(
    () => { restart(); setMode('playing'); },
    () => { campaign.select(Math.min(campaign.total, day.day + 1)); loadDay(campaign.current); openDayIntro(); },
    () => startEnding()
  );
  const sfx = createSfx();
  sfx.setVolume(settings.volume);
  sfx.setMuted(settings.muted);
  sfx.setMusicVolume(settings.music);
  sfx.setAmbient(settings.ambient);
  const ducks = createDucks({ objects: props.userData.ducks ?? [], sfx, grain: choreWorld.grainCenter });
  const guide = createGuide({ firstRun: !isTutorialDone() });
  const markers = createMarkers(scene);
  const cameraRig = createCameraRig(camera, controls, boxes);
  let mode = 'title';                 // 'title' | 'playing' | 'paused' | 'ending'
  let yaw = player.root.rotation.y;
  let wasFinished = false;
  let fireOn = false;
  let stepDist = 0;
  let saveAcc = 0;                    // 局内进度定时存档的计时
  let workAcc = 0;                    // 读条过程中"笃笃"声的间隔计时
  let endingT = 0;
  let best = loadBest();
  let lastResult = { best: null, isNew: false, day: day.day, unlockedNext: false, allDone: false, nextDay: false };

  /** 换到第 n 天：重建家务逻辑（任务子集与时长不同）。不清当天存档——只是切过去看看 */
  function loadDay(n) {
    day = campaign.day(n);
    chores = createChores(day.time, day.tasks);
    restart({ keepSave: true });
  }

  function openDayIntro() {
    menus.setDay(day, { resume: !!loadDayProgress(day.day) });
    menus.show('day', 'title');
  }

  function setMode(next) {
    mode = next;
    document.body.classList.toggle('title', mode === 'title');
    document.body.classList.toggle('ending', mode === 'ending');
    controls.autoRotate = mode === 'title';
    controls.autoRotateSpeed = 0.5;
    if (mode !== 'playing') { hud.setGuide(''); hud.setArrow(null); }
  }

  // 浏览器要求用户手势后才能出声：首次按键/点击时解锁
  const unlockAudio = () => sfx.unlock();
  addEventListener('keydown', unlockAudio, { once: true });
  addEventListener('pointerdown', unlockAudio, { once: true });

  /** 重开当天。keepSave=true 时保留局内存档（切换天数、读档时用） */
  function restart({ keepSave = false } = {}) {
    if (!keepSave) clearDayProgress(day.day);
    chores.restart();
    choreWorld.reset();
    particles.reset();
    ducks.reset();
    decor.apply(day.day);
    shadow.dirty = true;                     // 场景重置过，阴影重算一次
    sfx.setFire(false);
    fireOn = false;
    player.root.position.set(START.x, 0, START.z);
    yaw = Math.PI;
    player.root.rotation.y = yaw;
    stepDist = 0;
    saveAcc = 0;
    wasFinished = false;
    lastResult = { best, isNew: false, day: day.day, unlockedNext: false, allDone: false, nextDay: false };
    hud.invalidate();
    applyDusk(0);
  }

  /* ---------------- 局内进度存档（刷新 / 切走后回来可以接着做） ---------------- */
  function saveProgress() {
    if (mode !== 'playing' || chores.finished) return;
    saveDayProgress(day.day, {
      chores: chores.serialize(),
      world: choreWorld.serialize(),
      player: {
        x: +player.root.position.x.toFixed(2),
        z: +player.root.position.z.toFixed(2),
        yaw: +yaw.toFixed(3)
      }
    });
  }

  function restoreProgress(saved) {
    restart({ keepSave: true });
    chores.restore(saved.chores);
    choreWorld.restore(saved.world);
    choreWorld.setCarrying(chores.holding());
    fireOn = !!saved.world?.flame;
    sfx.setFire(fireOn, choreWorld.firePos);
    const p = saved.player;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      player.root.position.set(p.x, 0, p.z);
      yaw = Number.isFinite(p.yaw) ? p.yaw : Math.PI;
      player.root.rotation.y = yaw;
    }
    applyDusk(chores.snapshot().dusk);
  }

  /** 开始当天：上次做到一半就先读档，否则从头来 */
  function startDay() {
    const saved = loadDayProgress(day.day);
    if (saved) restoreProgress(saved);
    else restart();
  }

  /** 切走窗口 / 标签页时自动暂停（并先把进度存下来） */
  function autoPause() {
    if (mode !== 'playing' || chores.finished) return;
    saveProgress();
    setMode('paused');
    menus.show('pause');
  }
  addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
  addEventListener('pagehide', () => saveProgress());

  /* ---------------- 通关结局：镜头绕院子转一圈，配爷爷最后一篇日记 ---------------- */
  const endingEl = document.getElementById('ending');
  function startEnding() {
    endingT = 0;
    decor.apply(5);                          // 结局一律用年关的院子
    shadow.dirty = true;
    sfx.setFire(true, choreWorld.firePos);
    setMode('ending');
    menus.hide();
    document.getElementById('result').hidden = true;
    endingEl.hidden = false;
    endingEl.querySelectorAll('p').forEach((p, i) => { p.style.animationDelay = `${0.5 + i * 1.6}s`; });
  }

  function stopEnding() {
    endingEl.hidden = true;
    setMode('title');
    loadDay(campaign.current);
    if (followCam) {
      camera.position.set(START.x, 2.6, START.z + 4.4);
      controls.target.set(START.x, 1.25, START.z);
    }
    menus.show('title');
  }
  document.getElementById('ending-back').onclick = stopEnding;

  /* ---------------- 天色：随剩余时间从黄昏走到天黑 ---------------- */
  // 灯笼点光与窗户自发光随天色变亮（先记下基准亮度）
  const lanterns = [];
  const glowMats = new Map();
  yard.traverse(o => {
    if (o.isPointLight) lanterns.push([o, o.intensity]);
    if (o.isMesh && o.material?.emissive) glowMats.set(o.material, o.material.emissiveIntensity);
  });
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
    for (const [light, base] of lanterns) light.intensity = base * (1 + p * 1.6);
    for (const [mat, base] of glowMats) mat.emissiveIntensity = base * (1 + p * 1.2);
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
    shadow.dirty = true;                     // 阴影贴图换了尺寸，下一帧强制重算
    document.querySelectorAll('#q button').forEach(b => b.classList.toggle('on', b.dataset.q === name));
  }

  /* ---------------- 性能监测与自动降档 ----------------
     不指定 ?q= 时启用：每 2 秒算一次真实帧率，连续两个窗口低于 28 fps 就降一档
     （高 → 中 → 低），只降不升，避免来回抖动。手动点画质按钮或带 ?q= 会关闭自动。 */
  const ORDER = ['high', 'med', 'low'];
  const LABEL = { high: '高', med: '中', low: '低' };
  const urlQ = params.get('q');
  const perf = {
    quality: 'high',
    auto: !urlQ && settings.quality === 'auto',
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
    if (!el) return;
    el.hidden = !text;
    el.textContent = text;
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

  /** 应用画质设置：'auto' 从高画质起步并允许自动降档，否则固定档位 */
  function applyQualitySetting(q, { silent = false } = {}) {
    if (q === 'auto') {
      perf.auto = true;
      perf.quality = 'high';
      setQuality('high');
      if (!silent) noteAuto('自动画质：帧率偏低时会自动降档');
    } else {
      perf.auto = false;
      perf.quality = q;
      setQuality(q);
      if (!silent) noteAuto('');
    }
  }

  function chooseQuality(q) {
    settings.setQuality(q);
    applyQualitySetting(q);
    menus.clearPinned();
  }

  document.querySelectorAll('#q button').forEach(b => { b.onclick = () => chooseQuality(b.dataset.q); });

  const menus = createMenus({
    settings,
    best,
    pinned: urlQ,
    campaign,
    onStart: () => openDayIntro(),
    onBegin: () => { startDay(); setMode('playing'); menus.hide(); },
    onSelectDay: (n) => { campaign.select(n); loadDay(n); menus.sync(); },
    onResume: () => { setMode('playing'); menus.hide(); },
    onRestart: () => { restart(); setMode('playing'); menus.hide(); },
    onQuality: (q) => chooseQuality(q),
    onVolume: (v) => { settings.setVolume(v); sfx.setVolume(v); },
    onMuted: (m) => { settings.setMuted(m); sfx.setMuted(m); },
    onMusic: (v) => { settings.setMusic(v); sfx.setMusicVolume(v); },
    onAmbient: (on) => { settings.setAmbient(on); sfx.setAmbient(on); }
  });

  applyQualitySetting(urlQ ?? settings.quality, { silent: true });
  decor.apply(day.day);                 // 标题界面就先把当天的装饰摆上
  setMode('title');
  menus.show('title');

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
  const offset = new THREE.Vector3(), goal = new THREE.Vector3(), proj = new THREE.Vector3();
  let elapsed = 0;
  let waveTimer = 2;

  renderer.setAnimationLoop(() => {
    trackPerf(performance.now());
    const dt = Math.min(clock.getDelta(), 0.05);
    const pos = player.root.position;
    const playing = mode === 'playing';
    const paused = mode === 'paused';

    /* Esc：暂停 / 继续（结算后不再暂停）；结局演出时回到标题 */
    if (input.wasPressed('pause')) {
      if (mode === 'playing' && !chores.finished) { setMode('paused'); menus.show('pause'); }
      else if (mode === 'paused') { setMode('playing'); menus.hide(); }
      else if (mode === 'ending') stopEnding();
    }

    if (!paused) for (const m of props.userData.mixers ?? []) m.update(dt);

    let speed = 0;
    let workPoi = null;                   // 正在按住读条的交互点（给劳作姿态用）
    if (playing) {
      /* 操控：方向相对相机朝向（结算后冻结移动） */
      const frozen = chores.finished;
      const ax = input.axis();
      let vx = 0, vz = 0;
      if (!frozen && (ax.x || ax.z)) {
        camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        right.crossVectors(fwd, UP);
        vx = fwd.x * ax.z + right.x * ax.x;
        vz = fwd.z * ax.z + right.z * ax.x;
        const len = Math.hypot(vx, vz) || 1;
        vx /= len; vz /= len;
      }
      speed = (vx || vz) ? (input.running ? 4.2 : 2.1) : 0;
      if (speed > 0) {
        const px = pos.x, pz = pos.z;
        const r = resolveCircle(pos.x + vx * speed * dt, pos.z + vz * speed * dt, player.radius, boxes);
        pos.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, r.x));
        pos.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, r.z));
        // 脚步：每走约 0.7 米响一次，并扬起一点尘土
        stepDist += Math.hypot(pos.x - px, pos.z - pz);
        if (stepDist >= 0.7) {
          stepDist = 0;
          sfx.step(input.running);
          particles.burst(pos.x, 0.05, pos.z, 2, { color: 0x9a8468, vSpeed: 0.35, hSpeed: 0.35, grav: 0.4, life: 0.45, size: 0.05, opacity: 0.3 });
        }
        // 平滑转向移动方向
        let d = Math.atan2(vx, vz) - yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        yaw += d * Math.min(1, dt * 12);
        player.root.rotation.y = yaw;
      }

      /* 家务：按住交互读条、计时 */
      elapsed += dt;
      chores.update(dt);
      const h = chores.hold(dt, pos.x, pos.z, input.held('interact'));
      if (h) {
        workPoi = h.done ? null : h.poiId;
        if (h.started) {
          // 添柴有专门的俯身姿态，不再叠加通用交互动作
          if (h.poiId !== 'stove') player.playInteract?.();
          workAcc = 0;
        }
        if (h.done) {
          const ev = h.ev;
          choreWorld.apply(ev);
          if (ev.poi === 'ducks') ducks.feed();
          sfx.interact();
          if (ev.poi === 'stove') { fireOn = true; sfx.setFire(true, choreWorld.firePos); }
          if (guide.firstRun) { guide.finishTutorial(); markTutorialDone(); }
          saveProgress();
        } else {
          // 读条过程中每隔一会儿给一声轻响
          workAcc += dt;
          if (workAcc >= 0.32) { workAcc = 0; sfx.work(); }
          // 站着读条时自动转向交互点（自己还在走就不转）
          if (speed === 0) {
            const aim = h.poiId === 'stove' ? choreWorld.firePos : h.poi;
            let d = Math.atan2(aim.x - pos.x, aim.z - pos.z) - yaw;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            yaw += d * Math.min(1, dt * 8);
            player.root.rotation.y = yaw;
          }
        }
      }
      if (input.wasPressed('restart')) restart();
      if (fireOn && Math.random() < dt * 7) sfx.crackle();
      // 局内进度定时存档（交互后已经存过一次，这里兜底）
      saveAcc += dt;
      if (saveAcc >= 2) { saveAcc = 0; saveProgress(); }
    }
    player.animate(dt, speed);
    // 劳作姿态：提水 / 抱衣 / 添柴，叠在动画之上（要在动画之后、手持物更新之前）
    workPoses.update(dt, {
      holding: chores.holding(),
      working: workPoi,
      firePos: choreWorld.firePos,
      bundleBox: choreWorld.bundleBox()
    });

    // 标题界面：角色隔一会儿挥个手
    if (mode === 'title') {
      waveTimer -= dt;
      if (waveTimer <= 0) { waveTimer = 7; player.playWave?.(); }
    }

    /* 结算：提示音 + 最佳成绩存档 + 多日进度 */
    const snap = chores.snapshot();
    if (snap.finished && !wasFinished) {
      sfx.settle(snap.result.grade);
      const saved = saveBest(snap.result);
      best = saved.best;
      const rec = campaign.record(day.day, snap.result.stars);
      clearDayProgress(day.day);          // 当天已结算，局内存档作废
      lastResult = {
        best: saved.best, isNew: saved.isNew,
        day: day.day,
        unlockedNext: rec.unlockedNext,
        allDone: rec.allDone,
        nextDay: rec.unlockedNext && day.day < campaign.total
      };
      menus.setBest(best);
    }
    wasFinished = snap.finished;

    applyDusk(mode === 'ending' ? 1 : snap.dusk);
    if (!paused) {
      choreWorld.update(dt, elapsed);
      particles.update(dt);
      ducks.update(dt, pos);
      decor.update(dt);
    }

    /* 目标提示、世界标记、屏幕方向箭头 */
    const showTargets = playing && !snap.finished;
    const g = guide.compute(snap, pos.x, pos.z);
    markers.update(dt, showTargets ? g.targets : []);
    hud.setGuide(showTargets ? g.text : '');
    if (showTargets && g.nearest) {
      proj.set(g.nearest.x, 1.2, g.nearest.z).project(camera);
      const behind = proj.z > 1;
      const onScreen = !behind && Math.abs(proj.x) < 0.9 && Math.abs(proj.y) < 0.88;
      if (onScreen) {
        hud.setArrow(null);
      } else {
        let x = proj.x, y = proj.y;
        if (behind) { x = -x; y = -y; }
        const k = 0.86 / Math.max(Math.abs(x), Math.abs(y), 1e-3);
        hud.setArrow({ x: x * k, y: y * k, angle: Math.atan2(y, x), dist: g.nearest.d });
      }
    } else {
      hud.setArrow(null);
    }

    if (mode !== 'ending') {
      hud.render(snap, playing ? chores.promptAt(pos.x, pos.z) : null, chores.fmt, lastResult);
    }
    input.endFrame();

    /* 结局演出：镜头绕院子慢慢转，红纸屑飘落 */
    if (mode === 'ending') {
      endingT += dt;
      const a = 0.5 + endingT * 0.11;
      camera.position.set(Math.sin(a) * 15, 7.5, Math.cos(a) * 15 + 1);
      controls.target.set(0, 1.4, 0.5);
      if (Math.random() < dt * 5) {
        particles.spawn({
          x: (Math.random() - 0.5) * 16, y: 5 + Math.random() * 2, z: (Math.random() - 0.5) * 16,
          vx: 0.3, vy: -0.55, vz: 0.15, grav: 0, life: 6, size: 0.035, color: 0xd8302a, opacity: 0.9, floor: true
        });
      }
    }

    /* 相机跟随 + 避障：目标点跟着角色，保留鼠标拖动环绕 */
    if (followCam && mode !== 'ending') {
      offset.subVectors(camera.position, controls.target);
      goal.set(pos.x, 1.25, pos.z);
      controls.target.lerp(goal, 1 - Math.exp(-dt * 10));
      camera.position.copy(controls.target).add(offset);
      if (mode === 'title') {
        // 标题界面是展示镜头：不做避障（否则会被拉得很近，院里的东西显得巨大），
        // 只保证环绕半径不小于 4.2 米——这个半径下镜头始终在院内、墙头之上
        const len = offset.length();
        if (len > 1e-4) camera.position.copy(controls.target).addScaledVector(offset, Math.max(len, 4.2) / len);
      } else {
        cameraRig.update(dt);
      }
    }

    controls.update();
    // 听者跟着镜头走：灶火、鸭叫这些带定位的声音按与镜头的距离衰减
    camera.getWorldDirection(fwd);
    sfx.setListener(camera.position, fwd);

    /* 阴影按需更新：高档每帧、中档隔 1 帧、低档隔 2 帧；场景变化时（重开、换天、换画质、结局）强制刷新 */
    shadow.frame++;
    const every = SHADOW_EVERY[perf.quality] ?? 1;
    if (shadow.dirty || shadow.frame % every === 0) {
      renderer.shadowMap.needsUpdate = true;
      shadow.dirty = false;
      shadow.updates++;
    }

    pipeline.composer.render(dt);
  });
  window.__ready = true;
  window.__propsFailed = props.userData.failed ?? [];
  window.__game = {
    scene,                                      // 仅供自动化验证/调试读取
    camera,
    controls,
    player: { x: () => player.root.position.x, z: () => player.root.position.z, yaw: () => yaw },
    colliders: boxes.length,
    boxes,                                      // 仅供自动化验证读取
    followCam,
    get chores() { return chores; },              // 家务逻辑（换天会重建，用 getter 取当前实例）
    choreWorld,
    perf,                                        // 帧率与自动降档记录
    sfx,                                          // 音效（stats 供验证读取）
    settings,
    guide,
    markers,
    particles,                                  // 粒子池（spawned 计数供验证读取）
    campaign,                                   // 多日进度
    decor,                                      // 每日装饰（day / count 供验证读取）
    ducks,                                      // 鸭子行为（state() 供验证读取）
    workPoses,                                  // 劳作姿态（debug() 供验证读取）
    shadow,                                     // 阴影按需更新（frame / updates 供验证读取）
    progress: {                                 // 局内进度存档
      save: () => saveProgress(),
      has: () => !!loadDayProgress(day.day)
    },
    get day() { return { day: day.day, title: day.title, tasks: day.tasks, time: day.time }; },
    get playerModel() {                           // 骨骼动画角色是否已载入
      if (!player.model) return null;
      const a = player.model.actions;
      const w = (n) => (a[n] ? +a[n].getEffectiveWeight().toFixed(2) : 0);
      return {
        clips: player.model.clips,
        hand: !!player.anchors?.hand,
        chest: !!player.anchors?.chest,
        weights: { idle: w('Idle'), walk: w('Walk'), run: w('Run'), interact: w('Interact') }
      };
    },
    get mode() { return mode; },                 // 'title' | 'playing' | 'paused'
    get menu() { return menus.current; },
    get best() { return best; },
    teleport: (x, z) => player.root.position.set(x, 0, z)   // 仅供自动化验证
  };
}

start().catch(showError);
