export function settings({ temperature = 0.1, rightFraction = 0.5, tileSize = 64 } = {}) {
  if (!Number.isFinite(temperature) || temperature < 1e-6 || temperature > 1e6) throw new RangeError('Unsupported temperature');
  if (!Number.isFinite(rightFraction) || rightFraction < 0 || rightFraction > 1) throw new RangeError('Invalid direction mix');
  if (!Number.isSafeInteger(tileSize) || tileSize < 1) throw new RangeError('Invalid tile length');
  return { temperature, rightFraction, tileSize };
}
