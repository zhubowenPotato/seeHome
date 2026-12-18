import * as THREE from 'three';
import { mat, rbox, cyl, sph, lathe, group, shadowed, instanced, xform } from './kit.js';

/**
 * 1995 农家院的程序化建筑与构筑物：北屋、东西厢房、院墙、院门、灶台、晾衣绳、灯笼。
 * 全部用简单几何拼装，细节交给光照、AO 与材质粗糙度。
 */

const M = {
  plaster: mat(0xcbbfa6, { roughness: 0.92 }),
  plasterDark: mat(0xa8997f, { roughness: 0.95 }),
  brick: mat(0x9a5a42, { roughness: 0.93 }),
  brickCap: mat(0x6a6258, { roughness: 0.9 }),
  tile: mat(0x47443f, { roughness: 0.78 }),
  wood: mat(0x7a5232, { roughness: 0.8 }),
  woodDark: mat(0x4c3321, { roughness: 0.85 }),
  iron: mat(0x2e2c2a, { roughness: 0.55, metalness: 0.7 }),
  cloth: mat(0x4d6a94, { roughness: 0.95, side: THREE.DoubleSide }),
  clothLight: mat(0xd6cfbf, { roughness: 0.95, side: THREE.DoubleSide }),
  windowGlow: mat(0x2a1a10, { emissive: 0xffa040, emissiveIntensity: 1.25, roughness: 0.9 })
};

/** 院门半开时的铰链角（弧度）；0 = 关闭。 */
export const GATE_OPEN = 0.9;

const BRICK = { w: 0.46, h: 0.17, d: 0.24 };

/** 一栋房子：夯土墙 + 双坡瓦顶 + 门 + 窗（窗内暖光）+ 台阶。 */
function house({ w, d, h, door = true, windows = [], steps = 0 }) {
  const front = d / 2, over = 0.45;
  const g = group(
    rbox(w, h, d, M.plaster, 0, h / 2, 0, 0, 0.05),
    rbox(w + 0.04, 0.5, d + 0.04, M.plasterDark, 0, 0.25, 0, 0, 0.03)     // 墙裙（防潮的深色下沿）
  );

  // 双坡瓦顶（挤出三棱柱），略出檐
  const shape = new THREE.Shape();
  shape.moveTo(-(w / 2 + over), 0);
  shape.lineTo(0, w * 0.24);
  shape.lineTo(w / 2 + over, 0);
  shape.closePath();
  const roof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: d + over * 2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }),
    M.tile
  );
  roof.position.set(0, h, -(front + over));
  g.add(roof, rbox(0.22, 0.16, d + over * 2 + 0.1, M.tile, 0, h + w * 0.24 + 0.02, 0, 0, 0.04));   // 屋脊

  if (door) {
    g.add(
      rbox(1.15, 2.1, 0.1, M.woodDark, 0, 1.05, front + 0.02),
      rbox(1.35, 0.14, 0.16, M.wood, 0, 2.17, front + 0.03, 0, 0.03),      // 门楣
      rbox(0.12, 2.2, 0.14, M.wood, -0.66, 1.1, front + 0.03, 0, 0.03),    // 门框
      rbox(0.12, 2.2, 0.14, M.wood, 0.66, 1.1, front + 0.03, 0, 0.03)
    );
  }
  for (const wx of windows) {
    g.add(
      rbox(1.1, 1.0, 0.06, M.windowGlow, wx, 1.75, front + 0.02, 0, 0.01),   // 窗玻璃（暖光）
      rbox(1.26, 0.1, 0.14, M.wood, wx, 2.3, front + 0.04),                  // 上框
      rbox(1.26, 0.1, 0.14, M.wood, wx, 1.2, front + 0.04),                  // 下框
      rbox(0.1, 1.1, 0.14, M.wood, wx - 0.58, 1.75, front + 0.04),
      rbox(0.1, 1.1, 0.14, M.wood, wx + 0.58, 1.75, front + 0.04),
      rbox(1.06, 0.05, 0.08, M.wood, wx, 1.75, front + 0.05, 0, 0.01)
    );
    for (const k of [-0.19, 0.19]) g.add(rbox(0.05, 1.0, 0.08, M.wood, wx + k, 1.75, front + 0.05, 0, 0.01));  // 窗棂
  }
  for (let i = 0; i < steps; i++) {
    g.add(rbox(1.8, 0.16, 0.34, M.brickCap, 0, 0.08 + i * 0.16, front + 0.2 + i * 0.34));
  }
  return shadowed(g);
}

/**
 * 砖墙：把每块砖的变换矩阵推进 out（最后统一成一个 InstancedMesh），缝隙留给 AO。
 * cap 为假时只砌砖、不加压顶（灶台用）。
 */
function wall(out, g, x1, z1, x2, z2, height, cap = true) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(-(z2 - z1), x2 - x1);
  const rows = Math.round(height / BRICK.h);
  const perRow = Math.max(1, Math.floor(len / BRICK.w));
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? BRICK.w / 2 : 0;                 // 隔行错缝
    for (let i = 0; i < perRow; i++) {
      const t = (i + 0.5) * (len / perRow) + off;
      if (t > len - BRICK.w / 2) continue;
      const k = t / len;
      out.push(xform(x1 + (x2 - x1) * k, BRICK.h / 2 + r * BRICK.h, z1 + (z2 - z1) * k, 0, ang, 0));
    }
  }
  if (cap) g.add(rbox(len + 0.1, 0.1, BRICK.d + 0.12, M.brickCap, (x1 + x2) / 2, rows * BRICK.h + 0.05, (z1 + z2) / 2, ang, 0.03));
}

/** 砖砌大锅灶 + 风箱 + 落地烟囱。砖的矩阵存在 userData 里，由 buildCourtyard 统一变换。 */
function stove() {
  const hw = 0.85, hd = 0.55, hh = 0.68;
  const g = group(rbox(1.86, 0.09, 1.26, M.brickCap, 0, hh + 0.12, 0));           // 灶面石板
  const local = [];
  wall(local, g, -hw, hd, hw, hd, hh, false);
  wall(local, g, -hw, -hd, hw, -hd, hh, false);
  wall(local, g, -hw, -hd + 0.12, -hw, hd - 0.12, hh, false);
  wall(local, g, hw, -hd + 0.12, hw, hd - 0.12, hh, false);

  const wok = lathe([[0, 0], [0.28, 0.03], [0.46, 0.12], [0.56, 0.24], [0.6, 0.3]], M.iron, 0.25, 0.86, 0, 32);   // 大铁锅
  wok.material.side = THREE.DoubleSide;
  g.add(
    rbox(0.42, 0.34, 0.06, M.iron, -0.35, 0.3, 0.68, 0, 0.01),                    // 灶口（暗洞）
    wok,
    cyl(0.5, 0.56, 0.07, M.wood, 0.25, 1.19, 0, 28),                               // 锅盖
    rbox(0.1, 0.1, 0.1, M.woodDark, 0.25, 1.26, 0),
    rbox(0.5, 0.42, 0.9, M.wood, -1.2, 0.21, 0.05, 0, 0.03),                       // 风箱
    rbox(0.06, 0.06, 0.5, M.woodDark, -1.2, 0.36, 0.72),                           // 拉杆
    rbox(0.12, 0.12, 0.12, M.woodDark, -1.2, 0.36, 0.98, 0, 0.03),                 // 把手
    rbox(0.34, 2.7, 0.34, M.brick, 0.75, 1.35, -0.45),                             // 烟囱
    rbox(0.44, 0.1, 0.44, M.brickCap, 0.75, 2.75, -0.45)
  );
  g.userData.brickMats = local;
  return shadowed(g);
}

/** 院门：门柱 + 门楣 + 门槛 + 两扇向院内半开的木门（门扇挂在铰链上，可开合）。 */
function gate() {
  const hinge = (x, dir) => {
    const h = group(rbox(0.92, 2.1, 0.07, M.woodDark, 0.46, 1.19, 0));   // 门扇底边落在门槛上
    h.position.x = x;
    h.rotation.y = dir * GATE_OPEN;
    h.userData.dynamic = true;                                          // 会转动，不参与静态合批
    return h;
  };
  const g = group(
    rbox(0.42, 2.5, 0.42, M.brick, -1.15, 1.25, 0, 0, 0.03),
    rbox(0.42, 2.5, 0.42, M.brick, 1.15, 1.25, 0, 0, 0.03),
    rbox(3.0, 0.26, 0.5, M.wood, 0, 2.6, 0, 0, 0.04),
    rbox(3.3, 0.14, 0.7, M.tile, 0, 2.8, 0, 0, 0.03),
    rbox(1.9, 0.14, 0.22, M.wood, 0, 0.07, 0),                          // 门槛
    hinge(-0.94, 1), hinge(0.94, -1)
  );
  g.userData.leaves = g.children.slice(-2);
  return shadowed(g);
}

/** 晾衣绳 + 衣物（衣物会被收走，标记为动态）。 */
function clothesline() {
  const rope = cyl(0.012, 0.012, 4.8, M.woodDark, 0, 2.2, 0, 6);
  rope.rotation.z = Math.PI / 2;
  const c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), M.cloth);
  c1.position.set(-1.0, 1.8, 0);
  const c2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), M.clothLight);
  c2.position.set(0.4, 1.88, 0);
  c1.userData.dynamic = c2.userData.dynamic = true;
  const g = group(rbox(0.09, 2.3, 0.09, M.wood, -2.4, 1.15, 0), rbox(0.09, 2.3, 0.09, M.wood, 2.4, 1.15, 0), rope, c1, c2);
  g.userData.cloths = [c1, c2];
  return shadowed(g);
}

/** 门口灯笼（自发光 + 点光）。 */
function lantern(x, y, z) {
  const body = sph(0.2, mat(0x8a1c10, { emissive: 0xff3a12, emissiveIntensity: 2.2, roughness: 0.6 }), x, y, z, 24, 18);
  body.scale.y = 1.15;
  const light = new THREE.PointLight(0xff5a2a, 5, 7, 2);
  light.position.set(x, y, z + 0.25);
  return group(body, light);
}

export function buildCourtyard(scene) {
  const yard = new THREE.Group();
  yard.name = 'courtyard';
  const bricks = [];

  const place = (o, x, z, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; yard.add(o); return o; };

  place(house({ w: 11, d: 5, h: 3.1, windows: [-3.2, 3.2], steps: 2 }), 0, -8.6);            // 北屋（正房）
  yard.add(lantern(-1.0, 2.55, -5.95), lantern(1.0, 2.55, -5.95));
  place(house({ w: 5.2, d: 6.2, h: 2.7, windows: [-1.2], steps: 1 }), 8.6, -0.4, -Math.PI / 2);  // 东厢房
  place(house({ w: 5.2, d: 6.2, h: 2.7, windows: [1.2], steps: 1 }), -8.6, -0.4, Math.PI / 2);   // 西厢房

  // 院墙（南墙留门）
  const H = 1.75;
  for (const [x1, z1, x2, z2] of [[-11.5, 9.6, -1.6, 9.6], [1.6, 9.6, 11.5, 9.6], [-11.5, 9.6, -11.5, -11.6],
                                 [11.5, 9.6, 11.5, -11.6], [-11.5, -11.6, 11.5, -11.6]]) {
    wall(bricks, yard, x1, z1, x2, z2, H);
  }

  const g = place(gate(), 0, 9.6);
  const st = place(stove(), 6.4, 5.4, -0.35);                                                 // 灶台（东厢房南侧靠墙）
  st.updateMatrix();
  for (const m of st.userData.brickMats) bricks.push(st.matrix.clone().multiply(m));
  const cl = place(clothesline(), -6.2, 5.2, 0.5);                                            // 晾衣绳（西侧）

  // 所有砖合成一个 InstancedMesh（一次 draw call）。它直接挂在场景根上而不是 yard 里：
  // 碰撞盒是按 yard 的子节点逐个取的，一个横跨全院的实例化网格会被当成"巨盒"挡住整个院子。
  // 砖用直角 Box：RoundedBoxGeometry(segments=1) 每块 108 个三角形，1839 块就是 19.8 万，
  // 占全场景八成以上；直角的 12 个三角形肉眼看不出区别，砖缝靠 0.012 的内缩表现。
  scene.add(instanced(
    new THREE.BoxGeometry(BRICK.w - 0.012, BRICK.h - 0.012, BRICK.d), M.brick, bricks
  ));

  scene.add(yard);
  // 家务玩法要用到的引用：院门铰链、晾衣绳上的衣物、灶台位置
  yard.userData.refs = { gate: g, clothesline: cl, stove: st };
  return yard;
}
