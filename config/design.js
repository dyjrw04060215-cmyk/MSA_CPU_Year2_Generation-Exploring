// 几何阈值、层高和功能配比 / Geometry thresholds, floor heights and use mix
"use strict";

// 场地长度以米计，面积以平方米计。 / Lengths in metres, areas in square metres.
const MIN_WING_M2 = 90; // 推荐院型开巷后每片建筑底面下限 / Minimum remaining footprint
const COURT_GAP_M = 18; // 达到此院距时用 Ratio 试算限高 / Gap threshold for the height check
const GROUND_RECESS_M = 3; // 首层额外退让，独立于 Setback / Additional ground-floor recess

// 六类主导用途及八类实际用途的归组。SHR 归入住宅，LOG 归入商业。
const PRIMARY_USE = Object.freeze({ H: "RES", O: "WRK", R: "RET", V: "CIV", E: "EDU", C: "COM" });
const USE_GROUP = Object.freeze({
  ...Object.fromEntries(Object.entries(PRIMARY_USE).map(([group, use]) => [use, group])),
  SHR: "H",
  LOG: "R",
});

// 楼层序列代码。S 为住户共享，L 为后勤。 / Stack codes. S denotes shared space and L servicing.
const STACK_USE = { ...PRIMARY_USE, S: "SHR", L: "LOG" };

// 各用途标准层高（m）。 / Typical ground and upper floor heights (m).
const GROUND_HEIGHT = { H: 3.4, S: 3.7, R: 4.8, O: 4.2, C: 4.4, V: 5.5, E: 4.5, L: 4.8 };
const UPPER_HEIGHT = { H: 3.2, S: 3.7, R: 4.8, O: 3.9, C: 3.9, V: 5.5, E: 3.9, L: 4.8 };

// 向量顺序须匹配 data/budget.json。住宅、办公、商业、文体、教育、社区。
// Keep this order in sync with the budget. Housing, offices, retail, culture, education, community.
const USE_GROUPS = Object.freeze(["H", "O", "R", "V", "E", "C"]);

// 按主导用途划分的街坊目标，单位为百分比。 / Target shares by dominant use (%).
const BLOCK_TARGETS = {
  H: [86, 4, 2, 2, 2, 4],
  O: [14, 67, 10, 4, 2, 3],
  R: [10, 18, 58, 9, 0, 5],
  V: [4, 15, 12, 62, 3, 4],
  E: [21, 4, 1, 7, 62, 5],
  C: [20, 8, 6, 10, 4, 52],
};

// 全场目标以比例计，总和为 1。 / Whole-site shares add up to 1.
const SITE_TARGETS = [0.5, 0.23, 0.1, 0.07, 0.04, 0.06];

module.exports = {
  MIN_WING_M2, COURT_GAP_M, GROUND_RECESS_M, PRIMARY_USE, USE_GROUP, USE_GROUPS,
  STACK_USE, GROUND_HEIGHT, UPPER_HEIGHT, BLOCK_TARGETS, SITE_TARGETS,
};
