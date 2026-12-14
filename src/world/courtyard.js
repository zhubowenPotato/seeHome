import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * M1：1995 农家院的程序化建筑与构筑物。
 * 全部用简单几何（圆角盒 / 车削 / 挤出）拼装，细节交给光照、AO 与材质粗糙度。
 */

const M = {
  plaster: new THREE.MeshStandardMaterial({ color: 0xcbbfa6, roughness: 0.92 }),
  plasterDark: new THREE.MeshStandardMaterial({ color: 0xa8997f, roughness: 0.95 }),
  brick: new THREE.MeshStandardMaterial({ color: 0x9a5a42, roughness: 0.93 }),
  brickCap: new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 0.9 }),
  tile: new THREE.MeshStandardMaterial({ color: 0x47443f, roughness: 0.78 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.8 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x4c3321, roughness: 0.85 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x2e2c2a, roughness: 0.55, metalness: 0.7 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x4d6a94, roughness: 0.95, side: THREE.DoubleSide }),
  clothLight: new THREE.MeshStandardMaterial({ color: 0xd6cfbf, roughness: 0.95, side: THREE.DoubleSide }),
  windowGlow: new THREE.MeshStandardMaterial({
    color: 0x2a1a10, emissive: 0xffa040, emissiveIntensity: 1.25, roughness: 0.9
  })
};

/** 院门半开时的铰链角（弧度）；0 = 关闭。 */
export const GATE_OPEN = 0.9;

function shadowed(o) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

/** 圆角盒（带位置/朝向），统一走这个入口方便加阴影。 */
function rbox(w, h, d, mat, x = 0, y = 0, z = 0, ry = 0, radius = 0.02) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.2, h / 2.2, d / 2.2)), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** 一栋房子：夯土墙 + 双坡瓦顶 + 门 + 窗（窗内暖光）。 */
function house({ w, d, h, door = true, windows = [], steps = 0 }) {
  const g = new THREE.Group();

  g.add(rbox(w, h, d, M.plaster, 0, h / 2, 0, 0, 0.05));
  // 墙裙（防潮的深色下沿）
  g.add(rbox(w + 0.04, 0.5, d + 0.04, M.plasterDark, 0, 0.25, 0, 0, 0.03));

  // 双坡瓦顶（挤出三棱柱），略出檐
  const over = 0.45;
  const shape = new THREE.Shape();
  shape.moveTo(-(w / 2 + over), 0);
  shape.lineTo(0, w * 0.24);
  shape.lineTo(w / 2 + over, 0);
  shape.closePath();
  const roof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: d + over * 2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }),
    M.tile
  );
  roof.position.set(0, h, -(d / 2 + over));
  g.add(roof);
  // 屋脊
  g.add(rbox(0.22, 0.16, d + over * 2 + 0.1, M.tile, 0, h + w * 0.24 + 0.02, 0, 0, 0.04));

  const front = d / 2;
  if (door) {
    g.add(rbox(1.15, 2.1, 0.1, M.woodDark, 0, 1.05, front + 0.02, 0, 0.02));      // 门扇
    g.add(rbox(1.35, 0.14, 0.16, M.wood, 0, 2.17, front + 0.03, 0, 0.03));        // 门楣
    g.add(rbox(0.12, 2.2, 0.14, M.wood, -0.66, 1.1, front + 0.03, 0, 0.03));      // 门框
    g.add(rbox(0.12, 2.2, 0.14, M.wood, 0.66, 1.1, front + 0.03, 0, 0.03));
  }
  for (const wx of windows) {
    g.add(rbox(1.1, 1.0, 0.06, M.windowGlow, wx, 1.75, front + 0.02, 0, 0.01));   // 窗玻璃（暖光）
    g.add(rbox(1.26, 0.1, 0.14, M.wood, wx, 2.3, front + 0.04, 0, 0.02));          // 上框
    g.add(rbox(1.26, 0.1, 0.14, M.wood, wx, 1.2, front + 0.04, 0, 0.02));          // 下框
    g.add(rbox(0.1, 1.1, 0.14, M.wood, wx - 0.58, 1.75, front + 0.04, 0, 0.02));
    g.add(rbox(0.1, 1.1, 0.14, M.wood, wx + 0.58, 1.75, front + 0.04, 0, 0.02));
    for (const k of [-0.19, 0.19]) g.add(rbox(0.05, 1.0, 0.08, M.wood, wx + k, 1.75, front + 0.05, 0, 0.01)); // 窗棂
    g.add(rbox(1.06, 0.05, 0.08, M.wood, wx, 1.75, front + 0.05, 0, 0.01));
  }
  for (let i = 0; i < steps; i++) {
    g.add(rbox(1.8, 0.16, 0.34, M.brickCap, 0, 0.08 + i * 0.16, front + 0.2 + i * 0.34, 0, 0.02));
  }
  return shadowed(g);
}

/** 砖墙：InstancedMesh 圆角砖，缝隙留给 AO。cap=false 时只砌砖、不加压顶（灶台用）。 */
function brickWall(group, x1, z1, x2, z2, height, cap = true) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(-(z2 - z1), x2 - x1);
  const bw = 0.46, bh = 0.17, bd = 0.24;
  const rows = Math.round(height / bh);
  const perRow = Math.max(1, Math.floor(len / bw));
  const geo = new RoundedBoxGeometry(bw - 0.012, bh - 0.012, bd, 1, 0.022);
  const inst = new THREE.InstancedMesh(geo, M.brick, rows * perRow);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
  let n = 0;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let i = 0; i < perRow; i++) {
      const t = (i + 0.5) * (len / perRow) + off;
      if (t > len - bw / 2) continue;
      const px = x1 + (x2 - x1) * (t / len), pz = z1 + (z2 - z1) * (t / len);
      m.compose(new THREE.Vector3(px, bh / 2 + r * bh, pz), q, s);
      inst.setMatrixAt(n++, m);
    }
  }
  inst.count = n;
  inst.castShadow = true;
  inst.receiveShadow = true;
  group.add(inst);

  if (!cap) return;
  // 压顶
  const capMesh = rbox(len + 0.1, 0.1, bd + 0.12, M.brickCap, (x1 + x2) / 2, rows * bh + 0.05, (z1 + z2) / 2, ang, 0.03);
  group.add(capMesh);
}

/** 砖砌大锅灶 + 风箱 + 烟囱。 */
function stove() {
  const g = new THREE.Group();
  // 灶体：四面砌砖（与院墙同一套砖，缝隙交给 AO），顶上压一块石板
  const hw = 0.85, hd = 0.55, hh = 0.68;
  brickWall(g, -hw, hd, hw, hd, hh, false);
  brickWall(g, -hw, -hd, hw, -hd, hh, false);
  brickWall(g, -hw, -hd + 0.12, -hw, hd - 0.12, hh, false);
  brickWall(g, hw, -hd + 0.12, hw, hd - 0.12, hh, false);
  g.add(rbox(1.86, 0.09, 1.26, M.brickCap, 0, hh + 0.12, 0, 0, 0.02));
  // 灶口（暗洞）
  g.add(rbox(0.42, 0.34, 0.06, M.iron, -0.35, 0.3, 0.68, 0, 0.01));
  // 大铁锅（车削）
  const prof = [[0.0, 0.0], [0.28, 0.03], [0.46, 0.12], [0.56, 0.24], [0.6, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const wok = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), M.iron);
  wok.material.side = THREE.DoubleSide;
  wok.position.set(0.25, 0.86, 0);
  g.add(wok);
  // 锅盖（木）
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.07, 28), M.wood);
  lid.position.set(0.25, 1.19, 0);
  g.add(lid);
  g.add(rbox(0.1, 0.1, 0.1, M.woodDark, 0.25, 1.26, 0, 0, 0.02));
  // 风箱
  g.add(rbox(0.5, 0.42, 0.9, M.wood, -1.2, 0.21, 0.05, 0, 0.03));
  g.add(rbox(0.06, 0.06, 0.5, M.woodDark, -1.2, 0.36, 0.72, 0, 0.02));   // 拉杆
  g.add(rbox(0.12, 0.12, 0.12, M.woodDark, -1.2, 0.36, 0.98, 0, 0.03));  // 把手
  // 烟囱（落地）
  g.add(rbox(0.34, 2.7, 0.34, M.brick, 0.75, 1.35, -0.45, 0, 0.02));
  g.add(rbox(0.44, 0.1, 0.44, M.brickCap, 0.75, 2.75, -0.45, 0, 0.02));
  return shadowed(g);
}

/** 院门：门柱 + 门楣 + 门槛 + 两扇向院内半开的木门（门扇挂在铰链上，可开合）。 */
function gate() {
  const g = new THREE.Group();
  g.add(rbox(0.42, 2.5, 0.42, M.brick, -1.15, 1.25, 0, 0, 0.03));
  g.add(rbox(0.42, 2.5, 0.42, M.brick, 1.15, 1.25, 0, 0, 0.03));
  g.add(rbox(3.0, 0.26, 0.5, M.wood, 0, 2.6, 0, 0, 0.04));
  g.add(rbox(3.3, 0.14, 0.7, M.tile, 0, 2.8, 0, 0, 0.03));
  g.add(rbox(1.9, 0.14, 0.22, M.wood, 0, 0.07, 0, 0, 0.02));               // 门槛
  // 门扇以门柱内侧为铰链轴，底边落在门槛上，避免看着悬空
  const hingeL = new THREE.Group();
  hingeL.position.set(-0.94, 0, 0);
  hingeL.add(rbox(0.92, 2.1, 0.07, M.woodDark, 0.46, 1.19, 0, 0, 0.02));
  const hingeR = new THREE.Group();
  hingeR.position.set(0.94, 0, 0);
  hingeR.add(rbox(0.92, 2.1, 0.07, M.woodDark, -0.46, 1.19, 0, 0, 0.02));
  hingeL.rotation.y = GATE_OPEN;
  hingeR.rotation.y = -GATE_OPEN;
  g.add(hingeL, hingeR);
  g.userData.leaves = [hingeL, hingeR];
  return shadowed(g);
}

/** 晾衣绳 + 衣物。 */
function clothesline() {
  const g = new THREE.Group();
  for (const x of [-2.4, 2.4]) g.add(rbox(0.09, 2.3, 0.09, M.wood, x, 1.15, 0, 0, 0.02));
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.8, 6), M.woodDark);
  rope.rotation.z = Math.PI / 2;
  rope.position.set(0, 2.2, 0);
  g.add(rope);
  const c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), M.cloth);
  c1.position.set(-1.0, 1.8, 0);
  const c2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), M.clothLight);
  c2.position.set(0.4, 1.88, 0);
  g.add(c1, c2);
  g.userData.cloths = [c1, c2];
  return shadowed(g);
}

/** 门口灯笼（自发光 + 点光）。 */
function lantern(x, y, z) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a1c10, emissive: 0xff3a12, emissiveIntensity: 2.2, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), mat);
  body.scale.y = 1.15;
  body.position.set(x, y, z);
  g.add(body);
  const light = new THREE.PointLight(0xff5a2a, 5, 7, 2);
  light.position.set(x, y, z + 0.25);
  g.add(light);
  return g;
}

export function buildCourtyard(scene) {
  const yard = new THREE.Group();
  yard.name = 'courtyard';

  // 北屋（正房）
  const north = house({ w: 11, d: 5, h: 3.1, windows: [-3.2, 3.2], steps: 2 });
  north.position.set(0, 0, -8.6);
  yard.add(north);
  yard.add(lantern(-1.0, 2.55, -5.95), lantern(1.0, 2.55, -5.95));

  // 东厢房、西厢房
  const east = house({ w: 5.2, d: 6.2, h: 2.7, windows: [-1.2], steps: 1 });
  east.position.set(8.6, 0, -0.4);
  east.rotation.y = -Math.PI / 2;
  yard.add(east);

  const west = house({ w: 5.2, d: 6.2, h: 2.7, windows: [1.2], steps: 1 });
  west.position.set(-8.6, 0, -0.4);
  west.rotation.y = Math.PI / 2;
  yard.add(west);

  // 院墙（南墙留门）
  const H = 1.75;
  brickWall(yard, -11.5, 9.6, -1.6, 9.6, H);
  brickWall(yard, 1.6, 9.6, 11.5, 9.6, H);
  brickWall(yard, -11.5, 9.6, -11.5, -11.6, H);
  brickWall(yard, 11.5, 9.6, 11.5, -11.6, H);
  brickWall(yard, -11.5, -11.6, 11.5, -11.6, H);

  const g = gate();
  g.position.set(0, 0, 9.6);
  yard.add(g);

  // 灶台（东厢房南侧靠墙）
  const st = stove();
  st.position.set(6.4, 0, 5.4);
  st.rotation.y = -0.35;
  yard.add(st);

  // 晾衣绳（西侧）
  const cl = clothesline();
  cl.position.set(-6.2, 0, 5.2);
  cl.rotation.y = 0.5;
  yard.add(cl);

  scene.add(yard);
  // 家务玩法要用到的引用：院门铰链、晾衣绳上的衣物、灶口位置
  yard.userData.refs = { gate: g, clothesline: cl, stove: st };
  return yard;
}
