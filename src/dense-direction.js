import { denseRow } from './dense-row.js';
export function denseDirection(matrix, samples, relation) {
  let effectiveWeight = 0, total = 0;
  for (const [i, sample] of samples.entries()) {
    const labels = relation.positive[i];
    if (!sample.weight || !labels.size) continue;
    const row = matrix[i].map((value,j) => relation.excluded[i].has(j) ? -Infinity : value);
    total += sample.weight*denseRow(row,labels);
    effectiveWeight += sample.weight;
  }
  if (!effectiveWeight) throw new RangeError('Weighted direction has no positive anchors');
  return total/effectiveWeight;
}
