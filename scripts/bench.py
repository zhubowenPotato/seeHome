#!/usr/bin/env python3
"""渲染开销基准：绕开 rAF，直接连续调用 composer.render() 并读回一个像素来强制同步，量每帧毫秒。

比 fps 稳得多（rAF 会被合成器/定时器抖动干扰），也能逐项关掉通道看归因。
每组配置跑 3 遍取最小值——最小值最能代表"没有外部干扰"时的真实开销。

用法：
  python scripts/bench.py <url> [tier ...]          # 各档位全开
  python scripts/bench.py <url> high --detail        # 额外输出通道归因
"""
import sys
from playwright.sync_api import sync_playwright

CHROME_ARGS = ["--use-gl=angle", "--use-angle=swiftshader",
               "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

MEASURE = """(cfg) => {
  const g = window.__game;
  const r = g.renderer, gl = r.getContext();
  const p = g.pipeline;
  const def = { ao: p.ao.enabled, bloom: p.bloom.enabled, smaa: p.smaa.enabled };
  const state = cfg.keep ? { ...def } : { ao: false, bloom: false, smaa: false };
  for (const k of (cfg.on || [])) state[k] = true;
  for (const k of (cfg.off || [])) state[k] = false;
  for (const k of ['ao', 'bloom', 'smaa']) p[k].enabled = state[k];
  const aoI = state.ao ? p.ao.blendIntensity : 0;
  if (p.final) p.final.uniforms.aoIntensity.value = aoI;   // 新管线把 AO 折进 FinalPass
  for (const n of (cfg.hide || [])) { const o = g.scene.getObjectByName(n); if (o) o.visible = false; }
  const px = new Uint8Array(4);
  // gl.finish() 在 Chromium 的命令缓冲下不阻塞，读回一个像素才能真正等到这一帧画完
  const sync = () => { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  r.info.autoReset = false;
  const once = (n) => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { r.info.reset(); r.shadowMap.needsUpdate = true; p.composer.render(); sync(); }
    return { ms: (performance.now() - t0) / n, calls: r.info.render.calls, tris: r.info.render.triangles };
  };
  once(4);                                   // 预热：编译着色器、上传贴图
  let best = null;
  for (let k = 0; k < (cfg.reps || 3); k++) {
    const res = once(cfg.n || 10);
    if (!best || res.ms < best.ms) best = res;
  }
  r.info.autoReset = true;
  for (const n of (cfg.hide || [])) { const o = g.scene.getObjectByName(n); if (o) o.visible = true; }
  for (const k of ['ao', 'bloom', 'smaa']) p[k].enabled = def[k];
  if (p.final) p.final.uniforms.aoIntensity.value = def.ao ? p.ao.blendIntensity : 0;
  return best;
}"""

DETAIL = [
    ("全开（档位默认）", {"keep": True}),
    ("关 AO", {"keep": True, "off": ["ao"]}),
    ("关 Bloom", {"keep": True, "off": ["bloom"]}),
    ("关 SMAA", {"keep": True, "off": ["smaa"]}),
    ("全关后处理", {}),
    ("全关后处理 + 隐藏 static", {"hide": ["static"]}),
    ("全关后处理 + 隐藏 ground", {"hide": ["ground"]}),
]

args = [a for a in sys.argv[1:] if not a.startswith("--")]
detail = "--detail" in sys.argv
url = args[0] if args else "http://127.0.0.1:5179"
tiers = args[1:] or ["low", "med", "high"]

with sync_playwright() as p:
    b = p.chromium.launch(args=CHROME_ARGS)
    for tier in tiers:
        page = b.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(180000)
        page.goto(f"{url}/?q={tier}&day=3", wait_until="load", timeout=120000)
        page.wait_for_function("window.__ready===true", timeout=180000)
        page.wait_for_timeout(3000)
        print(f"\n=== {tier} ===")
        for label, cfg in (DETAIL if detail else DETAIL[:1]):
            res = page.evaluate(MEASURE, dict(cfg, n=10, reps=3))
            print(f"  {label:<26} {res['ms']:7.1f} ms/帧   calls={res['calls']:<4} tris={res['tris']}")
        page.close()
    b.close()
