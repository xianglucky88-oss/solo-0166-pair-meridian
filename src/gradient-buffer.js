const corrections = new WeakMap();

export function buffer(rows, width) {
  return Array.from({length: rows}, () => new Float64Array(width));
}

// Compensated (Kahan) scaled accumulation. Gradient rows receive many small
// contributions across candidates, anchors and both directions; plain
// `dst[k] += factor * src[k]` can silently drop a weak term when the running
// coordinate is already large and makes the result depend on summation order.
// The correction state is kept alongside each destination row so the public
// buffer rows stay plain numeric arrays consumed by the projection/report.
export function addScaled(dst, src, factor) {
  let correction = corrections.get(dst);
  if (!correction || correction.length !== dst.length) {
    correction = new Float64Array(dst.length);
    corrections.set(dst, correction);
  }
  for (let k = 0; k < dst.length; k++) {
    const adjusted = factor * src[k] - correction[k];
    const next = dst[k] + adjusted;
    correction[k] = (next - dst[k]) - adjusted;
    dst[k] = next;
  }
}
