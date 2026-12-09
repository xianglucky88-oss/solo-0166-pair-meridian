export function buffer(rows, width) {
  return Array.from({length: rows}, () => new Float64Array(width));
}
export function addScaled(dst, src, factor) {
  for (let k = 0; k < dst.length; k++) dst[k] += factor * src[k];
}
