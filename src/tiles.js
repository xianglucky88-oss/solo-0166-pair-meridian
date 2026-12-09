import { eligibleTiles } from './eligibility.js';
import { logit } from './similarity.js';
export function scoredTiles(anchor, candidates, excluded, options) {
  const tiles = eligibleTiles(candidates.length, options.tileSize, excluded);
  return {
    *[Symbol.iterator]() {
      for (const ids of tiles) yield ids.map(index => ({index, logit:logit(anchor,candidates[index],options.temperature)}));
    },
  };
}
