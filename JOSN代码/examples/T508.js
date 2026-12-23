// 单街坊试算 / Explore one block
// 在项目根目录运行 / Run from the project folder with node examples/T508.js
"use strict";

const TP = require("../Trafford_Park_31.js");

// 在此修改一次试算的设置。项目默认值保留在 config/parameters.js。
// Edit these values for this run. Project defaults stay in config/parameters.js.
/** @type {import("../config/parameters").Options} */
const settings = {
  Scope: 1,   // 单街坊 / Single block
  Small: 508, // 街坊编号 / Block number
  Size: 2,    // 庭院尺度 1–3 / Courtyard size
  Setback: 3, // 外墙退距 1–6 m / Perimeter setback
  Width: 4,   // 巷宽 3–6 m / Lane width
  Floor: 1,   // 0 全部，1 首层 / 0 all floors, 1 ground floor
};

const city = TP.generate(settings);
const lanes = city.show(11).regions;
const buildings = city.show(15).regions;

console.log("完整方案 / Full design", city.summary);
console.log("巷道连接 / Lane connections");
console.table(lanes.map((plot) => ({
  block: plot.block,
  plot: plot.id,
  streets: plot.links.join(", "),
})));

console.log("所选楼层 / Selected floor regions");
console.table(buildings.flatMap((plot) =>
  plot.parts.map((part) => ({
    plot: plot.id,
    wing: part.wing,
    floor: part.n0,
    use: part.use,
    bottomM: part.z0,
    topM: part.z1,
  })),
));
