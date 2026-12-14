# 快照：3dassets.dev 许可清单 API 响应

- 抓取时间：2026-12-07
- 来源 URL：https://3dassets.dev/api/v1/licenses
- 抓取方式：HTTP GET（webfetch，text 原始响应）
- 用途：证明本库 6 件 3dassets.dev 资产（麦田/玉米地/甜菜地瓦片、独轮车等）所依据的站点级许可
- 原始响应另存：`snapshot-3dassets-dev-licenses-api.json`

## 原始响应

```json
{"data":[{"slug":"cc0-1.0","name":"CC0 1.0 Universal","url":"https://creativecommons.org/publicdomain/zero/1.0/","summary":"Public domain dedication. Use for anything, no attribution required.","attributionRequired":false}]}
```

## 结论

- 该站点 API 的许可清单**只有一条**：`cc0-1.0`，且 `attributionRequired: false`。
- 因此站点上任何资产都不可能是其他许可，本库取自该站的 6 件均为 **CC0 1.0、免署名**。
- 这条响应同时回答了 `LICENSES.md` 原先的疑问「单个资产可能带 `license.attributionText`」：站点级许可表里不存在需要署名的许可类型。但**未逐件查询资产详情**确认 `attributionText` 字段是否为空——若发行前要求逐件留档，仍需对 6 件各查一次资产页。

## 备注

- 站点仓库 `3dassets-dev/3dassets` 的 README 亦写明「Every asset on the site is CC0 1.0」，与本 API 响应一致（互为佐证）。
- 本库未留存这 6 件各自的资产页 URL / slug，属逐件归源缺口。
