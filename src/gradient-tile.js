import { addScaled } from './gradient-buffer.js';
export function pairDerivative(anchor, candidate, dx, dy, logitDerivative, scale) {
  const factor = logitDerivative * scale;
  addScaled(dx, candidate.unit, factor);
  addScaled(dy, anchor.unit, factor);
}
