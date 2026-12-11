"use strict";
const assert = require("assert");
const { impermanentLoss, planPosition } = require("./app.js");

// IL anchors (constant-product 50/50)
assert.strictEqual(impermanentLoss(1), 0);
assert.ok(Math.abs(impermanentLoss(2) - -0.05719095841793663) < 1e-12, "2x IL ≈ -5.72%");
assert.ok(Math.abs(impermanentLoss(0.5) - impermanentLoss(2)) < 1e-12, "IL symmetric in log price");
assert.ok(Math.abs(impermanentLoss(4) - -0.2) < 1e-12, "4x IL = -20%");
assert.strictEqual(impermanentLoss(0), -1);

// Plan math: $1,000 into $42M reserve, $18.5M daily volume, 0.25% fee, 30 days, +50%
const p = planPosition({ sizeUsd: 1000, reserveUsd: 42000000, volume24hUsd: 18500000,
  feeTierPct: 0.25, days: 30, priceMovePct: 50 });
assert.ok(Math.abs(p.share - 1000 / 42001000) < 1e-15);
assert.ok(Math.abs(p.dailyFees - p.share * 18500000 * 0.0025) < 1e-9);
assert.ok(Math.abs(p.fees - p.dailyFees * 30) < 1e-9);
assert.ok(Math.abs(p.ilPct - impermanentLoss(1.5)) < 1e-15);
assert.ok(Math.abs(p.net - (p.fees + p.ilUsd)) < 1e-9);
assert.ok(p.breakEvenDays > 0 && Number.isFinite(p.breakEvenDays));

// Zero volume never breaks even; zero move has zero IL
const q = planPosition({ sizeUsd: 500, reserveUsd: 100000, volume24hUsd: 0,
  feeTierPct: 0.3, days: 10, priceMovePct: 100 });
assert.strictEqual(q.fees, 0);
assert.strictEqual(q.breakEvenDays, Infinity);
const r = planPosition({ sizeUsd: 500, reserveUsd: 100000, volume24hUsd: 50000,
  feeTierPct: 0.3, days: 10, priceMovePct: 0 });
assert.strictEqual(r.ilUsd, 0);
assert.ok(r.net > 0);

console.log("All PoolCompass math tests passed.");
