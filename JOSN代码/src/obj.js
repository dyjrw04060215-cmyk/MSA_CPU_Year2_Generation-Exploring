// 按楼层功能分区导出 OBJ / Export an OBJ object for each floor region
"use strict";

// Step 15  导出米制 OBJ，Z 轴向上。每个楼层功能分区独立封闭，保留全部原平面角点。
// 导入时请选择支持凹多边形的工具，底面和顶面保留为整块多边形，侧面为四边形。
function toOBJ(plots) {
  const lines = ["# Trafford Park 31 | metres | Z up | one object per floor region", "s off"];
  let start = 1,
    index = 0;
  for (const p of plots) {
    for (const s of p.parts) {
      const floor = s.n0 === s.n1 ? s.n0 : s.n0 + "-" + s.n1;
      const name = [p.small ?? p.block, p.id, s.wing, s.use, "F" + floor, ++index]
        .join("_")
        .replace(/[^A-Za-z0-9_-]/g, "_");
      if (!s.poly?.length) throw new Error(name + " 缺少建筑轮廓");
      if (s.poly.length !== 1) throw new Error(name + " 含内孔，OBJ 导出前需对带孔封面进行三角剖分");
      if (!Number.isFinite(s.z0) || !Number.isFinite(s.z1) || s.z1 <= s.z0)
        throw new Error(name + " 楼层标高无效");
      const ring = s.poly[0].slice();
      const same = (a, b) => a[0] === b[0] && a[1] === b[1];
      if (ring.length && same(ring[0], ring[ring.length - 1])) ring.pop();
      const n = ring.length;
      if (
        n < 3 ||
        ring.some(
          (q, i) => !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || same(q, ring[(i + 1) % n]),
        )
      )
        throw new Error(name + " 轮廓退化");
      // 将平面轮廓统一为逆时针。上盖朝上，下盖朝下，每个侧面的法线朝外。
      const [x0, y0] = ring[0];
      const area2 = ring.reduce((a, [x, y], i) => {
        const [u, v] = ring[(i + 1) % n];
        return a + (x - x0) * (v - y0) - (u - x0) * (y - y0);
      }, 0);
      if (!Number.isFinite(area2) || area2 === 0) throw new Error(name + " 轮廓面积无效");
      if (area2 < 0) ring.reverse();
      lines.push("o " + name, "g " + name);
      for (const z of [s.z0, s.z1]) for (const [x, y] of ring) lines.push("v " + x + " " + y + " " + z);
      const bottom = ring.map((_, i) => start + i),
        top = bottom.map((i) => i + n);
      lines.push("f " + bottom.slice().reverse().join(" "), "f " + top.join(" "));
      for (let i = 0; i < n; ++i) {
        const j = (i + 1) % n;
        lines.push("f " + [bottom[i], bottom[j], top[j], top[i]].join(" "));
      }
      start += 2 * n;
    }
  }
  return lines.join("\n") + "\n";
}

module.exports = { toOBJ };
