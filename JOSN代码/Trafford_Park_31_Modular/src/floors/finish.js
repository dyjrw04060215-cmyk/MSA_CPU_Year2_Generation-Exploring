// 完成首层退让，记录释放空间 / Apply final recesses and record released areas
"use strict";

const { GROUND_RECESS_M } = require("../../config/design");
const { _area26 } = require("../geometry");
const { iter, array, len, truth, plus, times, equal, zip, sum, extreme, round } = require("./compat");
const { _order28 } = require("./measure");
const { split28 } = require("./split");
const { _snap29, recess29 } = require("./recess");

// 独立处理每段首层，住宅 RES 保持不动，保留上层轮廓。
function finish29(plots) {
  let cut, kept, s;
  for (const p of iter(plots)) {
    const src = p.parts;
    const out = (p.parts = []);
    const openings = (p.arcade = []);
    for (const [z, g] of iter(zip(p.wings, _order28(p)))) {
      const records = src.filter((s) => equal(s.wing, z.letter));
      const initial = records.filter((s) => equal(s.n0, 1));
      const upper = records.filter((s) => !equal(s.n0, 1));
      const moved = [];
      const ground = [];
      if (equal(new Set(initial.map((s) => s.use)), new Set(["LOG", "RET"]))) {
        [kept, cut] = recess29(p, g);
        if (truth(kept)) {
          const big = extreme(kept, 1, { key: _area26 });
          cut.push(...kept.filter((x) => x !== big && _area26(x) < 10.0));
          const rest = kept.filter((x) => x !== big && _area26(x) >= 10.0);
          const wanted = times(
            z.floors[0].log,
            plus(1.0, sum(rest.map((x) => _area26(x))) / _area26(big)),
          );
          let [a, b] = split28(
            Object.assign({}, p, { d: plus(p.d, GROUND_RECESS_M) }),
            big,
            z.entries.back,
            wanted,
          );
          if (truth(a) && truth(b)) {
            _snap29(plus(a, b), big);
            b = plus(b, rest);
            for (s of iter(initial)) {
              ground.push(
                ...array(equal(s.use, "LOG") ? a : b).map((x) => Object.assign({}, s, { poly: x })),
              );
            }
            moved.push(...cut);
          }
        }
      }
      if (!truth(ground)) {
        for (s of iter(initial)) {
          if (equal(s.use, "RES")) {
            ground.push(s);
            continue;
          }
          [kept, cut] = recess29(p, s.poly);
          if (len(kept) > 1) {
            const large = extreme(kept, 1, { key: _area26 });
            cut.push(...kept.filter((x) => x !== large && _area26(x) < 10.0));
            kept = kept.filter((x) => x === large || _area26(x) >= 10.0);
          }
          if (!truth(kept)) {
            throw new Error(plus(plus(plus(z.t, " "), z.letter), " ground too small"));
          }
          ground.push(...kept.map((x) => Object.assign({}, s, { poly: x })));
          moved.push(...cut);
        }
      }
      openings.push(...moved);
      z.arcadeArea = round(sum(moved.map((x) => _area26(x))), 5);
      z.groundArea = round(sum(ground.map((s) => _area26(s.poly))), 5);
      out.push(...plus(ground, upper));
    }
    p.extra = GROUND_RECESS_M;
  }
  return plots;
}

module.exports = { finish29 };
