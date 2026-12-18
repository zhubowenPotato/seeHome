import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * 程序化建模工具箱：材质、基础几何体、编组、阴影标记、实例化与静态合批。
 *
 * 全项目的建筑、道具、装饰都用这里的几个入口拼出来，
 * 这样每个文件只写"放什么、放哪"，不重复写 new Mesh / position.set / castShadow。
 */

/* ---------------- 材质 ---------------- */

/**
 * 场景材质。粗糙度 ≥ 0.9 且非金属的表面（泥地、灰泥墙、砖、麻布、树皮……）
 * 直接用 MeshLambertMaterial：它们的高光 lobe 本来就弱到看不出，
 * 但 GGX 的逐像素开销在占屏面积最大的墙和地面上非常可观。
 * 需要高光/金属感的（水、陶罐、铁件、金饰）仍然走 MeshStandardMaterial。
 */
export function mat(color, o = {}) {
  const { roughness = 0.9, metalness = 0, ...rest } = o;
  if (roughness >= 0.9 && !metalness) return new THREE.MeshLambertMaterial({ color, ...rest });
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...rest });
}

/* ---------------- 基础几何体 ---------------- */

/** 通用网格：位置 + 欧拉角（弧度） */
export function mesh(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** 圆角盒（建筑与家具的主力） */
export const rbox = (w, h, d, material, x, y, z, ry = 0, radius = 0.02) =>
  mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.2, h / 2.2, d / 2.2)), material, x, y, z, 0, ry, 0);

export const cyl = (rt, rb, h, material, x, y, z, seg = 16, open = false) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), material, x, y, z);

export const sph = (r, material, x, y, z, ws = 16, hs = 12) =>
  mesh(new THREE.SphereGeometry(r, ws, hs), material, x, y, z);

/** 圆环，默认平放（轴朝上） */
export const tor = (r, t, material, x, y, z, rs = 8, ts = 24) =>
  mesh(new THREE.TorusGeometry(r, t, rs, ts), material, x, y, z, Math.PI / 2);

/** 圆片，默认平放朝上 */
export const disc = (r, material, x, y, z, seg = 24) =>
  mesh(new THREE.CircleGeometry(r, seg), material, x, y, z, -Math.PI / 2);

/** 车削体：pts 为 [半径, 高度] 轮廓 */
export const lathe = (pts, material, x, y, z, seg = 24) =>
  mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), material, x, y, z);

export const plane = (w, h, material, x, y, z, ry = 0) =>
  mesh(new THREE.PlaneGeometry(w, h), material, x, y, z, 0, ry, 0);

export const group = (...kids) => {
  const g = new THREE.Group();
  const list = kids.flat();
  if (list.length) g.add(...list);     // 空组不要调 add()：three 会把它当成 add(undefined) 报错
  return g;
};

/* ---------------- 阴影 ---------------- */

/** 递归打上投影 / 受影标记 */
export function shadowed(o, cast = true) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } });
  return o;
}

/* ---------------- 实例化 ---------------- */

/**
 * 用一组变换矩阵建一个 InstancedMesh（砖墙、草丛、落叶这类重复件）。
 * @param {THREE.BufferGeometry} geo
 * @param {THREE.Material} material
 * @param {THREE.Matrix4[]} matrices
 */
export function instanced(geo, material, matrices) {
  const im = new THREE.InstancedMesh(geo, material, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  return im;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _e = new THREE.Euler();

/** 组合出一个变换矩阵（位置 / 欧拉角 / 等比缩放），给 instanced() 用 */
export function xform(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
  _q.setFromEuler(_e.set(rx, ry, rz));
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(s, s, s));
}

/* ---------------- 画布贴图 ---------------- */

/** 用 2D canvas 画一张贴图（春联、窗花、地面） */
export function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------------- 静态合批 ---------------- */

/** 统一成"非索引 + position/normal/uv"，否则 mergeGeometries 会因属性不一致失败 */
function normalize(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  g.clearGroups();
  return g;
}

/**
 * 把静态网格按材质合并成少量大网格。
 *
 * 合批后主通道与阴影通道各省掉几十次 draw call——这是本项目最大的一笔渲染开销。
 * 不参与合并的：蒙皮网格、InstancedMesh、不可见网格，以及 userData.dynamic 的子树
 * （院门铰链、晾衣绳上的衣物、带动画的道具）。
 *
 * 合并结果按世界坐标烘焙，所以调用前要先收集好碰撞盒（见 main.js）。
 *
 * @param {THREE.Object3D[]} roots
 * @returns {THREE.Group} 合并后的网格组（世界坐标，直接挂到场景根）
 */
export function mergeStatic(roots) {
  const buckets = new Map();   // material → { geos, cast, receive }
  const removed = [];

  const walk = (o) => {
    if (o.userData.dynamic) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.visible) {
      const g = normalize(o.geometry).applyMatrix4(o.matrixWorld);
      let b = buckets.get(o.material);
      if (!b) buckets.set(o.material, (b = { geos: [], cast: false, receive: false }));
      b.geos.push(g);
      b.cast ||= o.castShadow;
      b.receive ||= o.receiveShadow;
      removed.push(o);
    }
    for (const c of o.children) walk(c);
  };

  for (const root of roots) {
    root.updateMatrixWorld(true);
    walk(root);
  }
  for (const o of removed) {
    o.parent?.remove(o);
    o.geometry.dispose();
  }

  const out = new THREE.Group();
  out.name = 'static';
  for (const [material, b] of buckets) {
    const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!geo) continue;
    if (b.geos.length > 1) b.geos.forEach(g => g.dispose());
    const m = new THREE.Mesh(geo, material);
    m.castShadow = b.cast;
    m.receiveShadow = b.receive;
    m.matrixAutoUpdate = false;
    out.add(m);
  }
  return out;
}
