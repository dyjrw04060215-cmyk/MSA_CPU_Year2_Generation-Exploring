// Step 13–15 · 楼层求解流程 / Floor generation pipeline
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const { program28 } = require("./program");
const { front28 } = require("./measure");
const { levels30 } = require("./wing-mix");
const { finish29 } = require("./finish");

/**
 * 按街坊组合功能与楼层。保留 GH 函数名，便于与原规则对照。
 * Modifies cutPlots in place. The before snapshot precedes the final ground-floor recess.
 * p = 净地 / plot, z = 建筑翼 / wing, t = 街坊编号 / block ID.
 */
function solveFloors(cutPlots, design, settings) {
  // 先在全场网络上判定用途，再按所选净地分层。每次调用使用独立的网络副本。
  // Classify against the full network, then assign floors to the selected plots.
  program28(cutPlots, structuredClone(design.network));
  front28(cutPlots, design.flows, design.depth);
  levels30(cutPlots, design.budget, settings.Ratio ?? DEFAULTS.Ratio);

  // 保留退让前的深拷贝，供 city.before 与 city.plots 对照。
  const before = structuredClone(cutPlots);
  finish29(cutPlots);
  return { before, plots: cutPlots };
}

module.exports = { solveFloors };
