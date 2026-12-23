// 复核街坊主导用途与混合比例 / Check dominant use and mix for each block
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const { GROUND_RECESS_M, PRIMARY_USE, USE_GROUP } = require("../../config/design");
const { _area26, _minimum27 } = require("../geometry");
const {
  iter, array, len, truth, andThen, orElse, starts, lookup, plus, times, equal, has,
  makeSet, grouped, Counter, zip, enumerate, sum, any, range, pySorted, extreme, round,
} = require("./compat");
const { _order28 } = require("./measure");
const { _frontages28, split28 } = require("./split");
const { make, codearea } = require("./stacks");
const { entrances28 } = require("./entrances");
const { assign28 } = require("./allocate");
const { recess29 } = require("./recess");

function levels29(plots, budget, ratio = DEFAULTS.Ratio) {
  let p, z;
  assign28(plots, budget, ratio);
  const group = grouped();
  for (p of iter(plots)) {
    group[p.small].push(p);
  }
  for (const [t, pp] of iter(Object.entries(group))) {
    if (
      equal(
        len(
          makeSet(
            pp.flatMap((p) =>
              p.wings.flatMap((z) =>
                Object.entries(codearea(z.floors)).flatMap(([k, n]) => (n > 0.001 ? [k] : [])),
              ),
            ),
          ),
        ),
        1,
      )
    ) {
      add_second29(pp);
      for (p of iter(pp)) {
        for (z of iter(p.wings)) {
          update29(z);
        }
      }
    }
    solids28(pp);
    retain29(pp);
  }
  return plots;
}

function solids28(plots) {
  for (const p of iter(plots)) {
    const out = [];
    p.parts = out;
    for (const [z, g] of iter(zip(p.wings, _order28(p)))) {
      let h = 0.0;
      for (const [i, f] of iter(enumerate(z.floors, 1))) {
        const code = f.use;
        let pieces = [[code, g]];
        if (truth(f.log) || has(f, "part")) {
          const side = truth(f.log) ? z.entries.back : f.side;
          const [a, b] = split28(
            p,
            g,
            side,
            orElse(f.log, () => f.part),
          );
          if (truth(a) && truth(b)) {
            pieces = truth(f.log)
              ? plus(
                  array(a).map((x) => ["LOG", x]),
                  array(b).map((x) => [code, x]),
                )
              : plus(
                  array(a).map((x) => [code, x]),
                  array(b).map((x) => ["RES", x]),
                );
          } else {
            z.entries.review.push("分割不足，单独计入主要用途");
            if (!truth(f.log)) {
              pieces = [["RES", g]];
            }
          }
        }
        const top = round(plus(h, f.h), 3);
        for (const [use, poly] of iter(pieces)) {
          out.push({
            poly,
            use,
            n0: i,
            n1: i,
            z0: h,
            z1: top,
            piece: z.piece,
            wing: z.letter,
            height: z.height,
            count: len(z.floors),
          });
        }
        h = top;
      }
    }
  }
  return plots;
}

function mix_scores29(p, z, k) {
  const r = p.criteria;
  const near = r.nearUse;
  const l = z.sides[k];
  const kind = z.kinds[k];
  const day = has(lookup(z.flow, k, []), 0);
  const event = any(array(lookup(z.flow, k, [])).map((i) => i > 0));
  const hub = r.sd <= 420;
  const retail = orElse(has(["primary", "secondary"], kind), () => starts(k, ["Plaza", "Forecourt"]));
  const local = equal(kind, "local");
  const quiet = andThen(!truth(day), () => !truth(event));
  const scores = {
    RET:
      plus(
        plus(
          plus(plus(plus(times(16, day), times(11, retail)), times(6, hub)), times(4, r.service)),
          extreme([8, l / 13], -1),
        ),
        extreme([8, near.R / 55], -1),
      ) -
      times(11, event) -
      times(5, !truth(retail)),
    WRK: plus(
      plus(plus(plus(times(9, retail), times(8, hub)), times(4, day)), extreme([14, near.O / 28], -1)),
      times(3, r.resnear < 10),
    ),
    COM: plus(
      plus(plus(times(6, local), times(5, quiet)), extreme([8, r.resnear / 2], -1)),
      extreme([14, near.C / 26], -1),
    ),
    EDU:
      plus(
        plus(plus(times(6, local), times(5, quiet)), extreme([8, r.resnear / 2], -1)),
        extreme([16, near.E / 30], -1),
      ) -
      times(16, event) -
      times(4, r.resnear < 10) -
      times(5, retail),
    CIV:
      plus(
        plus(
          plus(
            plus(times(6, equal(kind, "walk")), times(6, z.court >= 45)),
            times(6, equal(z.layout, "侧院")),
          ),
          extreme([8, near.V / 60], -1),
        ),
        times(5, r.resnear > 16),
      ) - times(3, retail),
  };
  if (!truth(r.service)) {
    scores.RET -= 18;
  }
  if (r.nearUse.E < 300) {
    scores.EDU -= 10;
  }
  if (r.nearUse.C < 210) {
    scores.COM -= 10;
  }
  if (z.sides[k] < 25 || z.depth < 8) {
    scores.CIV -= 12;
  }
  if (!equal(p.dominant, "H")) {
    if (equal(p.dominant, "V")) {
      scores.COM += 8;
    }
    if (equal(p.dominant, "R")) {
      scores.WRK += 12;
    }
    if (equal(p.dominant, "E")) {
      scores.COM += 14;
    }
  }
  return Object.fromEntries(
    Object.entries(scores).flatMap(([u, s]) => (!equal(USE_GROUP[u], p.dominant) ? [[u, s]] : [])),
  );
}

function add_second29(group) {
  let _, code, k, l, p, poly, z;
  const candidates = [];
  for (p of iter(group)) {
    for ([z, poly] of iter(zip(p.wings, _order28(p)))) {
      for ([k, l] of iter(Object.entries(z.sides))) {
        if (truth(starts(k, "Rim")) || equal(k, "no-edge") || equal(z.kinds[k], "shared") || l < 7) {
          continue;
        }
        const score = mix_scores29(p, z, k);
        code = extreme(score, 1, { key: (k) => score[k] });
        let weight = plus(
          plus(score[code], times(extreme([l, 105], -1), 0.135)),
          extreme([8, z.area / 620.0], -1),
        );
        const home = orElse(z.entries.home, () => z.quiet);
        if (equal(k, home)) {
          weight -= 40;
        }
        if (equal(z.floors[0].use, "SHR")) {
          weight -= 46;
        }
        if (has(lookup(z.flow, k, []), 2)) {
          weight -= 30;
        }
        if (truth(z.floors[0].log)) {
          weight -= 35;
        }
        if (z.depth < 6) {
          weight -= 15;
        }
        candidates.push([weight, p, z, k, code, poly]);
      }
    }
  }
  const u = group[0].dominant;
  for ([_, p, z, k, code, poly] of iter(pySorted(candidates, { key: (a) => -a[0] }))) {
    const f = z.floors[0];
    if (equal(u, "H") && equal(f.use, "RES")) {
      const area = z.area;
      l = z.sides[k];
      const frac = extreme(
        [0.37, times(times(l, 0.78), extreme([17.0, times(z.depth, 1.55)], -1)) / area],
        -1,
      );
      for (const m of iter([1.0, 0.86, 0.72, 0.57])) {
        const part = round(times(frac, m), 5);
        if (times(part, area) < 75) {
          continue;
        }
        const [aa, bb] = split28(p, poly, k, part);
        if (!equal(len(aa), 1) || !equal(len(bb), 1)) {
          continue;
        }
        const [qq, arc] = recess29(p, aa[0]);
        if (!equal(len(qq), 1) || !truth(arc) || _area26(qq[0]) < 55) {
          continue;
        }
        if (!truth(_minimum27(plus(qq, bb), 25))) {
          continue;
        }
        if (!truth(_frontages28(Object.assign({}, p, { d: plus(p.d, GROUND_RECESS_M) }), qq[0], k))) {
          continue;
        }
        if (truth(z.entries.home) && !truth(_frontages28(p, bb[0], z.entries.home))) {
          continue;
        }
        const newFloor = make(USE_GROUP[code])[0];
        Object.assign(newFloor, { part, side: k });
        const trial = plus([newFloor], z.floors.slice(1));
        if (
          truth(z.softH) &&
          sum(array(trial).map((x) => x.h)) > plus(z.softH, 0.01) &&
          len(trial) > 2
        ) {
          continue;
        }
        z.floors = trial;
        z.addition = [k, code];
        return null;
      }
    }
  }
  const arr = group.flatMap((p) => p.wings.map((z) => [p, z]));
  [p, z] = extreme(arr, 1, { key: (item) => [item[1].area, item[1].court] });
  const other = has(["H", "R", "E", "C"], u) ? "O" : "C";
  const fs = z.floors;
  if (len(fs) > 2 || len(arr) > 1) {
    fs[fs.length + -1] = make(plus(u, other)).at(-1);
  } else {
    fs[0] = make(other)[0];
  }
  z.addition = ["独立楼层", PRIMARY_USE[other]];
}

function update29(z) {
  z.height = round(sum(z.floors.map((a) => a.h)), 3);
  z.entries = entrances28(z);
  const f = z.floors[0];
  if (has(f, "side")) {
    z.entries.ground = f.side;
  }
  if (truth(lookup(z, "addition")) && equal(z.addition[0], "独立楼层")) {
    z.entries.review.push("独立到达与楼梯复核");
  }
}

function actual29(group) {
  let value;
  const q = Counter();
  for (const p of iter(group)) {
    for (const s of iter(p.parts)) {
      if (equal(s.n0, 1) && !equal(s.use, "RES")) {
        value = sum(array(recess29(p, s.poly)[0]).map((a) => _area26(a)));
      } else {
        value = _area26(s.poly);
      }
      if (value > 0.05) {
        q[USE_GROUP[s.use]] += value;
      }
    }
  }
  return q;
}

function retain29(group) {
  let _, a, i, p, z;
  const u = group[0].dominant;
  for (const counter of iter(range(9))) {
    const q = actual29(group);
    if (len(q) < 2) {
      add_second29(group);
      for (p of iter(group)) {
        for (z of iter(p.wings)) {
          update29(z);
        }
      }
      solids28(group);
      continue;
    }
    if (q[u] > plus(times(sum(Object.values(q)), 0.5), 0.01)) {
      return null;
    }
    const candidates = [];
    for (p of iter(group)) {
      for (z of iter(p.wings)) {
        const fs = z.floors;
        for ([i, a] of iter(enumerate(fs.slice(1), 1))) {
          if (equal(USE_GROUP[a.use], u)) {
            continue;
          }
          const left = sum(Object.values(q)) - q[u] - z.area;
          if (left < 0.2) {
            continue;
          }
          let cost = plus(
            plus(z.area, equal(USE_GROUP[fs.at(i - 1).use], u) ? 0 : 12000),
            equal(i, 1) ? 0 : times(i, 120),
          );
          if (equal(u, "H") && !truth(z.quiet)) {
            cost += 25000;
          }
          if (equal(u, "R") && i > 2) {
            cost += 12000;
          }
          candidates.push([cost, z, i]);
        }
      }
    }
    if (!truth(candidates)) {
      const opts = group.flatMap((p) =>
        p.wings.filter((z) => truth(any(z.floors.map((f) => !equal(USE_GROUP[f.use], u))))),
      );
      z = extreme(opts, 1, { key: (a) => a.area });
      z.floors.push(make(plus(u, u)).at(-1));
      z.alternative = true;
    } else {
      [_, z, i] = extreme(candidates, -1, { key: (item) => item[0] });
      z.floors[i] = make(plus(u, u)).at(-1);
    }
    z.rebalanced = true;
    update29(z);
    solids28(group);
  }
  throw new Error(plus("Review mixed use for ", group[0].small));
}

module.exports = { update29, levels29 };
