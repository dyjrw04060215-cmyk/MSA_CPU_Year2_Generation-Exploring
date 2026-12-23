// Step 08–12 · 从庭院到建筑翼 / Courtyards to building wings
"use strict";

const { DEFAULTS } = require("../config/parameters");
const {
  S26, pc26, _round26, _rings26, _read26, _minus26, _both26, _area26, _len26, _sub26,
  _segment26,
} = require("./geometry");
const { knife26 } = require("./lanes");

/**
 * 每块净地依次选择院型、扣除庭院、退线、寻找入口并切分建筑翼。
 * @param {object[]} plots
 * @param {import("../config/parameters").Options} [options]
 */
function solveBlocks(plots, options = {}) {
  const {
    Scheme = DEFAULTS.Scheme,
    Size = DEFAULTS.Size,
    Court = DEFAULTS.Court,
    Setback = DEFAULTS.Setback,
    Width = DEFAULTS.Width,
    Count = DEFAULTS.Count,
  } = options;
  return plots.map((p) => {
    const courtyard = garden27(p, Scheme, Size);
    const blank = blank26(courtyard, Court);
    const inset = setback26(blank, Setback);
    const openings = knife26(inset, Width, Count);
    return cut26(openings);
  });
}

// Step 08. 原型与院型候选来自原设计。Size 选择小、推荐、大三档，再与实算地块相交。
function garden27(p, scheme = DEFAULTS.Scheme, size = DEFAULTS.Size) {
  const { options: choices, ...q } = p;
  q.scheme = Math.trunc(scheme);
  q.size = Math.trunc(size);
  if (q.scheme) return { ...q, layout: "原26", doors: p.targets, policy: "原26" };
  const z = choices[q.size - 1];
  const gardens = z.mask.map((g) => _both26([p.outer], [g])[0]);
  if (gardens.some((g) => !g)) throw new Error(p.id + " 的庭院与计算净地不相交");
  return {
    ...q,
    negative: z.mask,
    green: gardens,
    doors: z.doors,
    layout: z.layout,
    policy: z.policy,
    origins: z.origins,
  };
}

// Step 09. 先留出庭院。仅原 26 方案允许向外扩展院前带，保留足够的建筑进深。
function blank26(p, court = DEFAULTS.Court) {
  if (p.scheme === 0) return { ...p, blank: _minus26([p.outer], p.negative) };
  if (Math.trunc(court) > 0) {
    const g = p.green[0][0],
      r = p.outer[0];
    const needed = 6 + { A1: 12, B1: 12, C1: 14, D1: 18, E1: 12, F2: 8 }[p.case];
    const clearance = (inner) => {
      let minDist = Infinity;
      for (const [u, v] of [
        [inner, r],
        [r, inner],
      ]) {
        for (const x of u)
          v.forEach((a, i) => {
            const b = v[(i + 1) % v.length];
            minDist = Math.min(minDist, _len26(_sub26(x, _segment26(x, a, b))));
          });
      }
      return minDist;
    };
    const start = Math.min(Math.trunc(court), Math.floor(clearance(g) - needed + 1e-6));
    if (start > 0) {
      const offset = pc26.PyclipperOffset(2);
      offset.AddPaths(_rings26(p.green), pc26.JT_MITER, pc26.ET_CLOSEDPOLYGON);
      for (let s = start; s > 0; --s) {
        const q = _read26(offset.Execute2(s * S26));
        if (q.length !== 1 || clearance(q[0][0]) < needed - 0.00001) continue;
        if (_minus26(q, [p.outer]).length) continue;
        return { ...p, court: q, apron: s, blank: _minus26([p.outer], q) };
      }
    }
  }
  return { ...p, blank: _minus26([p.outer], p.green) };
}

// Step 10. 只将地块外边向内退。庭院的位置和形状不动。
function setback26(p, d) {
  const offset = pc26.PyclipperOffset(5);
  offset.AddPaths(_rings26([p.outer]), pc26.JT_MITER, pc26.ET_CLOSEDPOLYGON);
  let env = _read26(offset.Execute2(-_round26(Number(d) * S26)));
  const cleanup = (ring) => {
    const pts = pc26.CleanPolygon(ring, 0.002 * S26);
    const bevel = pts.some(
      (q, i) => _len26(_sub26(q, pts[(i + pts.length - 1) % pts.length])) < 0.006 * S26,
    );
    return p.scheme === 0 && bevel ? pc26.CleanPolygon(pts, 0.006 * S26) : pts;
  };
  env = env.map((g) => _rings26([g]).map((r) => cleanup(r).map(([x, y]) => [x / S26, y / S26])));
  env = env.filter((g) => _area26(g) >= 10);
  return { ...p, d: Number(d), envelope: env, inset: _both26(p.blank, env) };
}

// Step 12. 每片连通的剩余底面生成一个建筑翼，巷道只扣除与退线底面实际重叠的部分。
function cut26(p) {
  return { ...p, cut: _both26(p.inset, p.knives), pieces: _minus26(p.inset, p.knives) };
}

module.exports = { solveBlocks };
