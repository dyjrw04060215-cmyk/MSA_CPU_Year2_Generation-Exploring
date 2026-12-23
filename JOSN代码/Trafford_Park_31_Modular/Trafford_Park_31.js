#!/usr/bin/env node
// Trafford Park 31 · 从轨道预留到建筑生成 / From rail corridors to buildings
"use strict";

const { DEFAULTS, parameters } = require("./config/parameters");
const { STEPS } = require("./config/steps");
const { readDesign } = require("./src/read-design");
const { makePlan } = require("./src/plan");
const { solveBlocks } = require("./src/blocks");
const { solveFloors } = require("./src/floors");
const { statistics } = require("./src/statistics");
const { showStep } = require("./src/views");
const { toOBJ } = require("./src/obj");
const { verifyDefault } = require("./src/verify");

// 配置见 config/，场地输入见 data/，各步算法见 src/。
// See config/ for settings, data/ for site inputs and src/ for generation logic.
// Map data © OpenStreetMap contributors, ODbL · https://www.openstreetmap.org/copyright

/**
 * 对所选范围求解一次。用 city.show(step) 切换视图，重用同一组结果。
 * Solve the selected area once. Reuse city.show(step) to inspect different stages.
 * @param {import("./config/parameters").Options} [options] 取值见 config/parameters.js。
 * @param {object} [design] 默认读取 data/，可传入 readDesign() 的结果。
 * @returns {{settings: object, summary: object, plan: object, before: object[], plots: object[], show: Function}}
 */
function generate(options = {}, design = readDesign()) {
  const settings = parameters(options);
  const plan = makePlan(design, settings);
  const cutPlots = solveBlocks(plan.plots, settings);
  const { before, plots } = solveFloors(cutPlots, design, settings);
  const summary = statistics(plan, plots);
  const show = (step = settings.Step) => showStep(step, settings, design, plan, plots);
  return { settings, summary, plan, before, plots, show };
}

module.exports = {
  generate,
  DEFAULTS,
  STEPS,
  toOBJ,
  verifyDefault,
  readDesign,
  makePlan,
  solveBlocks,
  solveFloors,
};

if (require.main === module) {
  try {
    require("./src/cli").runCLI(process.argv.slice(2), generate);
  } catch (error) {
    console.error("错误  " + error.message);
    process.exitCode = 1;
  }
}
