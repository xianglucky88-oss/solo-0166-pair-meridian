import { coverage } from './coverage.js';
import { normalizer } from './normalizer.js';
import { scoredTiles } from './tiles.js';
import { rowLoss } from './row-loss.js';
import { pairDerivative } from './gradient-tile.js';
import { Sum } from './accumulator.js';
export function directional(anchors, candidates, relation, dx, dy, mix, options) {
  const eligible = coverage(anchors,relation);
  const loss = new Sum();
  let pairs = 0;
  if (!mix) return { ...eligible, pairs, loss: null };
  if (!eligible.weight) throw new RangeError('Weighted direction has no positive anchors');
  for (const [i, anchor] of anchors.entries()) {
    const positive = relation.positive[i];
    if (!anchor.weight || !positive.size) continue;
    const tiles = scoredTiles(anchor,candidates,relation.excluded[i],options);
    const { mass,count } = normalizer(tiles);
    pairs += count;
    const share = anchor.weight / eligible.weight;
    loss.add(share * rowLoss(tiles,mass,positive,(j,d) =>
      pairDerivative(anchor,candidates[j],dx[i],dy[j],d,mix * share / options.temperature)));
  }
  return { ...eligible,pairs,loss:loss.value() };
}
