import * as THREE from 'three';
import { canvasTexture } from './kit.js';

/** 院子地面：一块带噪点与车辙的泥土地，画布贴图 + 圆形网格。 */
export function buildGround(scene) {
  const map = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#8a6f4d';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = Math.random() * 36 - 18;
      g.fillStyle = `rgba(${138 + v},${111 + v},${77 + v},${0.25 + Math.random() * 0.3})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.strokeStyle = 'rgba(60,45,30,0.35)';
    g.lineWidth = 9;
    for (let k = 0; k < 2; k++) {           // 两道车辙
      g.beginPath();
      g.moveTo(-10, 150 + k * 70);
      g.bezierCurveTo(150, 160 + k * 60, 360, 190 + k * 40, 530, 200 + k * 50);
      g.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(40, 72),
    // 泥地是纯漫反射面，占了屏幕一半以上；用 Lambert 省掉逐像素的 GGX 高光
    new THREE.MeshLambertMaterial({ map })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  // 地面是全屏最贵的一块着色面积。排到不透明队列最后画，被房屋院墙挡住的部分
  // 直接被深度测试丢掉，而不是先算一遍再被盖掉。
  ground.renderOrder = 1;
  scene.add(ground);
  return ground;
}
