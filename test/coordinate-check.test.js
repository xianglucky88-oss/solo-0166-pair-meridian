import test from 'node:test';
import assert from 'node:assert/strict';
import {
  objective,
  finiteDifference,
  checkCoordinate,
  coordinateCheck,
  verifyCoordinate,
  probeCoordinate,
  finiteDifferenceReport,
} from '../src/index.js';

const close = (actual, expected, eps = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} not close to ${expected} (eps ${eps})`);

// Multi-candidate batch so every coordinate has a real full-batch loss signal.
const batch = {
  shards: [{
    name: 'core',
    left: [
      { id: 'sat', vector: [5, 0, 0] },
      { id: 'big', vector: [1e12, 1, 0] },
      { id: 'plain', vector: [1, 2, 3], weight: 2 },
    ],
    right: [
      { id: 'r1', vector: [1, 0, 0] },
      { id: 'r2', vector: [0, 1, 0] },
      { id: 'r3', vector: [0, 0, 1] },
    ],
  }],
  positives: [['sat', 'r1'], ['big', 'r2'], ['plain', 'r1'], ['plain', 'r2']],
};

const analytic = Object.fromEntries(
  objective(batch).gradients.flatMap(shard => shard.left).map(row => [row.id, row.gradient]),
);

test('verified report rates the change by the actual coordinate span and matches analytic gradient', () => {
  const report = checkCoordinate(batch, { side: 'left', id: 'plain', axis: 1 }, 1e-5);
  assert.equal(report.status, 'verified');
  assert.equal(report.ok, true);
  assert.equal(report.verifiable, true);
  assert.ok(report.minusCoordinate < report.originalCoordinate);
  assert.ok(report.plusCoordinate > report.originalCoordinate);
  assert.notEqual(report.minusCoordinate, report.originalCoordinate);
  assert.notEqual(report.plusCoordinate, report.originalCoordinate);
  assert.equal(report.span, report.plusCoordinate - report.minusCoordinate);
  assert.equal(
    report.rate,
    (report.lossPlus - report.lossMinus) / (report.plusCoordinate - report.minusCoordinate),
  );
  close(report.rate, analytic.plain[1], 2e-7);
  assert.equal(typeof report.rate, 'number');
  assert.ok(Number.isFinite(report.rate));
  JSON.stringify(report);
});

test('tiny but nonzero loss changes are not collapsed to zero', () => {
  const report = checkCoordinate(batch, { side: 'left', id: 'plain', axis: 0 }, 1e-9);
  assert.equal(report.status, 'verified');
  assert.notEqual(report.lossDelta, 0);
  assert.notEqual(report.rate, 0);
  assert.equal(report.lossesEqual, false);
  assert.equal(report.changeKind, 'nonzero-loss-change');
  close(report.rate, analytic.plain[0], 1e-6);
});

test('axis-aligned saturated radial coordinate is a verified exact-zero loss change', () => {
  const report = checkCoordinate(batch, { side: 'left', id: 'sat', axis: 0 }, 1e-5);
  assert.equal(report.status, 'verified');
  assert.equal(report.lossesEqual, true);
  assert.equal(report.exactEqual, true);
  assert.equal(report.changeKind, 'exact-equal-losses');
  assert.equal(report.rate, 0);
  assert.equal(report.lossDelta, 0);
  assert.notEqual(report.minusCoordinate, 5);
  assert.notEqual(report.plusCoordinate, 5);
  close(analytic.sat[0], 0, 0);

  const tangential = checkCoordinate(batch, { side: 'left', id: 'sat', axis: 1 }, 1e-5);
  assert.equal(tangential.status, 'verified');
  assert.equal(tangential.lossesEqual, false);
  close(tangential.rate, analytic.sat[1], 2e-7);
});

test('large coordinate inside a too-tight bound is explicitly unverifiable', () => {
  const report = checkCoordinate(batch, { side: 'left', id: 'big', axis: 0 }, 1e-5);
  assert.equal(report.status, 'unverifiable');
  assert.equal(report.ok, false);
  assert.equal(report.verified, false);
  assert.equal(report.verifiable, false);
  assert.equal(report.rate, null);
  assert.equal(report.reasons.minus, 'coordinate-unchanged');
  assert.equal(report.reasons.plus, 'coordinate-unchanged');
  assert.match(report.message, /Cannot verify/);
  JSON.stringify(report);

  for (const fn of [coordinateCheck, verifyCoordinate, probeCoordinate, finiteDifferenceReport]) {
    assert.equal(fn(batch, { side: 'left', id: 'big', axis: 0 }, 1e-5).status, 'unverifiable');
  }
  assert.throws(
    () => finiteDifference(batch, { side: 'left', id: 'big', axis: 0 }, {}, 1e-5),
    /Cannot verify/,
  );
});

test('large coordinate with an adequate bound verifies at the reached coordinates', () => {
  const report = checkCoordinate(batch, { side: 'left', id: 'big', axis: 0 }, 1e-2);
  assert.equal(report.status, 'verified');
  assert.notEqual(report.minusCoordinate, 1e12);
  assert.notEqual(report.plusCoordinate, 1e12);
  assert.ok(Math.abs(report.minusCoordinate - 1e12) <= 1e-2 * 1.01);
  assert.ok(Math.abs(report.plusCoordinate - 1e12) <= 1e-2 * 1.01);
  assert.equal(report.rate, (report.lossPlus - report.lossMinus) / report.span);
});

test('shard order does not change the targeted identity or reached coordinates', () => {
  const shuffled = {
    ...batch,
    shards: [{
      name: 'core',
      left: [...batch.shards[0].left].reverse(),
      right: [...batch.shards[0].right].reverse(),
    }],
  };
  const first = checkCoordinate(batch, { side: 'left', id: 'plain', axis: 1 }, 1e-5);
  const second = checkCoordinate(shuffled, { side: 'left', id: 'plain', axis: 1 }, 1e-5);
  assert.equal(second.target.id, 'plain');
  assert.equal(second.shard, 'core');
  assert.equal(second.originalCoordinate, first.originalCoordinate);
  assert.equal(second.minusCoordinate, first.minusCoordinate);
  assert.equal(second.plusCoordinate, first.plusCoordinate);
  close(second.rate, first.rate, 1e-9);

  const split = {
    shards: [
      { name: 'west', left: [{ id: 'u', vector: [1, 2, 3] }], right: [{ id: 'b', vector: [2, 2, 1] }] },
      { name: 'north', left: [{ id: 'w', vector: [-1, 2, 2] }], right: [{ id: 'a', vector: [1, 1, 3] }] },
    ],
    positives: [['u', 'a'], ['u', 'b']],
  };
  const ordered = checkCoordinate(split, { side: 'left', id: 'w', axis: 1 }, 1e-5);
  const reorderedShards = checkCoordinate(
    { ...split, shards: [...split.shards].reverse() },
    { side: 'left', id: 'w', axis: 1 },
    1e-5,
  );
  assert.equal(reorderedShards.shard, 'north');
  close(reorderedShards.rate, ordered.rate, 1e-9);
});

test('invalid targets and amplitudes are rejected before calculation', () => {
  assert.throws(() => checkCoordinate(batch, { side: 'middle', id: 'plain', axis: 0 }, 1e-5), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'ghost', axis: 0 }, 1e-5), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'plain', axis: 9 }, 1e-5), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'plain', axis: -1 }, 1e-5), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'plain', axis: 0 }, 0), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'plain', axis: 0 }, -1e-5), RangeError);
  assert.throws(() => checkCoordinate(batch, { side: 'left', id: 'plain', axis: 0 }, Number.NaN), RangeError);
  assert.throws(() => finiteDifference(batch, { side: 'right', id: 'missing', axis: 0 }), RangeError);
});

test('finiteDifference keeps returning numbers and supports report mode', () => {
  const numeric = finiteDifference(batch, { side: 'left', id: 'plain', axis: 2 });
  assert.equal(typeof numeric, 'number');
  assert.ok(Number.isFinite(numeric));

  const report = finiteDifference(batch, { side: 'left', id: 'plain', axis: 2 }, { report: true }, 1e-5);
  assert.equal(report.status, 'verified');
  assert.ok(Math.abs(report.rate - numeric) < 1e-12);

  const configReport = finiteDifference(
    batch,
    { side: 'left', id: 'plain', axis: 2 },
    { report: true, amplitude: 1e-4 },
  );
  assert.equal(configReport.status, 'verified');
  assert.equal(configReport.amplitude, 1e-4);
});

test('all 21 shipped-demo coordinates still agree with the analytic gradients', () => {
  const input = {
    shards: [
      { name: 'west', left: [{ id: 'u', vector: [1, 2, 3], weight: 2 }, { id: 'v', vector: [2, 1, 1] }], right: [{ id: 'b', vector: [2, 2, 1] }] },
      { name: 'north', left: [{ id: 'w', vector: [-1, 2, 2], weight: 0 }], right: [{ id: 'a', vector: [1, 1, 3] }, { id: 'c', vector: [1, 0, 2] }, { id: 'd', vector: [-1, 1, 0] }] },
    ],
    positives: [['u', 'a'], ['u', 'b'], ['v', 'c']],
    exclusions: [['v', 'd']],
  };
  const result = objective(input);
  let count = 0;
  for (const shard of result.gradients) {
    for (const side of ['left', 'right']) {
      for (const row of shard[side]) {
        row.gradient.forEach((gradient, axis) => {
          const fd = finiteDifference(input, { side, id: row.id, axis });
          assert.ok(Math.abs(fd - gradient) < 2e-8,
            `${side}/${row.id}[${axis}] fd=${fd} analytic=${gradient}`);
          count += 1;
        });
      }
    }
  }
  assert.equal(count, 21);
});
