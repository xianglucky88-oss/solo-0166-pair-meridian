import { LogMass } from './log-sum.js';
export function normalizer(tiles) {
  const mass = new LogMass();
  let count = 0;
  for (const tile of tiles) for (const score of tile) {
    mass.add(score.logit);
    count++;
  }
  return { mass, count };
}
