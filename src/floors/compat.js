// 原 Python 规则的迭代、排序与舍入 / Iteration, ordering and rounding for the original Python rules
"use strict";

const { _len26, _sub26 } = require("../geometry");

// 沿用原 Python 求解器的迭代、空集合判断、数值舍入与几何索引。
const arr = Array.isArray;
const iter = (x) => (typeof x === "string" || arr(x) || x instanceof Set ? x : Object.keys(x));
const array = (x) => Array.from(iter(x));
const len = (x) =>
  x instanceof Set ? x.size : arr(x) || typeof x === "string" ? x.length : Object.keys(x).length;
const truth = (x) => !!x && (typeof x !== "object" || len(x) > 0);
const andThen = (x, f) => (truth(x) ? f() : x),
  orElse = (x, f) => (truth(x) ? x : f());
const starts = (x, keys) => (arr(keys) ? keys.some((k) => x.startsWith(k)) : x.startsWith(keys));
const lookup = (x, k, alt = null) => (Object.hasOwn(x, k) ? x[k] : alt);
const take = (x, k, alt = null) => {
  const v = lookup(x, k, alt);
  delete x[k];
  return v;
};
const plus = (x, y) => (arr(x) ? x.concat(y) : x + y);
const times = (x, y) =>
  typeof x === "string"
    ? x.repeat(Math.max(0, y))
    : typeof y === "string"
      ? y.repeat(Math.max(0, x))
      : x * y;
const ord = (s) => s.charCodeAt(0);

function equal(a, b) {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== "object" || typeof b !== "object") return false;
  if (a instanceof Set) return b instanceof Set && a.size === b.size && [...a].every((x) => has(b, x));
  if (arr(a)) return arr(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]));
  return (
    Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => equal(a[k], b[k]))
  );
}

function has(container, v) {
  if (typeof container === "string") return container.includes(v);
  if (arr(container))
    return typeof v !== "object" ? container.includes(v) : container.some((x) => equal(v, x));
  if (container instanceof Set)
    return container.has(v) || (typeof v === "object" && [...container].some((x) => equal(x, v)));
  return Object.hasOwn(container, v);
}
const makeSet = (values = []) => new Set(iter(values));
const grouped = () => new Proxy({}, { get: (x, k) => x[k] ?? (x[k] = []) });
const Counter = (data = {}) => new Proxy({ ...data }, { get: (x, k) => x[k] ?? 0 });
const next = (x, other = null) => (x.length ? x[0] : other);
const zip = (...a) => Array.from({ length: Math.min(...a.map(len)) }, (_, i) => a.map((v) => v[i]));
const enumerate = (x, start = 0) => array(x).map((v, i) => [i + start, v]);
const sum = (x) => array(x).reduce((a, b) => a + Number(b), 0);
const all = (x) => array(x).every(truth),
  any = (x) => array(x).some(truth);
const reversed = (x) => array(x).reverse();

function range(a, b, step = 1) {
  if (b === undefined) {
    b = a;
    a = 0;
  }
  return Array.from({ length: Math.max(0, Math.ceil((b - a) / step)) }, (_, i) => a + i * step);
}

function compare(x, y) {
  if (arr(x) && arr(y)) {
    for (let j = 0; j < Math.min(x.length, y.length); j++) {
      const c = compare(x[j], y[j]);
      if (c) return c;
    }
    return x.length - y.length;
  }
  return x < y ? -1 : x > y ? 1 : 0;
}
const sortBy = (xs, { key = (x) => x, reverse = false } = {}) =>
  xs.sort((x, y) => (reverse ? -1 : 1) * compare(key(x), key(y)));
const pySorted = (xs, opts) => sortBy(array(xs), opts);

function extreme(xs, sign, opts = {}) {
  let seen = false,
    value,
    rank;
  for (const item of iter(xs)) {
    const v = opts.key ? opts.key(item) : item;
    if (!seen || sign * compare(v, rank) > 0) {
      seen = true;
      value = item;
      rank = v;
    }
  }
  if (!seen && !Object.hasOwn(opts, "default")) throw Error("没有可用候选");
  return seen ? value : opts.default;
}

function round(x, n = 0) {
  const m = 10 ** n,
    v = Math.abs(x),
    a = v * m,
    base = Math.floor(a);
  if (a - base !== 0.5) return (Math.sign(x) * Math.round(a)) / m;
  // 不将十进制显示恰好为 .5 的二进制近似量一律向上舍入。
  if (n && !Number.isInteger(v * 2 ** (n + 1))) return Number(x.toFixed(n));
  return (Math.sign(x) * (base + (base % 2))) / m;
}

function accurateSum(numbers) {
  const partials = [];
  for (let a of numbers) {
    let j = 0;
    for (let b of partials) {
      if (Math.abs(b) > Math.abs(a)) [a, b] = [b, a];
      const hi = a + b,
        lo = b - (hi - a);
      if (lo) partials[j++] = lo;
      a = hi;
    }
    partials.length = j;
    partials.push(a);
  }
  return partials.reduceRight((a, b) => a + b, 0);
}
const math = {
  pi: Math.PI,
  dist: (a, b) => _len26(_sub26(a, b)),
  fsum: accurateSum,
  prod: (xs) => xs.reduce((a, b) => a * b, 1),
};
const itertools = {
  product: (...groups) =>
    groups.reduce((all, xs) => all.flatMap((a) => xs.map((x) => [...a, x])), [[]]),
};

module.exports = {
  iter, array, len, truth, andThen, orElse, starts, lookup, take, plus, times, ord,
  equal, has, makeSet, grouped, Counter, next, zip, enumerate, sum, all, any, reversed,
  range, sortBy, pySorted, extreme, round, math, itertools,
};
