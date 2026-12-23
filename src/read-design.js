// 读取场地数据 / Load site inputs
"use strict";

const fs = require("node:fs");
const path = require("node:path");

// 文件名对应模型输入键。每次读取返回独立对象，不与上一次运行共享可变数据。
// A fresh object per run keeps edits and previous solves isolated.
const INPUTS = [
  "frame31",
  "protection31",
  "roads31",
  "controls31",
  "briefs31",
  "history31",
  "rail29",
  "network",
  "flows",
  "depth",
  "budget",
  "palette",
];

function readDesign() {
  const design = {};
  for (const key of INPUTS) {
    const file = path.join(__dirname, "..", "data", key + ".json");
    try {
      design[key] = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    } catch (error) {
      throw new Error("读取场地文件失败 / Cannot read " + file + " — " + error.message, { cause: error });
    }
  }
  return design;
}

module.exports = { readDesign };
