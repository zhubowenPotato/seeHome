# 许可与出处清单

> **本项目（courtyard-game）使用说明**
> 本文件与 `licenses/` 自 `assets-1995` 迁入，作为新项目的许可凭据基线。
> 新项目只使用**免费 / CC0** 来源，并且**不使用 AI 生成模型**；
> 下方关于 Tripo / Sketchfab / PolyGarden / Wings 等受限或未清资产的记录仅作历史留档，新项目不得引入这些资产。
> 新增资产时必须同步在 `licenses/` 补一份凭据（记 URL、抓取时间、抓取方式），并在本文件登记。

生成日期：2026-12-07　|　覆盖 `catalog.json` 全部 **189 件**资产
凭据目录：`licenses/`（20 份：13 份上游许可原文 + 7 份站点许可页快照，均为 2026-12-07 实取）

本清单只记录**能拿出凭据或能定位到上游声明**的内容。凡是凭据缺失的，一律在「状态」列写明，不做推定。

---

## 〇、courtyard-game 实际引入的资产（M1）

清单 SSOT：`public/assets/models/manifest.json`（逐件记录 `file / name / source / origin / dims / kb`）。
全部复制自 `assets-1995` 中**许可已核实为 CC0** 的条目，未引入任何 AI 生成或受限资产。

| 新文件名 | 原条目 | 来源（catalog） | 凭据 |
| --- | --- | --- | --- |
| `hoe.glb` | 锄头 | GitHub CC0 精选 | `licenses/kenney-shorepine-LICENSE.txt`（贴图路径指向 Kenney survival kit） |
| `shovel.glb` | 铁锹 | GitHub CC0 精选 | `licenses/kenney-shorepine-LICENSE.txt`（同上） |
| `wooden_bucket.glb` | 木桶 | GitHub CC0 精选 | `licenses/kenney-foodKit-License.txt`（贴图路径指向 Kenney food kit） |
| `fence.glb` | 木栅栏_Q | GitHub CC0 精选 | `licenses/kenney-foodKit-License.txt`（catalog 标注 food kit；该件无外部贴图） |
| `duck.glb` | 鸭 | Quaternius / Gobkit / Kenney（CC0） | `licenses/gobkit-LICENSE-CC0.txt`（旧清单来源总表：Gobkit free assets → 鸭） |
| `wheelbarrow.glb` | 独轮车_木质轮子 | GitHub CC0 精选 | `licenses/snapshot-3dassets-dev-assets.md`（slug `harvest-hearth-harvest-wheelbarrow`，generator 为 `threejsassets.dev original launch library`，同站同 CC0）+ `licenses/snapshot-3dassets-dev-licenses.md` |
| `farmer.gltf` | 农夫（玩家角色，2026-12-14 新增） | Quaternius — Ultimate Modular Men Pack | `licenses/quaternius-ultimate-modular-men-LICENSE.txt`（包内原文：CC0 1.0）+ `licenses/snapshot-quaternius-ultimate-modular-men.md`（资产页、Drive 路径、文件 ID、SHA-256、站点 QAL 不追溯条款） |

外部贴图（GLB 相对引用 `Textures/colormap.png`）：
`public/assets/textures/survival/Textures/colormap.png`、`public/assets/textures/food/Textures/colormap.png`，
来自上述 Kenney kit，许可同上。

**已移除的资产（2026-12-14）**：`well.glb`、`tree.glb`、`bush.glb`、`grass.glb`（原水井_Q / 树_小 / 灌木 / 草_阔叶）
因上游仓库无法逐件定位、许可凭据缺失，已从场景与 `public/assets/models/` 中移除，
并改用程序化几何（`src/world/nature.js`：水井、树、灌木、草）。这 4 件不再属于本项目资产。

程序化几何（房屋、院墙、灶台、门窗、院门、晾衣绳、灯笼、地面贴图、水井、树、灌木、草）
为本项目代码生成，无第三方权利。

**角色（M2，2026-12-14）**：`src/game/player.js` 用 three.js 基础几何体代码生成
（躯干、头、鸭舌帽、四肢、鞋），动画为程序化摆臂/迈步，不含任何第三方模型、贴图或动作数据。
`assets-1995` 中的 5 件角色全部来自 Tripo（AI 生成、授权未证），未引入本项目。
该程序化角色仍保留为**加载失败时的兜底**。

**玩家角色模型（M7，2026-12-14）**：`public/assets/models/farmer.gltf` 来自 Quaternius
Ultimate Modular Men Pack（CC0 1.0），自包含 glTF（内嵌缓冲、无外部贴图），含 24 个动画，
本项目使用 Idle / Walk / Run / Interact / Wave。原样使用，未修改。凭据见上表。

**家务道具（M3，2026-12-14）**：`src/game/choreWorld.js` 的水缸、手提水桶、怀里抱的衣服、
灶火、撒出去的谷子全部为代码生成的几何体，未引入任何新的第三方资产。

**音效（M5，2026-12-14）**：`src/audio/sfx.js` 用 Web Audio 实时合成
（脚步、交互、灶火、结算提示音），项目内不含任何音频文件，未引入第三方音频素材。

**目标标记与界面（M6，2026-12-14）**：`src/game/markers.js` 的发光标记（菱形、光柱、圆环）
与 `src/ui/` 的全部界面均为代码生成，未引入新的第三方资产、字体或图标文件。

### 运行/构建依赖的许可（发行时必须随包附带）

| 依赖 | 版本 | 许可 | 凭据 | 发行要求 |
| --- | --- | --- | --- | --- |
| three | 0.170.0（`package.json` 写 `^0.170.0`） | MIT | `licenses/three-LICENSE.txt` | **必须保留版权与许可声明**（MIT 条款） |
| vite | ^6.0.0（仅构建期，不进产物） | MIT | `node_modules/vite/LICENSE.md`（不随包分发） | 产物不含 vite 代码，无需附带 |

说明：three.js 会打包进 `dist/`，因此发行包必须包含 `licenses/three-LICENSE.txt`
（或等效的第三方声明页）。当前 `package.json` 用的是 `^0.170.0` 浮动范围，
正式发行前建议锁到精确版本并提交 `package-lock.json`。

---

## 一、来源总表

| 来源 | 件数 | 许可 | 凭据文件 | 状态 |
| --- | --- | --- | --- | --- |
| Kenney（经 `shorepine/kenney`） | 31（github-curated 内）+ 若干 | CC0 1.0 | `licenses/kenney-shorepine-LICENSE.txt` | ✅ 已核实 |
| Kenney（经 `ETdoFresh/kenney.nl` 镜像） | 室内 43 件中的一部分 | CC0 1.0 | `licenses/kenney-*Kit-License.txt`（6 份） | ✅ 已核实 |
| Quaternius（经 `trebeljahr/quaternius-showcase`） | 室内 43 件中的一部分 + 作物/中世纪村落 | CC0 1.0 | `licenses/quaternius-showcase-LICENSES.md` | ✅ 已核实 |
| Quaternius Farm Animal Pack（OpenGameArt） | 猪、牛 | CC0 1.0 | `licenses/snapshot-opengameart-farm-animal-pack.md` | ✅ 已核实（资产页 + 作者本人确认） |
| Gobkit free assets | 鸭 | CC0 1.0 | `licenses/gobkit-LICENSE-CC0.txt` | ✅ 已核实 |
| Kenney cube-pets | 鸡 | CC0 1.0 | `licenses/kenney-shorepine-LICENSE.txt` | ✅ 已核实 |
| Poly Haven（摄影测量植被） | 8 | CC0 1.0 | `licenses/snapshot-polyhaven-license.md`、`licenses/snapshot-polyhaven-assets.md`/`.json` | ✅ 已核实（站点许可 + 8 件逐件 slug） |
| grab3d Cozy Fruit & Vegetables Kit | 11（`蔬菜_*`） | CC0 1.0 | `licenses/snapshot-grab3d-license.md`、`licenses/snapshot-grab3d-cozy-fruit-vegetables-kit.md` | ✅ 已核实（站点许可 + 套件页逐件对应 + GLB 内嵌 extras） |
| 3dassets.dev | 6（麦田/向日葵田瓦片、独轮车、小麦行、母鸡） | CC0 1.0 | `licenses/snapshot-3dassets-dev-licenses.md`、`licenses/snapshot-3dassets-dev-assets.md`/`.json` | ✅ 已核实（全站仅 CC0 + 6 件逐件 slug） |
| **PolyGarden** | 3（`蔬菜_carrot/lettuce/tomato`） | **MIT**（且模型为 AI 生成） | `licenses/PolyGarden-LICENSE-MIT.txt`、`licenses/PolyGarden-NOTICE.md` | ⛔ **与旧记录冲突** |
| **Wings**（`dannygelman1/Wings`） | 2（鸟飞行/停栖）+ `birds/flock.js` | **MIT** | `licenses/Wings-LICENSE-MIT.txt` | ⛔ **需保留署名** |
| **Sketchfab**（`建筑_中式凉亭.glb`） | 1 | **CC-BY-4.0** | `licenses/snapshot-sketchfab-chinese-gazebo.md` | ⛔ **须署名 AngelNebesniy** |
| 百炼 Tripo 生成（建筑/道具/动物） | 9 | 依账号档位与当期条款 | 无 | ⛔ **商用授权未证** |
| Tripo P1.0 / AutoRig（爷爷角色链路） | 3 + 2 | 同上 | 无 | ⛔ **商用授权未证** |
| **Tripo 图生 3D（中式门/台基/屋顶/影壁）** | 4 | **无法确定** | `licenses/snapshot-tripo-chinese-building-parts.md` | ⛔ **禁止对外分发** |

---

## 二、必须处理的三处风险

### 1. PolyGarden 不是 CC0，是 MIT + AI 生成

`asset-manifest.json` 与旧 `CATALOG.md` 都把 PolyGarden 记为「CC0 低模资产」。实测上游仓库：

- `LICENSE` = **MIT**，Copyright (c) 2026 David-chinese-wei
- `NOTICE.md` 明确写：仓库内 55 个模型、贴图、13 套骨架**全部由 AI 图生 3D 管线生成**，并附商用提示——MIT 授予广泛权利，但**无法保证生成结果不受第三方影响，商用前需自行复核**。

影响资产：`蔬菜_carrot.glb`、`蔬菜_lettuce.glb`、`蔬菜_tomato.glb`（3 件）。
已把 `catalog.json` 里这 3 件的 `source` 从「GitHub CC0 精选」改为「PolyGarden（MIT · AI 生成）」。

### 2. Tripo 生成件（14 件）无法证明商用授权

- 公开条款：Tripo **免费档模型公开且仅限非商业用途**，商用需付费档（Pro 及以上）。
- `asset-manifest.json` 只记了 `provider` / `model` / `prompt` / `task_id`，**没有记录生成时的账号档位，也没有留存当期条款快照**。
- 因此这 14 件目前只能算「可用于内部开发」，**发行前必须补**：账号档位证明、生成当期条款截图、输入参考图的权利凭证（`grandpa_ref*.png` 等为自绘/自生成，需一并留档）。

### 3. Wings 是 MIT，必须保留版权声明

`birds/` 下原先没有 LICENSE 文件。许可原文已归档到 `licenses/Wings-LICENSE-MIT.txt`。
MIT 要求在分发时保留版权与许可声明——发行包或仓库对外公开时，需随附该文件（或在 `birds/README.md` 许可节内保留 `Copyright (c) 2022 Danny Gelman` 与 MIT 全文链接）。

---

## 三、逐来源说明

### Kenney（CC0）
- `shorepine/kenney`：仓库 README 声明「All art is Kenney's, released under Creative Commons Zero (see LICENSE.txt)」。`kit-textures/` 下 7 套调色板（cube-pets / food / mini-forest / modular-buildings / prototype / space-station / survival）均出自此仓库。
- `ETdoFresh/kenney.nl`：逐 kit 自带 `License.txt`。已归档用到的 6 个 kit：food、furniture、nature、modular-buildings、modularcharacters、prototype。

### Quaternius（CC0）
`trebeljahr/quaternius-showcase` 的 `LICENSES.md` 逐包列出上游许可（2026-10-10 核对）。本库用到的包均为 **CC0-1.0**：`house_interior_pack`、`crops_pack`、`medieval_village_pack`、`animals_pack`、`survival_pack`。

两点注意：
- 该仓库根 `LICENSE` 是 **MIT，但只覆盖 showcase 代码**，不覆盖模型。模型许可以 `LICENSES.md` 为准。
- 上游已说明：Quaternius **较新的包改用 QAL（禁止再分发模型文件）**。本库模型取自该仓库 2022-12 的 CC0 快照，因此仍是 CC0；**若日后重新从 quaternius.com 下载，务必先看包的许可页**。

### Poly Haven（CC0）
站点许可页已存快照 `licenses/snapshot-polyhaven-license.md`：全部资产 CC0，可商用、可再分发、免署名；另有 ToS 约束网站内容与 API（禁止未授权抓取），不约束 CC0 资产本身。
逐件归源仍不完整：只有 `island_tree_02`（推测对应 `阔叶树_写实.glb`）有来源页记录，见 `licenses/snapshot-polyhaven-island_tree_02.md`；其余 7 件缺来源页。

### grab3d（CC0 1.0）
站点许可页已存快照 `licenses/snapshot-grab3d-license.md`：全站模型 CC0 1.0，可商用、可修改、可再分发、免署名，并明确「无需随项目分发 LICENSE.txt」（故本库只留 GLB 不构成缺口）。
套件页已存快照 `licenses/snapshot-grab3d-cozy-fruit-vegetables-kit.md`，32 件模型清单与本库 11 件 `蔬菜_*` 逐件对应，体积与 `catalog.json` 吻合。
**新注意点**：该站自述「许多模型以 AI 生成草稿为起点，再在 Blender 中修正」。若发行方对 AI 生成内容有披露要求，这 11 件需按 AI 辅助产出对待。

### 3dassets.dev（CC0 1.0）
许可清单 API 已存快照 `licenses/snapshot-3dassets-dev-licenses.md` + `.json`：全站**只有 `cc0-1.0` 一种许可**且 `attributionRequired: false`。因此原先「单个资产可能带 `attributionText`」的担忧在许可类型层面已排除；但 6 件各自的资产页 URL 未记录。

### OpenGameArt / Quaternius Farm Animal Pack（CC0）
资产页已存快照 `licenses/snapshot-opengameart-farm-animal-pack.md`：License 字段为 CC0，作者 quaternius 本人在评论区确认「For sure! Go ahead.」可用于游戏；包内含 pig/cow 等 7 只，本库取了猪与牛。

---

## 四、2026-12-07 删除记录

以下 8 个文件已移入系统回收站（可恢复），原因与影响：

| 文件 | 大小 | 原因 |
| --- | --- | --- |
| `github-curated/建筑_四合院.glb` | 100 MB | 上游 `donkvsbin/SiheyuanModel` **无 LICENSE**；showroom 不加载 |
| `github-curated/建筑_四合院_精简.glb` | 37 MB | 同上 |
| `glb/chicken_coop.glb` / `_v2` / `_v3` | 5.4 / 5.4 / 4.9 MB | `asset-manifest.json` 标 `rejected`，无页面引用 |
| `glb/north_house.glb` | 6.2 MB | 同上（`rejected`，已被 `north_house_v2` 取代） |
| `glb/wheelbarrow.glb` / `_v2` | 5.1 / 4.8 MB | 同上（`rejected`，已改用 CC0 独轮车） |

- `catalog.json` 已同步：条目 191 → **189**，「建筑与场景」22 → 20，「GitHub CC0 精选」120 → 118。
- 各模型对应的 `glb/*.json` 生成记录（prompt / task_id）与 `_preview.webp` **保留**，作为被拒尝试的可追溯记录。
- 磁盘占用：约 374 MB → **248 MB**（GLB 合计 213 MB）。

---

## 五、发行前待办

1. **Tripo 14 件**：确认账号档位是否为付费商用档，留存当期条款快照与输入参考图权利凭证。
2. **PolyGarden 3 件**：按 NOTICE 复核，或直接替换为 grab3d/Kenney 的同类作物。
3. **Wings 2 件 + `birds/flock.js`**：随发行包附 MIT 版权声明。
4. ~~**grab3d / 3dassets.dev / Poly Haven / OpenGameArt**：补存各站点许可页快照~~ —— **2026-12-07 已完成**，7 份快照在 `licenses/snapshot-*`。
5. ~~**逐件归源（Poly Haven 7 件 / 3dassets.dev 6 件 / 蔬菜_萝卜）**~~ —— **2026-12-07 已完成**，见下文第六节与 `licenses/snapshot-polyhaven-assets.md`、`licenses/snapshot-3dassets-dev-assets.md`。
6. ~~**新发现 · 中式建筑件许可未清**~~ —— **2026-12-07 已查清**：`建筑_中式凉亭.glb` = Sketchfab **CC-BY-4.0**（须署名 AngelNebesniy）；`建筑_中式门/台基/屋顶/影壁.glb` = **Tripo 图生 3D**（节点名 `tripo_node_<uuid>`），无 prompt/task_id/输入图/档位记录，许可无法确定 → **禁止对外分发**。见 `licenses/snapshot-sketchfab-chinese-gazebo.md`、`licenses/snapshot-tripo-chinese-building-parts.md`。
7. ~~**新发现 · 两个文件名与内容不符**~~ —— **2026-12-07 已改名**：`玉米地_瓦片.glb` → `向日葵田瓦片.glb`；`粮袋_麻袋.glb` → `母鸡.glb`；`courtyard-demo/glb/sack.glb` → `courtyard-demo/glb/hen.glb`。`catalog.json` 的 `name`/`file` 与 `courtyard-demo/index.html` 的加载路径已同步。
8. **新发现 · `catalog.json` 的 dims 对多网格资产是错的**（未应用节点变换），5 件写实植被尺寸偏小 2–17 倍。未修改，待确认是否全库重算。
9. **逐件归源（剩余）**：`catalog.json` 的 `source` 仍只有粗粒度标签，115 件「GitHub CC0 精选」中只有 `asset-manifest.json` 的 highlights 记录了具体来源。发行前若需逐件署名或合规审查，仍需回溯到具体 kit。

---

## 六、逐件归源结果（2026-12-07）

### Poly Haven 8 件写实植被 —— 全部归源完成

依据 GLB 内部节点名 / 材质名 / 贴图名 + API 尺寸与三角数交叉验证。详见 `licenses/snapshot-polyhaven-assets.md`（原始 API 响应在同名 `.json`）。

| 本库文件 | Poly Haven slug | 资产页 |
| --- | --- | --- |
| 阔叶树_写实 | island_tree_02 | polyhaven.com/a/island_tree_02 |
| 枯树_写实 | dead_tree_trunk_02 | polyhaven.com/a/dead_tree_trunk_02 |
| 树桩_写实 | tree_stump_02 | polyhaven.com/a/tree_stump_02 |
| 荨麻_写实 | nettle_plant | polyhaven.com/a/nettle_plant |
| 杂草_写实 | weed_plant_02 | polyhaven.com/a/weed_plant_02 |
| 蕨_写实 | fern_02 | polyhaven.com/a/fern_02 |
| 矮草_写实 | grass_bermuda_01 | polyhaven.com/a/grass_bermuda_01 |
| 草丛_写实 | grass_medium_01 | polyhaven.com/a/grass_medium_01 |

### 3dassets.dev 6 件 —— 全部归源完成

按三角数 + 顶点数 + 包围盒三项精确吻合。详见 `licenses/snapshot-3dassets-dev-assets.md`。

| 本库文件 | 3dassets.dev slug |
| --- | --- |
| 麦田_成熟小麦瓦片 | pixel-modern-farm-crop-tile-wheat-ripe-b23b2773 |
| 麦田_幼麦瓦片 | pixel-modern-farm-crop-tile-wheat-young-127f63bd |
| 向日葵田瓦片（原名 玉米地_瓦片） | pixel-modern-farm-crop-tile-sunflowers-dde96223 |
| 独轮车_木质单轮 | harvest-hearth-harvest-wheelbarrow |
| 麦田_小麦行 | harvest-hearth-ripe-wheat-row |
| 母鸡（原名 粮袋_麻袋） | harvest-hearth-foraging-hen |

许可逐件确认为 `cc0-1.0`、`attributionRequired: false`。其中 3 件 GLB 的 generator 写 `threejsassets.dev original launch library`，经 slug 与统计比对确认是同一站点改名前入库的资产。

### 蔬菜_萝卜.glb —— 确认为 Radish

GLB 内嵌 extras 明确写出：`triangles: 8856`、`real_size: "bunch of radishes, about 18 cm long"`、`set: "Cozy Fruit & Vegetables Kit"`、`license: "CC0-1.0"`、`source: "grab3d.com"`。8856 与 grab3d 套件页 Radish 的 8,856 tris 一致（Carrot 为 7,776）。

**附带收获**：11 件 `蔬菜_*` 全部自带 grab3d 的 extras（含 license / source / triangles / real_size / notes），逐件归源与许可凭据已落在文件内部，无需再依赖外部页面。

### 建筑_中式凉亭.glb —— 许可与旧记录冲突

GLB 内嵌 `asset.extras` 写明：author `AngelNebesniy`、license **CC-BY-4.0**、source 为 Sketchfab 模型页。旧记录把它标为「GitHub CC0 精选」，`asset-manifest.json` 把它归到两个 siheyuan GitHub 仓库，两处都错。详见 `licenses/snapshot-sketchfab-chinese-gazebo.md`。`catalog.json` 已改标为「Sketchfab（CC-BY-4.0 · 需署名 AngelNebesniy）」。

### 建筑_中式门 / 台基 / 屋顶 / 影壁 —— 查清为 Tripo 图生 3D，禁止对外分发

节点 / 网格 / 材质名均为 `tripo_node_<uuid>` / `tripo_mesh_<uuid>` / `tripo_mat_<uuid>`，与本库其他 Tripo 件命名一致；`asset.generator` 为 `glTF-Transform v4.4.2`（Tripo 产出后又被 gltf-transform 加 Draco、转 WebP，原始导出器信息被覆盖）。

但贴图命名与本库经百炼生成的 Tripo 件不同——这 4 件是 `woodendoor3dmodel_*` / `Diqi_basecolor` / `blackrectangularbox3dmodel_*` / `影壁_basecolor`（本库其他件是 `Color_<uuid>` / `ORM_<uuid>` / `NormalGL_<uuid>`），说明走的是另一条 Tripo 通道，且贴图名沿用**输入参考图文件名**，即图生 3D。

**缺失凭据（逐项查过）**：4 个 UUID 在 `asset-manifest.json`、全部 `glb/*.json` 侧车、全部 md/html 中均查不到；库内没有对应的输入参考图；无账号档位记录；无当期条款快照；文件内无 author/license/source 元数据。

**结论：许可无法确定 → 禁止对外分发。** 输出侧缺 Tripo 商用档位证明；输入侧参考图来源不明（`woodendoor3dmodel` 这类命名很像图库素材），平台对输出的授权不覆盖输入图权利。

已处置：`catalog.json` 4 件 `source` 改为「Tripo（来源与许可未清 · 禁止对外分发）」并写入 UUID；`asset-manifest.json` 的 `github_reference` 错误归属已更正；`CATALOG.md` 建筑与场景行加禁止分发提示。详见 `licenses/snapshot-tripo-chinese-building-parts.md`。
