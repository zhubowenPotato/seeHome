import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 程序化角色（1995 农家院的"爷爷"）：胶囊躯干 + 头 + 鸭舌帽 + 可摆动的四肢。
 * 不用 AI 生成模型（授权未证），全部代码生成，动画也是程序化的。
 * 这是兜底角色；正常情况下会被 attachPlayerModel() 载入的 CC0 骨骼动画角色替换。
 */

const MAT = {
  coat: new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.9 }),
  trousers: new THREE.MeshStandardMaterial({ color: 0x2f3238, roughness: 0.92 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xd9a888, roughness: 0.75 }),
  cap: new THREE.MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.9 }),
  shoe: new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.85 })
};

/** 带枢轴的肢体：枢轴在上端，摆动时绕枢轴转。 */
function limb(length, radius, material) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length - radius * 2, 4, 12), material);
  mesh.position.y = -length / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  pivot.add(mesh);
  return pivot;
}

export function createPlayer() {
  const root = new THREE.Group();
  root.name = 'player';

  const body = new THREE.Group();       // 承载行走时的上下起伏
  root.add(body);

  // 躯干
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 18), MAT.coat);
  torso.position.y = 1.02;
  body.add(torso);

  // 头 + 鸭舌帽
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 18), MAT.skin);
  head.position.y = 1.52;
  body.add(head);
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    MAT.cap
  );
  capDome.scale.set(1, 0.62, 1.05);
  capDome.position.set(0, 1.58, 0);
  body.add(capDome);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.13), MAT.cap);
  brim.position.set(0, 1.585, 0.16);
  body.add(brim);

  // 手臂（肩枢轴）
  const armL = limb(0.56, 0.055, MAT.coat);
  armL.position.set(0.25, 1.3, 0);
  const armR = limb(0.56, 0.055, MAT.coat);
  armR.position.set(-0.25, 1.3, 0);
  body.add(armL, armR);

  // 腿（髋枢轴）+ 鞋
  const legL = limb(0.82, 0.075, MAT.trousers);
  legL.position.set(0.1, 0.86, 0);
  const legR = limb(0.82, 0.075, MAT.trousers);
  legR.position.set(-0.1, 0.86, 0);
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), MAT.shoe);
  shoeL.position.set(0, -0.82, 0.04);
  shoeL.castShadow = true;
  const shoeR = shoeL.clone();
  legL.add(shoeL);
  legR.add(shoeR);
  body.add(legL, legR);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const state = { phase: 0, speed: 0 };

  /**
   * @param {number} dt 秒
   * @param {number} moveSpeed 当前水平速度（m/s），0 表示站立
   */
  function animate(dt, moveSpeed) {
    const walking = moveSpeed > 0.05;
    const target = walking ? Math.min(1, moveSpeed / 2.2) : 0;
    state.speed += (target - state.speed) * Math.min(1, dt * 10);
    state.phase += dt * (walking ? 6 + moveSpeed * 2.2 : 0);

    const swing = Math.sin(state.phase) * 0.62 * state.speed;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.7;
    armR.rotation.x = swing * 0.7;
    // 行走时身体轻微起伏，站立时呼吸
    body.position.y = walking
      ? Math.abs(Math.sin(state.phase)) * 0.035 * state.speed
      : Math.sin(performance.now() / 900) * 0.004;
  }

  return { root, body, animate, radius: 0.32, height: 1.7, model: null, anchors: null, playInteract: null, playWave: null };
}

/**
 * 换成带骨骼动画的 CC0 角色模型（Quaternius Ultimate Modular Men Pack 的 Farmer）。
 * 加载成功后接管 animate()，并暴露 anchors（手、胸口）供手持物挂载；
 * 加载失败时调用方保留程序化角色即可。
 *
 * @param {object} player createPlayer() 的返回值
 * @param {string} url     glTF 地址
 * @param {number} height  目标身高（米）
 */
export async function attachPlayerModel(player, url, { height = 1.7 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;

  // 归一化：按目标身高缩放，脚底落在 y=0
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(height / Math.max(size.y, 1e-6));
  model.updateMatrixWorld(true);
  model.position.y -= new THREE.Box3().setFromObject(model).min.y;
  model.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    if (o.material) o.material.envMapIntensity = 0.9;
  });

  player.body.visible = false;          // 隐藏程序化身体
  player.root.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);

  const idle = actions.Idle, walk = actions.Walk, run = actions.Run;
  const interact = actions.Interact, wave = actions.Wave;
  if (!idle || !walk || !run) throw new Error('模型缺少 Idle/Walk/Run 动画');

  for (const a of [idle, walk, run]) { a.play(); a.setEffectiveWeight(0); }
  idle.setEffectiveWeight(1);
  walk.timeScale = 1.4;                  // 走路速度 2.1 m/s，跑步 4.2 m/s
  run.timeScale = 1.25;

  const w = { idle: 1, walk: 0, run: 0 };
  let oneShot = null;                    // 正在播放的一次性动作（Interact / Wave）
  mixer.addEventListener('finished', (e) => {
    if (e.action !== oneShot) return;
    oneShot.setEffectiveWeight(0);
    oneShot = null;
  });

  player.animate = (dt, moveSpeed) => {
    mixer.update(dt);
    const moving = moveSpeed > 0.05;
    const runFactor = moving ? THREE.MathUtils.clamp((moveSpeed - 2.6) / 1.2, 0, 1) : 0;
    const k = Math.min(1, dt * 10);
    w.idle += ((moving ? 0 : 1) - w.idle) * k;
    w.walk += ((moving ? 1 - runFactor : 0) - w.walk) * k;
    w.run  += ((moving ? runFactor : 0) - w.run) * k;
    if (oneShot) {
      idle.setEffectiveWeight(0); walk.setEffectiveWeight(0); run.setEffectiveWeight(0);
    } else {
      idle.setEffectiveWeight(w.idle);
      walk.setEffectiveWeight(w.walk);
      run.setEffectiveWeight(w.run);
    }
  };

  const playOnce = (action) => {
    if (!action || oneShot) return;
    oneShot = action;
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.setEffectiveWeight(1);
    action.play();
  };
  player.playInteract = () => playOnce(interact);
  player.playWave = () => playOnce(wave);

  // GLTFLoader 会把节点名里的点去掉：Wrist.R → WristR
  let hand = null, chest = null;
  model.traverse(o => {
    if (!hand && /^Wrist[._]?R$/i.test(o.name)) hand = o;
    if (!chest && /^Chest$/i.test(o.name)) chest = o;
  });

  player.model = { model, mixer, actions, clips: gltf.animations.map(c => c.name) };
  player.anchors = { hand, chest };
  return player;
}
