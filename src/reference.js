import { assemble } from './assemble.js';
import { settings } from './options.js';
import { denseDirection } from './dense-direction.js';
import { logit } from './similarity.js';
export function denseReference(input, options) {
  const {left,right,forward,reverse} = assemble(input);
  const {temperature,rightFraction} = settings(options);
  if (left.length*right.length > 100000) throw new RangeError('Use the tiled objective for larger problems');
  const matrix = left.map(l=>right.map(r=>logit(l,r,temperature)));
  const leftLoss = rightFraction < 1 ? denseDirection(matrix,left,forward) : null;
  const rightLoss = rightFraction > 0 ? denseDirection(right.map((_,j)=>matrix.map(row=>row[j])),right,reverse) : null;
  return { loss:(1-rightFraction)*leftLoss+rightFraction*rightLoss,left:leftLoss,right:rightLoss };
}
