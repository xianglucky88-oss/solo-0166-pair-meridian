import { Sum } from './accumulator.js';
export function rowLoss(tiles, mass, positive, accept) {
  const loss = new Sum();
  const share = 1 / positive.size;
  for (const tile of tiles) for (const item of tile) {
    const belongs = positive.has(item.index);
    const nll = mass.nll(item.logit);
    if (belongs) loss.add(nll * share);
    const derivative = belongs && positive.size === 1 ? Math.expm1(-nll) : mass.probability(item.logit) - (belongs ? share : 0);
    accept(item.index, derivative);
  }
  return loss.value();
}
