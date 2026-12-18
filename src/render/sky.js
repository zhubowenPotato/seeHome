import * as THREE from 'three';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';

/**
 * 程序化黄昏天空：顶部深蓝 → 中段橙 → 地平线暖黄，外加太阳光晕。
 * 同一份材质既用于可见天空，也用来生成环境光探针，
 * 这样环境光与画面光照一致，浅色物体不会被摄影棚式环境光冲白。
 */
export function createSky(sunDir) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x243252) },
      mid: { value: new THREE.Color(0xd07a4e) },
      bot: { value: new THREE.Color(0xf2b47a) },
      sunDir: { value: sunDir.clone().normalize() },
      sunColor: { value: new THREE.Color(0xffb070) },
      // 太阳圆盘亮度：>1 才会被高阈值 Bloom 拾取；压到 3 保留橙色，避免 ACES 后变成纯白块
      sunDisc: { value: 3.0 }
    },
    vertexShader: /* glsl */`
      varying vec3 vP;
      void main(){
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP;
      uniform vec3 top, mid, bot, sunColor, sunDir;
      uniform float sunDisc;
      void main(){
        vec3 d = normalize(vP);
        float h = d.y;
        vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.75, h))
                          : mix(bot, mid, smoothstep(-0.08, 0.12, h));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunColor * pow(s, 6.0) * 0.25;                 // 大范围暖晕
        c += sunColor * smoothstep(0.9993, 0.9998, s) * sunDisc; // 日盘
        gl_FragColor = vec4(c, 1.0);
      }`
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  // 不写深度，所以要排到不透明队列的最后画：这样被院墙房屋挡住的天空像素直接被深度测试丢掉，
  // 不必先着色再被盖掉（three 的不透明排序按材质 id 优先于远近，默认顺序正好相反）
  mesh.renderOrder = 2;
  return { mesh, material };
}

/**
 * 用天空生成球谐环境光探针（LightProbe），代替整套 PMREM 环境贴图。
 *
 * 两者给出的漫反射辐照度是同一个量（探针的 shGetIrradianceAt 与 IBL 的
 * getIBLIrradiance 都返回 ∫L·cosθ dω），但探针在着色器里只是 9 个系数的多项式，
 * 而 PMREM 每个像素都要做 cube-UV 采样——这个场景九成以上是纯漫反射面，
 * 那部分开销是白花的。代价是丢掉镜面反射：只有水面、陶罐、铁件、金饰会受影响。
 */
export async function buildAmbient(renderer, skyMaterial) {
  const target = new THREE.WebGLCubeRenderTarget(32, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(0.1, 100, target);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial.clone()));
  cam.update(renderer, envScene);
  const probe = await LightProbeGenerator.fromCubeRenderTarget(renderer, target);
  target.dispose();
  return probe;
}
