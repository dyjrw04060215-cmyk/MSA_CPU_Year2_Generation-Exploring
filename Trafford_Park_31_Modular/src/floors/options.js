// 按主导用途构造备选楼层组合 / Candidate floor sequences by use
"use strict";

const { COURT_GAP_M } = require("../../config/design");
const {
  iter, array, len, truth, andThen, orElse, starts, lookup, plus, times, equal, has,
  sum, any, extreme, round,
} = require("./compat");
const { make, trim28, fallback28 } = require("./stacks");

function stackOptions(z, r, wingsByBlock, units) {
  let f, m;
  const n = z.ceiling;
  const u = r.use;
  const typology = z.case;
  const key = z.pub;
  const b = z.mainWing;
  const d = z.depth;
  const home = z.quiet;
  const event = z.busy;
  const hot = orElse(z.quality >= 30, () => z.hasMain);
  const deep = d > 15;
  const small = z.area < 750;
  const cl = z.court >= 15;
  const tight = andThen(z.gap !== null, () => z.gap < COURT_GAP_M);
  const res = andThen(truth(home), () =>
    andThen(!truth(event), () => andThen(!truth(tight), () => d <= 15.8)),
  );
  let queue = [];

  function add(s, p = 0, settings = null) {
    if (!truth(s)) {
      return null;
    }
    if (!equal(u, "H") && has(s, "H") && !truth(res)) {
      return null;
    }
    if (truth(z.delivery) && !equal(s[0], "R")) {
      return null;
    }
    if (has(s, "R") && !equal(u, "R") && !truth(any(wingsByBlock[z.t].map((j) => j.back)))) {
      return null;
    }
    if (has(s, "R") && !equal(u, "R") && truth(z.phases[2])) {
      if (!truth(z.phases[0]) || !(r.sd <= 240 || truth(r.plaza) || truth(z.hasMain))) {
        return null;
      }
      if (
        !truth(
          any(
            Object.entries(z.sides).flatMap(([k, v]) =>
              !truth(starts(k, "Rim")) ? [andThen(!has(lookup(z.flow, k, []), 2), () => v >= 12)] : [],
            ),
          ),
        )
      ) {
        return null;
      }
    }
    if (equal(u, "R") && s.split("R").length - 1 > 3 && (r.sd > 210 || !truth(z.back))) {
      return null;
    }
    let f = make(s.slice(0, n), settings, truth(z.delivery) ? 0.15 : 0);
    if (truth(z.softH)) {
      while (len(f) > 2 && sum(array(f).map((x) => x.h)) > plus(z.softH, 0.01)) {
        f.pop();
      }
    }
    if (equal(u, "V") && has(s, "V") && truth(cl) && d > 14 && equal(s[0], "V")) {
      f[0].h = 8.0;
    }
    f = trim28(z, f);
    if (
      !has(
        queue.map((v) => v[0]),
        f,
      )
    ) {
      queue.push([f, p]);
    }
  }
  if (equal(u, "H")) {
    if (equal(typology, "F2")) {
      const common = andThen(z.shared, () => andThen(equal(z.layout, "侧院"), () => z.piece > 1));
      if (truth(common) || truth(z.hasMain) || truth(event)) {
        add(plus("S", times("H", n - 1)));
      } else {
        add(times("H", n));
      }
      const outs = Object.entries(z.sides).flatMap(([k, m]) =>
        m >= 25 && has(["primary", "secondary", "local"], z.kinds[k]) && !equal(k, home) ? [k] : [],
      );
      if (
        has(units, [z.t, z.letter]) &&
        truth(outs) &&
        !truth(common) &&
        !truth(event) &&
        !truth(tight) &&
        z.court > 12 &&
        truth(home) &&
        r.resnear >= 5
      ) {
        let [e, allow] = units[[z.t, z.letter]];
        e = has(outs, e) ? e : extreme(outs, 1, { key: (k) => z.sides[k] });
        z.streetUnit = e;
        const area = extreme([times(0.45, z.area), times(times(0.7, z.sides[e]), 13)], -1);
        if (area > 220) {
          for (const code of iter(allow)) {
            if (equal(code, "R") && !truth(hot) && !equal(z.kinds[e], "secondary")) {
              continue;
            }
            if (equal(code, "E") && (r.resnear < 9 || !equal(z.kinds[e], "local"))) {
              continue;
            }
            if (equal(code, "O") && !equal(z.kinds[e], "secondary") && !truth(hot)) {
              continue;
            }
            if (equal(code, "V") && area < 400) {
              continue;
            }
            f = make(plus(code, times("H", n - 1)));
            f[0].part = round(area / z.area, 4);
            f[0].side = e;
            queue.push([trim28(z, f), has("CE", code) ? 0.18 : 0.27]);
          }
        }
      }
    } else {
      if (!(truth(hot) || truth(event) || (equal(z.layout, "中庭") && equal(typology, "E1")))) {
        add(times("H", n));
      }
      if (truth(cl) && !truth(event) && !truth(z.hasMain)) {
        add(plus("S", times("H", n - 1)), 0.18);
      }
      if (!truth(event) && truth(home) && !truth(z.hasMain) && truth(cl)) {
        add(plus("E", times("H", n - 1)), r.resnear > 8 ? 0.6 : 1.0);
      }
      add(plus("C", times("H", n - 1)), equal(typology, "E1") || truth(event) ? 0.03 : 0.43);
      if (truth(hot) || truth(event)) {
        add(plus("R", times("H", n - 1)), truth(hot) ? 0.12 : 0.52);
      }
      if (truth(event) || truth(z.hasMain) || truth(deep)) {
        add(plus("O", times("H", n - 1)), 0.19);
      }
      if (!truth(home) || truth(tight) || d > 20) {
        if (len(wingsByBlock[z.t]) > 1) {
          add(times("O", extreme([n, 3], -1)), -0.35);
          if (!truth(home) || truth(tight)) {
            add("VO", -0.18);
            add("CC", -0.19);
            if (truth(event)) {
              add("RR", -0.18);
            }
          }
        }
      }
      if (!truth(b) && truth(cl) && len(wingsByBlock[z.t]) > 1) {
        add(plus("V", times("H", n - 1)), 0.4);
        if (r.resnear > 5 && !truth(event) && truth(home) && !truth(hot)) {
          add("EE", 0.48);
        }
        if (truth(hot) || truth(r.river)) {
          add("RR", 0.46);
        }
        if (truth(home)) {
          add("OOO", 0.42);
        }
      }
      if (truth(b) && truth(cl) && !truth(event) && !truth(hot) && r.resnear >= 8) {
        add(plus("E", times("H", n - 1)), 0.3);
      }
      if (!truth(b) && truth(r.river)) {
        add("VVO", 0.45);
      }
    }
  } else if (equal(u, "O")) {
    add(times("O", n), !truth(hot) ? 0.05 : 0.4);
    if (truth(hot) || truth(small) || truth(event)) {
      add(plus("R", times("O", n - 1)), truth(hot) ? 0 : 0.29);
    }
    if (truth(cl)) {
      add(plus("C", times("O", n - 1)), equal(typology, "E1") ? 0.18 : 0.46);
    }
    if (truth(cl) && (truth(event) || truth(deep) || truth(r.river) || r.resnear > 8)) {
      add(plus("V", times("O", n - 1)), truth(event) ? 0.16 : 0.35);
    }
    if (!truth(b) && !truth(event) && r.resnear >= 5 && truth(cl) && !truth(hot)) {
      add(plus("E", times("O", n - 1)), 0.32);
      add("EEO", 0.41);
    }
    if (!truth(b) && truth(r.river)) {
      add("VVO", 0.35);
    }
    if (truth(b) && truth(hot) && !truth(event) && (r.sd < 250 || truth(r.plaza)) && truth(z.back)) {
      add(plus("RR", times("O", n - 2)), 0.27);
    }
    if (!truth(b) && truth(res)) {
      if (truth(cl) && r.resnear > 6 && !truth(hot)) {
        add(plus("E", times("H", n - 1)), 0.43);
      }
      add(plus(truth(cl) && !truth(hot) ? "C" : "R", times("H", n - 1)), 0.15);
      if (!truth(hot)) {
        add(plus("O", times("H", n - 1)), 0.21);
      }
      if (n >= 4) {
        add(plus(plus(truth(hot) ? "R" : "C", "O"), times("H", n - 2)), 0.12);
      }
    }
  } else if (equal(u, "R")) {
    m = truth(b) && (truth(deep) || truth(hot)) ? 3 : 2;
    add(plus(times("R", extreme([n, m], -1)), times("O", extreme([0, n - m], 1))), 0);
    add(plus(times("R", n - 1), "O"), 0.25);
    add(times("R", n), 0.5);
    add(plus(times("R", extreme([n, 2], -1)), times("O", extreme([0, n - 2], 1))), 0.2);
    if (z.area > 950 && r.sd < 220 && truth(z.back)) {
      add(plus(times("R", n - 1), "V"), 0.4);
    }
    if (truth(cl) && (truth(r.plaza) || truth(event) || truth(r.river))) {
      add(plus("RRV", times("O", extreme([0, n - 3], 1))), 0.36);
    }
    if (!truth(b)) {
      add(plus("R", times("O", n - 1)), 0.15);
      add(plus("R", times("H", n - 1)), 0.13);
      if (truth(cl)) {
        add(plus("R", times("V", n - 1)), 0.3);
      }
      if (!truth(event)) {
        add(plus("C", times("O", n - 1)), 0.4);
      }
    }
  } else if (equal(u, "V")) {
    if (truth(b)) {
      add(times("V", extreme([n, 2], -1)), 0);
      add(times("V", n), 0.18);
      add(plus(times("V", n - 1), "O"), 0.25);
      if (truth(hot)) {
        add(plus("R", times("V", n - 1)), 0.27);
      }
    } else {
      add(times("V", extreme([n, 2], -1)), 0.25);
      add(plus("V", times("O", n - 1)), 0.11);
      if (truth(cl)) {
        add(plus("C", times("V", n - 1)), !truth(event) ? 0.12 : 0.4);
      }
      if (truth(hot) || truth(small)) {
        add(plus("R", times("O", n - 1)), truth(hot) ? 0 : 0.18);
      }
      if (!truth(event)) {
        add(plus("C", times("O", n - 1)), 0.34);
      }
      if (truth(res) && !truth(event) && !equal(z.zone, "M")) {
        add(plus("V", times("H", n - 1)), 0.34);
      }
      if (r.resnear > 4 && !truth(event)) {
        add("EV", 0.43);
      }
    }
  } else if (equal(u, "E")) {
    add("EEE", 0);
    if (r.resnear >= 9 || equal(typology, "E1")) {
      add("EEEC", 0.4);
    }
    if (truth(cl)) {
      add("EEV", 0.33);
    }
    if (truth(res)) {
      add("EEHHH", 0.07);
      add("EEEHH", 0.19);
    }
    add("EEEO", 0.45);
  } else if (equal(u, "C")) {
    add("CCC", 0.12);
    if (r.sd < 480 || truth(z.phases[0]) || truth(z.hasMain) || equal(z.kinds[key], "secondary")) {
      add("CCCO", 0.04);
    }
    if (r.resnear >= 9 && !truth(event) && truth(cl)) {
      add("CCE", 0.14);
    }
    if (!truth(event) && truth(home) && !truth(hot) && r.resnear >= 10) {
      add("CCH", 0.12);
    }
    if (truth(b) && r.resnear < 8 && !truth(z.phases[0])) {
      add("CC", 0.08);
    }
    if (!truth(b)) {
      add("VV", 0.11);
      if (truth(res)) {
        add("CHH", 0.02);
      }
      if (truth(cl)) {
        add("CEC", 0.23);
      }
    }
    if (truth(cl) && (r.resnear < 10 || truth(z.phases[0]) || truth(hot))) {
      add("CCV", 0.23);
    }
    if (truth(hot)) {
      add("RCC", 0.1);
    }
    if (truth(res) && n >= 4) {
      add("CCHH", 0.09);
    }
  }

  if (!truth(queue)) {
    queue = [[fallback28(z, u), 1]];
  }
  return queue;
}

module.exports = { stackOptions };
