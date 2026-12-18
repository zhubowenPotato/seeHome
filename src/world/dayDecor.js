import * as THREE from 'three';
import { mat, rbox, cyl, sph, tor, disc, plane, group, shadowed, instanced, xform, canvasTexture } from './kit.js';

/**
 * 每天的视觉差异：全部用程序化几何与画布贴图拼出来，不引入任何外部资产。
 *
 *   第 1 天  第一晚  —— 基准（不加装饰）
 *   第 2 天  晾晒    —— 门口两只竹匾晒玉米、少量落叶
 *   第 3 天  生火    —— 靠南墙的柴堆与劈柴墩、落叶
 *   第 4 天  赶工    —— 院门内码着的粮袋与箩筐、满院落叶
 *   第 5 天  年关    —— 春联、横批、红灯笼、窗花、鞭炮纸屑、飘雪
 *
 * apply(day) 会清掉上一天的装饰再重建；同一天重复调用不会重建。
 * 高于脚踝的装饰会临时加进碰撞列表，清掉时移除。
 */
const FONT = '"Microsoft YaHei","PingFang SC",sans-serif';

export function createDayDecor({ scene, particles = null, boxes = null }) {
  const root = new THREE.Group();
  root.name = 'dayDecor';
  scene.add(root);

  let currentDay = 0;
  let added = [];           // 本次加进碰撞列表的盒子
  let snow = false;
  let snowAcc = 0;

  const M = {
    wood: mat(0x7a5232, { roughness: 0.85 }),
    woodDark: mat(0x4c3321, { roughness: 0.85 }),
    bark: mat(0x5a4028, { roughness: 0.92 }),
    bamboo: mat(0xb99a5b, { roughness: 0.8, side: THREE.DoubleSide }),
    sack: mat(0xb9a888, { roughness: 0.95 }),
    corn: mat(0xe0b23a, { roughness: 0.7 }),
    lantern: mat(0xa8180e, { emissive: 0xff3a12, emissiveIntensity: 1.7, roughness: 0.6 }),
    gold: mat(0xd8a93a, { roughness: 0.5, metalness: 0.4 }),
    flat: mat(0xffffff, { roughness: 0.9, side: THREE.DoubleSide })
  };
  const shared = new Set(Object.values(M));

  const LEAF = [0x8a6a32, 0xa0782e, 0x6e5226, 0x9c7b3c, 0x7a5a2a];
  const PAPER = [0xd03228, 0xc8261c, 0xdd4a3a, 0xb81e16];

  /* ---------------- 各种装饰件 ---------------- */

  /** 竹匾 + 晒着的玉米 */
  function tray(x, z, ry = 0) {
    const g = group(cyl(0.55, 0.55, 0.04, M.bamboo, 0, 0.02, 0, 28), tor(0.55, 0.025, M.bamboo, 0, 0.045, 0, 8, 28));
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.36;
      g.add(cyl(0.035, 0.03, 0.2, M.corn, Math.cos(a) * r, 0.075, Math.sin(a) * r, 8)).children.at(-1)
        .rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    return shadowed(g, false);
  }

  /** 柴堆 + 劈柴墩 */
  function firewood(x, z) {
    const g = group();
    const log = (lx, ly, lz, ry = 0) => {
      g.add(cyl(0.07, 0.075, 0.55, M.bark, lx, ly, lz, 8)).children.at(-1).rotation.set(0, ry, Math.PI / 2);
    };
    for (let i = 0; i < 4; i++) log(0, 0.075, -0.24 + i * 0.16);
    for (let i = 0; i < 3; i++) log(0.02, 0.2, -0.16 + i * 0.16, 0.06);
    for (let i = 0; i < 2; i++) log(-0.02, 0.32, -0.08 + i * 0.16, -0.05);
    g.add(cyl(0.24, 0.26, 0.55, M.wood, 1.05, 0.275, 0.1, 16), disc(0.23, M.woodDark, 1.05, 0.552, 0.1, 16));
    g.position.set(x, 0, z);
    return shadowed(g);
  }

  /** 粮袋（三个码在一起） */
  function sacks(x, z) {
    const g = group();
    for (const [sx, sy, sz, ry] of [[-0.34, 0.2, 0, 0.15], [0.34, 0.2, 0.04, -0.2], [0.02, 0.56, 0.02, 0.5]]) {
      const m = sph(0.5, M.sack, sx, sy, sz);
      m.scale.set(0.72, 0.42, 0.52);
      m.rotation.y = ry;
      g.add(m);
    }
    g.position.set(x, 0, z);
    return shadowed(g);
  }

  /** 箩筐 */
  function basket(x, z) {
    const g = group(cyl(0.3, 0.24, 0.55, M.bamboo, 0, 0.275, 0, 20, true), disc(0.24, M.bamboo, 0, 0.01, 0, 20), tor(0.3, 0.022, M.woodDark, 0, 0.55, 0, 8, 20));
    g.position.set(x, 0, z);
    return shadowed(g);
  }

  /** 贴地的碎片（落叶 / 鞭炮纸屑），用 InstancedMesh 一次画完 */
  function scatter(count, x0, x1, z0, z1, colors, w, h) {
    const im = instanced(new THREE.PlaneGeometry(w, h), M.flat,
      Array.from({ length: count }, () =>
        xform(x0 + Math.random() * (x1 - x0), 0.012 + Math.random() * 0.004, z0 + Math.random() * (z1 - z0), -Math.PI / 2, 0, Math.random() * Math.PI * 2)));
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) im.setColorAt(i, c.set(colors[Math.floor(Math.random() * colors.length)]));
    im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    return im;
  }

  /** 春联 / 横批：红底金边金字的画布贴图，竖排或横排 */
  function textTexture(chars, vertical, w, h) {
    return canvasTexture(w, h, (g) => {
      g.fillStyle = '#c8261c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e8c66a';
      g.lineWidth = Math.max(2, w * 0.04);
      g.strokeRect(w * 0.06, h * 0.02, w * 0.88, h * 0.96);
      g.fillStyle = '#f0d488';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const n = chars.length;
      const cell = vertical ? (h * 0.92) / n : (w * 0.92) / n;
      g.font = `bold ${Math.floor(vertical ? Math.min(w * 0.62, cell * 0.82) : Math.min(h * 0.62, cell * 0.82))}px ${FONT}`;
      chars.split('').forEach((ch, i) => {
        if (vertical) g.fillText(ch, w / 2, h * 0.04 + cell * (i + 0.5));
        else g.fillText(ch, w * 0.04 + cell * (i + 0.5), h / 2);
      });
    });
  }

  /** 院门春联 + 横批（贴在门柱与门楣朝院内的一面） */
  function couplets() {
    const mk = (chars, vertical, w, h, x, y, z) => {
      const m = plane(w, h, mat(0xffffff, { map: textTexture(chars, vertical, vertical ? 96 : 512, vertical ? 512 : 96), roughness: 0.85 }), x, y, z, Math.PI);
      m.receiveShadow = true;
      return m;
    };
    return group(
      mk('一帆风顺年年好', true, 0.3, 1.5, 1.15, 1.25, 9.385),
      mk('万事如意步步高', true, 0.3, 1.5, -1.15, 1.25, 9.385),
      mk('吉星高照', false, 1.5, 0.26, 0, 2.6, 9.345)      // 门楣朝院内的一面
    );
  }

  /** 门柱前挂的红灯笼（自发光）+ 一盏暖红点光 */
  function lanterns() {
    const g = group();
    for (const x of [-1.15, 1.15]) {
      const body = sph(0.16, M.lantern, x, 2.28, 9.05, 20, 16);
      body.scale.y = 1.1;
      g.add(body, cyl(0.05, 0.07, 0.05, M.gold, x, 2.47, 9.05, 12), cyl(0.008, 0.008, 0.2, M.woodDark, x, 2.56, 9.05, 6));
    }
    const light = new THREE.PointLight(0xff4a2a, 3.5, 7, 2);
    light.position.set(0, 2.1, 9.0);
    g.add(light);
    return g;
  }

  /** 北屋窗上的红纸福字 */
  function windowPaper() {
    const tex = canvasTexture(128, 128, (c) => {
      c.fillStyle = '#c8261c';
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#e8c66a';
      c.lineWidth = 5;
      c.strokeRect(8, 8, 112, 112);
      c.fillStyle = '#f0d488';
      c.font = `bold 78px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('福', 64, 68);
    });
    const m = mat(0xffffff, { map: tex, roughness: 0.85 });
    return group(...[-3.2, 3.2].map(x => {
      const p = plane(0.46, 0.46, m, x, 1.75, -6.05);
      p.rotation.z = Math.PI / 4;                   // 菱形贴法
      return p;
    }));
  }

  /* ---------------- 生命周期 ---------------- */

  function clear() {
    for (const b of added) {
      const i = boxes?.indexOf(b) ?? -1;
      if (i >= 0) boxes.splice(i, 1);
    }
    added = [];
    for (const c of [...root.children]) {
      root.remove(c);
      c.traverse(o => {
        if (!o.isMesh || shared.has(o.material)) return;
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      });
    }
    snow = false;
    snowAcc = 0;
  }

  function apply(day) {
    if (day === currentDay) return;
    clear();
    currentDay = day;
    if (day === 2) {
      root.add(tray(-2.4, -4.3, 0.4), tray(-3.8, -3.4, 1.1), scatter(40, -9, 9, -6, 8, LEAF, 0.13, 0.07));
    } else if (day === 3) {
      root.add(firewood(4.6, 8.7), scatter(60, -9.5, 9.5, -6, 8.5, LEAF, 0.13, 0.07));
    } else if (day === 4) {
      root.add(sacks(-3.2, 8.4), basket(-4.5, 8.3), basket(-5.4, 8.5), scatter(140, -10, 10, -6.5, 8.8, LEAF, 0.14, 0.08));
    } else if (day === 5) {
      root.add(firewood(4.6, 8.7), couplets(), lanterns(), windowPaper(), scatter(160, -4.5, 4.5, 6.2, 9.3, PAPER, 0.07, 0.045));
      snow = true;
    }
    if (!boxes) return;
    root.updateMatrixWorld(true);
    for (const child of root.children) {
      const b = new THREE.Box3().setFromObject(child);
      // 太薄 / 够不着 / 脚踝高的装饰不挡路
      if (b.isEmpty() || b.max.y - b.min.y < 0.25 || b.min.y > 1.7 || b.max.y < 0.5) continue;
      boxes.push(b);
      added.push(b);
    }
  }

  /** 飘雪（第 5 天）：复用粒子池，落地后停住 */
  function update(dt) {
    if (!snow || !particles) return;
    snowAcc += dt * 4;
    while (snowAcc >= 1) {
      snowAcc -= 1;
      particles.spawn({
        x: (Math.random() - 0.5) * 22, y: 5.5 + Math.random() * 2, z: (Math.random() - 0.5) * 20 - 1,
        vx: 0.15 + Math.random() * 0.2, vy: -0.75, vz: (Math.random() - 0.5) * 0.2,
        grav: 0, life: 6.5, size: 0.028, color: 0xffffff, opacity: 0.85, floor: true
      });
    }
  }

  return {
    apply, update,
    /** 当前装饰对应第几天（0 = 还没布置） */
    get day() { return currentDay; },
    /** 当前装饰件数量（仅供自动化验证） */
    get count() { return root.children.length; }
  };
}
