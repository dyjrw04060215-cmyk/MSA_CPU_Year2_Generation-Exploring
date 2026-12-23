// 逐翼混合、楼层分区与标高 / Mix uses and assign floor elevations per wing
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const { COURT_GAP_M, PRIMARY_USE, USE_GROUP } = require("../../config/design");
const { _area26 } = require("../geometry");
const {
  iter, array, len, truth, andThen, orElse, lookup, take, plus, times, equal, has,
  grouped, Counter, zip, enumerate, sum, all, any, reversed, range, pySorted, extreme,
  round,
} = require("./compat");
const { _order28 } = require("./measure");
const { make, BLOCK_PRESETS } = require("./stacks");
const { recess29 } = require("./recess");
const { update29, levels29 } = require("./block-mix");
const { _sides30, _bay30 } = require("./wing-split");

// 把每个街坊的主导楼面恢复至过半，并记录真实分层轮廓。
function levels30(plots, budget, ratio = DEFAULTS.Ratio) {
  let _, ab, delta, f, fs, g, i, j, k, kind, p, row, rows, s, z;
  levels29(plots, budget, ratio);
  const groups = grouped();
  for (p of iter(plots)) {
    for ([z, g] of iter(zip(p.wings, _order28(p)))) {
      groups[p.small].push([p, z, g, _variants30(p, z, g, _ground30(p, z, g))]);
    }
  }
  for (const [t, entries] of iter(Object.entries(groups))) {
    const chosen = entries.map(([p, z, g, rows]) => rows[0]);
    let margin = sum(chosen.map((row) => row[1]));
    while (margin < 0.1) {
      const gains = [];
      for ([i, [_, z, g, rows]] of iter(enumerate(entries))) {
        for (row of iter(rows)) {
          delta = row[1] - chosen[i][1];
          if (delta < 0.1) {
            continue;
          }
          const cost = (row[0] - chosen[i][0]) / plus(extreme([delta, 1.0 - margin], -1), 10);
          gains.push([cost, i, row]);
        }
      }
      if (!truth(gains)) {
        throw new Error(plus("No dominant budget ", t));
      }
      [_, i, row] = extreme(gains, -1, { key: (x) => x[0] });
      chosen[i] = row;
      margin = sum(chosen.map((row) => row[1]));
    }
    for ([[p, z, g, rows], [_, delta, fs, kind, k, ab]] of iter(zip(entries, chosen))) {
      const ground = p.parts.filter((s) => equal(s.wing, z.letter) && equal(s.n0, 1));
      let h = fs[0].h;
      let changed = range(1, len(fs)).filter((j) => !equal(z.floors[j], fs[j]));
      if (!equal(len(fs), len(z.floors)) && !truth(changed)) {
        changed = [len(fs) - 1];
      }
      z.floors = fs;
      if (truth(changed)) {
        update29(z);
        const use = lookup(fs[changed[0]], "mix", fs[changed[0]].use);
        let entry = orElse(k, () => "院侧分门待核");
        if (equal(use, "RES")) {
          entry = orElse(z.entries.home, () => "入户待核");
        }
        z.vertical = { kind, side: entry, use, levels: array(changed).map((j) => plus(j, 1)) };
        z.entries.upper = entry;
        if (equal(use, "WRK")) {
          z.entries.work = k;
        }
        if ((!truth(k) || equal(k, z.entries.home)) && !equal(use, "RES")) {
          z.entries.review.push("上层独立入口与住宅分门复核");
        }
        if (equal(use, "EDU") && !has(z.entries.review, "住宅独立核心筒")) {
          z.entries.review.push("教学区独立到达复核");
        }
      }
      if (!has(p, "_out30")) {
        p._out30 = [];
      }
      p._out30.push(...ground);
      for ([j, f] of iter(enumerate(fs.slice(1), 2))) {
        const regions = has(f, "mix")
          ? [
              [f.mix, ab[0]],
              [f.use, ab[1]],
            ]
          : [[f.use, g]];
        const end = round(plus(h, f.h), 3);
        for (const [code, poly] of iter(regions)) {
          p._out30.push({
            poly,
            use: code,
            n0: j,
            n1: j,
            z0: h,
            z1: end,
            piece: z.piece,
            wing: z.letter,
            height: z.height,
            count: len(fs),
          });
        }
        h = end;
      }
      for (s of iter(ground)) {
        Object.assign(s, { count: len(fs), height: z.height });
      }
    }
  }
  for (p of iter(plots)) {
    p.parts = take(p, "_out30", []);
  }
  return plots;
}

function _use30(p, z, k, base) {
  const f = z.floors[0];
  const r = p.criteria;
  const u = p.dominant;
  if (equal(base, "H")) {
    if (equal(f.use, "RET") || has(["primary", "secondary"], lookup(z.kinds, k)) || truth(z.busy)) {
      return "O";
    }
    if (equal(f.use, "COM") && r.resnear >= 8) {
      return "C";
    }
    if (equal(f.use, "EDU") && z.court > 22 && !truth(z.busy)) {
      return "E";
    }
    if (equal(f.use, "SHR") && !truth(z.busy)) {
      return equal(z.layout, "侧院") && z.depth < 11 ? "C" : "O";
    }
    if (equal(z.layout, "角院") || r.sd < 400) {
      return "O";
    }
    if (equal(lookup(z.kinds, k), "local") && r.resnear > 12) {
      return "E";
    }
    return z.court >= 30 && z.depth < 10 ? "C" : "O";
  }
  if (equal(base, "R")) {
    return z.depth < 16 ? "O" : "C";
  }
  if (equal(base, "V")) {
    return equal(u, "C") || z.court >= 23 ? "C" : "O";
  }
  if (equal(base, "E")) {
    return "C";
  }
  if (equal(base, "C")) {
    return z.court >= 30 && !truth(z.busy) ? "E" : "O";
  }
  return r.resnear > 6 && !truth(z.busy) ? "C" : "E";
}

function _ground30(p, z, g) {
  let s;
  const ground = p.parts.filter((s) => equal(s.wing, z.letter) && equal(s.n0, 1));
  const out = Counter();
  if (equal(new Set(ground.map((s) => s.use)), new Set(["LOG", "RET"]))) {
    out.R = sum(array(recess29(p, g)[0]).map((x) => _area26(x)));
  } else {
    for (s of iter(ground)) {
      const v = equal(s.use, "RES")
        ? _area26(s.poly)
        : sum(array(recess29(p, s.poly)[0]).map((x) => _area26(x)));
      out[USE_GROUP[s.use]] += v;
    }
  }
  return out;
}

function _net30(ground, ar, fs) {
  const q = Counter(ground);
  for (const f of iter(fs.slice(1))) {
    const frac = lookup(f, "fraction", 0.0);
    q[USE_GROUP[f.use]] += times(ar, 1.0 - frac);
    if (truth(frac)) {
      q[USE_GROUP[f.mix]] += times(ar, frac);
    }
  }
  return q;
}
// 复核每翼的最大用途占比、层数与总高。
function _admit30(z, ground, ar, fs) {
  if (len(fs) > z.ceiling) {
    return false;
  }
  if (truth(z.softH) && sum(array(fs).map((f) => f.h)) > plus(z.softH, 0.01)) {
    return false;
  }
  const q = _net30(ground, ar, fs);
  return extreme(Object.values(q), 1) <= times(0.899, sum(Object.values(q)));
}

function _variants30(p, z, g, ground) {
  let ab, count, f, fs, j, k, qty, side;
  const old = z.floors;
  const u = p.dominant;
  const ar = _area26(g);
  const use = _net30(ground, ar, old);
  const gross = sum(Object.values(use));
  const main = extreme(use, 1, { key: (k) => use[k] });
  const mono = use[main] > times(0.899, gross);
  const topHousing = all(old.slice(1).map((f) => equal(f.use, "RES")));
  const res = any(array(old).map((f) => orElse(equal(f.use, "RES"), () => has(f, "part"))));
  const acceptable = _admit30(z, ground, ar, old);
  const n = len(old);
  const ks = _sides30(z);
  k = truth(ks) ? ks[0] : "";
  const result = [];

  function option(fs, kind, score, side = "", ab = null) {
    if (!truth(_admit30(z, ground, ar, fs))) {
      return null;
    }
    const q = _net30(ground, ar, fs);
    const flag = sum(Object.values(q));
    const visible = any(
      fs.slice(1).map((f) => orElse(!has(["RES", "SHR"], f.use), () => has(f, "mix"))),
    );
    if (truth(res) && !truth(visible)) {
      score += 80.0;
    }
    result.push([score, q[u] - times(0.5, flag), fs, kind, side, ab]);
  }
  if (truth(acceptable) && !truth(topHousing)) {
    option(old, "原分层", 0.0);
    if (
      equal(u, "O") &&
      equal(old.at(-1).use, "WRK") &&
      n >= 4 &&
      !truth(z.busy) &&
      truth(z.quiet) &&
      !equal(z.quiet, z.entries.ground) &&
      z.depth <= 16.0 &&
      z.court >= 8.0 &&
      p.criteria.resnear >= 5 &&
      (!truth(z.gap) || z.gap >= COURT_GAP_M) &&
      sum(old.slice(1).map((f) => equal(f.use, "WRK"))) >= 3 &&
      !has(BLOCK_PRESETS, z.t)
    ) {
      option(plus(old.slice(0, -1), [make("OH").at(-1)]), "静街住宅", -0.12, z.quiet);
    }
  }
  side = truth(ks) ? ks[0] : z.pub;
  if (truth(mono) || truth(topHousing) || !truth(acceptable)) {
    let base = USE_GROUP[old.at(-1).use];
    let alt = _use30(p, z, k, base);
    if (!equal(base, main) && truth(mono)) {
      alt = base;
      base = main;
    }
    const compact = orElse(z.area < 1200, () => andThen(len(ks) <= 1, () => z.area < 1900));
    const lead = old[0];
    let m = 0;
    for (f of iter(reversed(old.slice(1)))) {
      if (!equal(USE_GROUP[f.use], base)) {
        break;
      }
      m += 1;
    }
    if (equal(base, "H")) {
      if (has(lead, "part")) {
        qty = m;
      } else if (equal(lead.use, "SHR")) {
        qty = z.court < 40 || z.depth > 12 ? 1 : m;
      } else if (has(["角院", "侧院"], z.layout)) {
        qty = extreme([m, 2], -1);
      } else if (equal(lead.use, "RES")) {
        qty = extreme([1, m - 1], 1);
      } else {
        qty = extreme([m, z.court < 50 ? 1 : 2], -1);
      }
    } else {
      qty = extreme([m, n >= 5 ? 2 : 1], -1);
    }
    if (truth(qty) && truth(ks)) {
      let preferred = extreme(
        [0.115, (times(0.112, gross) - (gross - use[main])) / times(ar, qty)],
        1,
      );
      if (equal(lead.use, "RES") || equal(lead.use, "SHR")) {
        preferred += z.quality > 24 ? 0.018 : 0.008;
      }
      if (has(["CIV", "COM", "RET", "WRK", "EDU"], lead.use) && !has(lead, "part")) {
        preferred = extreme([preferred, 0.155], 1);
      }
      if (has(lead, "part")) {
        preferred = extreme([preferred, extreme([0.19, times(lead.part, 0.715)], -1)], 1);
      }
      let frac = extreme([0.58, preferred], -1);
      const rooms = p.parts.filter((s) => equal(s.n0, 1) && equal(s.wing, z.letter));
      if (
        0.135 <= lookup(lead, "part", 0.0) &&
        lookup(lead, "part", 0.0) <= 0.222 &&
        equal(len(rooms), 2) &&
        equal(rooms[0].use, lead.use) &&
        equal(rooms[1].use, "RES")
      ) {
        [side, ab] = [lead.side, [rooms[0].poly, rooms[1].poly]];
      } else {
        [side, ab] = _bay30(p, z, g, round(frac, 5));
      }
      if (truth(ab)) {
        alt = _use30(p, z, side, base);
        frac = _area26(ab[0]) / ar;
        for (count of iter(range(qty, 0, -1))) {
          fs = array(old);
          for (j of iter(range(n - count, n))) {
            const h = extreme([old[j].h, make(plus(base, alt)).at(-1).h], 1);
            fs[j] = Object.assign({}, old[j], { mix: PRIMARY_USE[alt], fraction: frac, h });
          }
          option(
            fs,
            equal(count, m) && has(lead, "part") ? "沿街上层" : count > 1 ? "街角竖向" : "顶层分区",
            plus(0.25, times(0.25, qty - count)),
            side,
            ab,
          );
          if (truth(result)) {
            break;
          }
        }
        if (!truth(result) && n > 2 && truth(z.softH)) {
          for (count of iter(range(extreme([n - 2, qty], -1), 0, -1))) {
            fs = array(old.slice(0, -1));
            for (j of iter(range(n - 1 - count, n - 1))) {
              fs[j] = Object.assign({}, fs[j], {
                mix: PRIMARY_USE[alt],
                fraction: frac,
                h: extreme([fs[j].h, make(plus(base, alt)).at(-1).h], 1),
              });
            }
            option(fs, "控高分区", 1.5, side, ab);
            if (truth(result)) {
              break;
            }
          }
        }
      }
    }
    fs = plus(old.slice(0, -1), [make(plus(base, alt)).at(-1)]);
    option(
      fs,
      "完整上层",
      (truth(compact) && n <= 4 && (!truth(res) || !truth(mono))) || (!truth(res) && !equal(u, main))
        ? 0.1
        : 0.88,
      k,
    );
    if (n > 2) {
      for (j of iter(range(n - 2, 0, -1))) {
        if (!equal(USE_GROUP[old[j].use], base)) {
          continue;
        }
        fs = array(old);
        fs[j] = make(plus(base, alt)).at(-1);
        option(fs, "公共楼层", !equal(base, "H") ? 0.7 : 1.08, k);
        break;
      }
    }
    if (truth(acceptable)) {
      option(old, "原分层", 7.0);
    }
  }
  if (use[u] < times(0.8, gross)) {
    for (j of iter(range(n - 1, 0, -1))) {
      if (equal(USE_GROUP[old[j].use], u)) {
        continue;
      }
      fs = array(old);
      fs[j] = make(plus(u, u)).at(-1);
      const penalty = plus(
        plus(4.0, j < n - 1 ? 0.6 : 0.0),
        equal(u, "H") && !truth(z.quiet) ? 2 : 0.0,
      );
      if (equal(u, "H") && equal(n, 2) && truth(ks)) {
        [side, ab] = _bay30(p, z, g, 0.125);
        if (truth(ab)) {
          const fs2 = [
            old[0],
            Object.assign({}, fs[1], { mix: "WRK", fraction: _area26(ab[0]) / ar, h: 3.9 }),
          ];
          option(fs2, "主导分区", penalty - 0.2, side, ab);
        }
      }
      option(fs, "主导复核", penalty, k);
    }
  }
  if (!truth(result) && n >= 2) {
    fs = plus(
      old.slice(0, 1),
      range(n - 1).map((_) => make(plus(u, u)).at(-1)),
    );
    option(fs, "主导复核", 10.0, k);
  }
  if (!truth(result)) {
    for (j of iter(range(n - 2, 0, -1))) {
      option(plus(old.slice(0, j), old.slice(plus(j, 1))), "院距减层", 4.0, k);
    }
    if (!truth(result)) {
      throw new Error(plus(plus("No mixed stack ", z.t), z.letter));
    }
  }
  return pySorted(result, { key: (item) => item[0] });
}

module.exports = { levels30 };
