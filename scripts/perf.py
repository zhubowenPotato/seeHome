#!/usr/bin/env python3
"""画质档位帧率实测 + 自动降档验证。

用法（先起服务：npm run dev 或 npm run preview）：
    python scripts/perf.py --url http://127.0.0.1:5179 --seconds 8 --out docs/PERF.md

依赖：pip install playwright && playwright install chromium
注意：帧率数字只在"这台机器 + 这个浏览器 + 这个渲染器"下成立；
      软件渲染（SwiftShader）下的数字不能代表真实显卡上的表现。
"""
import argparse
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME_ARGS = ["--use-gl=angle", "--use-angle=swiftshader",
               "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

MEASURE = """(seconds) => new Promise(resolve => {
    let n = 0; const t0 = performance.now();
    const tick = () => {
        n++;
        const el = (performance.now() - t0) / 1000;
        if (el < seconds) requestAnimationFrame(tick);
        else resolve({ frames: n, seconds: +el.toFixed(2), fps: +(n / el).toFixed(1) });
    };
    requestAnimationFrame(tick);
})"""

RENDERER = """() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5179")
    ap.add_argument("--seconds", type=float, default=8.0, help="每档测量时长（秒）")
    ap.add_argument("--out", default="", help="把结果写成 Markdown 的路径（可选）")
    args = ap.parse_args()

    rows = []
    renderer = "unknown"
    with sync_playwright() as p:
        browser = p.chromium.launch(args=CHROME_ARGS)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(600000)

        for tier in ("high", "med", "low"):
            page.goto(f"{args.url}/?q={tier}", wait_until="load", timeout=60000)
            page.wait_for_function("window.__ready===true", timeout=300000)
            page.wait_for_timeout(3000)                      # 跳过着色器编译
            renderer = page.evaluate(RENDERER)
            m = page.evaluate(MEASURE, args.seconds)
            rows.append({"tier": tier, **m})
            print(f"{tier:>5}: {m['fps']:>6} fps  ({m['frames']} 帧 / {m['seconds']}s)")

        # 自动降档：不带 q=，观察是否从高档逐级降到低档
        page.goto(f"{args.url}/", wait_until="load", timeout=60000)
        page.wait_for_function("window.__ready===true", timeout=300000)
        t0 = time.time()
        downgrades = []
        while time.time() - t0 < 40:
            page.wait_for_timeout(2000)
            downgrades = page.evaluate("()=>window.__game.perf.downgrades")
            if downgrades and downgrades[-1]["to"] == "low":
                break
        perf = page.evaluate("()=>({quality:window.__game.perf.quality,auto:window.__game.perf.auto,fps:+window.__game.perf.fps.toFixed(1)})")
        note = page.evaluate("()=>{const e=document.getElementById('auto');return e.hidden?null:e.textContent}")
        browser.close()

    print(f"\n渲染器: {renderer}")
    print(f"自动降档: {json.dumps(downgrades, ensure_ascii=False)}  当前档位={perf['quality']}  提示={note}")

    if args.out:
        md = ["# 画质档位实测", "",
              f"- 渲染器：`{renderer}`",
              f"- 视口：1280×800，每档测量 {args.seconds:.0f} 秒",
              "- 测量方式：页面内 requestAnimationFrame 计数", "",
              "| 档位 | 帧率 (fps) | 帧数 | 时长 (s) |", "| --- | --- | --- | --- |"]
        md += [f"| {r['tier']} | {r['fps']} | {r['frames']} | {r['seconds']} |" for r in rows]
        md += ["", "## 自动降档", "",
               f"- 触发记录：`{json.dumps(downgrades, ensure_ascii=False)}`",
               f"- 最终档位：`{perf['quality']}`（auto={perf['auto']}）",
               f"- HUD 提示：{note or '（无）'}", "",
               "> 软件渲染（SwiftShader）下的数字不代表真实显卡表现；"
               "在有 GPU 的机器上重跑本脚本才能得到可用的性能结论。", ""]
        Path(args.out).write_text("\n".join(md), encoding="utf-8")
        print(f"已写入 {args.out}")


if __name__ == "__main__":
    main()
