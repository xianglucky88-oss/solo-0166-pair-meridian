export function readVector(input, width) {
  if (!(Array.isArray(input) || input instanceof Float64Array) || input.length !== width) {
    throw new RangeError('Embedding width mismatch');
  }
  const values = Float64Array.from(input, value => {
    if (!Number.isFinite(value) || Math.abs(value) > 1e100) throw new RangeError('Invalid embedding coordinate');
    return value;
  });
  return values;
}
