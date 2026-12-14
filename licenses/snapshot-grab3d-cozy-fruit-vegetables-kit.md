# 快照：Grab3D「Cozy Fruit & Vegetables Kit」套件页

- 抓取时间：2026-12-07
- 来源 URL：https://grab3d.com/kits/cozy-fruit-vegetables/
- 抓取方式：HTTP GET（webfetch，markdown 转换）
- 用途：逐件核对本库 11 件 `蔬菜_*` 是否确属该套件

## 页面关键信息（原文摘录）

> # Cozy Fruit & Vegetables Kit
>
> Fruit and vegetable 3D models with glossy skins, sliced halves and leafy greens, plus a fruit basket and a full market crate for farm and kitchen games.
>
> **32** models　**1** category　GLB　total **24 MB**　**CC0**
>
> This kit is part of the Farming Sim Pack

## 套件内模型清单（32 件，原文标题）

Fruit Basket、Bowl of Cherries、Strawberry、Avocado、Bell Pepper、Blueberries、Broccoli、Cabbage、Carrot、Cherries、Chili Pepper、Coconut、Corn Cob、Cucumber、Eggplant、Garlic、Grapes、Kiwi、Lemon、Lettuce、Mango、Onion、Orange、Peach、Pear、Pineapple、Plum、Potatoes、Pumpkin、Radish、Tomato、Vegetable Crate

## 与本库资产的对应核对

本库 `github-curated/` 下 11 件 `蔬菜_*` 全部落在上述清单内：

| 本库文件 | 套件内模型 | 页面标称 |
| --- | --- | --- |
| `蔬菜_白菜.glb` | Cabbage | 11,920 tris / 1,007 KB |
| `蔬菜_大蒜.glb` | Garlic | 7,924 tris / 609 KB |
| `蔬菜_黄瓜.glb` | Cucumber | 7,228 tris / 498 KB |
| `蔬菜_茄子.glb` | Eggplant | 7,676 tris / 541 KB |
| `蔬菜_辣椒.glb` | Chili Pepper | 6,354 tris / 569 KB |
| `蔬菜_萝卜.glb` | Radish（清单内另有 Carrot，需按模型实际形态确认） | 8,856 tris / 739 KB |
| `蔬菜_青椒.glb` | Bell Pepper | 7,308 tris / 432 KB |
| `蔬菜_生菜.glb` | Lettuce | 11,448 tris / 769 KB |
| `蔬菜_土豆.glb` | Potatoes | 6,264 tris / 435 KB |
| `蔬菜_西红柿.glb` | Tomato | 7,700 tris / 475 KB |
| `蔬菜_洋葱.glb` | Onion | 7,278 tris / 586 KB |

`catalog.json` 记录的体积与页面标称逐件一致（例如白菜 1007 KB、黄瓜 498 KB、茄子 541 KB），可作为同一文件的佐证。

## 遗留问题

- `蔬菜_萝卜.glb` 到底是 Radish（8,856 tris）还是 Carrot（7,776 tris），需打开模型看形态确认；`catalog.json` 记其 4,000 余顶点、739 KB，与 Radish 的 739 KB 完全吻合，倾向 Radish，但未做最终核对。
- 注意：`蔬菜_carrot.glb` / `蔬菜_lettuce.glb` / `蔬菜_tomato.glb` **不属于本套件**，它们来自 PolyGarden（MIT · AI 生成），见 `LICENSES.md`。
