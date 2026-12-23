// 主导用途与服务覆盖 / Dominant use and neighbourhood services
"use strict";

const { USE_GROUPS } = require("../../config/design");
const {
  iter, array, len, truth, andThen, orElse, starts, lookup, plus, equal, has, next, all,
  any, range, pySorted, extreme, round,
} = require("./compat");

function program28(plots, network) {
  const blockInfo = network.blocks;
  const blockIds = pySorted(blockInfo);
  for (const t of iter(blockIds)) {
    classify(t, network);
  }
  district(blockInfo, blockIds);
  for (const p of iter(plots)) {
    const r = blockInfo[p.small];
    p.dominant = r.use;
    p.criteria = Object.fromEntries(
      [
        "use",
        "why",
        "st",
        "sd",
        "river",
        "priv",
        "resnear",
        "hits",
        "plaza",
        "gate",
        "service",
        "main",
        "zone",
      ].map((k) => [k, r[k]]),
    );
    p.criteria.nearUse = Object.fromEntries(
      USE_GROUPS.map((u) => [
        u,
        round(
          extreme(
            orElse(
              Object.entries(r.adj).flatMap(([k, d]) =>
                !equal(k, p.small) && equal(blockInfo[k].use, u) ? [d] : [],
              ),
              () => [600.0],
            ),
            -1,
          ),
          1,
        ),
      ]),
    );
  }
  return plots;
}

// 按邻里私密性、锚点、人流、配送条件和通勤距离依次判定用途。
function classify(t, { blocks: blockInfo, hubs, labels }) {
  const a = blockInfo[t];
  const net = a.net;
  const typ = a.case;
  const fr = a.frontage;
  const zone = a.zone;
  const [day, pre, out] = a.near;
  const live = day <= 45;
  const event = extreme([pre, out], -1) <= 45;
  const exit = out <= 45;
  const station = extreme(hubs, -1, { key: (k) => net[k] });
  const sd = net[station];
  const dest = extreme(["TCn", "TC", "TP"], -1, { key: (k) => net[k] });
  const shop = net[dest];
  const junction = extreme(["PK", "V", "bx", "villageS"], -1, { key: (k) => net[k] });
  const jd = net[junction];
  const pp = next(
    Object.entries(fr).flatMap(([k, v]) => (truth(starts(k, "Plaza-")) && v >= 14 ? [k] : [])),
    "",
  );
  const main = next(
    ["primary", "secondary", "local"].filter((k) => lookup(a.roles, k, 0) >= 25),
    "walk",
  );
  const service = orElse(
    lookup(a.roles, "local", 0) >= 18,
    () => lookup(a.roles, "secondary", 0) >= 25,
  );
  const trunk = has(["primary", "secondary"], main);
  const river = a.wfront <= 50;
  const gate = a.gate;
  const anchors = range(a.resnear);
  Object.assign(a, { main, st: station, sd, plaza: pp, gate, service, resnear: len(anchors), river });

  function ret(key, reason) {
    Object.assign(a, { use: key, why: reason });
  }
  if (truth(a.priv)) {
    return ret("H", "共享巷连接两侧住户，保留住宅院落");
  }
  if (equal(typ, "F2")) {
    return ret("H", "安静住宅组团，出入口朝向生活街巷");
  }
  if (net.IWM <= 205 || equal(pp, "Plaza-10") || extreme([net.Media, net.Lowry], -1) <= 160) {
    return ret("V", "博物馆与桥头步行联系，承接展览和文化活动");
  }
  if (gate <= 205 || has(["Plaza-07", "Plaza-08"], pp)) {
    return ret("V", "球场前场优先日常运动及比赛服务");
  }
  if (equal(typ, "B1") && !truth(event) && !truth(trunk) && extreme([pre, out], -1) >= 72) {
    return ret("E", "原型有独立教学侧院，避开赛事直达段");
  }
  if (equal(typ, "B1") && !truth(event) && extreme([pre, out], -1) >= 72) {
    return ret("E", "教学侧院保留，接送须转向低等级道路");
  }
  if (
    (has(["Plaza-06", "Plaza-03"], pp) ||
      has(fr, "Forecourt-01") ||
      shop <= 210 ||
      (shop <= 400 && (truth(live) || truth(trunk)))) &&
    truth(service)
  ) {
    return ret("R", "商场站点或前场日常客源，另侧可接配送");
  }
  if (equal(typ, "D1") && truth(service)) {
    return ret("R", "市场入口与指定后勤边分开，服务日常消费");
  }
  if (equal(typ, "E1") && !truth(event) && (len(anchors) >= 4 || truth(live))) {
    return ret("C", "两街通院，组织社区服务和日常步行");
  }
  if (
    (has(["Plaza-04", "Plaza-09", "Plaza-02", "Plaza-00", "Plaza-01"], pp) ||
      (has(["V", "WF"], station) && sd <= 240 && truth(live))) &&
    truth(service) &&
    (!truth(trunk) || !equal(station, "PK")) &&
    (!equal(typ, "C1") || !truth(trunk))
  ) {
    return ret("R", "节点停留与日常步行叠加，有独立配送侧");
  }
  if (
    truth(event) &&
    (equal(zone, "M") || truth(exit)) &&
    (gate <= 420 || net.j2 < 145 || (truth(river) && net.IWM <= 420))
  ) {
    return ret("V", "赛时集散或文化路径，日常以体育文化活动维持");
  }
  if (
    truth(event) &&
    equal(zone, "M") &&
    extreme([net.V, net.j2], -1) <= 250 &&
    truth(service) &&
    truth(live) &&
    equal(typ, "A1")
  ) {
    return ret("R", "西向到达线与日常节点共用，面向公众的餐饮零售");
  }
  if (equal(pp, "Plaza-01") && truth(service) && !truth(river) && equal(typ, "A1")) {
    return ret("R", "南部换向广场，日常零售和餐饮可独立配送");
  }
  const transverse = a.transverse;
  if (
    equal(main, "primary") &&
    truth(transverse) &&
    lookup(a.roles, "secondary", 0) >= 28 &&
    truth(service) &&
    truth(live) &&
    (len(anchors) >= 8 || truth(pp)) &&
    !truth(exit)
  ) {
    return ret("R", "主次路交会，居民日常客源或站前停留，可从侧面组织配送");
  }
  if (
    sd > 520 &&
    jd > 320 &&
    len(anchors) >= 8 &&
    !truth(event) &&
    lookup(fr, "B", 0) >= 25 &&
    equal(typ, "A1") &&
    truth(service)
  ) {
    return ret("H", "B 路远站段，深处留住宅，生活入口朝侧巷");
  }
  if (sd <= 420 || jd <= 255) {
    return ret("O", plus(labels[sd <= 420 ? station : junction], "可达，优先通勤就业"));
  }
  if (
    equal(main, "primary") ||
    (equal(main, "secondary") && (truth(live) || sd < 650 || jd < 450)) ||
    (truth(live) && !truth(river))
  ) {
    return ret("O", "日常通行界面支持办公与工作室");
  }
  if ((truth(river) && net.IWM <= 470) || (equal(zone, "M") && (gate < 480 || net.IWM <= 425))) {
    return ret("V", "滨水文化或球场过渡带，安排文体活动");
  }
  if (equal(typ, "E1") && !truth(exit)) {
    return ret("C", "公共穿院可服务邻里");
  }
  if (
    equal(zone, "M") ||
    (truth(live) && len(anchors) < 3) ||
    (truth(exit) && !truth(service)) ||
    (truth(exit) && truth(any(array(a.hits[2]).map((q) => has(a.doors, q)))))
  ) {
    return ret("O", "赛事外围保留平日就业，避免住宅门厅正对人流");
  }
  return ret("H", "支路或安静水岸，保留住宅与日常生活");
}

// 检查学校与社区服务的覆盖，避免遗漏住区或重复布点。
function district(blockInfo, blockIds) {
  let t;

  function radius(t, u) {
    return lookup(blockInfo[t].adj, u, 1000000.0);
  }
  const edu = Object.entries(blockInfo).flatMap(([t, x]) => (equal(x.use, "E") ? [t] : []));

  function safe(t) {
    const r = blockInfo[t];
    return andThen(!truth(r.priv), () =>
      andThen(equal(r.main, "local"), () =>
        andThen(lookup(r.roles, "walk", 0) > 35, () =>
          andThen(r.area >= 7200, () =>
            andThen(extreme(r.near.slice(1), -1) >= 100, () =>
              andThen(r.resnear >= 6, () =>
                andThen(has(["H", "C", "O"], r.use), () =>
                  andThen(r.sd > 320, () =>
                    andThen(any(array(r.doors).map((k) => starts(k, "P-"))), () =>
                      any(array(r.doors).map((k) => starts(k, "L-"))),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
  for (t of iter(
    pySorted(
      blockIds.filter((t) => truth(safe(t))),
      { key: (t) => [-blockInfo[t].resnear, -blockInfo[t].area] },
    ),
  )) {
    if (truth(all(array(edu).map((u) => radius(t, u) > 510)))) {
      edu.push(t);
      Object.assign(blockInfo[t], {
        use: "E",
        why: "住宅组团远离既有教育候选，预留教育用地并复核接送口",
      });
    }
  }
  const community = [];
  for (t of iter(
    pySorted(
      blockIds.filter((t) => equal(blockInfo[t].use, "C")),
      { key: (t) => [!equal(t, "T373"), -blockInfo[t].resnear, blockInfo[t].near[0]] },
    ),
  )) {
    const v = blockInfo[t];
    if (truth(all(array(community).map((u) => radius(t, u) > 240)))) {
      community.push(t);
      continue;
    }
    if (v.sd <= 420 || (equal(v.main, "primary") && v.resnear < 8)) {
      Object.assign(v, { use: "O", why: "附近已有通院服务点，保留公共穿行并补充日常办公" });
    } else {
      Object.assign(v, { use: "H", why: "附近已有社区中心，住宅主导并保留公共院通行" });
    }
  }
  for (t of iter(
    pySorted(
      blockIds.filter(
        (t) =>
          equal(blockInfo[t].use, "H") &&
          !truth(blockInfo[t].priv) &&
          blockInfo[t].resnear >= 6 &&
          !truth(blockInfo[t].hits[2]) &&
          !equal(blockInfo[t].main, "primary") &&
          len(blockInfo[t].doors) >= 2 &&
          !equal(blockInfo[t].case, "F2"),
      ),
      { key: (t) => -blockInfo[t].resnear },
    ),
  )) {
    if (truth(all(array(community).map((u) => radius(t, u) > 440)))) {
      community.push(t);
      Object.assign(blockInfo[t], { use: "C", why: "补住宅邻里服务空缺，利用两侧独立到达条件" });
    }
  }
}

module.exports = { program28 };
