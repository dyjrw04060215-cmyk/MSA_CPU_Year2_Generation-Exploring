"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { generate, toOBJ } = require("../Trafford_Park_31.js");

// 前四项测试共用同一街坊。 / The first four tests share one block solve.
const city = generate({ Scope: 1, Small: 508, Step: 11, Floor: 1 });

test("街坊、净地与巷道对应 / Block, plot and lane views agree", () => {
  assert.deepEqual(Object.keys(city.show(6).blocks), ["T508"]);
  const { lots } = city.show(7);
  const { regions } = city.show(11);
  assert.ok(lots.length > 0);
  assert.deepEqual(regions.map((r) => r.id), lots.map((lot) => lot.id));
  assert.equal(regions.flatMap((r) => r.paths).length, city.summary.lanes);
});

test("切换阶段保留默认视图 / Switching steps preserves the default view", () => {
  assert.equal(city.show().step, 11);
  const recess = city.show(14);
  assert.equal(recess.settings.Step, 14);
  assert.ok(recess.regions.every((r) => Array.isArray(r.released)));
  assert.equal(city.show().step, 11);
});

test("首层与全楼 OBJ 各自匹配分区 / Ground and full OBJ exports match their floor regions", () => {
  const { regions } = city.show(15);
  const ground = regions.flatMap((r) => r.parts);
  const all = city.plots.flatMap((p) => p.parts);
  assert.ok(ground.length > 0 && ground.length < all.length);
  assert.ok(ground.every((part) => part.n0 === 1));
  assert.equal(ground.length, all.filter((part) => part.n0 === 1).length);
  assert.equal(all.length, city.summary.floorParts);

  for (const [plots, parts] of [[regions, ground], [city.plots, all]]) {
    const obj = toOBJ(plots);
    assert.equal(obj.match(/^o /gm)?.length, parts.length);
    assert.match(obj, /^v /m);
    assert.match(obj, /^f /m);
  }
});

test("拒绝无效阶段 / Invalid steps are rejected", () => {
  for (const step of [-3, 16, 1.5, "11"]) {
    assert.throws(() => city.show(step), RangeError);
  }
});

test("样段 19 能生成混合用途首层 / Sample 19 produces mixed-use ground floors", () => {
  const sample = generate({ Scope: 2, Sample: 19, Size: 3, Width: 5, Floor: 1 });
  const plots = sample.show(15).regions;
  assert.ok(sample.summary.blocks > 1);
  assert.equal(plots.length, sample.summary.plots);
  assert.ok(plots.some(({ parts }) => {
    const uses = new Set(parts.map((part) => part.use));
    return uses.has("RET") && uses.has("LOG");
  }));
});
