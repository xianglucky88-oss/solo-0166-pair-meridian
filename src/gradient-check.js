import { denseReference } from './reference.js';
import { perturbed } from './perturbation.js';
export function finiteDifference(input, target, options, step = 1e-5) {
  const { side, id, axis } = target;
  if (!['left','right'].includes(side)) throw new RangeError('Unknown side');
  const sample = input.shards.flatMap(shard=>shard[side]).find(row=>row.id===id);
  if (!sample || !Number.isSafeInteger(axis) || axis < 0 || axis >= sample.vector.length || !Number.isFinite(step) || step <= 0) {
    throw new RangeError('Invalid perturbation target');
  }
  const plus = denseReference(perturbed(input,side,id,axis,step),options).loss;
  const minus = denseReference(perturbed(input,side,id,axis,-step),options).loss;
  return (plus-minus)/(2*step);
}
