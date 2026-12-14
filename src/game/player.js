import * as THREE from 'three';

/**
 * 程序化角色（1995 农家院的"爷爷"）：胶囊躯干 + 头 + 鸭舌帽 + 可摆动的四肢。
 * 不用 AI 生成模型（授权未证），全部代码生成，动画也是程序化的。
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

  return { root, animate, radius: 0.32, height: 1.7 };
}
