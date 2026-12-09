import { collectCoordinates,compareCoordinates } from './reconcile.js';
export function compareBatches(first,second) {
  return {loss:Math.abs(first.loss-second.loss),
    left:compareCoordinates(collectCoordinates(first,'left'),collectCoordinates(second,'left')),
    right:compareCoordinates(collectCoordinates(first,'right'),collectCoordinates(second,'right'))};
}
