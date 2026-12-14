import * as THREE from 'three';
import { GATE_OPEN } from '../world/courtyard.js';

/**
 * 家务循环的场景侧表现：水缸、手里提的桶/衣服、灶火、撒出去的谷子、院门开合。
 * 逻辑在 game/tasks.js，这里只负责"把事件画出来"。
 */
export function createChoreWorld({ yard, player }) {
  const refs = yard.userData.refs;
  const group = new THREE.Group();
  group.name = 'chores';

  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.45, side: THREE.DoubleSide });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x4d6a94, roughness: 0.95 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a3d4a, roughness: 0.15, metalness: 0.1 });

  /* ---------------- 水缸（灶台西侧） ---------------- */
  const vat = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.78, 28, 1, true), ceramic);
  body.position.y = 0.39;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28), ceramic);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.01;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 10, 28), ceramic);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.78;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.62;
  water.visible = false;
  vat.add(body, bottom, rim, water);
  vat.position.set(3.6, 0, 6.9);
  vat.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(vat);

  /* ---------------- 灶火 ---------------- */
  refs.stove.updateWorldMatrix(true, false);
  const mouth = refs.stove.localToWorld(new THREE.Vector3(-0.35, 0.3, 0.86));
  const fireLight = new THREE.PointLight(0xff6a20, 0, 9, 2);
  fireLight.position.copy(mouth);
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a0d06, emissive: 0xff7a22, emissiveIntensity: 3.2 })
  );
  flame.position.copy(mouth);
  flame.visible = false;
  group.add(fireLight, flame);

  /* ---------------- 谷子（喂鸭） ---------------- */
  const grain = new THREE.Group();
  const grainMat = new THREE.MeshStandardMaterial({ color: 0xd9b24a, roughness: 0.8 });
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), grainMat);
    m.position.set(1.95 + (Math.random() - 0.5) * 1.7, 0.022, 4.9 + (Math.random() - 0.5) * 1.7);
    grain.add(m);
  }
  grain.visible = false;
  group.add(grain);

  /* ---------------- 手上的东西（挂在角色身上） ---------------- */
  const bucket = new THREE.Group();
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.24, 18, 1, true), wood);
  bBody.material.side = THREE.DoubleSide;
  const bBottom = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), wood);
  bBottom.rotation.x = -Math.PI / 2;
  bBottom.position.y = -0.12;
  const bWater = new THREE.Mesh(new THREE.CircleGeometry(0.14, 18), waterMat);
  bWater.rotation.x = -Math.PI / 2;
  bWater.position.y = 0.07;
  bucket.add(bBody, bBottom, bWater);
  bucket.traverse(o => { if (o.isMesh) o.castShadow = true; });
  bucket.visible = false;

  const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.24), cloth);
  bundle.castShadow = true;
  bundle.visible = false;

  // 有骨骼模型时挂在手腕 / 胸口骨骼上（会跟着动作走），否则退回角色根节点的固定偏移
  const { hand, chest } = player.anchors ?? {};
  if (hand) {
    hand.add(bucket);
    bucket.position.set(0, -0.34, 0.06);            // 手腕骨骼局部坐标（模型未缩放前的单位）
  } else {
    player.root.add(bucket);
    bucket.position.set(-0.33, 0.42, 0.1);          // 右手提桶
  }
  if (chest) {
    chest.add(bundle);
    bundle.position.set(0, 0.06, 0.3);              // 胸口骨骼局部坐标
  } else {
    player.root.add(bundle);
    bundle.position.set(0, 1.02, 0.24);             // 抱在胸前
  }

  /* ---------------- 院门 ---------------- */
  const leaves = refs.gate.userData.leaves;
  const cloths = refs.clothesline.userData.cloths;
  let gateTarget = GATE_OPEN;
  let fireOn = false;

  function apply(ev) {
    switch (ev.poi) {
      case 'well':  bucket.visible = true; break;
      case 'vat':   bucket.visible = false; water.visible = true; break;
      case 'line':  cloths.forEach(c => { c.visible = false; }); bundle.visible = true; break;
      case 'door':  bundle.visible = false; break;
      case 'ducks': grain.visible = true; break;
      case 'stove': fireOn = true; flame.visible = true; break;
      case 'gate':  gateTarget = 0; break;
    }
  }

  /** @param {number} t 秒（用于灶火闪烁） */
  function update(dt, t) {
    const k = 1 - Math.exp(-dt * 4);
    leaves[0].rotation.y += (gateTarget - leaves[0].rotation.y) * k;
    leaves[1].rotation.y += (-gateTarget - leaves[1].rotation.y) * k;
    if (fireOn) {
      const f = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3);
      fireLight.intensity = 9 * f;
      flame.scale.set(1, 1.4 + 0.25 * f, 1);
    }
  }

  function reset() {
    bucket.visible = false;
    bundle.visible = false;
    water.visible = false;
    grain.visible = false;
    flame.visible = false;
    fireOn = false;
    fireLight.intensity = 0;
    gateTarget = GATE_OPEN;
    leaves[0].rotation.y = GATE_OPEN;
    leaves[1].rotation.y = -GATE_OPEN;
    cloths.forEach(c => { c.visible = true; });
  }

  return {
    group, apply, update, reset,
    /** 仅供自动化验证读取当前表现状态 */
    state: () => ({
      bucket: bucket.visible,
      bundle: bundle.visible,
      vatWater: water.visible,
      grain: grain.visible,
      flame: flame.visible,
      fireLight: fireLight.intensity,
      cloths: cloths.map(c => c.visible),
      gate: leaves.map(l => +l.rotation.y.toFixed(3))
    })
  };
}
