import * as THREE from 'three';
import { GATE_OPEN } from '../world/courtyard.js';

/**
 * 家务循环的场景侧表现：水缸、手里提的桶/衣服、灶火、撒出去的谷子、院门开合，
 * 以及每件家务的专属反馈（水花、衣物飞入怀中、谷粒抛撒、炊烟与火星）。
 * 逻辑在 game/tasks.js，这里只负责"把事件画出来"。
 */
export function createChoreWorld({ yard, player, particles = null }) {
  const refs = yard.userData.refs;
  const group = new THREE.Group();
  group.name = 'chores';

  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.85 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.45, side: THREE.DoubleSide });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x4d6a94, roughness: 0.95 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a3d4a, roughness: 0.15, metalness: 0.1 });

  const WELL = { x: -4.6, y: 0.95, z: 1.6 };
  const DUCKS = { x: 1.95, z: 4.9 };
  const WATER_TOP = 0.62;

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
  water.position.y = WATER_TOP;
  water.visible = false;
  vat.add(body, bottom, rim, water);
  vat.position.set(3.6, 0, 6.9);
  vat.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(vat);

  /* ---------------- 灶火 ---------------- */
  refs.stove.updateWorldMatrix(true, false);
  const mouth = refs.stove.localToWorld(new THREE.Vector3(-0.35, 0.3, 0.86));
  const chimney = refs.stove.localToWorld(new THREE.Vector3(0.75, 2.85, -0.45));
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
    m.position.set(DUCKS.x + (Math.random() - 0.5) * 1.7, 0.022, DUCKS.z + (Math.random() - 0.5) * 1.7);
    grain.add(m);
  }
  grain.visible = false;
  group.add(grain);

  /* ---------------- 手上的东西（挂在角色身上） ---------------- */
  const bucket = new THREE.Group();
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.22, 18, 1, true), wood);
  bBody.material.side = THREE.DoubleSide;
  const bBottom = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), wood);
  bBottom.rotation.x = -Math.PI / 2;
  bBottom.position.y = -0.11;
  const bWater = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), waterMat);
  bWater.rotation.x = -Math.PI / 2;
  bWater.position.y = 0.06;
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

  /* ---------------- 院门与晾衣绳 ---------------- */
  const leaves = refs.gate.userData.leaves;
  const cloths = refs.clothesline.userData.cloths;
  let gateTarget = GATE_OPEN;
  let fireOn = false;
  let flying = null;            // 正在飞向怀里的衣物
  let waterTween = null;        // 水缸水位上升
  let grainDelay = 0;           // 谷粒落地后再显示地上的谷子
  let smokeAcc = 0, emberAcc = 0;

  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  const chestWorld = () => player.root.getWorldPosition(v1).setY(1.05);

  /** 水桶挂在手腕骨骼上，但始终保持竖直、位于手的正下方（不跟着手腕一起歪） */
  function keepBucketUpright() {
    if (!hand || !bucket.visible) return;
    hand.updateWorldMatrix(true, false);
    hand.getWorldPosition(v1);
    v1.y -= 0.3;
    hand.worldToLocal(v1);
    bucket.position.copy(v1);
    hand.getWorldQuaternion(q1);
    bucket.quaternion.copy(q1).invert();
  }

  function apply(ev) {
    switch (ev.poi) {
      case 'well':
        bucket.visible = true;
        keepBucketUpright();
        particles?.burst(WELL.x, WELL.y, WELL.z, 12, { color: 0xbfe0ee, vSpeed: 1.8, hSpeed: 0.9, grav: 7, life: 0.5, size: 0.04, opacity: 0.85 });
        break;
      case 'vat':
        bucket.visible = false;
        water.visible = true;
        water.position.y = 0.2;
        waterTween = 0;
        particles?.burst(vat.position.x, 0.85, vat.position.z, 10, { color: 0xbfe0ee, vSpeed: 1.5, hSpeed: 0.7, grav: 7, life: 0.45, size: 0.035, opacity: 0.85 });
        break;
      case 'line':
        bundle.visible = false;
        flying = cloths.map(c => ({ mesh: c, from: c.getWorldPosition(new THREE.Vector3()), t: 0 }));
        break;
      case 'door':
        bundle.visible = false;
        break;
      case 'ducks': {
        grain.visible = false;
        grainDelay = 0.45;
        const p = player.root.position;
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          particles?.spawn({
            x: p.x, y: 1.1, z: p.z,
            vx: (DUCKS.x - p.x) * 1.6 + Math.cos(a) * 0.5,
            vy: 1.4 + Math.random() * 0.6,
            vz: (DUCKS.z - p.z) * 1.6 + Math.sin(a) * 0.5,
            grav: 7, life: 0.75, size: 0.03, color: 0xd9b24a, opacity: 1, floor: true
          });
        }
        break;
      }
      case 'stove':
        fireOn = true;
        flame.visible = true;
        particles?.burst(mouth.x, mouth.y + 0.05, mouth.z, 10, { color: 0xffa040, vSpeed: 1.6, hSpeed: 0.5, grav: 1.5, life: 0.6, size: 0.03, opacity: 0.95 });
        break;
      case 'gate':
        gateTarget = 0;
        break;
    }
  }

  /** @param {number} t 秒（用于灶火闪烁） */
  function update(dt, t) {
    keepBucketUpright();
    const k = 1 - Math.exp(-dt * 4);
    leaves[0].rotation.y += (gateTarget - leaves[0].rotation.y) * k;
    leaves[1].rotation.y += (-gateTarget - leaves[1].rotation.y) * k;

    if (fireOn) {
      const f = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3);
      fireLight.intensity = 9 * f;
      flame.scale.set(1, 1.4 + 0.25 * f, 1);
      // 炊烟与火星
      smokeAcc += dt * 4;
      while (smokeAcc >= 1) {
        smokeAcc -= 1;
        particles?.spawn({
          x: chimney.x + (Math.random() - 0.5) * 0.1, y: chimney.y, z: chimney.z + (Math.random() - 0.5) * 0.1,
          vx: 0.12 + Math.random() * 0.1, vy: 0.7, vz: (Math.random() - 0.5) * 0.2,
          grav: -0.15, life: 2.6, size: 0.11, grow: 2.6, color: 0x8f8f8f, opacity: 0.32
        });
      }
      emberAcc += dt * 2.2;
      while (emberAcc >= 1) {
        emberAcc -= 1;
        particles?.spawn({
          x: mouth.x, y: mouth.y + 0.08, z: mouth.z,
          vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.5,
          grav: 1.2, life: 0.7, size: 0.025, color: 0xffa040, opacity: 0.9
        });
      }
    }

    // 水缸水位上升
    if (waterTween !== null) {
      waterTween = Math.min(1, waterTween + dt / 0.6);
      water.position.y = 0.2 + (WATER_TOP - 0.2) * waterTween;
      if (waterTween >= 1) waterTween = null;
    }

    // 衣物从绳上飞进怀里
    if (flying) {
      const target = chestWorld();
      let done = true;
      for (const f of flying) {
        f.t = Math.min(1, f.t + dt / 0.45);
        v2.lerpVectors(f.from, target, f.t);
        f.mesh.parent.worldToLocal(v2);
        f.mesh.position.copy(v2);
        f.mesh.scale.setScalar(1 - 0.45 * f.t);
        if (f.t < 1) done = false;
      }
      if (done) {
        for (const c of cloths) { c.visible = false; c.scale.setScalar(1); }
        bundle.visible = true;
        flying = null;
      }
    }

    if (grainDelay > 0) {
      grainDelay -= dt;
      if (grainDelay <= 0) grain.visible = true;
    }
  }

  function reset() {
    bucket.visible = false;
    bundle.visible = false;
    water.visible = false;
    water.position.y = WATER_TOP;
    waterTween = null;
    grain.visible = false;
    grainDelay = 0;
    flame.visible = false;
    fireOn = false;
    smokeAcc = emberAcc = 0;
    fireLight.intensity = 0;
    gateTarget = GATE_OPEN;
    leaves[0].rotation.y = GATE_OPEN;
    leaves[1].rotation.y = -GATE_OPEN;
    flying = null;
    cloths.forEach(c => { c.visible = true; c.scale.setScalar(1); });
  }

  /** 存档用：只记"结果状态"，动画中间态（衣物飞行、水位上升）读档时直接落到终态 */
  function serialize() {
    return {
      vatWater: water.visible,
      grain: grain.visible,
      flame: fireOn,
      cloths: cloths.map(c => c.visible),
      gate: gateTarget === 0
    };
  }

  /** 读档：先回到干净状态，再按存档恢复；手上拿的东西由家务逻辑推导后用 setCarrying 设置 */
  function restore(s) {
    reset();
    if (!s) return;
    water.visible = !!s.vatWater;
    water.position.y = WATER_TOP;
    grain.visible = !!s.grain;
    fireOn = !!s.flame;
    flame.visible = fireOn;
    fireLight.intensity = fireOn ? 9 : 0;
    cloths.forEach((c, i) => { c.visible = s.cloths?.[i] !== false; });
    if (s.gate) {
      gateTarget = 0;
      leaves[0].rotation.y = 0;
      leaves[1].rotation.y = 0;
    }
  }

  /** 读档后按"手上拿着什么"显示水桶 / 衣服（可以两样都拿着） */
  function setCarrying(items = []) {
    bucket.visible = items.includes('bucket');
    bundle.visible = items.includes('bundle');
    if (bucket.visible) keepBucketUpright();
  }

  return {
    group, apply, update, reset, serialize, restore, setCarrying,
    /** 灶口的世界坐标（灶火声做 3D 定位用） */
    firePos: mouth,
    /** 衣服卷当前的世界包围盒（抱衣姿态要把手放在它外侧）；没抱着时返回 null */
    bundleBox: () => (bundle.visible ? new THREE.Box3().setFromObject(bundle) : null),
    /** 谷子撒在哪（鸭子会走过去吃） */
    grainCenter: DUCKS,
    /** 仅供自动化验证读取当前表现状态 */
    state: () => ({
      bucket: bucket.visible,
      bundle: bundle.visible,
      vatWater: water.visible,
      waterLevel: +water.position.y.toFixed(2),
      grain: grain.visible,
      flame: flame.visible,
      fireLight: fireLight.intensity,
      cloths: cloths.map(c => c.visible),
      gate: leaves.map(l => +l.rotation.y.toFixed(3))
    })
  };
}
