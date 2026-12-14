import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * 程序化自然物：水井、树、灌木、草。
 * 替代来源未核实的 CC0 资产（well/tree/bush/grass 已从场景移除）。
 * 全部为代码生成，无第三方权利。
 */

const MAT = {
  stone: new THREE.MeshStandardMaterial({ color: 0x7c766d, roughness: 0.92 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x55514b, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.8 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x4c3321, roughness: 0.85 }),
  bark: new THREE.MeshStandardMaterial({ color: 0x5b4230, roughness: 0.95 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f6b3a, roughness: 0.9, flatShading: true }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x6f8a46, roughness: 0.9, flatShading: true }),
  bush: new THREE.MeshStandardMaterial({ color: 0x56733d, roughness: 0.92, flatShading: true }),
  grass: new THREE.MeshStandardMaterial({ color: 0x7d8f4a, roughness: 0.95, flatShading: true }),
  water: new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.25, metalness: 0.1 }),
  rope: new THREE.MeshStandardMaterial({ color: 0x8a7650, roughness: 0.95 })
};

function shadowed(o) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

/** 水井：石砌井圈 + 木架 + 辘轳 + 吊桶。 */
export function makeWell() {
  const g = new THREE.Group();

  // 井圈（车削出环形壁）
  const prof = [[0.52, 0], [0.78, 0], [0.8, 0.12], [0.76, 0.56], [0.6, 0.6], [0.54, 0.5], [0.52, 0.1]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const ring = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), MAT.stone);
  g.add(ring);
  // 井沿压石
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 10, 28), MAT.stoneDark);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.58;
  g.add(lip);
  // 井水（暗面）
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.54, 24), MAT.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.16;
  g.add(water);

  // 木架：两柱 + 横梁 + 辘轳
  for (const x of [-0.86, 0.86]) {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.11, 1.9, 0.11, 2, 0.02), MAT.wood);
    post.position.set(x, 0.95, 0);
    g.add(post);
  }
  const beam = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.11, 0.11, 2, 0.02), MAT.woodDark);
  beam.position.set(0, 1.86, 0);
  g.add(beam);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 14), MAT.woodDark);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 1.6, 0);
  g.add(roller);
  const crank = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.32, 0.05, 2, 0.015), MAT.wood);
  crank.position.set(0.82, 1.48, 0);
  g.add(crank);

  // 井绳 + 吊桶
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), MAT.rope);
  rope.position.set(0, 1.22, 0);
  g.add(rope);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.24, 16), MAT.wood);
  bucket.position.set(0, 0.8, 0);
  g.add(bucket);

  return shadowed(g);
}

/** 树：锥形树干 + 多团低模树冠。 */
export function makeTree(height = 6, seed = 1) {
  const g = new THREE.Group();
  const rnd = mulberry(seed);

  const trunkH = height * 0.42;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(height * 0.035, height * 0.065, trunkH, 10),
    MAT.bark
  );
  trunk.position.y = trunkH / 2;
  g.add(trunk);

  // 树冠：若干不规则低模球
  const blobs = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < blobs; i++) {
    const r = height * (0.16 + rnd() * 0.1);
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const blob = new THREE.Mesh(geo, rnd() > 0.5 ? MAT.leaf : MAT.leafLight);
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : height * (0.08 + rnd() * 0.14);
    blob.position.set(
      Math.cos(a) * d,
      trunkH + height * (0.12 + rnd() * 0.22),
      Math.sin(a) * d
    );
    blob.scale.set(1, 0.8 + rnd() * 0.25, 1);
    blob.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(blob);
  }
  return shadowed(g);
}

/** 灌木：一簇低模球。 */
export function makeBush(size = 0.9, seed = 1) {
  const g = new THREE.Group();
  const rnd = mulberry(seed);
  const n = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const r = size * (0.32 + rnd() * 0.16);
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), MAT.bush);
    const a = (i / n) * Math.PI * 2 + rnd();
    const d = i === 0 ? 0 : size * 0.28;
    blob.position.set(Math.cos(a) * d, r * 0.8, Math.sin(a) * d);
    blob.scale.y = 0.8;
    blob.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(blob);
  }
  return shadowed(g);
}

/** 草丛：一片细长叶片（InstancedMesh）。 */
export function makeGrassPatch(radius = 0.6, blades = 60, seed = 1) {
  const rnd = mulberry(seed);
  const geo = new THREE.ConeGeometry(0.022, 0.3, 4, 1);
  geo.translate(0, 0.15, 0);
  const inst = new THREE.InstancedMesh(geo, MAT.grass, blades);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < blades; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * radius;
    e.set((rnd() - 0.5) * 0.5, rnd() * Math.PI, (rnd() - 0.5) * 0.5);
    q.setFromEuler(e);
    const s = 0.7 + rnd() * 0.9;
    m.compose(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), q, new THREE.Vector3(s, s, s));
    inst.setMatrixAt(i, m);
  }
  inst.castShadow = true;
  inst.receiveShadow = true;
  const g = new THREE.Group();
  g.add(inst);
  return g;
}

/** 固定种子随机，保证每次构建结果一致。 */
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 按原布局位置摆放自然物。 */
export function buildNature(scene) {
  const group = new THREE.Group();
  group.name = 'nature';

  const well = makeWell();
  well.position.set(-4.6, 0, 2.2);
  well.rotation.y = 0.4;
  group.add(well);

  const t1 = makeTree(6.5, 11);
  t1.position.set(-13.6, 0, 3.5);
  group.add(t1);
  const t2 = makeTree(5.4, 23);
  t2.position.set(14.2, 0, -6.0);
  group.add(t2);

  const b1 = makeBush(0.95, 5);
  b1.position.set(-10.4, 0, 8.2);
  group.add(b1);
  const b2 = makeBush(0.8, 9);
  b2.position.set(10.2, 0, 8.4);
  group.add(b2);

  const g1 = makeGrassPatch(0.6, 60, 3);
  g1.position.set(-9.6, 0, 3.4);
  group.add(g1);
  const g2 = makeGrassPatch(0.55, 50, 7);
  g2.position.set(9.4, 0, 3.8);
  group.add(g2);

  scene.add(group);
  return group;
}
