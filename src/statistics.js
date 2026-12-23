// 各项指标和面积校核 / Summary metrics and floor-area checks
"use strict";

const { USE_GROUP } = require("../config/design");
const { _area26 } = require("./geometry");

// 保留回贴到真实墙线后的坐标精度，避免再次转到 Clipper 的整数网格。
function measuredArea(polygon) {
  return polygon.reduce((area, ring, ringIndex) => {
    const [ox, oy] = ring[0];
    const twiceArea = ring.reduce((sum, [x, y], i) => {
      const [u, v] = ring[(i + 1) % ring.length];
      return sum + (x - ox) * (v - oy) - (y - oy) * (u - ox);
    }, 0);
    return area + ((ringIndex === 0 ? 1 : -1) * Math.abs(twiceArea)) / 2;
  }, 0);
}

// 楼面按实际用途统计，混合比例按六大类计算。保持地块、翼和楼层的累加顺序。
function useStatistics(plots) {
  const byUse = {},
    dominant = {},
    byBlock = {},
    byWing = {};
  for (const plot of plots) {
    dominant[plot.small] = plot.dominant;
    for (const part of plot.parts) {
      if (!(part.z1 > part.z0 && part.n0 === part.n1 && _area26(part.poly) > 0)) {
        throw Error(plot.id + " 的楼层标高或面积无效");
      }
      const area = measuredArea(part.poly);
      byUse[part.use] = (byUse[part.use] || 0) + area;
      const group = USE_GROUP[part.use];
      const block = (byBlock[plot.small] ??= {});
      block[group] = (block[group] || 0) + area;
      const wing = (byWing[plot.small + "-" + part.wing] ??= {});
      wing[group] = (wing[group] || 0) + area;
    }
  }

  const total = (areas) => Object.values(areas).reduce((a, b) => a + b, 0);
  const percent = (value) => Math.round(value * 10000) / 100;
  const minLead = Math.min(
    ...Object.entries(byBlock).map(([id, areas]) => (areas[dominant[id]] || 0) / total(areas)),
  );
  const minOther = Math.min(
    ...Object.values(byWing).map((areas) => 1 - Math.max(...Object.values(areas)) / total(areas)),
  );
  if (!(minLead > 0.5 && minOther >= 0.1 - 1e-9)) {
    throw Error("未通过街坊主导过半或逐翼混合≥10%的检查");
  }
  return {
    areaByUseM2: Object.fromEntries(Object.entries(byUse).map(([use, area]) => [use, +area.toFixed(2)])),
    minBlockLeadPercent: percent(minLead),
    minWingOtherPercent: percent(minOther),
  };
}

function axisCounts(axes) {
  return Object.fromEntries(Object.entries(axes).map(([key, lines]) => [key, lines.length]));
}

/** 全部楼层的方案统计。Step、Floor、UseMap 和 Phase 不改变此结果。 */
function statistics(plan, plots) {
  const wings = plots.flatMap((p) => p.wings);
  const parts = plots.flatMap((p) => p.parts);
  const usage = useStatistics(plots);
  const gross = (area, part) => area + measuredArea(part.poly);
  const released = plots.flatMap((p) => p.arcade).reduce((area, poly) => area + measuredArea(poly), 0);
  return {
    axisSegmentsWholeSite: axisCounts(plan.axes),
    blocks: Object.keys(plan.blocks).length,
    blockOutlines: Object.values(plan.blocks).flat().length,
    shared: plan.shared.length,
    plots: plots.length,
    plotVertices: plots.reduce((n, p) => n + p.outer[0].length, 0),
    courts: plots.flatMap((p) => p.green).length,
    lanes: plots.flatMap((p) => p.paths).length,
    wings: wings.length,
    naturalFloors: wings.reduce((n, w) => n + w.floors.length, 0),
    floorParts: parts.length,
    areaM2: +parts.reduce(gross, 0).toFixed(2),
    groundAreaM2: +parts
      .filter((s) => s.n0 === 1)
      .reduce(gross, 0)
      .toFixed(2),
    releasedM2: +released.toFixed(2),
    ...usage,
    minHeightM: Math.min(...wings.map((w) => w.height)),
    maxHeightM: Math.max(...wings.map((w) => w.height)),
  };
}

module.exports = { statistics, axisCounts };
