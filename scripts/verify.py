#!/usr/bin/env python3
"""端到端验证：加载 → WASD 操控 → 碰撞 → 家务全流程 → 结算 → 重开 → 超时。

用法（先起服务：npm run dev 或 npm run preview）：
    python scripts/verify.py --url http://127.0.0.1:5179 --shots docs/shots

依赖：pip install playwright && playwright install chromium
退出码：0 = 全部通过，1 = 有失败项。
"""
import argparse
import json
import math
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME_ARGS = ["--use-gl=angle", "--use-angle=swiftshader",
               "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

# 交互点附近的可站位置（米）
SPOTS = [("well", -3.3, 1.6), ("vat", 2.9, 6.9), ("line", -3.6, 5.2), ("door", 0, -4.6),
         ("ducks", 1.2, 5.6), ("stove", 4.5, 5.0), ("gate", 0, 8.6)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:5179")
    ap.add_argument("--shots", default="docs/shots")
    ap.add_argument("--quality", default="low", help="验证用画质档（软件渲染时用 low 更快）")
    ap.add_argument("--day", type=int, default=3, help="从第几天开始验证（第 3 天是全部 5 件家务）")
    args = ap.parse_args()
    shots = Path(args.shots)
    shots.mkdir(parents=True, exist_ok=True)

    results = []

    def check(name, ok, detail=""):
        results.append({"name": name, "ok": bool(ok), "detail": detail})

    with sync_playwright() as p:
        browser = p.chromium.launch(args=CHROME_ARGS)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(300000)
        errors, bad = [], []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.on("console", lambda m: errors.append("console: " + m.text[:200]) if m.type == "error" else None)
        page.on("response", lambda r: bad.append(f"{r.status} {r.url}") if r.status >= 400 else None)

        page.goto(f"{args.url}/?q={args.quality}&day={args.day}", wait_until="load", timeout=60000)
        page.wait_for_function("window.__ready===true", timeout=240000)
        page.wait_for_timeout(2500)

        def snap():
            return page.evaluate("""() => {
                const s = window.__game.chores.snapshot();
                return { time: +s.time.toFixed(1), finished: s.finished, holding: s.holding,
                         tasks: s.tasks.map(t => t.step + '/' + t.steps), result: s.result };
            }""")

        def world():
            return page.evaluate("() => window.__game.choreWorld.state()")

        def prompt():
            return page.evaluate("""() => {
                const e = document.getElementById('prompt');
                return e.hidden ? null : e.textContent;
            }""")

        def bar():
            """读条进度（百分比）"""
            return page.evaluate("()=>parseFloat(document.getElementById('prompt-fill').style.width)||0")

        def steps_key():
            return page.evaluate("()=>window.__game.chores.snapshot().tasks.map(t=>t.step).join(',')")

        def hold_until_step(timeout=45000):
            """按住 E 直到有一步做完，然后松开；返回这一步是否完成"""
            before = steps_key()
            page.keyboard.down("e")
            ok = True
            try:
                page.wait_for_function(
                    "prev => window.__game.chores.snapshot().tasks.map(t=>t.step).join(',') !== prev",
                    arg=before, timeout=timeout)
            except Exception:
                ok = False
            page.keyboard.up("e")
            page.wait_for_timeout(500)
            return ok

        # 1. 启动、标题菜单与 HUD
        check("启动无报错", not errors, "; ".join(errors[:3]))
        check("无 4xx/5xx", not bad, "; ".join(bad[:3]))
        check("标题菜单默认显示",
              page.evaluate("()=>window.__game.mode") == "title"
              and not page.evaluate("()=>document.querySelector('[data-screen=title]').hidden"))
        check("标题菜单有 5 个天数按钮", page.evaluate("()=>document.querySelectorAll('#days button').length") == 5)
        check("当前天标题正确", f"第 {args.day} 天" in page.evaluate("()=>document.getElementById('day-title').textContent"),
              page.evaluate("()=>document.getElementById('day-title').textContent"))
        page.screenshot(path=str(shots / "verify_title.png"))

        page.click('button[data-act="start"]')
        page.wait_for_timeout(800)
        check("点击开始后显示当天日记",
              not page.evaluate("()=>document.querySelector('[data-screen=day]').hidden"))
        check("日记面板内容正确",
              f"第 {args.day} 天" in page.evaluate("()=>document.getElementById('day-head').textContent")
              and len(page.evaluate("()=>document.getElementById('day-diary').textContent")) > 10)
        page.screenshot(path=str(shots / "verify_day.png"))

        page.click('button[data-act="begin"]')
        page.wait_for_timeout(1000)
        check("点击开始这一天后进入游戏",
              page.evaluate("()=>window.__game.mode") == "playing"
              and page.evaluate("()=>document.getElementById('menus').hidden"))
        check("任务清单 5 条", page.evaluate("()=>document.querySelectorAll('#tasklist li').length") == 5)
        pm = page.evaluate("()=>window.__game.playerModel")
        check("骨骼动画角色已载入",
              pm is not None and len(pm["clips"]) >= 3 and pm["hand"] and pm["chest"],
              json.dumps(pm, ensure_ascii=False))
        check("倒计时显示", "后天黑" in page.evaluate("()=>document.getElementById('clocktext').textContent"))
        check("目标标记已显示", page.evaluate("()=>window.__game.markers.visibleCount") >= 1)
        guide_text = page.evaluate("()=>document.getElementById('guide').textContent") or ""
        check("目标提示条有文字", guide_text.startswith("目标："), guide_text)
        check("首局带按键提示", "WASD" in guide_text, guide_text)
        page.screenshot(path=str(shots / "verify_start.png"))

        # 1b. 暂停与设置
        page.keyboard.press("Escape")
        page.wait_for_timeout(800)
        t1 = snap()["time"]
        page.wait_for_timeout(2500)
        t2 = snap()["time"]
        check("Esc 暂停后计时停止",
              page.evaluate("()=>window.__game.mode") == "paused" and abs(t2 - t1) < 0.05,
              f"{t1} → {t2}")
        check("暂停菜单可见", not page.evaluate("()=>document.querySelector('[data-screen=pause]').hidden"))

        page.click('.screen[data-screen="pause"] button[data-act="settings"]')
        page.wait_for_timeout(400)
        page.click('#set-q button[data-q="low"]')
        page.wait_for_timeout(600)
        saved = page.evaluate("()=>JSON.parse(localStorage.getItem('seeHome.settings')||'{}')")
        check("设置里切画质生效并存档",
              page.evaluate("()=>window.__game.perf.quality") == "low" and saved.get("quality") == "low",
              json.dumps(saved, ensure_ascii=False))
        page.click('.screen[data-screen="settings"] button[data-act="back"]')
        page.wait_for_timeout(400)
        check("从设置返回暂停菜单", not page.evaluate("()=>document.querySelector('[data-screen=pause]').hidden"))
        page.keyboard.press("Escape")
        page.wait_for_timeout(800)
        check("再按 Esc 继续游戏", page.evaluate("()=>window.__game.mode") == "playing")

        # 1c. 切走窗口自动暂停
        page.evaluate("()=>window.dispatchEvent(new Event('blur'))")
        page.wait_for_timeout(700)
        check("窗口失焦自动暂停",
              page.evaluate("()=>window.__game.mode") == "paused"
              and not page.evaluate("()=>document.querySelector('[data-screen=pause]').hidden"))
        page.click('.screen[data-screen="pause"] button[data-act="resume"]')
        page.wait_for_timeout(600)
        check("自动暂停后可以继续", page.evaluate("()=>window.__game.mode") == "playing")

        # 2. WASD
        z0 = page.evaluate("()=>window.__game.player.z()")
        page.mouse.click(640, 400)
        page.keyboard.down("w")
        page.wait_for_timeout(4000)
        w_moving = page.evaluate("()=>window.__game.playerModel && window.__game.playerModel.weights") or {}
        check("行走时播放走路动画", w_moving.get("walk", 0) > 0.5, json.dumps(w_moving))
        page.wait_for_timeout(4000)
        page.keyboard.up("w")
        page.wait_for_timeout(1200)
        z1 = page.evaluate("()=>window.__game.player.z()")
        check("按住 W 向北移动", z1 < z0 - 0.5, f"z {z0:.2f} → {z1:.2f}")

        # 3. 碰撞（纯逻辑走位，不依赖帧率）。需要 dev 服务（要从 /src 动态导入模块）；
        #    跑在打包产物上时自动跳过：先用独立的 HTTP 请求探测模块是否存在，
        #    不存在就不在页面上发起导入，避免产生 404 干扰后面的"无报错"检查。
        probe = page.request.get(f"{args.url}/src/game/collision.js")
        # 打包产物的 SPA 回退会把任意路径返回 index.html（200 + text/html），所以还要看 content-type
        has_src = probe.status == 200 and "javascript" in (probe.headers.get("content-type", "") or "")
        col = page.evaluate("""async (hasSrc) => {
            if (!hasSrc) return { error: '打包产物不提供 /src 源码' };
            let mod;
            try { mod = await import('/src/game/collision.js'); }
            catch (e) { return { error: String(e).slice(0, 80) }; }
            const boxes = window.__game.boxes, R = 0.32;
            const walk = (x, z, dx, dz, steps) => {
                for (let i = 0; i < steps; i++) { const r = mod.resolveCircle(x + dx*0.1, z + dz*0.1, R, boxes); x = r.x; z = r.z; }
                return { x: +x.toFixed(2), z: +z.toFixed(2) };
            };
            return { north: walk(0, 4.2, 0, -1, 300), south: walk(0, 4.2, 0, 1, 300),
                     east: walk(0, 4.2, 1, 0, 300), west: walk(0, 4.2, -1, 0, 300),
                     big: boxes.filter(b => (b.max.x-b.min.x) > 15 && (b.max.z-b.min.z) > 15).length };
        }""", has_src)
        if "error" in col:
            print("SKIP 碰撞逻辑检查（需要 dev 服务）：" + col["error"])
        else:
            check("向北被北屋挡住", col["north"]["z"] > -6.0, str(col["north"]))
            check("向南被南墙挡住", col["south"]["z"] < 9.2, str(col["south"]))
            check("向东被挡住", col["east"]["x"] < 11.0, str(col["east"]))
            check("向西被挡住", col["west"]["x"] > -11.0, str(col["west"]))
            check("没有误挡全院的巨盒", col["big"] == 0, str(col["big"]))

        # 4. 远离交互点按住 E 不应有任何效果
        page.evaluate("()=>window.__game.teleport(0,0)")
        page.wait_for_timeout(800)
        page.keyboard.down("e")
        page.wait_for_timeout(1500)
        page.keyboard.up("e")
        page.wait_for_timeout(500)
        s = snap()
        check("无交互点时按住 E 无效", prompt() is None and all(t.startswith("0/") for t in s["tasks"]), str(s["tasks"]))

        # 4b. 按住读条：进度会涨，松手就清零、这一步不算做完
        page.evaluate("()=>window.__game.teleport(-3.3,1.6)")
        page.wait_for_timeout(900)
        page.keyboard.down("e")
        page.wait_for_function("()=>parseFloat(document.getElementById('prompt-fill').style.width||'0')>5",
                               timeout=25000)
        before = steps_key()
        page.keyboard.up("e")
        page.wait_for_timeout(800)
        check("松手后读条清零且家务没做完", bar() == 0 and steps_key() == before,
              f"bar={bar()} steps {before}→{steps_key()}")

        # 5. 家务全流程（每一步都要按住读条；读条过程中顺带检查劳作姿态）
        for name, x, z in SPOTS:
            page.evaluate(f"()=>window.__game.teleport({x},{z})")
            page.wait_for_timeout(1000)
            pr = prompt()
            before = steps_key()
            page.keyboard.down("e")
            page.wait_for_function("()=>parseFloat(document.getElementById('prompt-fill').style.width||'0')>25",
                                   timeout=30000)
            if name == "well":
                w_int = page.evaluate("()=>window.__game.playerModel && window.__game.playerModel.weights") or {}
                check("交互时播放交互动画", w_int.get("interact", 0) > 0.5, json.dumps(w_int))
                check("按住时读条进度在涨", bar() > 0, f"bar={bar()}")
            if name == "stove":
                wp = page.evaluate("()=>window.__game.workPoses.debug()")
                check("添柴时上身俯身、双臂前伸", wp["ready"] and wp["weights"]["stove"] > 0.3,
                      json.dumps(wp, ensure_ascii=False))
                page.screenshot(path=str(shots / "verify_pose_stove.png"))
            page.wait_for_function(
                "prev => window.__game.chores.snapshot().tasks.map(t=>t.step).join(',') !== prev",
                arg=before, timeout=45000)
            page.keyboard.up("e")
            page.wait_for_timeout(1200)
            check(f"交互点 {name} 按住读条后完成", steps_key() != before, str(steps_key()))
            check(f"交互点 {name} 出现提示", pr is not None and pr.startswith("按住 E"), str(pr))
            if name == "well":
                check("首次交互后新手引导结束",
                      not page.evaluate("()=>window.__game.guide.firstRun")
                      and page.evaluate("()=>localStorage.getItem('seeHome.tutorial')") == "done")
                wp = page.evaluate("()=>window.__game.workPoses.debug()")
                check("提水时右臂垂在身侧", wp["ready"] and wp["weights"]["bucket"] > 0.5,
                      json.dumps(wp, ensure_ascii=False))
                page.screenshot(path=str(shots / "verify_pose_bucket.png"))
            if name == "line":
                page.screenshot(path=str(shots / "verify_mid.png"))
                wp = page.evaluate("()=>window.__game.workPoses.debug()")
                check("抱衣时双臂环在胸前", wp["ready"] and wp["weights"]["bundle"] > 0.5,
                      json.dumps(wp, ensure_ascii=False))
                page.screenshot(path=str(shots / "verify_pose_bundle.png"))

        s = snap()
        w = world()
        check("5 件家务全部完成", s["finished"] and s["result"] and s["result"]["done"] == 5, json.dumps(s["result"], ensure_ascii=False))
        check("结算面板可见", page.evaluate("()=>!document.getElementById('result').hidden"))
        check("结算文案正确", page.evaluate("()=>document.getElementById('rgrade').textContent") == "评：利索")
        check("结算显示三星", page.evaluate("()=>document.getElementById('rstars').textContent") == "★★★")
        best = page.evaluate("()=>JSON.parse(localStorage.getItem('seeHome.best')||'null')")
        check("最佳成绩已存档", best is not None and best.get("stars") == 3, json.dumps(best, ensure_ascii=False))
        check("结算面板显示新纪录", "新纪录" in (page.evaluate("()=>document.getElementById('rbest').textContent") or ""))
        check("目标标记已全部隐藏", page.evaluate("()=>window.__game.markers.visibleCount") == 0)
        check("表现状态正确", w["vatWater"] and w["grain"] and w["flame"] and not w["cloths"][0], json.dumps(w, ensure_ascii=False))
        page.screenshot(path=str(shots / "verify_done.png"))

        # 5b. 结算后冻结移动 + 音效事件
        z_before = page.evaluate("()=>window.__game.player.z()")
        page.keyboard.down("w")
        page.wait_for_timeout(4000)
        page.keyboard.up("w")
        page.wait_for_timeout(600)
        z_after = page.evaluate("()=>window.__game.player.z()")
        check("结算后角色不再移动", abs(z_after - z_before) < 0.05, f"z {z_before:.2f} → {z_after:.2f}")

        a = page.evaluate("()=>window.__game.sfx.stats")
        check("脚步音效已触发", a["steps"] >= 1, json.dumps(a))
        check("交互音效已触发", a["interact"] >= 7, json.dumps(a))
        check("读条过程音已触发", a["work"] >= 1, json.dumps(a))
        check("灶火音效已触发", a["fire"] >= 1, json.dumps(a))
        check("结算提示音已触发", a["settle"] >= 1, json.dumps(a))
        check("带 3D 定位的声音已创建", a["spatial"] >= 2, json.dumps(a))
        check("粒子反馈已触发", page.evaluate("()=>window.__game.particles.spawned") > 0,
              str(page.evaluate("()=>window.__game.particles.spawned")))
        check("环境音已启动", a["ambient"] >= 1, json.dumps(a))
        audio_state = page.evaluate("()=>window.__game.sfx.state")
        if audio_state == "running":
            check("配乐已播放", a["music"] >= 1, json.dumps(a))
        else:
            print(f"SKIP 配乐检查（AudioContext 状态：{audio_state}）")

        # 阴影按需更新：按画质档位隔帧刷新
        sh = page.evaluate("()=>window.__game.shadow")
        every = {"high": 1, "med": 2, "low": 3}[args.quality]
        check("阴影按画质档位隔帧刷新",
              sh["updates"] > 0 and sh["updates"] <= sh["frame"] // every + 3,
              json.dumps(sh))

        # 鸭子：喂食后围到谷子边啄食
        duck_state = page.evaluate("()=>window.__game.ducks.state()")
        grain = page.evaluate("()=>window.__game.choreWorld.grainCenter")
        check("鸭子围到谷子边啄食",
              len(duck_state) == 2 and all(
                  d["state"] in ("peck", "toGrain", "wander")
                  and math.hypot(d["x"] - grain["x"], d["z"] - grain["z"]) < 1.2
                  for d in duck_state),
              json.dumps(duck_state, ensure_ascii=False))
        check("鸭叫音效已触发", a["quack"] >= 1, json.dumps(a))
        check("当天装饰已布置",
              page.evaluate("()=>window.__game.decor.day") == args.day
              and page.evaluate("()=>window.__game.decor.count") > 0,
              f"day={page.evaluate('()=>window.__game.decor.day')} count={page.evaluate('()=>window.__game.decor.count')}")

        # 5c. 多日进度：解锁下一天
        camp = page.evaluate("()=>JSON.parse(localStorage.getItem('seeHome.campaign')||'null')")
        check("多日进度已存档", camp is not None and camp.get("unlocked", 0) >= args.day + 1,
              json.dumps(camp, ensure_ascii=False))
        check("结算面板出现下一天按钮", not page.evaluate("()=>document.getElementById('next').hidden"))
        check("结算面板提示解锁", "解锁" in (page.evaluate("()=>document.getElementById('rnote').textContent") or ""))

        page.click("#next")
        page.wait_for_timeout(900)
        check("点击下一天进入新一天日记",
              not page.evaluate("()=>document.querySelector('[data-screen=day]').hidden")
              and page.evaluate("()=>window.__game.day.day") == args.day + 1,
              json.dumps(page.evaluate("()=>window.__game.day"), ensure_ascii=False))
        page.click('button[data-act="begin"]')
        page.wait_for_timeout(1200)
        check("新一天可以开始游戏", page.evaluate("()=>window.__game.mode") == "playing")

        # 6. 重开（先做两步家务：水桶和衣服同时拿着；再按 R 确认能清掉）
        page.evaluate("()=>window.__game.teleport(-3.3,1.6)")
        page.wait_for_timeout(1000)
        hold_until_step()                                   # 打水
        page.evaluate("()=>window.__game.teleport(-3.6,5.2)")
        page.wait_for_timeout(1000)
        hold_until_step()                                   # 收衣服
        s0 = snap()
        check("新一天可以做家务", any(not t.startswith("0/") for t in s0["tasks"]), str(s0["tasks"]))
        check("可以同时拿着水桶和衣服", s0["holding"] == ["bucket", "bundle"], str(s0["holding"]))
        # 姿态权重是渐入的，低帧率下要等它涨上去再读
        try:
            page.wait_for_function(
                "()=>{const w=window.__game.workPoses.debug().weights; return w.bucket>0.5 && w.bundle>0.5;}",
                timeout=20000)
        except Exception:
            pass
        wp = page.evaluate("()=>window.__game.workPoses.debug()")
        check("同时拿着两样时两种姿态都生效",
              wp["weights"]["bucket"] > 0.5 and wp["weights"]["bundle"] > 0.5,
              json.dumps(wp, ensure_ascii=False))
        page.keyboard.press("r")
        page.wait_for_timeout(1300)
        s = snap()
        w = world()
        check("R 重开重置任务", not s["finished"] and all(t.startswith("0/") for t in s["tasks"]))
        check("R 重开重置表现", not w["vatWater"] and not w["grain"] and not w["flame"] and w["cloths"][0])
        check("R 重开隐藏结算面板", page.evaluate("()=>document.getElementById('result').hidden"))
        check("R 重开角色回起点", abs(page.evaluate("()=>window.__game.player.z()") - 4.2) < 0.2)

        # 7. 超时结算（轮询等待，不依赖帧率）
        page.evaluate("()=>window.__game.chores.setTime(0.3)")
        page.wait_for_function("()=>window.__game.chores.finished", timeout=60000)
        page.wait_for_timeout(1200)                      # 等 HUD 渲染结算面板
        s = snap()
        check("超时进入结算", s["finished"] and s["result"]["reason"] == "timeout")
        check("超时评级", page.evaluate("()=>document.getElementById('rgrade').textContent") == "评：手忙脚乱")
        check("超时为零星", page.evaluate("()=>document.getElementById('rstars').textContent") == "☆☆☆")
        best2 = page.evaluate("()=>JSON.parse(localStorage.getItem('seeHome.best')||'null')")
        check("较差成绩不覆盖最佳", best2 is not None and best2.get("stars") == 3, json.dumps(best2, ensure_ascii=False))
        page.screenshot(path=str(shots / "verify_timeout.png"))

        # 8. 局内进度存档：做一步家务 → 刷新 → 读档接着做 → R 重开清存档
        page.goto(f"{args.url}/?q={args.quality}&day={args.day}", wait_until="load", timeout=60000)
        page.wait_for_function("window.__ready===true", timeout=240000)
        page.wait_for_timeout(2000)
        page.click('button[data-act="start"]')
        page.wait_for_timeout(600)
        page.click('button[data-act="begin"]')
        page.wait_for_timeout(1200)
        page.evaluate("()=>window.__game.teleport(-3.3,1.6)")
        page.wait_for_timeout(1000)
        hold_until_step()
        saved = page.evaluate(f"()=>JSON.parse(localStorage.getItem('seeHome.day.{args.day}')||'null')")
        check("局内进度已存档",
              saved is not None and saved.get("chores", {}).get("steps", {}).get("water") == 1,
              json.dumps(saved, ensure_ascii=False))

        page.reload(wait_until="load", timeout=60000)
        page.wait_for_function("window.__ready===true", timeout=240000)
        page.wait_for_timeout(2000)
        page.click('button[data-act="start"]')
        page.wait_for_timeout(600)
        check("日记面板提示进度已保留", not page.evaluate("()=>document.getElementById('day-resume').hidden"))
        page.click('button[data-act="begin"]')
        page.wait_for_timeout(1500)
        s = snap()
        check("刷新后读档接着做",
              page.evaluate("()=>window.__game.mode") == "playing" and s["tasks"][0].startswith("1/"),
              str(s["tasks"]))
        check("读档后角色回到上次位置",
              abs(page.evaluate("()=>window.__game.player.x()") + 3.3) < 0.3
              and abs(page.evaluate("()=>window.__game.player.z()") - 1.6) < 0.3,
              f"x={page.evaluate('()=>window.__game.player.x()')} z={page.evaluate('()=>window.__game.player.z()')}")
        page.keyboard.press("r")
        page.wait_for_timeout(1200)
        check("R 重开清除当天存档",
              page.evaluate(f"()=>localStorage.getItem('seeHome.day.{args.day}')") is None)

        # 9. 通关结局：前四天设成三星，做完三件后超时结算 → 五天通关 → 结局演出 → 回标题
        page.evaluate("""() => localStorage.setItem('seeHome.campaign',
            JSON.stringify({unlocked:5, stars:{1:3,2:3,3:3,4:3}, current:5}))""")
        page.goto(f"{args.url}/?q={args.quality}&day=5", wait_until="load", timeout=60000)
        page.wait_for_function("window.__ready===true", timeout=240000)
        page.wait_for_timeout(2000)
        check("第 5 天装饰是年关主题",
              page.evaluate("()=>window.__game.decor.day") == 5
              and page.evaluate("()=>window.__game.decor.count") >= 4,
              f"count={page.evaluate('()=>window.__game.decor.count')}")
        page.click('button[data-act="start"]')
        page.wait_for_timeout(600)
        page.click('button[data-act="begin"]')
        page.wait_for_timeout(1200)
        for (x, z) in [(1.2, 5.6), (4.5, 5.0), (0, 8.6)]:
            page.evaluate(f"()=>window.__game.teleport({x},{z})")
            page.wait_for_timeout(1000)
            hold_until_step()
        page.evaluate("()=>window.__game.chores.setTime(0.3)")
        page.wait_for_function("()=>window.__game.chores.finished", timeout=60000)
        page.wait_for_timeout(1500)
        check("五天通关后出现看结局按钮", not page.evaluate("()=>document.getElementById('to-ending').hidden"))
        check("结算提示五天都过完了",
              "五天" in (page.evaluate("()=>document.getElementById('rnote').textContent") or ""))
        page.click("#to-ending")
        page.wait_for_timeout(2500)
        check("进入结局演出",
              page.evaluate("()=>window.__game.mode") == "ending"
              and not page.evaluate("()=>document.getElementById('ending').hidden"))
        page.screenshot(path=str(shots / "verify_ending.png"))
        page.click("#ending-back")
        page.wait_for_timeout(2000)
        check("结局结束后回到标题",
              page.evaluate("()=>window.__game.mode") == "title"
              and not page.evaluate("()=>document.getElementById('menus').hidden"))

        check("全程无报错", not errors, "; ".join(errors[:3]))
        check("全程无 4xx/5xx", not bad, "; ".join(bad[:3]))
        browser.close()

    failed = [r for r in results if not r["ok"]]
    for r in results:
        print(("PASS " if r["ok"] else "FAIL ") + r["name"] + (f"  [{r['detail']}]" if r["detail"] and not r["ok"] else ""))
    print(f"\n{len(results) - len(failed)}/{len(results)} 通过")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
