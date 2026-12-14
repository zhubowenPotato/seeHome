# 快照：`建筑_中式门/台基/屋顶/影壁.glb` 4 件的来源与许可核查

- 核查时间：2026-12-07
- 证据来源：**GLB 文件内部元数据**（JSON chunk 的 `asset` / `nodes` / `meshes` / `materials` / `images`），未依赖网络
- 结论：**来源是 Tripo 生成（不是 GitHub、不是 Sketchfab），但许可无法确定 → 禁止对外分发**

## 一、决定性证据：它们是 Tripo 生成的

4 件的节点 / 网格 / 材质名全部是 Tripo 的 UUID 命名格式：

| 文件 | 节点名 | 网格名 | 材质名 |
| --- | --- | --- | --- |
| `建筑_中式门.glb` | `tripo_node_837ae932-25ee-4afb-bcae-543301aa2368` | `tripo_mesh_837ae932-…` | `tripo_mat_837ae932-…` |
| `建筑_台基.glb` | `tripo_node_c00d79ee-ebe2-4f8a-b768-5fe1b61152f0` | `tripo_mesh_c00d79ee-…` | `tripo_mat_c00d79ee-…` |
| `建筑_屋顶.glb` | `tripo_node_30392af6-7cc3-4cc3-8ac6-766bcf93e109` | `tripo_mesh_30392af6-…` | `tripo_mat_30392af6-…` |
| `建筑_影壁.glb` | `tripo_node_74376844-ef9c-4845-8607-fd734634f9e3` | `tripo_mesh_74376844-…` | `tripo_mat_74376844-…` |

该命名与本库其他 Tripo 件完全一致（`glb/north_house_v2.glb` → `tripo_node_d4e537d3-…`、`glb/clay_jar.glb` → `tripo_node_0bf0c12d-…`、`glb/grandpa_p10.glb` → `tripo_node_9f202745-…`）。

`asset.generator` 为 `glTF-Transform v4.4.2`，说明 Tripo 产出后又被 gltf-transform 处理过（加 Draco 压缩、贴图转 WebP），因此原始导出器信息被覆盖。

## 二、但它们不是本库那条百炼 Tripo 管线

贴图命名与本库其他 Tripo 件不同：

| 文件 | 本库这 4 件的贴图名 | 本库其他 Tripo 件（百炼）的贴图名 |
| --- | --- | --- |
| 建筑_中式门 | `woodendoor3dmodel_normal` / `_basecolor` / `_rm` | `Color_<uuid>` / `ORM_<uuid>` / `NormalGL_<uuid>` |
| 建筑_屋顶 | `blackrectangularbox3dmodel_normal` / `_basecolor` / `_rm` | 同上 |
| 建筑_台基 | `Diqi_basecolor` | 同上 |
| 建筑_影壁 | `影壁_basecolor` | 同上 |

`woodendoor3dmodel`、`blackrectangularbox3dmodel`、`Diqi`、`影壁` 看起来是**输入参考图的文件名**（前两个是英文的「木门 3D 模型」「黑色长方盒 3D 模型」，后两个是中文）。据此推断这 4 件是**图生 3D**，且走的是与百炼 API 不同的另一条 Tripo 通道（很可能是 Tripo Studio 网页端导出）。

## 三、缺失的凭据（逐项确认过）

| 需要的东西 | 状态 |
| --- | --- |
| 生成记录（prompt / task_id / 模型版本） | ❌ 4 个 UUID 在 `asset-manifest.json`、全部 `glb/*.json` 侧车文件、全部 md/html 中**均查不到** |
| 输入参考图 | ❌ 库内没有 `woodendoor3dmodel` / `blackrectangularbox3dmodel` / `Diqi` / `影壁` 对应的图片文件 |
| 账号档位（决定能否商用） | ❌ 无记录 |
| 生成当期条款快照 | ❌ 无 |
| 文件内 author / license / source 元数据 | ❌ 无（`asset.extras` 为空，与 Sketchfab 那件不同） |

## 四、许可结论

**无法确定，因此按「禁止对外分发」处理。** 理由有两条，任一条都足以阻止发行：

1. **输出侧**：Tripo 免费档模型公开且仅限非商业用途，商用需付费档。本库无档位记录（与另外 14 件 Tripo 资产同样的问题）。
2. **输入侧**：这 4 件是图生 3D，输入图不在库内、来源不明。平台对输出的授权**不会**替你取得输入图的权利；若输入图来自网络（如 `woodendoor3dmodel` 这类命名很像图库素材），则存在第三方权利风险。

## 五、旧记录的错误（两处）

1. `catalog.json` 把这 4 件的 `source` 记为「GitHub CC0 精选」——既不是 GitHub，也不是 CC0。
2. `asset-manifest.json` 的 `github_cc0.chinese_buildings.github_reference` 把它们与 `建筑_中式凉亭.glb` 一起归到「GitHub siheyuan 项目（donkvsbin/SiheyuanModel、Lvy7777/gujianliuyun-siheyuanxunzong）」——实测这 4 件与那两个仓库无关（那两个仓库无 LICENSE，本库已删除的四合院才是真的来自那里）。

## 六、处置

- `catalog.json`：4 件的 `source` 改为「Tripo（来源与许可未清 · 禁止对外分发）」，`note` 写明原因与 UUID。
- `LICENSES.md`：来源总表新增一行，待办与第六节同步。
- `asset-manifest.json`：修正 `github_reference` 的错误归属。
- `CATALOG.md`：建筑与场景分类下加禁止分发提示。

## 七、想恢复可分发需要补什么

1. 找到当时的 Tripo 账号档位（付费商用档）与当期条款快照；
2. 找到 4 张输入参考图并确认其权利（自绘 / 自摄 / 已授权）；
3. 或者直接重新生成：用自绘参考图 + 付费档 Tripo 重新出这 4 件，并把 prompt / task_id / 档位写进 `asset-manifest.json`。
