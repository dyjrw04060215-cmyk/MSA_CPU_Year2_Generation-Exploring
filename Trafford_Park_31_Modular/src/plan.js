// Step 00–07 · 场地、路网和净地 / Site, streets and net plots
"use strict";

const ClipperLib = require("../vendor/clipper");
const { createHash } = require("node:crypto");
const { DEFAULTS } = require("../config/parameters");

/**
 * Step 0–7  场地 → 预留轨道 → 分级路网 → 街坊 T → 净地 L。
 * 坐标和路宽以米为单位。每个多边形的第一圈为外环，其余各圈为空洞。
 * 范围选择影响 T、共享带 H 与 L。轨道与路网使用同一整场坐标。
 * @param {object} design
 * @param {import("../config/parameters").Options} [options]
 */
function makePlan(design, options = {}) {
  const C = ClipperLib;
  const { ctDifference: DIFF, ctIntersection: BOTH } = C.ClipType;
  const { ptSubject: SUBJECT, ptClip: MASK } = C.PolyType;
  const NONZERO = C.PolyFillType.pftNonZero;
  const scale = 10000000;
  // 与 GH 里 Python 的 round 相同，恰好位于两个整数之间时取偶数。
  const nearest = (n) => (Math.abs(n % 1) === 0.5 ? Math.round(n / 2) * 2 : Math.round(n));
  const point = ([x, y]) => ({ X: nearest(x * scale), Y: nearest(y * scale) });
  const metres = (path) => path.map((p) => [p.X / scale, p.Y / scale]);
  const { frame31: site, protection31: rail, controls31: ctl } = design;
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };

  // 将微小边和共线控制点的恢复留给净地定界，布尔计算中按外环和孔洞分别定向。
  function rings(polys) {
    const result = [];
    for (const poly of polys)
      poly.forEach((ring, i) => {
        const path = ring.map(point);
        if (path.length < 3 || Math.abs(C.Clipper.Area(path)) < 1) return;
        if (C.Clipper.Orientation(path) !== (i === 0)) path.reverse();
        result.push(path);
      });
    return result;
  }

  function area(poly) {
    return poly.reduce((sum, r, i) => {
      const [x, y] = r[0];
      let cross = 0;
      for (let j = 1; j < r.length - 1; j++) {
        const a = r[j],
          b = r[j + 1];
        cross += (a[0] - x) * (b[1] - y) - (b[0] - x) * (a[1] - y);
      }
      return sum + ((i === 0 ? 1 : -1) * Math.abs(cross)) / 2;
    }, 0);
  }

  function box(ring) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const [x, y] of ring) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    return [x0, y0, x1, y1];
  }

  function overlay(paths, masks, kind, closed = true) {
    const clip = new C.Clipper(),
      tree = new C.PolyTree();
    clip.AddPaths(paths, SUBJECT, closed);
    if (masks.length) clip.AddPaths(masks, MASK, true);
    check(clip.Execute(kind, tree, NONZERO, NONZERO), "场地平面布尔运算失败");
    if (!closed) return C.Clipper.OpenPathsFromPolyTree(tree).map(metres);
    const out = [];

    function visit(node) {
      if (node.Contour().length && !node.IsHole()) {
        const holes = node
          .Childs()
          .filter((c) => c.IsHole())
          .map((c) => metres(c.Contour()));
        out.push([metres(node.Contour()), ...holes]);
      }
      node.Childs().forEach(visit);
    }
    visit(tree);
    return out;
  }
  const subtract = (a, b) => overlay(rings(a), rings(b), DIFF);

  // 00  Site30。全部、单个街坊、样段三种范围。编号已退出时取最邻近的有效编号。
  const { Scope = DEFAULTS.Scope, Small = DEFAULTS.Small, Sample = DEFAULTS.Sample } = options;
  const lots = Object.entries(ctl.register);
  const names = Object.values(site.boxes).map((row) => row[0]);
  let need = new Set(names);
  if (Scope === 1) {
    const delta = (t) => Math.abs(Number(t.slice(1)) - Small);
    need = new Set([names.reduce((a, b) => (delta(b) < delta(a) ? b : a))]);
  } else if (Scope === 2) {
    const sample = site.samples[Sample - 1];
    check(sample, "无此样段 " + Sample);
    need = new Set(names.filter((t) => sample.ids.includes(t)));
  } else check(Scope === 0, "范围 Scope 请选择 0、1 或 2");
  check(need.size > 0, "所选范围没有有效街坊");

  // 01  Reserve31。先留电车、铁路、站台及轨旁步行和绿化带，再扣除水体及保留建筑。
  const reserve = rail.reserve;
  const protect = rail.avoid.TramEdge.concat(rail.avoid.FreightEdge);
  const land = subtract([[site.boundary]], [...protect, ...site.water, ...site.keep]);
  check(land.length, "扣除预留范围后无可用土地");
  const railMasks = rings(protect);

  // 02–05  Roads31。保留既定的道路走向，对各级轴线逐条剔除沿轨控制范围。
  // 宽度用于分级和识别；下方按已定稿的道路用地边线围合街坊。
  const axes = {},
    active = new Set();
  for (const key of ["primary", "secondary", "local", "walk", "shared"]) {
    const lines = (axes[key] = []);
    for (const [name, width, xy] of design.roads31[key]) {
      for (const r of overlay([xy.map(point)], railMasks, DIFF, false)) {
        let length = 0;
        for (let i = 1; i < r.length; ++i) {
          length += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
        }
        if (length > 0.001) {
          lines.push([name, width, r]);
          active.add(name);
        }
      }
    }
  }

  // 06  Blocks31。剔除道路和其他非建设用地。同一街坊内多个面可在一点相接。
  function splitTouches(poly) {
    if (poly.length > 1) return [poly];
    const r = poly[0],
      seen = new Map();
    for (let j = 0; j < r.length; j++) {
      const key = r[j].join(",");
      if (seen.has(key)) {
        const i = seen.get(key);
        return [r.slice(i, j), r.slice(0, i).concat(r.slice(j))]
          .filter((a) => a.length > 2)
          .flatMap((a) => splitTouches([a]));
      }
      seen.set(key, j);
    }
    return [poly];
  }

  function located(poly, items) {
    const [a, b, c, d] = box(poly[0]),
      paths = poly.map((r) => r.map(point));
    return items.filter(([, info]) => {
      const [x, y] = info.center;
      if (!(a < x && x < c && b < y && y < d)) return false;
      const pt = point(info.center);
      return paths.every((r, i) => (C.Clipper.PointInPolygon(pt, r) !== 0) === (i === 0));
    });
  }
  const cells = subtract(land, [...ctl.limits, ...ctl.excluded]).flatMap(splitTouches);
  const blocks = {};
  for (const g of cells) {
    if (area(g) <= 1) continue;
    const ids = new Set(located(g, lots).map(([, info]) => info.t));
    check(ids.size === 1, "街坊编号匹配异常 " + [...ids].join(","));
    const [t] = ids;
    if (need.has(t)) (blocks[t] ??= []).push(g);
  }
  for (const t of need) check(blocks[t], "未闭合的街坊 " + t);

  // 07  Route30。剔除共享带，保留实算边界上 0.2 mm 内的原始控制点及共线接头。
  function restore(poly, info) {
    let r = poly[0];
    if (C.Clipper.Orientation(r.map(point)) !== info.ccw) r = r.slice().reverse();
    const tol = 0.0002,
      [a, b, c, d] = box(r),
      marks = [];
    for (const xy of ctl.marks) {
      const [x, y] = xy;
      if (x < a - tol || y < b - tol || x > c + tol || y > d + tol) continue;
      let dist = Infinity,
        position = 0;
      for (let j = 0; j < r.length; j++) {
        const [u, v] = r[j],
          next = r[(j + 1) % r.length];
        const dx = next[0] - u,
          dy = next[1] - v;
        const f = Math.min(
          1,
          Math.max(0, ((x - u) * dx + (y - v) * dy) / Math.max(1e-30, dx * dx + dy * dy)),
        );
        const e = Math.hypot(x - u - f * dx, y - v - f * dy);
        if (e < dist) {
          dist = e;
          position = j + f;
        }
      }
      if (dist <= tol) marks.push([position, xy]);
    }
    const p = marks.sort((a, b) => a[0] - b[0]).map((m) => m[1]);
    const start = p.findIndex(([x, y]) => x === info.start[0] && y === info.start[1]);
    check(start >= 0, "边界缺少首个控制点 " + info.t);
    const result = [p.slice(start).concat(p.slice(0, start))];
    const digest = createHash("sha256").update(JSON.stringify(result)).digest("hex");
    check(digest === info.digest, "边界控制点与基准不符 " + info.t);
    return result;
  }
  const selected = lots.filter(([, info]) => need.has(info.t));
  const shared = ctl.shared.filter((h) => need.has(h.t)).map((h) => h.poly);
  const net = subtract(Object.values(blocks).flat(), shared),
    solved = new Map();
  for (const g of net) {
    if (area(g) <= 1) continue;
    const keys = located(g, selected);
    check(keys.length === 1, "净地编号匹配异常");
    const [[id, info]] = keys;
    check(!solved.has(id), "重复净地 " + id);
    const parcel = restore(g, info);
    check(Math.abs(area(g) - area(parcel)) <= 0.001, "净地面积异常 " + id);
    check(!overlay(rings([parcel]), railMasks, BOTH).length, "净地越过轨旁控制线 " + id);
    solved.set(id, parcel);
  }
  for (const [id] of selected) check(solved.has(id), "未形成净地 " + id);
  const plots = design.briefs31
    .filter((p) => solved.has(p.id))
    .map((p) => {
      for (const e of p.edges) {
        if (/^[HCLP]-/.test(e.k)) check(active.has(e.k), "缺少临街道路 " + e.k);
      }
      return { ...p, outer: solved.get(p.id) };
    });
  check(plots.length === solved.size, "院落候选与净地数量不符");
  return { land, protect, reserve, axes, blocks, shared, plots };
}

module.exports = { makePlan };
