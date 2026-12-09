import { dot } from './similarity.js';
export function projectGradient(embedding, derivative) {
  const radial = dot(embedding.unit, derivative);
  return derivative.map((x,i) => (x - radial * embedding.unit[i]) / embedding.norm);
}
