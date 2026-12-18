import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky, buildAmbient } from './render/sky.js';
import { createPipeline } from './render/pipeline.js';
import { createDusk } from './render/dusk.js';
import { createQuality, SHADOW_EVERY } from './render/quality.js';
import { buildCourtyard } from './world/courtyard.js';
import { buildNature } from './world/nature.js';
import { buildGround } from './world/ground.js';
import { loadProps } from './world/props.js';
import { mergeStatic } from './world/kit.js';
import { createDayDecor } from './world/dayDecor.js';
import { createInput } from './game/input.js';
import { createPlayer, attachPlayerModel } from './game/player.js';
import { collectColliders, resolveCircle } from './game/collision.js';
import { createChores } from './game/tasks.js';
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
import { saveDayProgress, loadDayProgress, clearDayProgress } from './game/progress.js';
import { $, angDiff } from './core/util.js';

/** 启动失败时给用户可见的提示，而不是留一个黑屏。 */
function showError(err) {
  const el = $('err');
  if (el) {
    el.hidden = false;
    el.textContent = '启动失败：' + (err?.message ?? err);
  }
  console.error(err);
}

async function start() {
  /* ---------------- 渲染器 ---------------- */
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 阴影按需更新：静态院子不需要每帧重算（见主循环末尾）
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const shadow = { frame: 0, updates: 0, dirty: true };

  /* ---------------- 场景、天空、相机 ---------------- */
  const scene = new THREE.Scene();
  const sunDir = new THREE.Vector3(-0.62, 0.2, -0.76);       // 低角度夕阳方向
  const { mesh: skyMesh, material: skyMaterial } = createSky(sunDir);
  scene.add(skyMesh);
  const probe = await buildAmbient(renderer, skyMaterial);     // 球谐环境光，见 sky.js
  scene.add(probe);
  scene.fog = new THREE.FogExp2(0xc98f66, 0.008);

  // 预设机位：?view=yard|overview|stove|gate|gateIn|ducks
  const VIEWS = {
    yard: { pos: [6.8, 3.6, 7.6], target: [-1.2, 1.1, -3.2] },
    overview: { pos: [0, 26, 21], target: [0, 0, -1.5] },
    stove: { pos: [4.0, 1.9, 8.4], target: [6.4, 0.9, 5.4] },
    gate: { pos: [1.2, 2.4, 15.5], target: [0, 1.3, 4.0] },
    gateIn: { pos: [0.6, 2.2, 3.6], target: [0, 1.5, 9.6] },     // 从院里看院门（春联、红灯笼在这一面）
    ducks: { pos: [3.6, 1.1, 7.0], target: [1.95, 0.2, 4.9] }    // 鸭子近景
  };
  const params = new URLSearchParams(location.search);
  const viewName = params.get('view');
  const followCam = !viewName;                 // 不指定 ?view= 时用跟随相机
  const view = VIEWS[viewName] ?? VIEWS.yard;

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 600);
  camera.position.set(...view.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...view.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  /* ---------------- 光照与地面 ---------------- */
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

  buildGround(scene);

  /* ---------------- 场景装配 ---------------- */
  const yard = buildCourtyard(scene);
  const nature = buildNature(scene);
  const props = await loadProps(scene);

  /* ---------------- 角色、碰撞与操控 ---------------- */
  const player = createPlayer();
  const START = { x: 0, z: 4.2 };
  const BOUNDS = { minX: -10.9, maxX: 10.9, minZ: -11.0, maxZ: 9.0 };   // 兜底：即使墙体碰撞盒失效也出不了院子
  player.root.position.set(START.x, 0, START.z);
  player.root.rotation.y = Math.PI;            // 面朝北屋（-Z）
  scene.add(player.root);

  // 载入带骨骼动画的 CC0 角色（Quaternius Farmer）；失败则保留程序化角色
  try {
    await attachPlayerModel(player, '/assets/models/farmer.gltf');
  } catch (e) {
    console.warn('角色模型加载失败，改用程序化角色：', e.message);
  }
  const workPoses = createWorkPoses(player);   // 劳作姿态（提水 / 抱衣 / 添柴）：叠在骨骼动画之上

  const particles = createParticles(scene);
  const choreWorld = createChoreWorld({ yard, player, particles });   // 水缸、灶火、手上的东西
  scene.add(choreWorld.group);

  const { boxes } = collectColliders([yard, nature, props, choreWorld.group]);
  // 碰撞盒收集完之后再合批：合并会把网格烘焙成世界坐标，碰撞盒必须先按原结构取好
  scene.add(mergeStatic([yard, nature, props]));
  // 每天的视觉差异（纯程序化装饰）：会临时往碰撞列表里加盒子，所以要放在收集之后
  const decor = createDayDecor({ scene, particles, boxes });
  const input = createInput();

  /* ---------------- 家务循环与多日进度 ---------------- */
  const settings = createSettings();
  const campaign = createCampaign();
  // ?day=N 可以直接跳到第 N 天（调试/验证用，不受解锁限制）
  const urlDay = Number(params.get('day'));
  if (urlDay >= 1 && urlDay <= campaign.total) campaign.debugSelect(urlDay);
  let day = campaign.day(campaign.current);
  let chores = createChores(day.time, day.tasks);

  const sfx = createSfx();
  sfx.setVolume(settings.volume);
  sfx.setMuted(settings.muted);
  sfx.setMusicVolume(settings.music);
  sfx.setAmbient(settings.ambient);

  const ducks = createDucks({ objects: props.userData.ducks ?? [], sfx, grain: choreWorld.grainCenter });
  const guide = createGuide({ firstRun: !isTutorialDone() });
  const markers = createMarkers(scene);
  const cameraRig = createCameraRig(camera, controls, boxes);
  const dusk = createDusk({ scene, renderer, skyMaterial, sun, sunDir, probe });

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

  const hud = createHud(
    () => { restart(); setMode('playing'); },
    () => { campaign.select(Math.min(campaign.total, day.day + 1)); loadDay(campaign.current); openDayIntro(); },
    () => startEnding()
  );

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
    dusk.rescan();                            // 装饰里的灯笼换了，灯光基准要重新记
    shadow.dirty = true;                      // 场景重置过，阴影重算一次
    sfx.setFire(false);
    fireOn = false;
    player.root.position.set(START.x, 0, START.z);
    yaw = Math.PI;
    player.root.rotation.y = yaw;
    stepDist = saveAcc = 0;
    wasFinished = false;
    lastResult = { best, isNew: false, day: day.day, unlockedNext: false, allDone: false, nextDay: false };
    hud.invalidate();
    dusk.apply(0);
  }

  /* ---------------- 局内进度存档（刷新 / 切走后回来可以接着做） ---------------- */
  function saveProgress() {
    if (mode !== 'playing' || chores.finished) return;
    saveDayProgress(day.day, {
      chores: chores.serialize(),
      world: choreWorld.serialize(),
      player: { x: +player.root.position.x.toFixed(2), z: +player.root.position.z.toFixed(2), yaw: +yaw.toFixed(3) }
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
    dusk.apply(chores.snapshot().dusk);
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
  const endingEl = $('ending');
  function startEnding() {
    endingT = 0;
    decor.apply(5);                          // 结局一律用年关的院子
    dusk.rescan();
    shadow.dirty = true;
    sfx.setFire(true, choreWorld.firePos);
    setMode('ending');
    menus.hide();
    $('result').hidden = true;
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
  $('ending-back').onclick = stopEnding;

  if (followCam) {
    camera.position.set(START.x, 2.6, START.z + 4.4);
    controls.target.set(START.x, 1.25, START.z);
  }

  /* ---------------- 后期、画质档位与自动降档 ---------------- */
  const pipeline = createPipeline(renderer, scene, camera);
  const size2 = new THREE.Vector2();

  function applyQuality(q, name) {
    pipeline.applyQuality(q);
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    shadow.dirty = true;                      // 阴影贴图换了尺寸，下一帧强制重算
    particles.resize(renderer.getDrawingBufferSize(size2).y);
    document.querySelectorAll('#q button').forEach(b => b.classList.toggle('on', b.dataset.q === name));
  }

  function noteAuto(text) {
    const el = $('auto');
    if (!el) return;
    el.hidden = !text;
    el.textContent = text;
  }

  const quality = createQuality({ apply: applyQuality, note: noteAuto });
  const urlQ = params.get('q');

  function chooseQuality(q) {
    settings.setQuality(q);
    quality.use(q);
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

  quality.use(urlQ ?? settings.quality, { silent: true });
  decor.apply(day.day);                 // 标题界面就先把当天的装饰摆上
  dusk.rescan();
  setMode('title');
  menus.show('title');

  addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    pipeline.composer.setSize(window.innerWidth, window.innerHeight);
    particles.resize(renderer.getDrawingBufferSize(size2).y);
  });

  /* ---------------- 循环 ---------------- */
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const offset = new THREE.Vector3(), goal = new THREE.Vector3(), proj = new THREE.Vector3();
  let elapsed = 0;
  let waveTimer = 2;

  renderer.setAnimationLoop(() => {
    quality.track(performance.now());
    const dt = Math.min(clock.getDelta(), 0.05);
    const pos = player.root.position;
    const playing = mode === 'playing';
    const paused = mode === 'paused';
    let moved = false;                   // 这一帧有没有东西动了（决定要不要重算阴影）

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
      const ax = input.axis();
      let vx = 0, vz = 0;
      if (!chores.finished && (ax.x || ax.z)) {
        camera.getWorldDirection(fwd);
        fwd.y = 0;
        fwd.normalize();
        right.crossVectors(fwd, UP);
        vx = fwd.x * ax.z + right.x * ax.x;
        vz = fwd.z * ax.z + right.z * ax.x;
        const len = Math.hypot(vx, vz) || 1;
        vx /= len;
        vz /= len;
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
        yaw += angDiff(Math.atan2(vx, vz) - yaw) * Math.min(1, dt * 12);
        player.root.rotation.y = yaw;
        moved = true;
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
          moved = true;
        } else {
          // 读条过程中每隔一会儿给一声轻响
          workAcc += dt;
          if (workAcc >= 0.32) { workAcc = 0; sfx.work(); }
          // 站着读条时自动转向交互点（自己还在走就不转）
          if (speed === 0) {
            const aim = h.poiId === 'stove' ? choreWorld.firePos : h.poi;
            yaw += angDiff(Math.atan2(aim.x - pos.x, aim.z - pos.z) - yaw) * Math.min(1, dt * 8);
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

    dusk.apply(mode === 'ending' ? 1 : snap.dusk);
    if (!paused) {
      moved = choreWorld.update(dt, elapsed) || moved;
      particles.update(dt);
      moved = ducks.update(dt, pos) || moved;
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
      moved = true;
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

    /* 阴影按需更新：只有东西真的动了才重算，再按画质档位隔帧刷新 */
    shadow.frame++;
    const every = SHADOW_EVERY[quality.perf.quality] ?? 1;
    if ((shadow.dirty || moved) && shadow.frame % every === 0) {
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
    renderer,                                   // 渲染统计（draw call / 三角形 / 显存）
    pipeline,
    controls,
    player: { x: () => player.root.position.x, z: () => player.root.position.z, yaw: () => yaw },
    colliders: boxes.length,
    boxes,                                      // 仅供自动化验证读取
    followCam,
    get chores() { return chores; },              // 家务逻辑（换天会重建，用 getter 取当前实例）
    choreWorld,
    get perf() { return quality.perf; },         // 帧率与自动降档记录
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
    get mode() { return mode; },                 // 'title' | 'playing' | 'paused' | 'ending'
    get menu() { return menus.current; },
    get best() { return best; },
    teleport: (x, z) => player.root.position.set(x, 0, z)   // 仅供自动化验证
  };
}

start().catch(showError);
