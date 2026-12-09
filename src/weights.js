export function sampleWeight(weight = 1) {
  if (!Number.isFinite(weight) || weight < 0 || weight > 1e12) throw new RangeError('Invalid anchor weight');
  return weight;
}
