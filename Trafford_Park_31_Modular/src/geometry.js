// 共享几何运算 / Shared polygon and vector operations
"use strict";

const ClipperLib = require("../vendor/clipper");

// 与 GH 的 core28.py 对应。平面坐标单位为米，每个环不重复最后的起点。
// 一个多边形由 [外环, 洞1, 洞2, …] 组成。交、差、偏移采用原方案的 10⁻⁵ m 网格。
const S26 = 100000;

function _round26(x) {
  const i = Math.floor(x);
  return x - i === 0.5 ? i + (i & 1) : Math.round(x);
}

function _toClip26([X, Y]) {
  return { X, Y };
}

function _fromClip26({ X, Y }) {
  return [X, Y];
}
const pc26 = {
  CT_DIFFERENCE: ClipperLib.ClipType.ctDifference,
  CT_INTERSECTION: ClipperLib.ClipType.ctIntersection,
  JT_ROUND: ClipperLib.JoinType.jtRound,
  JT_MITER: ClipperLib.JoinType.jtMiter,
  ET_CLOSEDPOLYGON: ClipperLib.EndType.etClosedPolygon,
  Area(ring) {
    return ClipperLib.Clipper.Area(ring.map(_toClip26));
  },
  Orientation(ring) {
    return this.Area(ring) >= 0;
  },
  PointInPolygon(pt, ring) {
    return ClipperLib.Clipper.PointInPolygon(_toClip26(pt), ring.map(_toClip26));
  },
  CleanPolygon(ring, tolerance) {
    return ClipperLib.Clipper.CleanPolygon(ring.map(_toClip26), tolerance).map(_fromClip26);
  },
  PyclipperOffset(miter = 2, arc = 0.25) {
    const offset = new ClipperLib.ClipperOffset(miter, arc);
    return {
      AddPaths(rings, join, end) {
        offset.AddPaths(
          rings.map((r) => r.map(_toClip26)),
          join,
          end,
        );
      },
      Execute(delta) {
        const paths = [];
        offset.Execute(paths, delta);
        return paths.map((r) => r.map(_fromClip26));
      },
      Execute2(delta) {
        const tree = new ClipperLib.PolyTree();
        offset.Execute(tree, delta);
        return tree;
      },
    };
  },
};

function _rings26(polys) {
  const rings = [];
  for (const poly of polys) {
    poly.forEach((ring, index) => {
      const pts = ring.map(([x, y]) => [_round26(x * S26), _round26(y * S26)]);
      if (!pts.length) return;
      if (pc26.Orientation(pts) !== (index === 0)) pts.reverse();
      rings.push(pts);
    });
  }
  return rings;
}

function _read26(tree) {
  const polys = [];
  const back = (node) => node.Contour().map(({ X, Y }) => [X / S26, Y / S26]);

  function walk(node) {
    const children = node.Childs();
    if (node.Contour().length && !node.IsHole()) {
      polys.push([back(node), ...children.filter((c) => c.IsHole()).map(back)]);
    }
    children.forEach(walk);
  }
  walk(tree);
  return polys;
}

function _boolean26(a, b, op) {
  if (!a.length || (!b.length && op === pc26.CT_INTERSECTION)) return [];
  const clipper = new ClipperLib.Clipper(),
    tree = new ClipperLib.PolyTree();
  clipper.StrictlySimple = true;
  clipper.AddPaths(
    _rings26(a).map((r) => r.map(_toClip26)),
    ClipperLib.PolyType.ptSubject,
    true,
  );
  if (b.length)
    clipper.AddPaths(
      _rings26(b).map((r) => r.map(_toClip26)),
      ClipperLib.PolyType.ptClip,
      true,
    );
  const fill = ClipperLib.PolyFillType.pftNonZero;
  clipper.Execute(op, tree, fill, fill);
  return _read26(tree);
}

function _minus26(a, b) {
  return _boolean26(a, b, pc26.CT_DIFFERENCE);
}

function _both26(a, b) {
  return _boolean26(a, b, pc26.CT_INTERSECTION);
}

function _area26(poly) {
  return (
    _rings26([poly]).reduce((sum, r, i) => sum + Math.abs(pc26.Area(r)) * (i === 0 ? 1 : -1), 0) /
    (S26 * S26)
  );
}

function _len26(u) {
  return Math.hypot(u[0], u[1]);
}

function _sub26(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}

function _dot26(a, b) {
  return a[0] * b[0] + a[1] * b[1];
}

function _step26(a, u, t) {
  return [a[0] + t * u[0], a[1] + t * u[1]];
}

function _unit26(v) {
  const len = Math.max(1e-9, _len26(v));
  return [v[0] / len, v[1] / len];
}

function _ctr26(r) {
  return [0, 1].map((i) => r.reduce((sum, q) => sum + q[i], 0) / r.length);
}

function _segment26(x, a, b) {
  const u = _sub26(b, a);
  return _step26(
    a,
    u,
    Math.max(0, Math.min(1, _dot26(_sub26(x, a), u) / Math.max(1e-12, _dot26(u, u)))),
  );
}

function _distance26(poly, e) {
  return Math.min(...poly[0].map((x) => _len26(_sub26(_segment26(x, e.a, e.b), x))));
}

function _ray26(o, u, ring) {
  // 射线朝前第一次撞到的边就是出口，不能跳过凹进去的边界。
  const n = [-u[1], u[0]];
  let tmin = 1e8,
    a = ring[ring.length - 1],
    xa = _dot26(_sub26(a, o), n);
  for (const b of ring) {
    const xb = _dot26(_sub26(b, o), n);
    if ((xa <= 0 && xb > 0) || (xb <= 0 && xa > 0)) {
      const t = _dot26(_sub26(a, o), u) - (xa * _dot26(_sub26(b, a), u)) / (xb - xa);
      if (t > 0.00001 && t < tmin) tmin = t;
    }
    xa = xb;
    a = b;
  }
  return tmin;
}

function _minimum27(gg, threshold) {
  return (
    gg.length > 0 &&
    gg.every(
      (g) =>
        _area26(g) >= threshold &&
        g.every((ring) =>
          ring.every((v, i) => _len26(_sub26(v, ring[(i + ring.length - 1) % ring.length])) >= 0.006),
        ),
    )
  );
}

module.exports = {
  S26, pc26, _round26, _toClip26, _rings26, _read26, _minus26, _both26, _area26, _len26,
  _sub26, _dot26, _step26, _unit26, _ctr26, _segment26, _distance26, _ray26, _minimum27,
};
