// 沿街功能分区 / Street-facing subdivision
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const {
  _minus26, _both26, _area26, _len26, _sub26, _dot26, _step26, _unit26, _segment26,
  _minimum27,
} = require("../geometry");
const {
  iter, array, len, truth, lookup, plus, times, equal, has, zip, enumerate, sum, any,
  range, pySorted, extreme,
} = require("./compat");

function _frontages28(p, poly, side) {
  let a, b, c;
  const d = Number(lookup(p, "d", DEFAULTS.Setback));
  const ring = poly[0];
  const result = [];
  const direction =
    sum(
      zip(ring, plus(ring.slice(1), ring.slice(0, 1))).map(
        ([a, b]) => times(a[0], b[1]) - times(b[0], a[1]),
      ),
    ) > 0
      ? 1
      : -1;
  for (const e of iter(p.edges)) {
    if (!equal(e.k, side)) {
      continue;
    }
    a = e.a;
    const v = _sub26(e.b, a);
    const length = _len26(v);
    if (length < 0.05) {
      continue;
    }
    const t = _unit26(v);
    const u = [-t[1], t[0]];
    for ([b, c] of iter(zip(ring, plus(ring.slice(1), ring.slice(0, 1))))) {
      const axis = _unit26(_sub26(c, b));
      if (Math.abs(_dot26(axis, t)) < 0.99998) {
        continue;
      }
      if (
        extreme(
          [b, c].map((q) => Math.abs(Math.abs(_dot26(_sub26(q, a), u)) - d)),
          1,
        ) > 0.04
      ) {
        continue;
      }
      const [low, high] = pySorted([b, c].map((q) => _dot26(_sub26(q, a), t)));
      const lo = extreme([0.0, low], 1);
      const hi = extreme([length, high], -1);
      if (hi - lo < 0.5) {
        continue;
      }
      const normal = [times(-direction, axis[1]), times(direction, axis[0])];
      const origin = _step26(b, axis, _dot26(axis, t) > 0 ? lo - low : high - hi);
      result.push([hi - lo, origin, axis, normal]);
    }
  }
  return pySorted(result, { key: (row) => -row[0] });
}

function _snap_split28(parts, source) {
  let a, b, i, ring, v;
  const old = new Set(source.flatMap((ring) => array(ring).map((v) => array(v))));
  const edges = source.flatMap((ring) =>
    zip(ring, plus(ring.slice(1), ring.slice(0, 1))).map(([a, b]) => [a, b]),
  );
  for (const g of iter(parts)) {
    for (ring of iter(g)) {
      for ([i, v] of iter(enumerate(ring))) {
        if (has(old, array(v))) {
          continue;
        }
        for ([a, b] of iter(edges)) {
          const nearest = _segment26(v, a, b);
          if (_len26(_sub26(nearest, v)) < 1.2e-5) {
            ring[i] = nearest;
            break;
          }
        }
      }
    }
  }
}

function _quality_split28(parts, source) {
  let isNewEdge, a, b, r;
  const old = new Set(source.flatMap((ring) => array(ring).map((v) => array(v))));
  const edges = source.flatMap((ring) =>
    zip(ring, plus(ring.slice(1), ring.slice(0, 1))).map(([a, b]) => [a, b]),
  );
  let gap = 6.0;
  for (const g of iter(parts)) {
    const modified = [];
    for (r of iter(g)) {
      for ([a, b] of iter(zip(r, plus(r.slice(1), r.slice(0, 1))))) {
        const q = _step26(a, _sub26(b, a), 0.5);
        isNewEdge = !truth(
          any(array(edges).map(([c, d]) => _len26(_sub26(q, _segment26(q, c, d))) < 1.2e-5)),
        );
        modified.push([a, b, isNewEdge]);
      }
    }
    for (r of iter(g)) {
      for (const x of iter(r)) {
        const existing = has(old, array(x));
        for ([a, b, isNewEdge] of iter(modified)) {
          if (equal(x, a) || equal(x, b) || (truth(existing) && !truth(isNewEdge))) {
            continue;
          }
          gap = extreme([gap, _len26(_sub26(x, _segment26(x, a, b)))], -1);
        }
      }
    }
  }
  return gap;
}

function split28(p, poly, side, fraction) {
  let a, b, hi, lo, multiple, penalty, w;
  const fallback = [[], [poly]];
  if (!(0.0 < fraction && fraction < 1.0) || !truth(side)) {
    return fallback;
  }
  const area = _area26(poly);
  const need = times(area, fraction);
  if (extreme([need, area - need], -1) < 1.0) {
    return fallback;
  }
  const faces = _frontages28(p, poly, side);
  if (!truth(faces)) {
    return fallback;
  }
  const span = plus(
    times(
      extreme(
        array(poly[0]).map((v) => _len26(_sub26(v, poly[0][0]))),
        1,
      ),
      2.0,
    ),
    10.0,
  );
  let best = null;
  for (const [width, origin, t, n] of iter(faces)) {
    function pt(x, y) {
      return _step26(_step26(origin, t, x), n, y);
    }

    function mask(lo, hi, y) {
      return [[[pt(lo, -0.08), pt(hi, -0.08), pt(hi, y), pt(lo, y)]]];
    }

    function test(lo, hi, y, penalty) {
      if (y <= 0.0 || hi - lo < 0.02) {
        return null;
      }
      const m = mask(lo, hi, y);
      const a = _both26([poly], m);
      if (!equal(len(a), 1)) {
        return null;
      }
      const cut = _area26(a[0]);
      if (Math.abs(cut - need) > 0.003) {
        return null;
      }
      const b = _minus26([poly], m);
      if (!equal(len(b), 1)) {
        return null;
      }
      if (Math.abs(plus(cut, _area26(b[0])) - area) > 0.003) {
        return null;
      }
      if (!truth(_minimum27(plus(a, b), 0.7))) {
        return null;
      }
      let frontage = 0.0;
      for (const [v, w] of iter(zip(a[0][0], plus(a[0][0].slice(1), a[0][0].slice(0, 1))))) {
        if (
          extreme(
            [v, w].map((q) => Math.abs(_dot26(_sub26(q, origin), n))),
            1,
          ) > 8e-5
        ) {
          continue;
        }
        const [x1, x2] = pySorted([v, w].map((q) => _dot26(_sub26(q, origin), t)));
        frontage += extreme([0.0, extreme([x2, width], -1) - extreme([0.0, x1], 1)], 1);
      }
      if (frontage < extreme([times(width, 0.3), 3.0], -1)) {
        return null;
      }
      const gap = _quality_split28(plus(a, b), poly);
      if (gap < 0.025) {
        return null;
      }
      const value = plus(
        plus(
          plus(penalty, times(extreme([0.0, 3.5 - gap], 1), 3.5)),
          extreme([0.0, 6.0 - frontage], 1),
        ),
        times(extreme([0.0, 7.0 - y], 1), 0.6),
      );
      if (best === null || value < best[0]) {
        best = [value, a, b];
      }
    }
    const ideal = Math.abs(fraction - 0.15) < 1e-5 ? Math.sqrt(times(need, 1.8)) : need / 13.0;
    for ([multiple, penalty] of iter([
      [ideal / width, 0.0],
      [0.7, 0.2],
      [0.82, 0.55],
      [0.89, 0.9],
    ])) {
      w = extreme([times(width, 0.89), extreme([0.01, times(multiple, width)], 1)], -1);
      test(times(width - w, 0.5), times(plus(width, w), 0.5), need / w, penalty);
      if (truth(best) && best[0] < 0.01) {
        break;
      }
    }
    if (truth(best) && best[0] < 0.01) {
      break;
    }

    function solve(lo, hi, penalty) {
      let mid;
      let lower = 0.0;
      let upper = span;
      for (const j of iter(range(25))) {
        mid = times(plus(lower, upper), 0.5);
        const size = sum(array(_both26([poly], mask(lo, hi, mid))).map((g) => _area26(g)));
        if (Math.abs(size - need) < 0.00045) {
          break;
        }
        if (size < need) {
          lower = mid;
        } else {
          upper = mid;
        }
      }
      test(lo, hi, mid, penalty);
    }
    solve(-span, span, 0.42);
    if (truth(best) && best[0] < 1.0) {
      break;
    }
    for ([lo, hi] of iter([
      [-span, plus(width, 0.5)],
      [-0.5, span],
    ])) {
      solve(lo, hi, 0.6);
    }
    if (truth(best) && best[0] < 1.0) {
      break;
    }
    if (width > 15.0) {
      for (const reserve of iter([
        5.0,
        8.0,
        11.0,
        times(width, 0.65),
        times(width, 0.75),
        times(width, 0.82),
      ])) {
        solve(-0.5, width - reserve, 0.7);
        solve(reserve, plus(width, 0.5), 0.7);
      }
      if (truth(best) && best[0] < 1.0) {
        break;
      }
    }
    for (const r of iter([0.63, 0.83, 0.45, 0.315, 0.26])) {
      if (r < 0.4 && truth(best)) {
        break;
      }
      solve(-span, times(width, r), 1.0);
      solve(times(width, 1.0 - r), span, 1.0);
      if (truth(best) && best[0] < 1.1) {
        break;
      }
    }
  }
  if (!truth(best)) {
    return fallback;
  }
  [a, b] = best.slice(1);
  _snap_split28(plus(a, b), poly);
  return [a, b];
}

module.exports = { _frontages28, _quality_split28, split28 };
