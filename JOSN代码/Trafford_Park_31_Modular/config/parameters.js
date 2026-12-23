// 求解参数与范围 / Parameters and ranges
"use strict";

// JS 接口和命令行共用下表。更改 value 即可调整默认方案。
// Edit value to change a default. min and max are inclusive integer bounds.

const PARAMETERS = {
  Scope: { value: 0, min: 0, max: 2 }, // 0 全场，1 单街坊，2 样段
  Small: { value: 345, min: 1, max: 714 }, // 街坊编号
  Sample: { value: 1, min: 1, max: 24 }, // 样段编号
  Scheme: { value: 0, min: 0, max: 1 }, // 0 推荐院型，1 原 26 方案
  Size: { value: 2, min: 1, max: 3 }, // 推荐院型的小、中、大三档
  Court: { value: 0, min: 0, max: 12 }, // 原方案的院前带上限，m
  Setback: { value: 3, min: 1, max: 6 }, // 外边界基础退线，m
  Width: { value: 4, min: 3, max: 6 }, // 巷宽，m
  Count: { value: 0, min: 0, max: 4 }, // 目标开口数，0 自动
  Ratio: { value: 125, min: 100, max: 160 }, // 院距与楼高之比，%
  Step: { value: 15, min: -2, max: 15 }, // 阶段视图
  Floor: { value: 0, min: 0, max: 8 }, // Step 15 楼层，0 全部
  UseMap: { value: 0, min: 0, max: 1 }, // 0 实际用途，1 街坊主导用途
  Phase: { value: 0, min: 0, max: 3 }, // 0 关闭，1 日常，2 赛前，3 散场
};

/** @typedef {Partial<Record<keyof typeof PARAMETERS, number>>} Options */

// 默认值和运行时输入使用相同的检查，便于定位配置中的笔误。
// Check edited defaults as well as run-time overrides.
function validate(given) {
  for (const [key, value] of Object.entries(given)) {
    if (!Object.hasOwn(PARAMETERS, key)) throw Error("未识别参数 " + key);
    const { min, max } = PARAMETERS[key];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw RangeError(key + " 必须是 " + min + "–" + max + " 内的整数");
    }
  }
}

const DEFAULTS = Object.freeze(
  Object.fromEntries(Object.entries(PARAMETERS).map(([key, { value }]) => [key, value])),
);
validate(DEFAULTS);

/** @param {Options} given */
function parameters(given) {
  validate(given);
  return { ...DEFAULTS, ...given };
}

module.exports = { PARAMETERS, DEFAULTS, parameters };
