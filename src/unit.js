export function unit(vector) {
  let scale = 0;
  for (const coordinate of vector) scale = Math.max(scale, Math.abs(coordinate));
  if (scale < 1e-100) throw new RangeError('Embedding magnitude is below the supported minimum');
  let square = 0;
  for (const coordinate of vector) square += (coordinate / scale) ** 2;
  const norm = scale * Math.sqrt(square);
  return { unit: vector.map(x => x / norm), norm };
}
