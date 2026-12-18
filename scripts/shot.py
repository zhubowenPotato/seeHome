#!/usr/bin/env python3
"""固定机位、隐藏 UI 的画面截图，用于基线/当前版本的像素级 A/B 对比。

机位取自 main.js 的 VIEWS（?view=），并把标题镜头的 autoRotate 关掉，
保证两个版本拍到的是同一帧同一个角度。

用法：python scripts/shot.py <url> <输出目录> [tier ...]
"""
import pathlib
import sys
from playwright.sync_api import sync_playwright

CHROME_ARGS = ["--use-gl=angle", "--use-angle=swiftshader",
               "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

VIEWS = ["yard", "stove", "gateIn", "ducks", "overview"]

url, out = sys.argv[1], pathlib.Path(sys.argv[2])
tiers = sys.argv[3:] or ["high"]
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=CHROME_ARGS)
    for tier in tiers:
        for view in VIEWS:
            page = b.new_page(viewport={"width": 1280, "height": 800})
            page.set_default_timeout(180000)
            page.goto(f"{url}/?q={tier}&day=3&view={view}", wait_until="load", timeout=120000)
            page.wait_for_function("window.__ready===true", timeout=180000)
            page.wait_for_timeout(2500)
            page.evaluate("""() => {
              const g = window.__game;
              g.controls.autoRotate = false;
              g.controls.enableDamping = false;
              for (const id of ['hud','tasks','guide','arrow','prompt','result','menus','ending','auto'])
                { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
            }""")
            page.wait_for_timeout(2500)
            page.screenshot(path=str(out / f"{tier}-{view}.png"))
            print("写入", out / f"{tier}-{view}.png")
            page.close()
    b.close()
