import { assemble } from './assemble.js';
import { settings } from './options.js';
import { buffer } from './gradient-buffer.js';
import { directional } from './directional.js';
import { shardGradients } from './report.js';
export function objective(input, options) {
  const problem = assemble(input);
  const controls = settings(options);
  const {left,right,forward,reverse,width,offsets} = problem;
  const dl = buffer(left.length,width), dr = buffer(right.length,width);
  const toRight = 1-controls.rightFraction, toLeft = controls.rightFraction;
  const leftPass = directional(left,right,forward,dl,dr,toRight,controls);
  const rightPass = directional(right,left,reverse,dr,dl,toLeft,controls);
  return { loss:toRight * leftPass.loss + toLeft * rightPass.loss, left:leftPass, right:rightPass,
    gradients:shardGradients(input.shards,offsets,left,right,dl,dr),
    pairEvaluations:2*(leftPass.pairs+rightPass.pairs) };
}
