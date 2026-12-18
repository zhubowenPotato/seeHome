import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/**
 * CC0 资产摆放：清单在 public/assets/models/manifest.json（由 assets-1995 的 CC0 件复制而来）。
 * 每件按目标高度归一落地——各来源单位不一致，不能直接用原始尺寸。
 */

const BASE = '/assets/models/';
const TEX = '/assets/textures/';

// file → 目标高度（米）与摆放：x, z, 朝向 ry
// 水井 / 树 / 灌木 / 草已改用程序化几何（src/world/nature.js），不再加载 GLB
const LAYOUT = [
  { file: 'wheelbarrow.glb', h: 0.62, x: 3.4, z: 3.6, ry: -0.9 },
  { file: 'hoe.glb', h: 1.45, x: 5.2, z: -5.4, ry: 0.3, lean: 0.22 },
  { file: 'shovel.glb', h: 1.4, x: 5.7, z: -5.3, ry: -0.2, lean: 0.22 },
  { file: 'wooden_bucket.glb', h: 0.36, x: -3.6, z: 2.9, ry: 0.7 },
  { file: 'duck.glb', h: 0.34, x: 1.6, z: 4.6, ry: 2.2 },
  { file: 'duck.glb', h: 0.32, x: 2.3, z: 5.2, ry: -0.8 },
  { file: 'fence.glb', h: 0.85, x: -11.5, z: 6.4, ry: Math.PI / 2 },
  { file: 'fence.glb', h: 0.85, x: -11.5, z: 5.6, ry: Math.PI / 2 }
];

export async function loadProps(scene) {
  const manifest = await (await fetch(BASE + 'manifest.json')).json();
  const byFile = new Map(manifest.map(m => [m.file, m]));
  const cache = new Map();
  const group = new THREE.Group();
  group.name = 'props';
  const loader = new GLTFLoader();

  const load = (file) => {
    if (!cache.has(file)) {
      const meta = byFile.get(file);
      const l = meta?.resourcePath
        ? new GLTFLoader().setResourcePath(TEX + meta.resourcePath.replace('kit-textures/', ''))
        : loader;
      cache.set(file, l.loadAsync(BASE + file));
    }
    return cache.get(file);
  };

  const failed = [];
  const ducks = [];
  for (const it of LAYOUT) {
    try {
      const gltf = await load(it.file);
      // 必须用 SkeletonUtils.clone：普通 clone 会让蒙皮网格共用原骨架，
      // 结果是模型不跟着摆放位置走（渲染在原点附近）
      const obj = cloneSkinned(gltf.scene);
      obj.rotation.y = it.ry;
      obj.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
      const s = it.h / Math.max(size.y, 1e-6);
      obj.scale.multiplyScalar(s);
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj);
      const c = b.getCenter(new THREE.Vector3());
      obj.position.x += it.x - c.x;
      obj.position.z += it.z - c.z;
      obj.position.y -= b.min.y;
      if (it.lean) obj.rotation.z = it.lean;      // 农具靠墙斜放
      obj.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material) o.material.envMapIntensity = 0.9;
        }
      });
      group.add(obj);
      if (it.file === 'duck.glb') {
        // 鸭子交给 game/ducks.js 做程序化行为（那份自带动画片段有问题，不播）
        ducks.push(obj);
        obj.userData.dynamic = true;                 // 会动，不参与静态合批
      } else if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(obj);
        mixer.clipAction(gltf.animations[0]).play();
        group.userData.mixers = (group.userData.mixers || []).concat(mixer);
        obj.userData.dynamic = true;
      }
    } catch (e) {
      failed.push(`${it.file}: ${e.message}`);
    }
  }
  if (failed.length) console.warn('props failed:', failed.join(' | '));
  group.userData.failed = failed;
  group.userData.ducks = ducks;
  scene.add(group);
  return group;
}
