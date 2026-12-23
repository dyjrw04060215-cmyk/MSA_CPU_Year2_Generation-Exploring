// 选择建筑翼的开口与分区位置 / Locate frontage and subdivisions within each wing
"use strict";

const {
  _minus26, _both26, _area26, _len26, _sub26, _dot26, _step26, _minimum27,
} = require("../geometry");
const {
  iter, array, len, truth, andThen, starts, lookup, plus, times, equal, has, sum, range,
  pySorted, extreme,
} = require("./compat");
const { _frontages28, _quality_split28, split28 } = require("./split");
const { _snap29 } = require("./recess");

function _sides30(z) {
  const f = z.floors[0];
  const ground = z.entries.ground;

  function rank(k) {
    const kind = z.kinds[k];
    const m = lookup(z.flow, k, []);
    return (
      plus(
        plus(
          plus(
            plus(
              plus(
                times(equal(k, lookup(f, "side")), 100),
                times(
                  andThen(equal(k, ground), () => !has(["SHR", "RES"], f.use)),
                  42,
                ),
              ),
              times(equal(k, z.pub), 14),
            ),
            times(has(m, 0), 8),
          ),
          times(extreme([z.sides[k], 100], -1), 0.22),
        ),
        lookup({ primary: 13, secondary: 11, local: 6, walk: 4, shared: -65 }, kind, -16),
      ) -
      times(18, equal(k, z.entries.home)) -
      times(28, equal(k, z.entries.back)) -
      times(12, has(m, 2))
    );
  }
  const ok = Object.entries(z.sides).flatMap(([k, v]) =>
    v >= 4.5 && !equal(z.kinds[k], "shared") && !truth(starts(k, ["Rim", "Rail", "Track"])) ? [k] : [],
  );
  return pySorted(ok, { key: rank, reverse: true });
}

function _edgecut30(p, g, k, fraction) {
  let _, a, b, threshold, v;
  const faces = _frontages28(p, g, k);
  if (!truth(faces)) {
    return null;
  }
  const [width, o, t, n] = faces[0];
  const pts = g[0];
  const span = plus(
    times(
      extreme(
        array(pts).map((v) => _len26(_sub26(v, o))),
        1,
      ),
      3.0,
    ),
    20.0,
  );
  const choices = [t, [-t[0], -t[1]], n];
  for (v of iter([[-n[0], -n[1]]])) {
    if (len(faces) > 1) {
      choices.push(v);
    }
  }
  const ar = _area26(g);
  let best = null;
  for (const d of iter(choices)) {
    const j = [-d[1], d[0]];

    function at(x, y) {
      return _step26(_step26(o, d, x), j, y);
    }

    function blade(x) {
      return [[[at(-span, -span), at(x, -span), at(x, span), at(-span, span)]]];
    }
    const vv = array(pts).map((v) => _dot26(_sub26(v, o), d));
    let lo = extreme(vv, -1);
    let hi = extreme(vv, 1);
    for (const it of iter(range(12))) {
      threshold = times(plus(lo, hi), 0.5);
      a = _both26([g], blade(threshold));
      if (sum(array(a).map((aa) => _area26(aa))) < times(fraction, ar)) {
        lo = threshold;
      } else {
        hi = threshold;
      }
    }
    if (!equal(len(a), 1) || _area26(a[0]) < extreme([25.0, times(ar, 0.18)], -1)) {
      continue;
    }
    b = _minus26([g], blade(threshold));
    if (!equal(len(b), 1) || !truth(_minimum27(plus(a, b), 5.0))) {
      continue;
    }
    if (Math.abs(plus(_area26(a[0]), _area26(b[0])) - ar) > 0.003) {
      continue;
    }
    const front = sum(array(_frontages28(p, a[0], k)).map((v) => v[0]));
    if (front < extreme([7.0, times(width, 0.5)], -1)) {
      continue;
    }
    const gap = _quality_split28(plus(a, b), g);
    if (gap < 0.6) {
      continue;
    }
    const score = plus(times(3.0, extreme([6.0, gap], -1)), times(0.2, extreme([40.0, front], -1)));
    if (best === null || best[0] < score) {
      best = [score, a, b];
    }
  }
  if (!truth(best)) {
    return null;
  }
  [_, a, b] = best;
  _snap29(plus(a, b), g);
  return [a[0], b[0]];
}

function _bay30(p, z, g, fraction) {
  const ks = _sides30(z);
  for (const k of iter(ks.slice(0, 3))) {
    const pieces = _edgecut30(p, g, k, fraction);
    if (truth(pieces)) {
      return [k, pieces];
    }
    const [a, b] = split28(p, g, k, fraction);
    if (
      equal(len(a), 1) &&
      equal(len(b), 1) &&
      truth(_minimum27(plus(a, b), 5.0)) &&
      _quality_split28(plus(a, b), g) > 0.3
    ) {
      return [k, [a[0], b[0]]];
    }
  }
  return ["", null];
}

module.exports = { _sides30, _bay30 };
