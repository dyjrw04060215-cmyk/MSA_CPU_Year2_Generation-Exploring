// 临街面、院距与进深 / Frontage, courtyard gaps and building depth
"use strict";

const { createHash } = require("node:crypto");
const { S26, pc26, _rings26, _area26, _segment26, _distance26 } = require("../geometry");
const {
  iter, array, len, truth, andThen, orElse, lookup, plus, times, equal, has, makeSet,
  grouped, Counter, next, zip, enumerate, sum, any, range, pySorted, extreme, round,
  math,
} = require("./compat");

// 形状不变时沿用原方案实测进深，变化时在 _radius28 中重新计算。
function signature(poly) {
  const data =
    "[" +
    poly
      .map(
        (r) =>
          "[" + r.map(([x, y]) => "(" + round(x * S26) + ", " + round(y * S26) + ")").join(", ") + "]",
      )
      .join(", ") +
    "]";
  return createHash("sha1").update(data).digest("hex");
}

function _order28(p) {
  const ordered = pySorted(p.pieces, { key: (g) => -_area26(g) });
  if (!truth(ordered)) {
    return [];
  }
  const primary = orElse(
    p.edges.filter((e) => equal(e.k, p.front)),
    () => p.edges,
  );
  const focus = extreme(ordered, -1, {
    key: (g) => [
      round(
        extreme(
          primary.map((e) => _distance26(g, e)),
          -1,
        ),
        2,
      ),
      -_area26(g),
    ],
  });
  return plus(
    [focus],
    ordered.filter((g) => g !== focus),
  );
}

function _inside28(g, x) {
  const a = [round(times(x[0], S26)), round(times(x[1], S26))];
  return andThen(
    equal(pc26.PointInPolygon(a, _rings26([g])[0]), 1),
    () => !truth(any(array(_rings26([g]).slice(1)).map((r) => pc26.PointInPolygon(a, r)))),
  );
}

function _quarter28(xs) {
  const ss = pySorted(xs);
  const i = (len(xs) - 1) / 4.0;
  const h = Math.trunc(i);
  return round(plus(ss[h], times(ss[plus(h, 1)] - ss[h], i - h)), 2);
}

function _radius28(poly) {
  const rings = _rings26([poly]);
  const box = pc26.PyclipperOffset(2.0, times(0.025, S26));
  box.AddPaths(rings, pc26.JT_ROUND, pc26.ET_CLOSEDPOLYGON);
  let low = 0.0;
  let hi = plus(Math.sqrt(_area26(poly) / math.pi), 0.05);
  while (hi - low > 0.035) {
    const d = plus(low, hi) / 2.0;
    if (truth(box.Execute(-round(times(d, S26))))) {
      low = d;
    } else {
      hi = d;
    }
  }
  return round(times(plus(low, hi), 0.5), 2);
}

function edges(g) {
  const pts = g[0];
  return array(zip(pts, plus(pts.slice(1), pts.slice(0, 1))));
}

function unit(a, b) {
  const m = math.dist(a, b);
  return [(b[0] - a[0]) / m, (b[1] - a[1]) / m];
}

function dot(a, b) {
  return plus(times(a[0], b[0]), times(a[1], b[1]));
}

function add(a, u, d) {
  return [plus(a[0], times(d, u[0])), plus(a[1], times(d, u[1]))];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}

function parallel(a, b, c, d, offset) {
  if (extreme([math.dist(a, b), math.dist(c, d)], -1) < 0.01) {
    return 0;
  }
  const u = unit(a, b);
  const n = [-u[1], u[0]];
  const z = unit(c, d);
  if (Math.abs(dot(u, z)) < 0.99998) {
    return 0;
  }
  if (
    extreme(
      [c, d].map((p) => Math.abs(Math.abs(dot(sub(p, a), n)) - offset)),
      1,
    ) > 0.039
  ) {
    return 0;
  }
  const [l, r] = pySorted([c, d].map((p) => dot(sub(p, a), u)));
  return extreme([0, extreme([math.dist(a, b), r], -1) - extreme([0, l], 1)], 1);
}
// 沿临院墙段取样，只保留确实跨过庭院并命中另一面墙的距离。
function court_test(f, p, others) {
  let c, d, dp, h, ll;
  const widths = [];
  for (const [a, b] of iter(edges(f))) {
    if (math.dist(a, b) < 6) {
      continue;
    }
    const contact = sum(p.green.flatMap((g) => edges(g).map(([c, d]) => parallel(a, b, c, d, 0))));
    if (contact < 5.99) {
      continue;
    }
    const u = unit(a, b);
    let n = [-u[1], u[0]];
    const count = extreme([2, round(math.dist(a, b) / 5)], 1);
    for (const j of iter(range(count))) {
      const orig = add(a, u, times(math.dist(a, b), plus(j, 0.5)) / count);
      if (truth(_inside28(f, add(orig, n, 0.05)))) {
        n = [-n[0], -n[1]];
      }
      const G = next(
        p.green.filter((g) => truth(_inside28(g, add(orig, n, 0.12)))),
        null,
      );
      if (G === null) {
        continue;
      }
      const hits = [];
      for ([c, d] of iter(others)) {
        if (math.dist(c, d) < 0.1) {
          continue;
        }
        const [s1, s2] = [c, d].map((v) => dot(sub(v, orig), u));
        if (times(s1, s2) > 0 || Math.abs(s1 - s2) < 0.001) {
          continue;
        }
        const k = -s1 / (s2 - s1);
        h = dot(sub(add(c, sub(d, c), k), orig), n);
        if (h > 0.1) {
          hits.push([h, Math.abs(dot(u, unit(c, d))), math.dist(c, d)]);
        }
      }
      if (!truth(hits)) {
        continue;
      }
      [h, dp, ll] = extreme(hits, -1);
      if (dp < 0.866 || ll < 6) {
        continue;
      }
      if (truth(_inside28(G, add(orig, n, h - 0.06)))) {
        widths.push(h);
      }
    }
  }
  return widths;
}

function front28(plots, routes, cache) {
  let a, b, c, d, i, k, p, rr, v, z;
  const by = grouped();
  for (p of iter(plots)) {
    by[p.small].push(p);
  }
  const blockIds = pySorted(by);

  for (const t of iter(blockIds)) {
    const r = by[t][0].criteria;
    const whole = [];
    for (p of iter(pySorted(by[t], { key: (a) => a.id }))) {
      const others = p.pieces.flatMap((f) => edges(f));
      p.wings = [];
      p.mark = [[], [], []];
      for (const [index, poly] of iter(enumerate(_order28(p), 1))) {
        const ar0 = _area26(poly);
        let limits = Counter();
        const kind = {};
        const roadw = {};
        const dist = range(3).map((i) => ({}));
        const rs = {};
        for (const e of iter(p.edges)) {
          k = e.k;
          [a, b] = [e.a, e.b];
          const contact = sum(edges(poly).map(([c, d]) => parallel(a, b, c, d, p.d)));
          if (contact < 0.3) {
            continue;
          }
          limits[k] += contact;
          kind[k] = e.t;
          roadw[k] = e.w;
          if (equal(e.t, "shared") || contact < 5) {
            continue;
          }
          for ([c, d] of iter(edges(poly))) {
            const mm = parallel(a, b, c, d, p.d);
            if (mm < 5) {
              continue;
            }
            const u = unit(a, b);
            v = pySorted([c, d].map((z) => dot(sub(z, a), u)));
            z = add(a, u, plus(extreme([0, v[0]], 1), extreme([math.dist(a, b), v[1]], -1)) / 2);
            for ([i, rr] of iter(enumerate(routes))) {
              for (const [key, line] of iter(Object.entries(rr))) {
                if (!has(r.hits[i], key)) {
                  continue;
                }
                if (
                  truth(
                    any(
                      zip(line, line.slice(1)).map(
                        ([A, B]) => math.dist(z, _segment26(z, A, B)) <= 45.02,
                      ),
                    ),
                  )
                ) {
                  if (!has(p.mark[i], [c, d])) {
                    p.mark[i].push([c, d]);
                  }
                  dist[i][key] = round(plus(lookup(dist[i], key, 0), mm), 1);
                  (rs[k] ??= makeSet()).add(i);
                }
              }
            }
          }
        }
        limits = Object.fromEntries(
          Object.entries(limits)
            .sort((a, b) => b[1] - a[1])
            .flatMap(([k, v]) => (v >= 0.5 ? [[k, round(v, 2)]] : [])),
        );
        const court = sum(
          edges(poly).flatMap(([a, b]) =>
            p.green.flatMap((y) => edges(y).map(([c, d]) => parallel(a, b, c, d, 0))),
          ),
        );
        const cut = sum(
          edges(poly).flatMap(([a, b]) =>
            p.paths.flatMap((y) => edges(y).map(([c, d]) => parallel(a, b, c, d, 0))),
          ),
        );
        const widths = court_test(poly, p, others);
        const sig = signature(poly);
        const stable = has(cache, sig);
        const depth = truth(stable) ? cache[sig] : _radius28(poly);
        if (!truth(limits)) {
          limits = { "no-edge": 0 };
          kind["no-edge"] = "walk";
          roadw["no-edge"] = 0;
        }
        const tr = {
          t,
          letter: String.fromCharCode(plus(65, len(whole))),
          id: p.id,
          piece: index,
          case: p.case,
          layout: p.layout,
          front: p.front,
          access: p.access,
          area: round(ar0, 2),
          sides: limits,
          kinds: kind,
          widths: roadw,
          phases: dist,
          flow: Object.fromEntries(Object.entries(rs).map(([k, v]) => [k, pySorted(v)])),
          court: round(court, 2),
          cut: round(cut, 2),
          depth: round(depth, 2),
          gap: len(widths) >= 2 ? _quarter28(widths) : null,
          samples: len(widths),
          zone: p.zone,
          stable,
        };
        whole.push(tr);
        p.wings.push(tr);
      }
    }
    if (truth(any(whole.map((z) => z.letter > "Z")))) {
      throw new Error(t);
    }
  }
  return plots;
}

module.exports = { front28, _order28 };
