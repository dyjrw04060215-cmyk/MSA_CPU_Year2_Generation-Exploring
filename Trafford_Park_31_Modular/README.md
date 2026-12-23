# Trafford Park 31 · 多文件版 / Modular edition

**从轨道预留到建筑生成 · From rail corridors to buildings**

这个 Node.js 项目从既定的轨道保护范围和道路走向出发，计算街坊、庭院、巷道、建筑翼和分层用途。你可以先试算一个街坊，再把相同的设置用于样段或全场。

This Node.js project uses the agreed rail corridors and street alignments to generate blocks, courtyards, lanes, building wings and floor uses. Try one block first, then apply the same settings to a sample area or the whole site.

## 1 · 快速开始 / Quick start

**请解压整个项目。** 在包含 `Trafford_Park_31.js` 和 `package.json` 的目录打开终端。建议使用 Node.js 22 或更新版本。项目使用 CommonJS，可离线运行，无需安装 npm 包、Rhino、Grasshopper 或 Python。

**Extract the entire project.** Open a terminal in the folder containing `Trafford_Park_31.js` and `package.json`. Use Node.js 22 or later. The CommonJS project runs offline with no npm packages, Rhino, Grasshopper or Python.

```sh
node --version
node examples/T508.js
```

想试试把巷道从 4 m 加宽到 5 m？打开 [examples/T508.js](./examples/T508.js)，把 `Width: 4` 改成 `Width: 5`，保存后再次运行。比较 `areaM2`、`lanes` 和首层分区表。这个改动只影响示例。

To widen the lanes from 4 m to 5 m, change `Width: 4` to `Width: 5` in [examples/T508.js](./examples/T508.js). Save and run it again. Compare `areaM2`, `lanes` and the ground-floor table. This edit only affects the example.

| T508 巷宽 / Lane width | 巷道数 / Lanes | 首层用途 / Ground-floor uses | 总楼面面积 / Total floor area |
| --- | ---: | --- | ---: |
| 4 m | 2 | RET · CIV | 14,009.24 m² |
| 5 m | 2 | RET · CIV | 13,897.60 m² |

### 修改入口 / Where to edit

| 想修改什么 | What to change | 打开文件 / Open |
| --- | --- | --- |
| 一次试算的街坊、院型和巷宽 | Settings for one study | [examples/T508.js](./examples/T508.js) |
| 项目默认值和整数范围 | Project defaults and ranges | [config/parameters.js](./config/parameters.js) |
| 层高、首层额外退距、最小建筑翼面积、功能配比 | Floor heights, extra ground-floor recess, minimum wing area and use targets | [config/design.js](./config/design.js) |
| 功能名称、颜色 | Use names and colours | [data/palette.json](./data/palette.json) |
| 院型、退线和巷道选择逻辑 | Courtyard, setback and lane rules | [blocks.js](./src/blocks.js) · [lanes.js](./src/lanes.js) |
| 建筑层数上限、特定街坊的楼层组合 | Height limits and block-specific floor sequences | [stacks.js](./src/floors/stacks.js) |
| 阶段视图字段与三维导出 | View fields and 3D export | [views.js](./src/views.js) · [obj.js](./src/obj.js) |

在 [config/parameters.js](./config/parameters.js) 中，`value` 是默认值，`min` 与 `max` 是允许范围。命令行或 JS 显式传入的值优先。第 3 节列出交付时的默认值。

In [config/parameters.js](./config/parameters.js), `value` is the default, and `min` and `max` are inclusive bounds. Explicit CLI or JS options take priority. Section 3 lists the original defaults.

### 导出一个街坊 / Export a block

```sh
node Trafford_Park_31.js --help
node Trafford_Park_31.js --block T508 --step 11 --out T508-11.json
```

**第一次运行可以检查什么？** 打开 `T508-11.json`，找到 `regions[0]`。街坊 `T508` 对应净地 `L397`。两条巷道的中心线在 `axes` 中，`links` 对应的道路为 `C-066` 和 `P-549`。终端同时显示这个街坊完整方案的统计，包括 2 个建筑翼、8 个分层实体和 14,009.24 m² 楼面。

**What should you see?** Open `T508-11.json` and find `regions[0]`. Block `T508` contains plot `L397`. The two lane centrelines are in `axes`, with street IDs `C-066` and `P-549` in `links`. The terminal also reports the complete block design with 2 wings, 8 floor regions and 14,009.24 m² of floor area.

### 常用命令 / Common commands

| 任务 / Task | 命令 / Command |
| --- | --- |
| 阅读第 11 步规则，跳过几何计算 / Read Step 11 rules without solving geometry | `node Trafford_Park_31.js --rules --step 11` |
| 导出 T508 首层平面与模型 / Export the T508 ground floor as JSON and OBJ | `node Trafford_Park_31.js --block T508 --step 15 --floor 1 --out T508-F1.json --obj T508-F1.obj` |
| 为 Parkway 样段选择大庭院和 5 m 巷道 / Use large courtyards and 5 m lanes in the Parkway sample | `node Trafford_Park_31.js --sample 19 --size 3 --width 5 --step 15 --obj Parkway.obj` |
| 核对全场默认方案 / Check the default site against the reference | `node Trafford_Park_31.js --check` |

省略范围时计算全场。省略两个导出选项时只在终端显示结果。**请使用新文件名**，并确保目标目录已存在。`--out` 的文件名须以 `.json` 结尾，`--obj` 的文件名须以 `.obj` 结尾。

Omit the scope to solve the whole site. Omit both output flags to print results only. **Use a new filename** in an existing folder. Use the `.json` extension for `--out` and `.obj` for `--obj`.

## 2 · 阶段与输出 / Stages and outputs

`Step` 选择要查看的结果。一次求解会完成全部步骤，终端统计始终覆盖所选范围的全部楼层。运行 `--rules` 可直接阅读 0–15 步的中文规则及默认结果。

`Step` selects a view. Each solve runs the full sequence, and the terminal summary covers all floors in the selected area. Use `--rules` to read the Chinese rule descriptions and default results for Steps 0–15.

| Step | 设计过程 | Design process | 主要字段 / Key fields |
| --- | --- | --- | --- |
| −2 / −1 | 对照调整前与定稿后的场地 | Compare earlier and revised site layouts | `previous`, `retired` / `adjusted`, `routes` |
| 0–1 | 识别场界、水系与保留建筑，扣除轨道保护范围 | Map existing conditions and reserve rail corridors | `frame`, `water`, `keep`, `tracks`, `protect`, `land` |
| 2–5 | 依次加入主路、次级路、支路和步行路 | Add primary, secondary, local and pedestrian routes | `axes`, `roadArea` |
| 6–7 | 围合街坊 T，分出共享带 H 与净地 L | Form blocks T, shared strips H and net plots L | `blocks` / `shared`, `lots` |
| 8–10 | 选院型、扣除庭院、沿外边界退线 | Choose courtyards, subtract them and set back the perimeter | `green`, `blank`, `envelope`, `inset` |
| 11–12 | 确定巷道入口，用巷道切分建筑翼 | Place lane entrances and split the footprint into wings | `axes`, `links`, `paths`, `pieces` |
| 13 | 显示已退让的首层及用途 | Show ground-floor uses after the recess | `dominant`, `criteria`, `wings`, `parts` |
| 14 | 在首层图上标出退让释放的空间 | Highlight space released by the ground-floor recess | `released` |
| 15 | 显示全部楼层或指定层，支持 OBJ | View all floors or a selected floor and export OBJ | `parts`, `palette` |

**JSON** · `--out` 保存 `city.show()` 所选视图。第 8 步起，按净地组织的字段位于 `regions[]` 中。完整统计可通过 `city.summary` 读取。坐标和标高单位为米，面积单位为平方米。多边形由外环和可选的内孔组成，每个环按顺序存放 `[x, y]` 点，末尾不重复首点。

**JSON** · `--out` saves the selected `city.show()` view. From Step 8 onwards, plot fields are inside `regions[]`. Read full statistics from `city.summary`. Coordinates and elevations use metres, areas use square metres. Each polygon contains an outer ring followed by any holes. Each ring lists `[x, y]` points without repeating the first point.

**OBJ** · 仅第 15 步可导出。按米制、Z 轴向上导入，每个楼层功能分区是一个独立对象。顶面和底面可能是凹多边形，导入程序需支持此类面。带内孔的封面需要先三角剖分。文件只包含建筑几何与对象名，不含底图、地形和 Rhino 材质。

**OBJ** · Export is available at Step 15. Import in metres with Z up. Each floor region is a separate object. The importer must support concave polygon caps. Caps with holes require triangulation before export. The file includes building geometry and object names. Base maps, terrain and Rhino materials are omitted.

## 3 · 参数 / Parameters

所有参数均为整数。命令行用空格分隔参数和值，例如 `--width 5`。JS 接口使用表中区分大小写的名称，例如 `{ Width: 5 }`。

All parameters take integers. Separate each CLI flag from its value with a space, as in `--width 5`. The JS API uses the case-sensitive names below, as in `{ Width: 5 }`.

| JS / CLI | 默认 / Default | 范围 / Range | 含义 | Meaning |
| --- | ---: | --- | --- | --- |
| `Scope` / `--scope` | 0 | 0–2 | 0 全场，1 街坊，2 样段 | 0 whole site, 1 block, 2 sample |
| `Small` / `--small` | 345 | 1–714 | 单街坊编号。已撤销的编号按数字差取最近的有效编号 | Block number. A retired ID resolves to the closest valid number |
| `Sample` / `--sample` | 1 | 1–24 | 内置样段编号 | Built-in sample number |
| `Scheme` / `--scheme` | 0 | 0–1 | 0 推荐院型，1 原 26 版院型 | 0 recommended courtyard scheme, 1 legacy scheme 26 |
| `Size` / `--size` | 2 | 1–3 | 推荐院型的 1 小、2 推荐、3 大 | For scheme 0, 1 small, 2 recommended, 3 large |
| `Court` / `--court` | 0 | 0–12 | 原 26 版院前带最大扩宽值，单位 m，受剩余进深限制 | For scheme 1, maximum apron width in m, subject to clearance |
| `Setback` / `--setback` | 3 | 1–6 | 外边界基础退距，单位 m，庭院不动 | Perimeter setback in m. Courtyards stay in place |
| `Width` / `--width` | 4 | 3–6 | 巷宽，单位 m | Lane width in m |
| `Count` / `--count` | 0 | 0–4 | 0 自动，1–4 为每块净地的目标开口数，实际可能更少 | 0 automatic, 1–4 target openings per plot. Fewer may fit |
| `Ratio` / `--ratio` | 125 | 100–160 | 院距与楼高之比，按百分数输入。院距达到 18 m 时用于试算限高 | Courtyard spacing as a percentage of height. Used to estimate a height limit at gaps of 18 m or more |
| `Step` / `--step` | 15 | −2–15 | 选择视图，负值为历史对照 | View selection. Negative values show historical comparisons |
| `Floor` / `--floor` | 0 | 0–8 | 仅第 15 步，0 全部，1 首层，2–8 指定层 | Step 15 only. 0 all, 1 ground floor, 2–8 individual upper floors |
| `UseMap` / `--usemap` | 0 | 0–1 | 第 13–15 步，0 按实际用途显示，1 按街坊主导用途显示 | Steps 13–15. Show actual use (0) or dominant block use (1) |
| `Phase` / `--phase` | 0 | 0–3 | 第 8–15 步，通过 `flowEdges` 标出临近路线的边。0 关闭，1 日常，2 赛前，3 散场 | Steps 8–15. The `flowEdges` field lists edges near routes. 0 off, 1 everyday, 2 pre-match, 3 post-match |

- `--block T508` 等同于 `--scope 1 --small 508`。单独用 `--small` 不会改变范围。未指定范围时，`--sample 19` 自动选择样段模式。JS 中写 `{ Scope: 2, Sample: 19 }`。
- `--block T508` means `--scope 1 --small 508`. The `--small` flag alone leaves the scope unchanged. With no scope set, `--sample 19` selects sample mode. In JS, use `{ Scope: 2, Sample: 19 }`.
- 当有效院距为 25 m 且 `Ratio = 125` 时，试算限高为 `25 ÷ 1.25 = 20 m`。实际高度还受层高、建筑进深和院型等条件限制。
- With a 25 m gap and `Ratio = 125`, the initial height limit is `25 ÷ 1.25 = 20 m`. Floor heights, building depth and typology also constrain the final height.

## 4 · 在 JavaScript 中调用 / Use from JavaScript

将以下代码保存为同目录的 `example.cjs`，然后运行 `node example.cjs`。一次生成即可查看多个阶段。

Save this as `example.cjs` beside the generator and run `node example.cjs`. One solve provides multiple views.

```js
const TP = require("./Trafford_Park_31.js");
const city = TP.generate({ Scope: 1, Small: 508, Floor: 1 });

console.log(city.summary.areaM2);                      // 14009.24
console.log(city.show(11).regions[0].links);           // ["C-066", "P-549"]
console.log(city.show(14).regions[0].released.length); // 2

const ground = city.show(15).regions;
console.log(ground[0].parts.map(part => part.use)); // ["RET", "CIV"]
const groundOBJ = TP.toOBJ(ground);
const allFloorsOBJ = TP.toOBJ(city.plots);
```

| 数据 / Data | 怎么读 | How to read it |
| --- | --- | --- |
| `city.plan` | 场地、轨道、道路、街坊和净地 | Site, rail, streets, blocks and net plots |
| `city.before` → `city.plots` | 比较首层额外退让前后。第 13、14 步都显示退让后的轮廓 | Compare before and after the extra ground-floor recess. Steps 13 and 14 both show the final footprint |
| `regions[].parts[]` | `poly` 是平面，`n0` 是层号，`z0` 和 `z1` 是底标高与顶标高 | `poly` is the footprint, `n0` the floor number, and `z0` and `z1` the bottom and top elevations |
| `use` / `displayUse` | 实际用途与显示用途。`UseMap` 只影响后者。用途名称与颜色见 `palette` | Actual and displayed use. `UseMap` affects only the latter. See `palette` for names and colours |
| `Floor` | 筛选第 15 步的 `parts` 和命令行 OBJ。`wings`、`city.plots` 与 `city.summary` 仍含全部楼层 | Filters Step 15 `parts` and the CLI OBJ. `wings`, `city.plots` and `city.summary` still cover all floors |

## 5 · 阅读源码与核验 / Source guide and verification

### 计算流程 / Calculation sequence

从 [Trafford_Park_31.js](./Trafford_Park_31.js) 的 `generate()` 开始，依次阅读下列模块。函数名保留原有编号，方便对照 Grasshopper 规则。显示阶段由 `Step` 控制。

Start with `generate()` in [Trafford_Park_31.js](./Trafford_Park_31.js) and follow the modules below. Numeric suffixes on function names trace versions of the Grasshopper rules. The `Step` setting selects the output stage.

| 函数 / Function | 文件 / File | 职责 / Role |
| --- | --- | --- |
| `readDesign` | [src/read-design.js](./src/read-design.js) | 按文件名读取独立的场地数据副本 / Load a fresh copy of site inputs |
| `makePlan` | [src/plan.js](./src/plan.js) | 0–7 · 轨道、道路、街坊与净地 / Rail, streets, blocks and net plots |
| `solveBlocks` | [src/blocks.js](./src/blocks.js) · [src/lanes.js](./src/lanes.js) | 8–12 · 选庭院、确定退线、切分建筑翼 / Place courtyards, set back edges and divide wings |
| `solveFloors` | [src/floors/index.js](./src/floors/index.js) | 13–15 · 分配用途、安排楼层、保留首层退让前的副本 / Assign uses, stack floors and keep the pre-recess copy |
| `statistics` · `showStep` | [src/statistics.js](./src/statistics.js) · [src/views.js](./src/views.js) | 汇总指标、选择阶段视图 / Summarise the design and select a view |
| `runCLI` · `toOBJ` | [src/cli.js](./src/cli.js) · [src/obj.js](./src/obj.js) | 解析命令、保存 JSON 和 OBJ / Parse commands and write JSON and OBJ |

[config/steps.js](./config/steps.js) 保存 `--rules` 的说明与原方案参考数字。若需改变计算结果，请修改对应的配置或求解模块，并按需同步更新说明。

[config/steps.js](./config/steps.js) holds the text and original reference figures used by `--rules`. To change the computed results, edit the relevant settings or solver, then update the description as needed.

### 楼层规则 / Floor rules

| 想检查的问题 / Question | 源码 / Source |
| --- | --- |
| 街坊为何以某一用途为主？ / Why was a dominant use chosen? | [program.js](./src/floors/program.js) |
| 如何测量临街面、院距和进深？ / How are frontage, courtyard spacing and depth measured? | [measure.js](./src/floors/measure.js) |
| 哪些楼层组合可选，最终如何取舍？ / Which floor stacks qualify and how are they ranked? | [stacks.js](./src/floors/stacks.js) · [options.js](./src/floors/options.js) · [allocate.js](./src/floors/allocate.js) |
| 人行和后勤入口在哪里？ / Where are public and service entrances placed? | [entrances.js](./src/floors/entrances.js) |
| 怎样划分沿街与同层功能？ / How is a floor subdivided? | [split.js](./src/floors/split.js) · [wing-split.js](./src/floors/wing-split.js) |
| 如何平衡街坊与单翼功能比例？ / How is the mix balanced within blocks and wings? | [block-mix.js](./src/floors/block-mix.js) · [wing-mix.js](./src/floors/wing-mix.js) |
| 哪些首层空间会退让？ / Which ground-floor areas recede? | [recess.js](./src/floors/recess.js) · [finish.js](./src/floors/finish.js) |

[config/design.js](./config/design.js) 的 `GROUND_HEIGHT` 和 `UPPER_HEIGHT` 分别定义首层与上层的标准层高。用途顺序为住宅 H、办公 O、商业 R、文体 V、教育 E、社区 C。街坊目标 `BLOCK_TARGETS` 每行合计 100，全场目标 `SITE_TARGETS` 合计 1。特定街坊还可以在 `BLOCK_PRESETS` 中指定层高。

In [config/design.js](./config/design.js), `GROUND_HEIGHT` and `UPPER_HEIGHT` specify typical floor heights. Use vectors follow the order housing H, offices O, retail R, culture and sport V, education E, community C. Each `BLOCK_TARGETS` row sums to 100. The `SITE_TARGETS` vector sums to 1. Individual blocks can override floor heights in `BLOCK_PRESETS`.

### 场地输入 / Site inputs

[数据目录](./data/) 内的 12 个 JSON 文件可以直接查看。查找 T508 的院型候选时，在 [briefs31.json](./data/briefs31.json) 中搜索 `"id": "L397"`。场地编号、控制点和边界校验相互关联，直接移动道路或修改控制点可能触发边界校验。

The [data folder](./data/) contains 12 readable JSON files. Search for `"id": "L397"` in [briefs31.json](./data/briefs31.json) to inspect T508’s courtyard options. Site IDs, control points and boundary checks are linked. Moving roads or editing control points may trigger a validation error.

| 文件 / Files | 内容 / Contents |
| --- | --- |
| [frame31](./data/frame31.json) · [rail29](./data/rail29.json) · [protection31](./data/protection31.json) | 场界、样段、既有轨道和保护带 / Site boundary, samples, existing rail and protection zones |
| [roads31](./data/roads31.json) · [controls31](./data/controls31.json) | 道路轴线、用地边界和控制点 / Street axes, land boundaries and control points |
| [briefs31](./data/briefs31.json) · [depth](./data/depth.json) | 净地原型、院型候选与进深缓存 / Plot types, courtyard choices and cached depths |
| [network](./data/network.json) · [flows](./data/flows.json) · [budget](./data/budget.json) | 邻接关系、出行路线和楼面目标 / Adjacency, routes and floor-area targets |
| [history31](./data/history31.json) · [palette](./data/palette.json) | 历史对照与用途图例 / Historical comparisons and use palette |

### 修改后如何核验 / Testing changes

```sh
node --test test/smoke.test.js
node Trafford_Park_31.js --check
```

[快速测试](./test/smoke.test.js) 用 T508 和样段 19 检查楼层筛选、视图和 OBJ。若刻意改变设计，结果可能与原方案不同，`--check` 会报告差异。详细比较逻辑见 [verify.js](./src/verify.js)。

The [smoke tests](./test/smoke.test.js) exercise floor filtering, views and OBJ output using T508 and Sample 19. Intentional design edits can change the reference results and cause `--check` to report a difference. See [verify.js](./src/verify.js) for the comparison logic.

第二条命令对照内置的 Grasshopper 31 基准，核验首层退让前后的数据和 10 项计数。通过后会显示 `PASS`。

The second command checks the results before and after the ground-floor recess and ten counts against the embedded Grasshopper 31 reference. Look for `PASS`.

| 默认全场 / Default site | 结果 / Result |
| --- | ---: |
| 街坊 / Blocks | 521 |
| 净地 / Net plots | 635 |
| 建筑翼 / Building wings | 1,264 |
| 自然层 / Floors summed across wings | 4,850 |
| 分层功能分区 / Floor regions by use | 6,214 |
| 总楼面面积 / Total floor area | 11,275,143.11 m² |
| 建筑高度 / Building height range | 7.3–32.3 m |

同一自然层可包含多个功能分区，因此分层实体数可以大于自然层数。如果某一楼层没有可导出的分区，先用 `--floor 0` 查看全部楼层。

A floor can contain several uses, so the number of floor regions can exceed the floor count. If a selected floor has no regions to export, use `--floor 0` to inspect all floors.

## 6 · 模型范围与署名 / Model scope and credits

轨道保护范围、道路走向、院型候选和出行路线来自既定方案。脚本在这些条件下计算地块与建筑。交通流量模拟、Rhino 视窗、外围模型及 Grasshopper Bake 均在脚本范围之外。

The model uses predefined rail protection areas, street alignments, courtyard options and travel routes to calculate plots and buildings. Traffic simulation, Rhino viewport settings, surrounding models and Grasshopper baking are outside its scope.

地图数据 / Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · ODbL  
几何库 / Geometry library · [Clipper 6.4.2](./vendor/clipper.js) · 原作者信息与许可随库保留 / Author credits and licence notices are included in the library.
