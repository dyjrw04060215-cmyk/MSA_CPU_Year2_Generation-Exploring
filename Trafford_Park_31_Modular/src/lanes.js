// Step 11 · 搜索巷道入口 / Lane entrance selection
"use strict";

const { DEFAULTS } = require("../config/parameters");
const { MIN_WING_M2 } = require("../config/design");
const {
  _minus26, _both26, _area26, _len26, _sub26, _dot26, _step26, _unit26, _ctr26,
  _segment26, _ray26, _minimum27,
} = require("./geometry");

// Step 11. 从院内出发，比较垂足、临街边的中心及三分点、原设计入口等方向。
function _rays26(p, origin27 = null) {
  const g = p.green[0][0],
    r = p.outer[0],
    o = origin27 ?? _ctr26(g),
    found = [];
  for (const { a, b, k, t } of p.edges) {
    const axis = _sub26(b, a),
      ll = _len26(axis);
    if (ll < 13) continue;
    const tangent = _unit26(axis),
      near = _segment26(o, a, b);
    const k0 = Math.max(0.1, Math.min(0.9, _dot26(_sub26(near, a), tangent) / ll));
    const options = [
      [k0, 0],
      [0.5, 2],
      [0.33, 4],
      [0.67, 4],
    ];
    for (const port of p.ports) {
      const proj = _segment26(port, a, b);
      if (_len26(_sub26(proj, port)) < 5) options.push([_dot26(_sub26(proj, a), tangent) / ll, -7]);
    }
    for (const [f, penalty] of options) {
      const target = _step26(a, axis, f),
        u = _unit26(_sub26(target, o)),
        n = [-u[1], u[0]];
      if (Math.abs(_dot26(u, tangent)) > 0.8) continue;
      const B = _ray26(o, u, r),
        A = _ray26(o, u, g);
      if (Math.abs(B - _len26(_sub26(target, o))) > 1 || B - A < 10) continue;
      const side = [-3.01, 3.01].map((j) => _step26(o, n, j));
      const ai = side.map((q) => _ray26(q, u, g)),
        bi = side.map((q) => _ray26(q, u, r));
      if (
        Math.max(...ai) > A + 6 ||
        Math.min(...ai) < A - 6 ||
        Math.min(...bi) < B - 6 ||
        Math.max(...bi) > B + 6 ||
        Math.min(...bi) - Math.max(...ai) < 7.5
      )
        continue;
      const margin = Math.min(f, 1 - f) * ll;
      if (margin < 6) continue;
      const score =
        penalty +
        Math.abs(_dot26(u, tangent)) * 14 +
        Math.max(0, 16 - margin) * 1.5 +
        (B - A) * 0.075 +
        Math.abs(ai[1] - ai[0]) * 0.7;
      found.push({ k, t, score, u, A, B });
    }
  }
  return found;
}

function _mouths26(p) {
  if (p.case === "F2") return p.area < 8500 ? 1 : 2;
  if (p.case === "B1") return 1;
  if (p.case === "D1") return 2;
  if (p.case === "E1") return p.area > 10500 ? 3 : 2;
  if (p.zone === "M") return p.area >= 10000 ? 4 : 3;
  if (p.kind === "wedge" || p.area < 5100) return 2;
  return p.area >= 8500 || p.reason === "northern edge" ? 3 : 2;
}

function _aim26(p, opts, n) {
  const chosen = [];
  for (let i = 0; i < n; ++i) {
    let best = null,
      minScore = Infinity;
    for (const z of opts) {
      if (chosen.some((v) => z.k === v.k)) continue;
      if (
        chosen.some(
          (v) =>
            _dot26(z.u, v.u) > 0.65 ||
            _len26(_sub26(_step26([0, 0], z.u, z.A), _step26([0, 0], v.u, v.A))) < 8.3,
        )
      )
        continue;
      let val = z.score;
      if (i < p.targets.length && z.k === p.targets[i]) val -= 90;
      if (p.case === "F2" && z.t === "shared") val -= 120;
      if (p.case === "D1" && z.k === p.access) val += 20;
      if (chosen.length) {
        const dot = Math.max(...chosen.map((v) => _dot26(z.u, v.u)));
        val += ["C1", "A1"].includes(p.case) && p.zone !== "M" ? Math.abs(dot) * 7 : dot * 7;
        if (["primary", "secondary"].includes(z.t) && ["F2", "B1"].includes(p.case)) val += 20;
        if (z.k === p.front && p.case === "C1") val += 8;
        if (z.k === p.front && p.zone === "M") val -= 9;
      }
      if (val < minScore) {
        minScore = val;
        best = z;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}

function _strip26(o, u, v, length, w) {
  return [
    [
      [0, 1],
      [length, 1],
      [length, -1],
      [0, -1],
    ].map(([t, i]) => _step26(_step26(o, u, t), v, i * w * 0.5)),
  ];
}

function knife26(p, w, count = DEFAULTS.Count) {
  w = Number(w);
  if (p.scheme === 0) return _slice27(p, w, Math.trunc(count));
  const n = Math.trunc(count) || _mouths26(p);
  const o = _ctr26(p.green[0][0]),
    options = _rays26(p);
  for (const z of options) {
    const u = z.u,
      normal = [-u[1], u[0]];
    for (const xy of p.green[0][0]) {
      const rel = _sub26(xy, o);
      if (_dot26(rel, u) > 0 && Math.abs(Math.abs(_dot26(rel, normal)) - w / 2) < 0.005) z.score += 40;
    }
  }
  const axes = [],
    paths = [],
    links = [],
    knives = [];
  for (const z of _aim26(p, options, n)) {
    const u = z.u,
      v = [-u[1], u[0]];
    const stop = p.court ? _ray26(o, u, p.court[0][0]) : z.A;
    const A = _step26(o, u, stop),
      B = _step26(o, u, z.B);
    const strip = _strip26(o, u, v, z.B + 6.2, w);
    const road = _both26(p.blank, [strip]);
    if (!road.length) continue;
    paths.push(road.reduce((a, b) => (_area26(a) >= _area26(b) ? a : b)));
    axes.push([B, A]);
    links.push(z.k);
    knives.push(strip);
  }
  return { ...p, w, axes, paths, links, requested: n, knives };
}

function _slice27(p, w, ct) {
  // 推荐方案的自动开口数随院型变化。实际开口必须满足通行与剩余建筑面积要求。
  const c = p.case,
    layout = p.layout;
  let n = Math.max(1, _mouths26(p) - (layout === "中庭" ? 0 : 1));
  if (ct > 0) n = Math.trunc(ct);
  else {
    if (c === "F2") n = 1;
    if (c === "E1") n = ["中庭", "双角"].includes(layout) ? 2 : 1;
    if (layout === "双角") n = Math.max(n, 2);
  }
  const axes = [],
    knives = [],
    links = [],
    paths = [],
    used = [],
    cutEdges = [],
    opts = [];
  for (let idx = 0; idx < p.green.length; ++idx) {
    const g = p.green[idx],
      o = p.origins[idx];
    for (const a of _rays26({ ...p, green: [g] }, o)) {
      const { k, u } = a,
        v = [-u[1], u[0]];
      let score = a.score;
      if (p.targets.includes(k)) score -= 60;
      if (p.doors.includes(k)) score += 32;
      if (c === "D1" && k === p.access) continue;
      if (c === "F2" && a.t === "shared") score -= 70;
      if (["F2", "B1"].includes(c) && ["primary", "secondary"].includes(a.t))
        score += c === "F2" ? 50 : 32;
      if (p.zone === "M" && k === p.front) score -= 20;
      if (c === "C1" && p.zone !== "M" && k === p.front) score += 12;
      const A = _step26(o, u, a.A),
        B = _step26(o, u, a.B);
      if (p.green.length > 1) {
        const other = p.green[1 - idx][0];
        if ([-w * 0.5, 0, w * 0.5].some((j) => _ray26(_step26(o, v, j), u, other) < a.B)) continue;
      }
      opts.push({ score, idx, z: a, A, B });
    }
  }
  const merit = ({ score, idx, z }) => {
    if (cutEdges.includes(idx)) score += 110;
    if (used.length) {
      const dp = Math.max(...used.map((u) => _dot26(z.u, u)));
      score += c === "E1" || p.zone === "M" ? dp * 12 : 6 * Math.abs(dp);
    }
    return score;
  };
  for (let j = 0; j < n; ++j) {
    let accepted = false;
    for (const { idx, z, A, B } of [...opts].sort((a, b) => merit(a) - merit(b))) {
      if (links.includes(z.k)) continue;
      const u = z.u,
        v = [-u[1], u[0]],
        o = p.origins[idx];
      if (axes.some((xx) => _len26(_sub26(A, xx[1])) < 10 || _len26(_sub26(B, xx[0])) < 14)) continue;
      const strip = _strip26(o, u, v, z.B + 6.1, w);
      const roads = _both26(p.blank, [strip]);
      if (roads.length !== 1 || !_minimum27(roads, w * 6)) continue;
      if (paths.length && _both26(paths, [strip]).length) continue;
      const cut = _both26(p.inset, [strip]);
      if (cut.length !== 1 || !_minimum27(cut, w * 3.5)) continue;
      // 若有建筑底面未达到面积下限，则换下一个开口方向。
      const candidate = _minus26(p.inset, [...knives, strip]);
      if (!_minimum27(candidate, MIN_WING_M2)) continue;
      axes.push([B, A]);
      knives.push(strip);
      links.push(z.k);
      paths.push(...roads);
      cutEdges.push(idx);
      used.push(u);
      accepted = true;
      break;
    }
    if (!accepted) break;
  }
  return { ...p, w, axes, knives, links, paths, cutEdges, requested: n };
}

module.exports = { knife26 };
