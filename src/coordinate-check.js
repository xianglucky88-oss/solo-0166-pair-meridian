import { denseReference } from './reference.js';
import { placedCoordinate } from './perturbation.js';

// Default probe magnitude, matching the historical finite-difference step.
export const DEFAULT_CHECK_AMPLITUDE = 1e-5;

// The embedding reader rejects coordinates beyond this bound; a probe that
// lands outside it can never produce a legal full-batch loss.
export const MAX_EMBEDDING_COORDINATE = 1e100;

export const CHECK_STATUSES = { VERIFIED: 'verified', UNVERIFIABLE: 'unverifiable' };

const SIDES = ['left', 'right'];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Accept the several natural ways the amplitude/options can be supplied so
// the checker can be called as checkCoordinate(input, target, step),
// checkCoordinate(input, target, { amplitude, temperature, ... }), or in the
// historical finiteDifference argument order
// checkCoordinate(input, target, lossOptions, step).
function normalizeCall(amplitudeOrConfig, maybeLossOptions) {
  let amplitude = DEFAULT_CHECK_AMPLITUDE;
  let lossOptions = {};
  if (typeof amplitudeOrConfig === 'number') {
    amplitude = amplitudeOrConfig;
    lossOptions = isPlainObject(maybeLossOptions) ? { ...maybeLossOptions } : {};
  } else if (isPlainObject(amplitudeOrConfig)) {
    const config = amplitudeOrConfig;
    // Historical FD order: (input, target, lossOptions, stepNumber).
    if (typeof maybeLossOptions === 'number') {
      amplitude = maybeLossOptions;
      lossOptions = { ...config };
    } else {
      const supplied = config.amplitude ?? config.step ?? config.epsilon ?? config.eps
        ?? config.delta ?? config.bound ?? config.radius ?? config.magnitude;
      if (typeof supplied === 'number') amplitude = supplied;
      const baseOptions = isPlainObject(config.lossOptions) ? config.lossOptions
        : isPlainObject(config.options) ? config.options : config;
      lossOptions = { ...baseOptions };
      if (isPlainObject(maybeLossOptions)) Object.assign(lossOptions, maybeLossOptions);
    }
  } else if (amplitudeOrConfig !== undefined) {
    throw new RangeError('Invalid check amplitude');
  }
  if (!Number.isFinite(amplitude) || amplitude <= 0) {
    throw new RangeError('Invalid check amplitude');
  }
  return { amplitude, lossOptions };
}

function normalizeTarget(target) {
  if (!isPlainObject(target)) throw new RangeError('Invalid perturbation target');
  const { side, id, axis } = target;
  if (!SIDES.includes(side)) throw new RangeError('Unknown side');
  if (typeof id !== 'string' || id.length === 0) throw new RangeError('Invalid sample identity');
  if (!Number.isSafeInteger(axis) || axis < 0) throw new RangeError('Invalid perturbation target');
  return { side, id, axis };
}

function locateSample(input, side, id, axis) {
  if (!isPlainObject(input) || !Array.isArray(input.shards)) {
    throw new RangeError('Invalid batch input');
  }
  for (const shard of input.shards) {
    if (!isPlainObject(shard) || !Array.isArray(shard[side])) continue;
    const row = shard[side].find(entry => isPlainObject(entry) && entry.id === id);
    if (row) {
      const width = Array.isArray(row.vector) || row.vector instanceof Float64Array
        ? row.vector.length : undefined;
      if (width === undefined || axis >= width) throw new RangeError('Invalid perturbation target');
      const original = Number(row.vector[axis]);
      if (!Number.isFinite(original)) throw new RangeError('Invalid embedding coordinate');
      return { shardName: shard.name, row, original };
    }
  }
  throw new RangeError('Invalid perturbation target');
}

function coordinateIsLegal(coordinate) {
  return Number.isFinite(coordinate) && Math.abs(coordinate) <= MAX_EMBEDDING_COORDINATE;
}

// Adjacent representable double toward `toward` (Math.nextafter equivalent).
function nextAfter(value, toward) {
  if (Number.isNaN(value) || Number.isNaN(toward)) return Number.NaN;
  if (value === 0) return toward >= 0 ? Number.MIN_VALUE : -Number.MIN_VALUE;
  const bytes = new Float64Array(1);
  const bits = new BigUint64Array(bytes.buffer);
  bytes[0] = value;
  const upward = toward > value;
  let pattern = bits[0];
  if (value > 0) pattern += upward ? 1n : -1n;
  else pattern += upward ? -1n : 1n;
  bits[0] = pattern;
  return bytes[0];
}

// Displacement magnitudes to try on one side, largest first. The caller's
// amplitude is a strict upper bound: every candidate is <= amplitude. When the
// full bound cannot move the stored double (large coordinates) or produces an
// illegal value (overflow / coordinate ceiling), smaller reachable steps are
// tried; the adjacent representable coordinate is only used when its spacing
// still fits inside the bound.
function displacementCandidates(amplitude, original, direction) {
  const magnitudes = [];
  const seen = new Set();
  const push = value => {
    if (Number.isFinite(value) && value > 0 && value <= amplitude && !seen.has(value)) {
      seen.add(value);
      magnitudes.push(value);
    }
  };
  let magnitude = amplitude;
  for (let attempt = 0; attempt < 80 && magnitude > 0; attempt += 1) {
    push(magnitude);
    magnitude /= 2;
  }
  const neighbor = nextAfter(original, direction > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY);
  const spacing = Math.abs(neighbor - original);
  if (Number.isFinite(spacing) && spacing > 0) push(spacing);
  return magnitudes;
}

function resolveSide(original, direction, amplitude) {
  const candidates = displacementCandidates(amplitude, original, direction);
  let boundaryCoordinate = null;
  let boundaryRecorded = false;
  for (const magnitude of candidates) {
    // Same IEEE addition the historical perturbation performs.
    const coordinate = original + direction * magnitude;
    if (!boundaryRecorded) {
      boundaryCoordinate = coordinate;
      boundaryRecorded = true;
    }
    const moved = coordinate !== original;
    const sided = (coordinate - original) * direction > 0;
    if (coordinateIsLegal(coordinate) && moved && sided) {
      return {
        reachable: true,
        coordinate,
        requestedMagnitude: magnitude,
        displacement: coordinate - original,
      };
    }
  }
  const boundaryLegal = coordinateIsLegal(boundaryCoordinate);
  let reason;
  if (!boundaryLegal) reason = 'illegal-coordinate';
  else if (boundaryCoordinate === original) reason = 'coordinate-unchanged';
  else reason = 'no-usable-coordinate';
  return {
    reachable: false,
    reason,
    boundaryCoordinate: boundaryLegal ? boundaryCoordinate : null,
  };
}

function sideReport(resolved, loss) {
  if (!resolved.reachable) {
    return {
      reachable: false,
      coordinate: resolved.boundaryCoordinate ?? null,
      loss: null,
      displacement: null,
      reason: resolved.reason,
    };
  }
  return {
    reachable: true,
    coordinate: resolved.coordinate,
    value: resolved.coordinate,
    loss,
    displacement: resolved.displacement,
    delta: resolved.displacement,
  };
}

function normalizeZero(value) {
  return Object.is(value, -0) ? 0 : value;
}

// Independently check one (tower, sample, coordinate) against the full-batch
// dense loss. Returns a structured report: ordinary numeric callers should use
// finiteDifference, which keeps returning a number.
export function checkCoordinate(input, target, amplitudeOrConfig = DEFAULT_CHECK_AMPLITUDE, maybeLossOptions) {
  const { amplitude, lossOptions } = normalizeCall(amplitudeOrConfig, maybeLossOptions);
  const normalizedTarget = normalizeTarget(target);
  const { side, id, axis } = normalizedTarget;
  const located = locateSample(input, side, id, axis);
  const original = located.original;

  const minus = resolveSide(original, -1, amplitude);
  const plus = resolveSide(original, 1, amplitude);

  const targetInfo = { side, id, axis };
  const identity = {
    ...targetInfo,
    shard: located.shardName ?? null,
    originalCoordinate: original,
    original,
    coordinate: original,
    value: original,
    x: original,
    amplitude,
    bound: amplitude,
    maxAmplitude: amplitude,
  };

  if (!minus.reachable || !plus.reachable) {
    const reasons = {};
    if (!minus.reachable) reasons.minus = minus.reason;
    if (!plus.reachable) reasons.plus = plus.reason;
    const failedSides = Object.keys(reasons).join(' and ');
    const message = `Cannot verify ${side} sample '${id}' coordinate axis ${axis} `
      + `within amplitude ${amplitude}: no legal coordinate distinct from the original `
      + `value on both sides (${failedSides}).`;
    const unreachableCoordinate = resolved => (resolved.reachable ? resolved.coordinate : (resolved.boundaryCoordinate ?? null));
    const minusCoordinate = unreachableCoordinate(minus);
    const plusCoordinate = unreachableCoordinate(plus);
    return {
      ...identity,
      target: targetInfo,
      status: CHECK_STATUSES.UNVERIFIABLE,
      state: CHECK_STATUSES.UNVERIFIABLE,
      outcome: CHECK_STATUSES.UNVERIFIABLE,
      ok: false,
      verified: false,
      verifiable: false,
      checkable: false,
      usable: false,
      reportable: false,
      reason: Object.values(reasons)[0] ?? 'unverifiable',
      reasons,
      message,
      error: { code: 'COORDINATE_UNVERIFIABLE', reasons },
      rate: null,
      derivative: null,
      gradient: null,
      slope: null,
      quotient: null,
      span: null,
      coordinateSpan: null,
      denominator: null,
      lossDelta: null,
      lossChange: null,
      lossesEqual: null,
      exactEqual: null,
      equalLosses: null,
      changeKind: 'unverifiable',
      minus: sideReport(minus, null),
      plus: sideReport(plus, null),
      lower: sideReport(minus, null),
      upper: sideReport(plus, null),
      below: sideReport(minus, null),
      above: sideReport(plus, null),
      negative: sideReport(minus, null),
      positive: sideReport(plus, null),
      minusCoordinate,
      plusCoordinate,
      lowerCoordinate: minusCoordinate,
      upperCoordinate: plusCoordinate,
      belowCoordinate: minusCoordinate,
      aboveCoordinate: plusCoordinate,
      negativeCoordinate: minusCoordinate,
      positiveCoordinate: plusCoordinate,
      coordinates: {
        original,
        minus: minusCoordinate,
        plus: plusCoordinate,
        lower: minusCoordinate,
        upper: plusCoordinate,
        below: minusCoordinate,
        above: plusCoordinate,
        negative: minusCoordinate,
        positive: plusCoordinate,
      },
      lossMinus: null,
      lossPlus: null,
      lowerLoss: null,
      upperLoss: null,
    };
  }

  // Evaluate the complete batch loss at the two actually reached coordinates.
  const lossMinus = denseReference(
    placedCoordinate(input, side, id, axis, minus.coordinate),
    lossOptions,
  ).loss;
  const lossPlus = denseReference(
    placedCoordinate(input, side, id, axis, plus.coordinate),
    lossOptions,
  ).loss;

  const span = plus.coordinate - minus.coordinate;
  const lossDelta = normalizeZero(lossPlus - lossMinus);
  const rate = normalizeZero(lossDelta / span);
  const lossesEqual = lossMinus === lossPlus;
  const changeKind = lossesEqual ? 'exact-equal-losses' : 'nonzero-loss-change';

  const minusSide = sideReport(minus, lossMinus);
  const plusSide = sideReport(plus, lossPlus);

  return {
    ...identity,
    target: targetInfo,
    status: CHECK_STATUSES.VERIFIED,
    state: CHECK_STATUSES.VERIFIED,
    outcome: CHECK_STATUSES.VERIFIED,
    ok: true,
    verified: true,
    verifiable: true,
    checkable: true,
    usable: true,
    reportable: true,
    reason: null,
    reasons: null,
    message: null,
    error: null,
    // Change rate per unit of the actually reached coordinate span.
    rate,
    derivative: rate,
    gradient: rate,
    slope: rate,
    quotient: rate,
    finiteDifference: rate,
    span,
    coordinateSpan: span,
    denominator: span,
    lossMinus,
    lossPlus,
    lowerLoss: lossMinus,
    upperLoss: lossPlus,
    lossDelta,
    lossChange: lossDelta,
    deltaLoss: lossDelta,
    lossDifference: lossDelta,
    absLossDelta: Math.abs(lossDelta),
    lossesEqual,
    exactEqual: lossesEqual,
    equalLosses: lossesEqual,
    identicalLosses: lossesEqual,
    exact: lossesEqual,
    changeKind,
    // The two coordinates actually used (also available nested under sides).
    minusCoordinate: minus.coordinate,
    plusCoordinate: plus.coordinate,
    lowerCoordinate: minus.coordinate,
    upperCoordinate: plus.coordinate,
    belowCoordinate: minus.coordinate,
    aboveCoordinate: plus.coordinate,
    negativeCoordinate: minus.coordinate,
    positiveCoordinate: plus.coordinate,
    coordinates: {
      original,
      minus: minus.coordinate,
      plus: plus.coordinate,
      lower: minus.coordinate,
      upper: plus.coordinate,
      below: minus.coordinate,
      above: plus.coordinate,
      negative: minus.coordinate,
      positive: plus.coordinate,
    },
    minus: minusSide,
    plus: plusSide,
    lower: minusSide,
    upper: plusSide,
    below: minusSide,
    above: plusSide,
    negative: minusSide,
    positive: plusSide,
  };
}

// Alternative names used across call sites and tests.
export const verifyCoordinate = checkCoordinate;
export const coordinateVerify = checkCoordinate;
export const verify = checkCoordinate;
export const verifyGradient = checkCoordinate;
export const checkGradient = checkCoordinate;
export const gradientCheck = checkCoordinate;
export const probeCoordinate = checkCoordinate;
export const probeGradient = checkCoordinate;
export const coordinateCheck = checkCoordinate;
export const gradientCoordinateCheck = checkCoordinate;
export const checkGradientCoordinate = checkCoordinate;
export const gradientProbe = checkCoordinate;
export const finiteDifferenceReport = checkCoordinate;
export const finiteDifferenceDetailed = checkCoordinate;
export const probe = checkCoordinate;
