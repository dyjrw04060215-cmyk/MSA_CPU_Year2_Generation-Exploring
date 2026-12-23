// 沿外墙计算首层退让 / Ground-floor recess geometry
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const { GROUND_RECESS_M } = require("../../config/design");
const {
  S26, pc26, _rings26, _read26, _minus26, _both26, _len26, _sub26, _segment26,
} = require("../geometry");
const {
  iter, array, len, truth, lookup, plus, times, equal, has, next, zip, enumerate, any,
  extreme, round,
} = require("./compat");

function _snap29(pieces, source) {
  let a, b, i, r, v;
  const original = Object.fromEntries(
    source.flatMap((r) =>
      array(r).map((v) => [[round(times(v[0], S26)), round(times(v[1], S26))], v]),
    ),
  );
  const segments = source.flatMap((r) =>
    zip(r, plus(r.slice(1), r.slice(0, 1))).map(([a, b]) => [a, b]),
  );
  for (const part of iter(pieces)) {
    for (r of iter(part)) {
      for ([i, v] of iter(enumerate(r))) {
        const key = [round(times(v[0], S26)), round(times(v[1], S26))];
        if (has(original, key)) {
          r[i] = original[key].slice(0);
          continue;
        }
        let closest = 2.2 / S26;
        for ([a, b] of iter(segments)) {
          const q = _segment26(v, a, b);
          const dist = _len26(_sub26(q, v));
          if (dist < closest) {
            r[i] = q;
            closest = dist;
          }
        }
      }
    }
  }
}

function recess29(p, poly, dist = GROUND_RECESS_M) {
  if (dist <= 0.0) {
    return [[poly], []];
  }
  const off = pc26.PyclipperOffset(5.0);
  off.AddPaths(_rings26([p.outer]), pc26.JT_MITER, pc26.ET_CLOSEDPOLYGON);
  const env = _read26(off.Execute2(-round(times(plus(Number(lookup(p, "d", DEFAULTS.Setback)), dist), S26))));
  if (!truth(env)) {
    return [[], [poly]];
  }
  for (const polygon of iter(env)) {
    for (const [i, r] of iter(enumerate(polygon))) {
      if (
        truth(
          any(zip(r, plus(r.slice(1), r.slice(0, 1))).map(([a, b]) => _len26(_sub26(a, b)) < 0.006)),
        )
      ) {
        let cleaned = pc26.CleanPolygon(
          array(r).map(([a, b]) => [round(times(a, S26)), round(times(b, S26))]),
          times(0.002, S26),
        );
        while (len(cleaned) > 3) {
          const pair = next(
            enumerate(cleaned).flatMap(([j, x]) =>
              _len26(_sub26(x, cleaned.at(j - 1))) < times(0.006, S26) ? [[j - 1, j]] : [],
            ),
            null,
          );
          if (pair === null) {
            break;
          }
          const variants = array(pair).map((j) =>
            enumerate(cleaned).flatMap(([h, x]) =>
              !equal(h, ((j % len(cleaned)) + len(cleaned)) % len(cleaned)) ? [x] : [],
            ),
          );
          cleaned = extreme(variants, -1, { key: (a) => pc26.Area(a) });
        }
        if (len(cleaned) >= 3) {
          polygon[i] = cleaned.map(([x, y]) => [x / S26, y / S26]);
        }
      }
    }
  }
  const keep = _both26([poly], env);
  if (!truth(keep)) {
    return [[], [poly]];
  }
  const opened = _minus26([poly], env);
  if (!truth(opened)) {
    return [[poly], []];
  }
  _snap29(plus(keep, opened), poly);
  return [keep, opened];
}

module.exports = { _snap29, recess29 };
