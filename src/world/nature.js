import * as THREE from 'three';
import { mat, rbox, cyl, sph, tor, disc, lathe, group, shadowed, instanced, xform, mesh } from './kit.js';
import { rng } from '../core/util.js';

/**
 * 程序化自然物：水井、树、灌木、草。
 * 替代来源未核实的 CC0 资产（well/tree/bush/grass 已从场景移除），全部代码生成。
 */

const MAT = {
  stone: mat(0x7c766d, { roughness: 0.92 }),
  stoneDark: mat(0x55514b, { roughness: 0.95 }),
  wood: mat(0x7a5232, { roughness: 0.8 }),
  woodDark: mat(0x4c3321, { roughness: 0.85 }),
  bark: mat(0x5b4230, { roughness: 0.95 }),
  leaf: mat(0x4f6b3a, { flatShading: true }),
  leafLight: mat(0x6f8a46, { flatShading: true }),
  bush: mat(0x56733d, { roughness: 0.92, flatShading: true }),
  grass: mat(0x7d8f4a, { roughness: 0.95, flatShading: true }),
  water: mat(0x1b2a33, { roughness: 0.25, metalness: 0.1 }),
  rope: mat(0x8a7650, { roughness: 0.95 })
};

/** 水井：石砌井圈 + 井沿压石 + 井水 + 木架 + 辘轳 + 井绳吊桶。 */
export function makeWell() {
  const roller = cyl(0.08, 0.08, 1.5, MAT.woodDark, 0, 1.6, 0, 14);
  roller.rotation.z = Math.PI / 2;
  return shadowed(group(
    lathe([[0.52, 0], [0.78, 0], [0.8, 0.12], [0.76, 0.56], [0.6, 0.6], [0.54, 0.5], [0.52, 0.1]], MAT.stone),
    tor(0.68, 0.07, MAT.stoneDark, 0, 0.58, 0, 10, 28),
    disc(0.54, MAT.water, 0, 0.16, 0),
    rbox(0.11, 1.9, 0.11, MAT.wood, -0.86, 0.95, 0),
    rbox(0.11, 1.9, 0.11, MAT.wood, 0.86, 0.95, 0),
    rbox(1.95, 0.11, 0.11, MAT.woodDark, 0, 1.86, 0),
    roller,
    rbox(0.05, 0.32, 0.05, MAT.wood, 0.82, 1.48, 0, 0, 0.015),      // 摇把
    cyl(0.012, 0.012, 0.7, MAT.rope, 0, 1.22, 0, 6),
    cyl(0.15, 0.12, 0.24, MAT.wood, 0, 0.8, 0, 16)
  ));
}

/** 一团不规则的低模球（树冠 / 灌木共用） */
function blob(r, material, rnd) {
  const b = mesh(new THREE.IcosahedronGeometry(r, 1), material);
  b.scale.set(1, 0.8 + rnd() * 0.25, 1);
  b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
  return b;
}

/** 树：锥形树干 + 多团低模树冠。 */
export function makeTree(height = 6, seed = 1) {
  const rnd = rng(seed);
  const trunkH = height * 0.42;
  const g = group(cyl(height * 0.035, height * 0.065, trunkH, MAT.bark, 0, trunkH / 2, 0, 10));
  const blobs = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < blobs; i++) {
    const b = blob(height * (0.16 + rnd() * 0.1), rnd() > 0.5 ? MAT.leaf : MAT.leafLight, rnd);
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : height * (0.08 + rnd() * 0.14);
    b.position.set(Math.cos(a) * d, trunkH + height * (0.12 + rnd() * 0.22), Math.sin(a) * d);
    g.add(b);
  }
  return shadowed(g);
}

/** 灌木：一簇低模球。 */
export function makeBush(size = 0.9, seed = 1) {
  const rnd = rng(seed);
  const n = 3 + Math.floor(rnd() * 2);
  const g = group();
  for (let i = 0; i < n; i++) {
    const r = size * (0.32 + rnd() * 0.16);
    const b = blob(r, MAT.bush, rnd);
    const a = (i / n) * Math.PI * 2 + rnd();
    const d = i === 0 ? 0 : size * 0.28;
    b.position.set(Math.cos(a) * d, r * 0.8, Math.sin(a) * d);
    g.add(b);
  }
  return shadowed(g);
}

/** 草丛：一片细长叶片（InstancedMesh）。 */
export function makeGrassPatch(radius = 0.6, blades = 60, seed = 1) {
  const rnd = rng(seed);
  const geo = new THREE.ConeGeometry(0.022, 0.3, 4, 1).translate(0, 0.15, 0);
  const ms = [];
  for (let i = 0; i < blades; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * radius;
    ms.push(xform(Math.cos(a) * d, 0, Math.sin(a) * d, (rnd() - 0.5) * 0.5, rnd() * Math.PI, (rnd() - 0.5) * 0.5, 0.7 + rnd() * 0.9));
  }
  return instanced(geo, MAT.grass, ms);
}

/** 按原布局位置摆放自然物。 */
export function buildNature(scene) {
  const g = new THREE.Group();
  g.name = 'nature';
  const at = (o, x, z, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); };

  at(makeWell(), -4.6, 2.2, 0.4);
  at(makeTree(6.5, 11), -13.6, 3.5);
  at(makeTree(5.4, 23), 14.2, -6.0);
  at(makeBush(0.95, 5), -10.4, 8.2);
  at(makeBush(0.8, 9), 10.2, 8.4);
  at(makeGrassPatch(0.6, 60, 3), -9.6, 3.4);
  at(makeGrassPatch(0.55, 50, 7), 9.4, 3.8);

  scene.add(g);
  return g;
}
