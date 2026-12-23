// 命令行参数、摘要与文件输出 / Command-line options, summary and file output
"use strict";

const { DEFAULTS, parameters } = require("../config/parameters");
const { STEPS } = require("../config/steps");
const { axisCounts } = require("./statistics");
const { toOBJ } = require("./obj");
const { verifyDefault } = require("./verify");

const fs = require("node:fs");

function runCLI(argv, generate) {
  const { options, paths, flags } = parseCLI(argv);
  if (flags.has("--help")) return printHelp();
  if (flags.has("--rules")) return printRules(options);

  const settings = parameters(options);
  validateOutputs(settings, paths);
  const city = generate(settings);
  if (flags.has("--check") && verifyDefault(city))
    console.log("PASS  退让前与退让后两组全场数据均与 GH 31 相符");
  const view = city.show();
  printSummary(city, view);
  saveOutputs(paths, view);
}

function parseCLI(argv) {
  const options = {},
    paths = {};
  const names = Object.fromEntries(Object.keys(DEFAULTS).map((k) => ["--" + k.toLowerCase(), k]));
  const flags = new Set();
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].toLowerCase();
    if (["--help", "--check", "--rules"].includes(key)) {
      flags.add(key);
      continue;
    }
    if (i + 1 === argv.length) throw Error("缺少参数值 " + key);
    const value = argv[++i];
    if (["--out", "--obj"].includes(key)) {
      if (value.startsWith("--")) throw Error("缺少输出文件名 " + key);
      paths[key] = value;
    } else if (key === "--block") {
      if (!/^T?\d+$/i.test(value)) throw Error("--block 例如 T508");
      options.Scope = 1;
      options.Small = Number(value.replace(/^T/i, ""));
    } else if (Object.hasOwn(names, key)) {
      if (key === "--sample" && options.Scope === undefined) options.Scope = 2;
      if (!/^-?\d+$/.test(value)) throw Error(key + " 必须为整数");
      options[names[key]] = Number(value);
    } else throw Error("未知选项 " + key + "，可用 --help 查看");
  }
  return { options, paths, flags };
}

function printHelp() {
  console.log(
    [
      "Trafford Park 31   |   Node.js 生成器",
      "--rules      查看每步条件、判断和默认结果，不做几何求解",
      "--check      按默认参数复算，核验首层退让前后的全场数据",
      "--block T508 单个街坊  /  --sample 19 样段  /  省略时全场",
      "--step 0–15  选择输出阶段，默认 15，-2 和 -1 仅供历史对照",
      "--size 1–3   庭院尺度  /  --setback 1–6 退线  /  --width 3–6 巷宽",
      "--count 0–4  开口尝试数，0 自动  /  --ratio 100–160 院距楼高百分比",
      "--scheme 1 --court 0–12   旧院面方案与院前带",
      "--floor 0–8  Step 15 单层筛选，0 全部  /  --usemap 0–1 着色  /  --phase 0–3 临边",
      "--out 结果.json   保存选中阶段。--obj 建筑.obj  导出 Step 15 的建筑实体，单位米。",
      "输出文件必须为新文件。OBJ 留有功能编号，无 Rhino 显示材质、地形或底图。",
    ].join("\n"),
  );
}

function printRules(options) {
  const selected = options.Step === undefined ? STEPS : [STEPS[options.Step]];
  for (const row of selected) {
    if (!row) throw Error("规则范围是 Step 0–15");
    console.log("Step " + row.step + "   " + row.name + "    " + row.component);
    for (const sub of row.substeps || [row]) {
      console.log(
        "  " +
          sub.name +
          "   " +
          sub.inputs.join(" / ") +
          "  →  " +
          sub.rules.join("") +
          "  →  " +
          sub.defaultResult.join(" / "),
      );
    }
  }
}

function validateOutputs(settings, paths) {
  if (paths["--obj"] && settings.Step !== 15) throw Error("--obj 仅在 Step 15 下使用");
  for (const [kind, path] of Object.entries(paths)) {
    if (!path.toLowerCase().endsWith(kind === "--obj" ? ".obj" : ".json"))
      throw Error("请核对文件扩展名 " + path);
    if (fs.existsSync(path)) throw Error("目标已存在，请另选文件名 " + path);
  }
}

function printSummary(city, view) {
  const { settings, summary } = city;
  const scope =
    settings.Scope === 1
      ? city.plots[0].small
      : settings.Scope === 2
        ? "样段 " + settings.Sample
        : "全场";
  console.log(`Step ${view.step}  ${view.title}   |   ${scope}`);
  console.log(
    `所选范围完整方案   ${summary.blocks} 个街坊   ${summary.plots} 块净地   ` +
      `${summary.wings} 个建筑翼   ${summary.floorParts} 件分层实体`,
  );
  console.log(
    `楼面合计 ${summary.areaM2} ㎡   |   建筑高度 ${summary.minHeightM} 至 ${summary.maxHeightM} m`,
  );
  if (view.axes) console.log("本步已显示轴线", axisCounts(view.axes));
  if (view.regions && view.step >= 13) {
    const partCount = view.regions.reduce((n, p) => n + p.parts.length, 0);
    console.log("本步显示分区 " + partCount);
  }
}

// 先生成完整模型，确认可导出，再用 wx 写入新文件，避免覆盖已有成果。
function saveOutputs(paths, view) {
  let model = null;
  if (paths["--obj"]) {
    if (!view.regions.some((p) => p.parts.length)) throw Error("所选范围没有这一层，无法导出 OBJ");
    model = toOBJ(view.regions);
  }
  if (paths["--out"]) fs.writeFileSync(paths["--out"], JSON.stringify(view), { flag: "wx" });
  if (model !== null) fs.writeFileSync(paths["--obj"], model, { flag: "wx" });
  for (const file of Object.values(paths)) console.log("已写入 " + file);
}

module.exports = { runCLI };
