// 主入口、住户与后勤 / Public, residential and service entrances
"use strict";

const { COURT_GAP_M } = require("../../config/design");
const {
  iter, array, len, truth, andThen, orElse, starts, lookup, plus, times, ord, equal,
  has, any, extreme, round,
} = require("./compat");

// 主入口、住户与后勤分开选择。平日、赛前、散场分别为 0、1、2。
function face(z) {
  function ranking(k) {
    const h = z.sides[k];
    const ty = z.kinds[k];
    const m = lookup(z.flow, k, []);
    return plus(
      plus(
        plus(
          plus(
            plus(
              plus(
                times(extreme([52, h], -1), 0.31),
                { primary: 19, secondary: 13, walk: 7, local: 6, shared: -60 }[ty],
              ),
              has(m, 0) ? 10 : 0,
            ),
            truth(starts(k, ["Plaza-", "Forecourt-"])) ? 20 : 0,
          ),
          equal(k, "Quayside-00") ? 5 : 0,
        ),
        equal(k, z.front) ? 4 : 0,
      ),
      has(m, 1) || has(m, 2) ? 8 : 0,
    );
  }
  const ks = orElse(
    Object.entries(z.sides).flatMap(([k, m]) => (m >= 8 && !truth(starts(k, "Rim")) ? [k] : [])),
    () =>
      orElse(
        array(z.sides).filter((k) => !truth(starts(k, "Rim"))),
        () => array(z.sides),
      ),
  );
  const publicEdge = extreme(ks, 1, { key: ranking });

  function quiet(k) {
    return andThen(!equal(z.kinds[k], "primary"), () =>
      andThen(!truth(starts(k, ["Plaza", "Forecourt", "Rim", "Quayside"])), () =>
        andThen(!truth(any(array(lookup(z.flow, k, [])).map((i) => i > 0))), () => z.sides[k] >= 12),
      ),
    );
  }
  const q = array(ks).filter((k) => truth(quiet(k)));
  const service = array(ks).filter(
    (k) =>
      has(["secondary", "local"], z.kinds[k]) && z.sides[k] >= 12 && !has(lookup(z.flow, k, []), 2),
  );
  const back = extreme(service, 1, {
    key: (k) => [
      equal(k, z.access),
      !equal(k, publicEdge),
      !has(lookup(z.flow, k, []), 1),
      equal(z.kinds[k], "local"),
      z.sides[k],
    ],
    default: "",
  });
  const home = extreme(q, 1, {
    key: (k) => [
      !equal(k, publicEdge),
      equal(z.kinds[k], "shared"),
      !has(lookup(z.flow, k, []), 0),
      equal(z.kinds[k], "local"),
      z.sides[k],
    ],
    default: "",
  });
  const car = extreme(
    array(ks).filter((k) => has(["secondary", "local"], z.kinds[k]) && z.sides[k] >= 12),
    1,
    { key: (k) => [!equal(k, publicEdge), z.sides[k]], default: "" },
  );
  Object.assign(z, {
    pub: publicEdge,
    quiet: home,
    back,
    veh: car,
    quality: round(ranking(publicEdge), 1),
    hasMain: any(array(ks).map((k) => equal(z.kinds[k], "primary"))),
    shared: any(array(ks).map((k) => equal(z.kinds[k], "shared"))),
    busy: truth(orElse(z.phases[1], () => z.phases[2])),
  });
}

function prime(wings, u) {
  let z;

  function val(z) {
    return plus(
      plus(
        plus(z.quality, z.court >= 24 && has("EC", u) ? 14 : 0),
        times(extreme([z.area, 4100], -1), has("RVE", u) ? 0.013 : 0.005),
      ),
      z.depth > 18 && equal(u, "O") ? -16 : 0,
    );
  }
  const a = extreme(wings, 1, { key: val });
  const logistics = extreme(wings, 1, {
    key: (z) => [
      truth(z.back),
      andThen(equal(z.back, z.access), () => truth(z.back)),
      equal(lookup(z.kinds, z.back), "local"),
      lookup(z.sides, z.back, 0),
    ],
  });
  for (z of iter(wings)) {
    z.mainWing = a === z;
    z.delivery = andThen(equal(u, "R"), () => z === logistics);
  }
}

function entrances28(z) {
  let k;
  const t = z.t;
  const tag = plus(t, z.letter);
  const f = z.floors[0];
  const res = any(z.floors.map((a) => orElse(equal(a.use, "RES"), () => has(a, "part"))));
  let publicEdge = z.pub;
  let quiet = truth(res) ? z.quiet : "";
  const service = truth(f.log) ? orElse(z.back, () => z.veh) : "";
  const opts = Object.entries(z.sides).flatMap(([k, v]) =>
    v >= 10 && !equal(z.kinds[k], "shared") && !truth(starts(k, "Rim")) && !has([service, quiet], k)
      ? [k]
      : [],
  );
  if (truth(opts)) {
    publicEdge = extreme(opts, 1, {
      key: (k) => [
        !has(lookup(z.flow, k, []), 2),
        equal(k, z.pub),
        has(lookup(z.flow, k, []), 0),
        z.sides[k],
      ],
    });
  }
  if (has(["RES", "SHR"], f.use)) {
    publicEdge = orElse(z.quiet, () => "");
  }
  if (has(f, "side")) {
    publicEdge = f.side;
  }
  const special = {
    T260: ["A", "Plaza-05"],
    T463: ["A", "Plaza-05"],
    T136: ["P-151", "Plaza-06"],
    T318: ["L-139", "L-145", "H-031"],
    T704: ["Plaza-07", "P-791", "W--j2"],
    T659: ["L-355", "P-710", "L-355"],
    T353: ["L-183", "L-207"],
    T373: ["B", "B"],
  };
  if (has(special, t) && truth(z.stable) && ord(z.letter) - 65 < len(special[t])) {
    k = special[t].at(ord(z.letter) - 65);
    if (has(z.sides, k)) {
      publicEdge = k;
    }
    if (equal(t, "T318") && truth(res)) {
      k = ["L-139", "L-145", "L-140"].at(ord(z.letter) - 65);
      if (has(z.sides, k)) {
        quiet = k;
      }
    }
  }
  let office = "";
  if (!equal(f.use, "WRK") && truth(any(array(z.floors.slice(1)).map((a) => equal(a.use, "WRK"))))) {
    const cc = Object.entries(z.sides).flatMap(([k, v]) =>
      v >= 8 && !has([publicEdge, quiet, service], k) && !truth(starts(k, ["Rim", "H-"])) ? [k] : [],
    );
    office = extreme(cc, 1, {
      key: (k) => [!has(lookup(z.flow, k, []), 2), !has(lookup(z.flow, k, []), 1), z.sides[k]],
      default: "同面分门",
    });
    const key = lookup(
      {
        T463A: "L-224",
        T136B: "P-139",
        T373A: "P-395",
        T704B: "P-763",
        T704C: "P-761",
        T659B: "P-710",
        T659C: "L-355",
      },
      tag,
    );
    if (truth(z.stable) && has(z.sides, key)) {
      office = key;
    }
  }
  const notes = [];
  if (truth(res) && !truth(quiet)) {
    notes.push("住宅回家路径待核");
  }
  if (truth(z.gap) && z.gap < COURT_GAP_M) {
    notes.push("窄院复核");
  }
  if (truth(res) && z.depth > 20) {
    notes.push("复核深处采光");
  }
  if (truth(f.log) && !truth(z.back)) {
    notes.push("配送与散场冲突");
  }
  if (equal(t, "T704")) {
    notes.push("车行转运待核");
  }
  if (truth(lookup(z, "alternative"))) {
    notes.push("采用主导用途保底");
  }
  if (equal(z.pub, "no-edge")) {
    notes.push("未识别有效外街");
  }
  if (truth(res) && equal(f.use, "EDU")) {
    notes.push("住宅独立核心筒");
  }
  if (equal(f.use, "SHR") && z.area > 1200) {
    notes.push("共享面积待核");
  }
  if (equal(f.use, "CIV") && truth(res)) {
    notes.push("住宅隔声待核");
  }
  if (!truth(z.court)) {
    notes.push("无直接临院边");
  }
  if (truth(office) && has([publicEdge, "同面分门"], office)) {
    notes.push("办公同面分门");
  }
  if (has(lookup(z.flow, publicEdge, []), 2)) {
    notes.push("散场净带");
  }
  return { ground: publicEdge, home: quiet, work: office, back: service, review: notes };
}

module.exports = { face, prime, entrances28 };
