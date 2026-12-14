import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

/**
 * 画质档位：后处理与阴影的预算开关。
 * 合成器在线性 HDR 空间渲染，色调映射在 OutputPass 才做，
 * 所以 Bloom 阈值要高于 1，否则受光浅色面会整片溢光。
 */
export const QUALITY = {
  low: { pixelRatio: 1.0, shadow: 1024, ao: false, bloom: false, smaa: false },
  med: { pixelRatio: 1.25, shadow: 2048, ao: true, bloom: true, smaa: true },
  high: { pixelRatio: 2.0, shadow: 2048, ao: true, bloom: true, smaa: true }
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.42 },
    contrast: { value: 1.06 },
    saturation: { value: 1.05 },
    warm: { value: new THREE.Vector3(1.03, 1.0, 0.96) }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float vignette, contrast, saturation;
    uniform vec3 warm;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * warm;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.18) * contrast + 0.18;
      vec2 p = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(p) * 1.25);
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`
};

export function createPipeline(renderer, scene, camera) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // 环境光遮蔽：低模最缺的接触暗部，是"廉价感"的主要来源
  const ao = new GTAOPass(scene, camera, size.x, size.y);
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.2, thickness: 1.2, scale: 1.15, samples: 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.28, 0.6, 1.25);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  composer.addPass(new OutputPass());

  const smaa = new SMAAPass(size.x, size.y);
  composer.addPass(smaa);

  function applyQuality(q) {
    ao.enabled = q.ao;
    bloom.enabled = q.bloom;
    smaa.enabled = q.smaa;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setSize(window.innerWidth, window.innerHeight);
  }

  return { composer, ao, bloom, grade, smaa, applyQuality };
}
