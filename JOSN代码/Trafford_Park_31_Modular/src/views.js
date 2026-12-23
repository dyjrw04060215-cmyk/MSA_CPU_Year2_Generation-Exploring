// 按阶段读取结果 / Select a view from a completed solve
"use strict";

const ClipperLib = require("../vendor/clipper");
const { parameters } = require("../config/parameters");
const { PRIMARY_USE } = require("../config/design");
const { STEPS } = require("../config/steps");
const { S26, _round26, _toClip26, _rings26, _both26 } = require("./geometry");

function showStep(step, settings, design, plan, plots) {
  parameters({ Step: step });
  const title = step === -2 ? "历史对照 · 调整前" : step === -1 ? "历史对照 · 定稿后" : STEPS[step].name;
  const header = { step, title, units: "m", settings: { ...settings, Step: step } };
  if (step < 0) return { ...header, ...historyView(step, settings, design.history31, plan, plots) };
  if (step <= 7) return { ...header, ...planView(step, settings, design, plan) };
  const regions = plots.map((plot) => regionView(step, settings, plot));
  return step < 13 ? { ...header, regions } : { ...header, regions, palette: design.palette };
}

// 对局部范围裁剪平面图层，使用净地和共享带的外接框并向外扩 24 m。
function planView(step, settings, design, plan) {
  const C = ClipperLib;
  const corners = plan.plots.flatMap((p) => p.outer[0]).concat(plan.shared.flatMap((g) => g[0]));
  const bound = settings.Scope ? corners : design.frame31.boundary;
  const xs = bound.map((p) => p[0]),
    ys = bound.map((p) => p[1]),
    pad = settings.Scope ? 24 : 0;
  const minX = Math.min(...xs) - pad,
    minY = Math.min(...ys) - pad,
    maxX = Math.max(...xs) + pad,
    maxY = Math.max(...ys) + pad;
  const clipWindow = [
    [
      [
        [minX, minY],
        [maxX, minY],
        [maxX, maxY],
        [minX, maxY],
      ],
    ],
  ];

  function visible(r) {
    return !(
      r.every((p) => p[0] < minX) ||
      r.every((p) => p[0] > maxX) ||
      r.every((p) => p[1] < minY) ||
      r.every((p) => p[1] > maxY)
    );
  }

  function crop(polys, force = false) {
    if (!settings.Scope && !force) return polys;
    return polys.flatMap((g) => (visible(g[0]) ? _both26([g], clipWindow) : []));
  }

  function strokes(axes) {
    if (!settings.Scope) return axes;
    const results = [];
    for (const [id, width, xy] of axes) {
      if (!visible(xy)) continue;
      const clip = new C.Clipper(),
        tree = new C.PolyTree();
      clip.AddPath(
        xy.map(([x, y]) => ({ X: _round26(x * S26), Y: _round26(y * S26) })),
        C.PolyType.ptSubject,
        false,
      );
      clip.AddPaths(
        _rings26(clipWindow).map((r) => r.map(_toClip26)),
        C.PolyType.ptClip,
        true,
      );
      if (
        !clip.Execute(
          C.ClipType.ctIntersection,
          tree,
          C.PolyFillType.pftNonZero,
          C.PolyFillType.pftNonZero,
        )
      )
        continue;
      for (const path of C.Clipper.OpenPathsFromPolyTree(tree))
        if (path.length > 1) results.push([id, width, path.map((p) => [p.X / S26, p.Y / S26])]);
    }
    return results;
  }
  const view = {
    frame: crop([[design.frame31.boundary]]),
    water: crop(design.frame31.water),
    keep: crop(design.frame31.keep),
    tracks: design.rail29.items
      .filter((s) => s.kind !== "conflict")
      .flatMap((s) => crop([s.poly], true).map((poly) => ({ kind: s.kind, poly, rgb: s.rgb }))),
  };
  if (step >= 1)
    Object.assign(view, {
      reserve: crop(plan.reserve),
      protect: crop(plan.protect),
      land: crop(plan.land),
    });
  if (step >= 2) view.axes = { primary: strokes(plan.axes.primary) };
  if (step >= 3) view.axes.secondary = strokes(plan.axes.secondary);
  if (step >= 4) view.axes.local = strokes(plan.axes.local);
  if (step >= 5) {
    view.axes.walk = strokes(plan.axes.walk);
    view.roadArea = crop(design.controls31.base);
  }
  if (step === 6) view.blocks = plan.blocks;
  if (step === 7) {
    view.shared = plan.shared;
    view.lots = plan.plots.map((p) => ({ block: p.small, id: p.id, poly: p.outer }));
  }
  return view;
}

// 历史对照记录了部分地块的调整，编号取自当前范围。
function historyView(step, settings, history, plan, plots) {
  if (step === -2) {
    const ids = new Set(plots.map((p) => p.id));
    return {
      previous: history.oldGeo.filter((_, i) => !settings.Scope || ids.has(history.changed[i])),
      retired: settings.Scope ? [] : history.open,
    };
  }
  return {
    reserve: plan.reserve,
    adjusted: plots.filter((p) => history.revisedIds.includes(p.id)).map((p) => [p.id, p.outer]),
    routes: history.routes,
  };
}

// 13、14 都显示已退让的首层。退让前的快照在 city.before 中。
function floorView(step, settings, plot) {
  const floor = step === 15 ? settings.Floor : 1;
  const parts = plot.parts
    .filter((part) => !floor || part.n0 === floor)
    .map((part) => ({ ...part, displayUse: settings.UseMap ? PRIMARY_USE[plot.dominant] : part.use }));
  const row = {
    dominant: plot.dominant,
    criteria: plot.criteria,
    wings: plot.wings,
    parts,
    paths: plot.paths,
  };
  if (step === 14 || (step === 15 && floor < 2)) row.released = plot.arcade;
  return row;
}

function regionView(step, settings, plot) {
  const row = {
    block: plot.small,
    id: plot.id,
    outer: plot.outer,
    green: plot.green,
    layout: plot.layout,
  };
  switch (step) {
    case 8:
      Object.assign(row, { case: plot.case, reason: plot.policy, doors: plot.doors });
      break;
    case 9:
      Object.assign(row, { blank: plot.blank, court: plot.court || [], apron: plot.apron || 0 });
      break;
    case 10:
      Object.assign(row, { envelope: plot.envelope, inset: plot.inset });
      break;
    case 11:
      Object.assign(row, {
        inset: plot.inset,
        axes: plot.axes,
        knives: plot.knives,
        paths: plot.paths,
        links: plot.links,
      });
      break;
    case 12:
      Object.assign(row, { pieces: plot.pieces, removed: plot.cut, paths: plot.paths });
      break;
    default:
      Object.assign(row, floorView(step, settings, plot));
  }
  if (settings.Phase) row.flowEdges = plot.mark[settings.Phase - 1];
  return row;
}

module.exports = { showStep };
