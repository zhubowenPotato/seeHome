import * as THREE from 'three';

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
export function createDayDecor({ scene, particles = null, boxes = null }) {
  const group = new THREE.Group();
  group.name = 'dayDecor';
  scene.add(group);

  let currentDay = 0;
  let added = [];           // 本次加进碰撞列表的盒子
  let snow = false;
  let snowAcc = 0;

  const M = {
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.85 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x4c3321, roughness: 0.85 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.92 }),
    bamboo: new THREE.MeshStandardMaterial({ color: 0xb99a5b, roughness: 0.8, side: THREE.DoubleSide }),
    sack: new THREE.MeshStandardMaterial({ color: 0xb9a888, roughness: 0.95 }),
    corn: new THREE.MeshStandardMaterial({ color: 0xe0b23a, roughness: 0.7 }),
    lantern: new THREE.MeshStandardMaterial({ color: 0xa8180e, emissive: 0xff3a12, emissiveIntensity: 1.7, roughness: 0.6 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd8a93a, roughness: 0.5, metalness: 0.4 }),
    flat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })
  };
  const shared = new Set(Object.values(M));

  const shadows = (o, cast = true) => {
    o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } });
    return o;
  };

  /* ---------------- 各种装饰件 ---------------- */

  /** 竹匾 + 晒着的玉米 */
  function tray(x, z, ry = 0) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 28), M.bamboo);
    disc.position.y = 0.02;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 28), M.bamboo);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.045;
    g.add(disc, rim);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.36;
      const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.2, 8), M.corn);
      cob.rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
      cob.position.set(Math.cos(a) * r, 0.075, Math.sin(a) * r);
      g.add(cob);
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    return shadows(g, false);
  }

  /** 柴堆 + 劈柴墩 */
  function firewood(x, z) {
    const g = new THREE.Group();
    const log = (lx, ly, lz, ry = 0, len = 0.55) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, len, 8), M.bark);
      m.rotation.set(0, ry, Math.PI / 2);
      m.position.set(lx, ly, lz);
      g.add(m);
    };
    for (let i = 0; i < 4; i++) log(0, 0.075, -0.24 + i * 0.16);
    for (let i = 0; i < 3; i++) log(0.02, 0.2, -0.16 + i * 0.16, 0.06);
    for (let i = 0; i < 2; i++) log(-0.02, 0.32, -0.08 + i * 0.16, -0.05);
    const block = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.55, 16), M.wood);
    block.position.set(1.05, 0.275, 0.1);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.23, 16), M.woodDark);
    top.rotation.x = -Math.PI / 2;
    top.position.set(1.05, 0.552, 0.1);
    g.add(block, top);
    g.position.set(x, 0, z);
    return shadows(g);
  }

  /** 粮袋（三个码在一起） */
  function sacks(x, z) {
    const g = new THREE.Group();
    const one = (sx, sy, sz, ry) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), M.sack);
      m.scale.set(0.72, 0.42, 0.52);
      m.position.set(sx, sy, sz);
      m.rotation.y = ry;
      g.add(m);
    };
    one(-0.34, 0.2, 0, 0.15);
    one(0.34, 0.2, 0.04, -0.2);
    one(0.02, 0.56, 0.02, 0.5);
    g.position.set(x, 0, z);
    return shadows(g);
  }

  /** 箩筐 */
  function basket(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 20, 1, true), M.bamboo);
    body.position.y = 0.275;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), M.bamboo);
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = 0.01;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 20), M.woodDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.55;
    g.add(body, bottom, rim);
    g.position.set(x, 0, z);
    return shadows(g);
  }

  /** 贴地的碎片（落叶 / 鞭炮纸屑），用 InstancedMesh 一次画完 */
  function scatter(count, x0, x1, z0, z1, colors, w, h) {
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), M.flat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    const e = new THREE.Euler(), p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      e.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
      q.setFromEuler(e);
      p.set(x0 + Math.random() * (x1 - x0), 0.012 + Math.random() * 0.004, z0 + Math.random() * (z1 - z0));
      m.compose(p, q, s);
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c.set(colors[Math.floor(Math.random() * colors.length)]));
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    return inst;
  }

  const LEAF = [0x8a6a32, 0xa0782e, 0x6e5226, 0x9c7b3c, 0x7a5a2a];
  const PAPER = [0xd03228, 0xc8261c, 0xdd4a3a, 0xb81e16];

  /** 竖排文字的画布贴图（春联 / 横批） */
  function textTexture(chars, vertical, w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.fillStyle = '#c8261c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c66a';
    g.lineWidth = Math.max(2, w * 0.04);
    g.strokeRect(w * 0.06, h * 0.02, w * 0.88, h * 0.96);
    g.fillStyle = '#f0d488';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = chars.length;
    if (vertical) {
      const cell = (h * 0.92) / n;
      g.font = `bold ${Math.floor(Math.min(w * 0.62, cell * 0.82))}px "Microsoft YaHei","PingFang SC",sans-serif`;
      chars.split('').forEach((ch, i) => g.fillText(ch, w / 2, h * 0.04 + cell * (i + 0.5)));
    } else {
      const cell = (w * 0.92) / n;
      g.font = `bold ${Math.floor(Math.min(h * 0.62, cell * 0.82))}px "Microsoft YaHei","PingFang SC",sans-serif`;
      chars.split('').forEach((ch, i) => g.fillText(ch, w * 0.04 + cell * (i + 0.5), h / 2));
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /** 院门春联 + 横批（贴在门柱与门楣朝院内的一面） */
  function couplets() {
    const g = new THREE.Group();
    const mk = (chars, vertical, w, h, x, y, z = 9.385) => {
      const mat = new THREE.MeshStandardMaterial({ map: textTexture(chars, vertical, vertical ? 96 : 512, vertical ? 512 : 96), roughness: 0.85 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = Math.PI;                       // 朝向院内（-Z）
      m.receiveShadow = true;
      g.add(m);
    };
    mk('一帆风顺年年好', true, 0.3, 1.5, 1.15, 1.25);
    mk('万事如意步步高', true, 0.3, 1.5, -1.15, 1.25);
    mk('吉星高照', false, 1.5, 0.26, 0, 2.6, 9.345);   // 门楣朝院内的一面（比门楣内侧面再靠前一点）
    return g;
  }

  /** 门柱前挂的红灯笼（自发光）+ 一盏暖红点光 */
  function lanterns() {
    const g = new THREE.Group();
    for (const x of [-1.15, 1.15]) {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), M.lantern);
      body.scale.y = 1.1;
      body.position.set(x, 2.28, 9.05);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.05, 12), M.gold);
      cap.position.set(x, 2.47, 9.05);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), M.woodDark);
      cord.position.set(x, 2.56, 9.05);
      g.add(body, cap, cord);
    }
    const light = new THREE.PointLight(0xff4a2a, 3.5, 7, 2);
    light.position.set(0, 2.1, 9.0);
    g.add(light);
    return g;
  }

  /** 北屋窗上的红纸福字 */
  function windowPaper() {
    const g = new THREE.Group();
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = '#c8261c';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#e8c66a';
    c.lineWidth = 5;
    c.strokeRect(8, 8, 112, 112);
    c.fillStyle = '#f0d488';
    c.font = 'bold 78px "Microsoft YaHei","PingFang SC",sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('福', 64, 68);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    for (const x of [-3.2, 3.2]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), mat);
      m.position.set(x, 1.75, -6.05);
      m.rotation.z = Math.PI / 4;                   // 菱形贴法
      g.add(m);
    }
    return g;
  }

  /* ---------------- 生命周期 ---------------- */

  function registerColliders() {
    if (!boxes) return;
    group.updateMatrixWorld(true);
    for (const child of group.children) {
      const b = new THREE.Box3().setFromObject(child);
      if (b.isEmpty()) continue;
      if (b.max.y - b.min.y < 0.25) continue;      // 太薄，跨过去
      if (b.min.y > 1.7) continue;                 // 够不着
      if (b.max.y < 0.5) continue;                 // 脚踝高，跨过去
      boxes.push(b);
      added.push(b);
    }
  }

  function clear() {
    if (boxes) for (const b of added) {
      const i = boxes.indexOf(b);
      if (i >= 0) boxes.splice(i, 1);
    }
    added = [];
    while (group.children.length) {
      const c = group.children[0];
      group.remove(c);
      c.traverse(o => {
        if (!o.isMesh) return;
        o.geometry?.dispose?.();
        const m = o.material;
        if (!m) return;
        if (shared.has(m)) return;                 // 共用材质留着复用
        m.map?.dispose?.();
        m.dispose?.();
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
      group.add(tray(-2.4, -4.3, 0.4), tray(-3.8, -3.4, 1.1));
      group.add(scatter(40, -9, 9, -6, 8, LEAF, 0.13, 0.07));
    } else if (day === 3) {
      group.add(firewood(4.6, 8.7));
      group.add(scatter(60, -9.5, 9.5, -6, 8.5, LEAF, 0.13, 0.07));
    } else if (day === 4) {
      group.add(sacks(-3.2, 8.4), basket(-4.5, 8.3), basket(-5.4, 8.5));
      group.add(scatter(140, -10, 10, -6.5, 8.8, LEAF, 0.14, 0.08));
    } else if (day === 5) {
      group.add(firewood(4.6, 8.7), couplets(), lanterns(), windowPaper());
      group.add(scatter(160, -4.5, 4.5, 6.2, 9.3, PAPER, 0.07, 0.045));
      snow = true;
    }
    registerColliders();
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
    get count() { return group.children.length; }
  };
}
