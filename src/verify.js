// 对照原 GH 31 方案 / Check against the original GH 31 reference
"use strict";

const { createHash } = require("node:crypto");
const { DEFAULTS } = require("../config/parameters");

// 对象的键按名称排列，保持原有数组顺序。
function referenceHash(data) {
  const json = JSON.stringify(data, (_, value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  return createHash("sha256").update(json).digest("hex");
}

// 对照同一 Rhino 8.37 中 GH 31 的实际结果。仅记录两组摘要，不读取最终几何。
// 排序对象字段名，数组保持原序，比较坐标、用途、标高、分区和辅助数据。
function verifyDefault(city) {
  for (const k of ["Scope", "Scheme", "Size", "Court", "Setback", "Width", "Count", "Ratio"]) {
    if (city.settings[k] !== DEFAULTS[k]) throw Error("--check 适用于全场默认设计参数，请单独运行");
  }
  const ref = {
    before: "34d60fd02a76a77fb528cdd1a0be39f456193c1ef9e97e30b78b21c8043d20a2",
    plots: "98b955cfd70db27c099b485b0d0d4008223706ea981b685448c65c7daa910d0e",
  };
  for (const key of Object.keys(ref)) {
    if (referenceHash(city[key]) !== ref[key]) throw Error("与 GH 31 基准存在差异，检查 " + key);
  }
  const { summary: s } = city;
  const expected = {
    blocks: 521,
    blockOutlines: 523,
    shared: 114,
    plots: 635,
    plotVertices: 4171,
    courts: 649,
    lanes: 953,
    wings: 1264,
    naturalFloors: 4850,
    floorParts: 6214,
  };
  for (const [k, v] of Object.entries(expected)) if (s[k] !== v) throw Error("计数不符 " + k);
  return true;
}

module.exports = { verifyDefault };
