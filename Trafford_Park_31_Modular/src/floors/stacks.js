// 楼层序列和指定街坊组合 / Floor sequences and block presets
"use strict";

const {
  COURT_GAP_M,
  USE_GROUP,
  STACK_USE,
  GROUND_HEIGHT,
  UPPER_HEIGHT,
} = require("../../config/design");
const {
  iter, array, len, truth, andThen, orElse, lookup, plus, times, equal, has, Counter,
  enumerate, sum, extreme, round,
} = require("./compat");

// 功能序列从首层向上读取。另有指定层高时优先使用，后勤比例只计首层。

function make(codes, special = null, loading = 0) {
  const overrides = orElse(special, () => ({}));
  return enumerate(codes).map(([index, code]) => {
    const heights = index === 0 ? GROUND_HEIGHT : UPPER_HEIGHT;
    return {
      use: STACK_USE[code],
      h: lookup(overrides, index + 1, heights[code]),
      log: index === 0 ? loading : 0,
    };
  });
}

// 在翼的数量及形状与原设计相符时，优先尝试下列街坊的指定组合。
const BLOCK_PRESETS = {
  T463: [make("ROOOO", { 2: 3.8, 3: 3.8, 4: 3.8, 5: 3.8 }), make("CHH")],
  T136: [make("RRO", null, 0.15), make("ROOO")],
  T659: [make("VV", { 2: 4.5 }), make("VO"), make("ROO")],
  T704: [make("VV", { 1: 8.0 }), make("COO"), make("ROO")],
  T353: [make("EEE"), make("EEHHH")],
  T373: [make("CCCO"), make("VV")],
  T318: [make("HHHH"), make("HHH"), make("SHH")],
  T260: [make("RRROO"), make("RROO", null, 0.15)],
};

// 先定可选层数，再以有效院距和 Ratio 校核高度。
function levelcap(z, r, spacingRatio) {
  let n;
  const b = z.mainWing;
  const u = r.use;
  const typology = z.case;
  const w = z.widths[z.pub];
  const tight = andThen(z.gap !== null, () => z.gap < COURT_GAP_M);
  const high = orElse(z.hasMain, () => andThen(w >= 20, () => !truth(z.shared)));
  const stop = r.sd <= 240;
  if (equal(typology, "F2")) {
    n = truth(high) || z.area > 3500 || equal(z.layout, "中庭") ? 4 : 3;
    if (equal(z.layout, "侧院") && truth(z.shared) && z.piece > 1) {
      n = 3;
    }
  } else if (equal(u, "H")) {
    n = truth(high) && truth(b) ? 6 : truth(b) || truth(high) || z.quality >= 24 ? 5 : 4;
  } else if (equal(u, "O")) {
    n = truth(b)
      ? truth(high) && truth(stop)
        ? 8
        : truth(high) || truth(stop)
          ? 7
          : 6
      : truth(high) || truth(stop)
        ? 5
        : 4;
  } else if (equal(u, "R")) {
    n = truth(b) && (truth(stop) || truth(high)) ? 5 : truth(b) || truth(high) || truth(stop) ? 4 : 3;
  } else if (equal(u, "V")) {
    n = truth(b) || w >= 18 || z.depth < 12 ? 3 : 2;
  } else if (equal(u, "E")) {
    n = z.court > 20 && orElse(z.gap, () => 40) > 27 ? 5 : 4;
  } else {
    n = truth(b) || w >= 20 ? 4 : 3;
  }

  n = extreme([n, { A1: 7, B1: 6, C1: 8, D1: 6, E1: 7, F2: 5 }[typology]], -1);
  if (equal(z.zone, "M")) {
    n = extreme([6, n], -1);
  }
  if (z.area < 500 && !(equal(typology, "D1") && r.sd < 200)) {
    n = extreme([3, n], -1);
  }
  if (z.depth > 18 && has("HO", u)) {
    n = extreme([4, n], -1);
  }
  if (truth(tight)) {
    n = extreme([n, equal(u, "H") && z.gap < 12 ? 2 : 3], -1);
  }
  Object.assign(z, {
    ceiling: n,
    softH: truth(z.gap) && z.gap >= COURT_GAP_M ? round(times(z.gap, 100.0) / spacingRatio, 2) : null,
  });
}

function codearea(f) {
  const q = Counter();
  for (const a of iter(f)) {
    const amount = lookup(a, "part", 1);
    q[USE_GROUP[a.use]] += amount;
    q.H += 1 - amount;
  }
  return q;
}

function trim28(z, f) {
  f = f.slice(0, z.ceiling);
  while (truth(z.softH) && len(f) > 2 && sum(array(f).map((x) => x.h)) > plus(z.softH, 0.01)) {
    f.pop();
  }
  return f;
}

function fallback28(z, category) {
  let types;
  z.alternative = true;
  const n = z.ceiling;
  if (equal(category, "H") && (truth(z.busy) || truth(z.shared))) {
    types = plus("S", times("H", n - 1));
  } else if (equal(category, "R")) {
    types = plus(times("R", extreme([3, n], -1)), times("O", extreme([0, n - 3], 1)));
  } else {
    types = times(category, n);
  }

  return trim28(z, make(types, null, truth(z.delivery) ? 0.15 : 0));
}

module.exports = { make, BLOCK_PRESETS, levelcap, codearea, trim28, fallback28 };
