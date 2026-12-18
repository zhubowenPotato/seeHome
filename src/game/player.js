import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mat, mesh, sph, group } from '../world/kit.js';
import { clamp } from '../core/util.js';

/**
 * 玩家角色。
 *
 * 正常情况下是 Quaternius 的 CC0 农夫骨骼动画模型（attachPlayerModel）；
 * 模型加载失败时退回一个极简的程序化人形，保证游戏仍能玩。
 */

/** 兜底角色：胶囊人 + 鸭舌帽 + 会摆动的四肢。 */
function buildFallback() {
  const coat = mat(0x3c4148), trousers = mat(0x2f3238), skin = mat(0xd9a888, { roughness: 0.75 });
  const cap = mat(0x5a5c60), shoe = mat(0x1c1a18, { roughness: 0.85 });

  /** 带枢轴的肢体：枢轴在上端，摆动时绕枢轴转 */
  const limb = (len, r, m, x, y) => {
    const pivot = group(mesh(new THREE.CapsuleGeometry(r, len - r * 2, 4, 12), m, 0, -len / 2, 0));
    pivot.position.set(x, y, 0);
    return pivot;
  };

  const dome = mesh(new THREE.SphereGeometry(0.145, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, 1.58, 0);
  dome.scale.set(1, 0.62, 1.05);
  const body = group(
    mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 18), coat, 0, 1.02, 0),
    sph(0.135, skin, 0, 1.52, 0, 24, 18), dome,
    mesh(new THREE.BoxGeometry(0.2, 0.014, 0.13), cap, 0, 1.585, 0.16)
  );
  const armL = limb(0.56, 0.055, coat, 0.25, 1.3), armR = limb(0.56, 0.055, coat, -0.25, 1.3);
  const legL = limb(0.82, 0.075, trousers, 0.1, 0.86), legR = limb(0.82, 0.075, trousers, -0.1, 0.86);
  for (const leg of [legL, legR]) leg.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), shoe, 0, -0.82, 0.04));
  body.add(armL, armR, legL, legR);

  const root = group(body);
  root.name = 'player';
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const st = { phase: 0, speed: 0 };
  const animate = (dt, moveSpeed) => {
    const walking = moveSpeed > 0.05;
    st.speed += ((walking ? Math.min(1, moveSpeed / 2.2) : 0) - st.speed) * Math.min(1, dt * 10);
    st.phase += dt * (walking ? 6 + moveSpeed * 2.2 : 0);
    const swing = Math.sin(st.phase) * 0.62 * st.speed;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.7;
    armR.rotation.x = swing * 0.7;
    // 行走时身体轻微起伏，站立时呼吸
    body.position.y = walking
      ? Math.abs(Math.sin(st.phase)) * 0.035 * st.speed
      : Math.sin(performance.now() / 900) * 0.004;
  };

  return { root, body, animate, radius: 0.32, height: 1.7, model: null, anchors: null, playInteract: null, playWave: null };
}

export function createPlayer() {
  return buildFallback();
}

/**
 * 换成带骨骼动画的 CC0 角色模型（Quaternius Ultimate Modular Men Pack 的 Farmer）。
 * 加载成功后接管 animate()，并暴露 anchors（手、胸口）供手持物挂载。
 *
 * @param {object} player createPlayer() 的返回值
 * @param {string} url     glTF 地址
 * @param {number} height  目标身高（米）
 */
export async function attachPlayerModel(player, url, { height = 1.7 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;

  // 归一化：按目标身高缩放，脚底落在 y=0
  model.scale.setScalar(height / Math.max(new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y, 1e-6));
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
  const { Idle: idle, Walk: walk, Run: run, Interact: interact, Wave: wave } = actions;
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
    const runFactor = moving ? clamp((moveSpeed - 2.6) / 1.2, 0, 1) : 0;
    const k = Math.min(1, dt * 10);
    w.idle += ((moving ? 0 : 1) - w.idle) * k;
    w.walk += ((moving ? 1 - runFactor : 0) - w.walk) * k;
    w.run += ((moving ? runFactor : 0) - w.run) * k;
    idle.setEffectiveWeight(oneShot ? 0 : w.idle);
    walk.setEffectiveWeight(oneShot ? 0 : w.walk);
    run.setEffectiveWeight(oneShot ? 0 : w.run);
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
