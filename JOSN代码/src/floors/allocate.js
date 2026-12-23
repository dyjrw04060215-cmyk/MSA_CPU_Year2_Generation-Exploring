// 根据楼面目标选择组合 / Choose floor stacks against area targets
"use strict";

const { DEFAULTS } = require("../../config/parameters");
const { USE_GROUPS, BLOCK_TARGETS, SITE_TARGETS } = require("../../config/design");
const {
  iter, array, len, truth, lookup, plus, times, equal, has, grouped, zip, sum, all, any,
  range, sortBy, pySorted, extreme, round, math, itertools,
} = require("./compat");
const { BLOCK_PRESETS, levelcap, codearea, trim28, fallback28 } = require("./stacks");
const { face, prime, entrances28 } = require("./entrances");
const { stackOptions } = require("./options");

// 比较各翼组合时，其他街坊的参考预算保持不变。
function assign28(plots, budget, ratio = DEFAULTS.Ratio) {
  let opts, t;
  const wingsByBlock = grouped();
  const blockInfo = {};
  for (const p of iter(pySorted(plots, { key: (q) => q.id }))) {
    t = p.small;
    wingsByBlock[t].push(...p.wings);
    blockInfo[t] = p.criteria;
  }
  const units = findAmenityUnits(budget, wingsByBlock);
  const choices = rankStacks(blockInfo, wingsByBlock, units, ratio);
  const base = budget.assigned;
  const total = range(6).map((i) => sum(Object.values(base).map((w) => w[i])));
  for ([t, opts] of iter(Object.entries(choices))) {
    const ref = zip(total, base[t]).map(([a, b]) => a - b);

    function merit(row) {
      const updatedAreas = zip(ref, row[2]).map(([x, y]) => plus(x, y));
      const g = sum(updatedAreas);
      return plus(
        row[0],
        times(120000, sum(zip(updatedAreas, SITE_TARGETS).map(([x, v]) => Math.pow(x / g - v, 2)))),
      );
    }
    const [, fs] = extreme(
      array(opts).filter((o) => o[0] <= plus(opts[0][0], 3.0)),
      -1,
      { key: (q) => round(merit(q), 9) },
    );
    for (const [z, f] of iter(zip(wingsByBlock[t], fs))) {
      z.floors = f;
      z.height = round(sum(array(f).map((a) => a.h)), 3);
      z.entries = entrances28(z);
    }
  }
  return plots;
}

function rankStacks(blockInfo, wingsByBlock, units, spacingRatio) {
  let _, f, opts, penalty, rows, vec, z, z0;
  const blockIds = pySorted(wingsByBlock);
  const choices = {};
  for (const t of iter(blockIds)) {
    const r = blockInfo[t];
    const u = r.use;
    const wing = wingsByBlock[t];
    for (z of iter(wing)) {
      face(z);
    }
    if (!truth(wing)) {
      continue;
    }
    prime(wing, u);
    for (z of iter(wing)) {
      levelcap(z, r, spacingRatio);
    }
    if (!truth(wing)) {
      continue;
    }
    if (
      has(BLOCK_PRESETS, t) &&
      truth(all(wing.map((z) => z.stable))) &&
      equal(len(wing), len(BLOCK_PRESETS[t]))
    ) {
      opts = zip(wing, BLOCK_PRESETS[t]).map(([z, x]) => [
        [
          trim28(
            z,
            array(x).map((a) => Object.assign({}, a)),
          ),
          0,
        ],
      ]);
      if (equal(t, "T260")) {
        for (z of iter(wing)) {
          z.delivery = equal(z.letter, "B");
        }
      }
      if (equal(t, "T136")) {
        for (z of iter(wing)) {
          z.delivery = equal(z.letter, "A");
        }
      }
    } else {
      opts = wing.map((z) => stackOptions(z, r, wingsByBlock, units));
    }
    const pre = [];
    for ([z, rows] of iter(zip(wing, opts))) {
      const ext = [];
      for ([f, penalty] of iter(rows)) {
        vec = USE_GROUPS.map((k) => times(z.area, codearea(f)[k]));
        ext.push([f, penalty, vec]);
      }
      pre.push(ext);
    }
    let cand = [];
    for (const c of iter(product28(pre))) {
      vec = range(6).map((i) => math.fsum(array(c).map((row) => row[2][i])));
      const gross = sum(vec);
      const share = array(vec).map((j) => j / gross);
      const main = share[USE_GROUPS.indexOf(u)];
      if (main <= 0.5) {
        continue;
      }
      const err = sum(zip(share, BLOCK_TARGETS[u]).map(([x, y]) => Math.pow(x - times(y, 0.01), 2)));
      let score = plus(times(err, 21), sum(array(c).map((row) => row[1])) / len(c));
      for ([z0, [f, _, _]] of iter(zip(wing, c))) {
        if (truth(any(array(f).map((q) => equal(q.use, "RES"))))) {
          if (!truth(z0.quiet)) {
            score += 15.0;
          }
          if ((truth(z0.gap) && z0.gap < 12) || z0.depth > 20) {
            score += 9.0;
          }
          if (equal(z0.quiet, z0.pub) && !has(["RES", "SHR"], f[0].use)) {
            score += 0.8;
          }
        }
      }
      if (truth(r.priv) && sum(array(c).map(([f]) => has(f[0], "part"))) > 1) {
        continue;
      }
      cand.push([score, array(c).map((row) => row[0]), vec]);
    }
    if (!truth(cand)) {
      const fs = wing.map((z) => fallback28(z, u));
      vec = USE_GROUPS.map((k) => sum(zip(wing, fs).map(([z, f]) => times(z.area, codearea(f)[k]))));
      cand = [[0.0, fs, vec]];
    }
    sortBy(cand, { key: (b) => round(b[0], 10) });
    choices[t] = cand.slice(0, 110);
  }
  return choices;
}

function product28(pre) {
  if (math.prod(array(pre).map((x) => len(x))) <= 20000) {
    return itertools.product(...pre);
  }
  let states = [[0.0, []]];
  for (const items of iter(pre)) {
    states = pySorted(
      states.flatMap(([score, c]) => array(items).map((v) => [plus(score, v[1]), plus(c, [v])])),
      { key: (x) => x[0] },
    ).slice(0, 360);
  }
  return states.map((s) => s[1]);
}

function findAmenityUnits(budget, wingsByBlock) {
  let z;
  const units = {};
  for (const [t, [ltr, k, allow]] of iter(Object.entries(budget.amenity))) {
    if (!has(wingsByBlock, t)) {
      continue;
    }
    const candidates = wingsByBlock[t].filter(
      (z) => lookup(z.sides, k, 0) >= 25 && has(["primary", "secondary", "local"], lookup(z.kinds, k)),
    );
    if (!truth(candidates)) {
      continue;
    }
    z = extreme(candidates, 1, { key: (a) => [equal(a.letter, ltr), a.sides[k]] });
    units[[t, z.letter]] = [k, allow];
  }
  return units;
}

module.exports = { assign28 };
