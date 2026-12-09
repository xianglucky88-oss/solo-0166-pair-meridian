import { unpackShards } from './shards.js';
import { tower } from './tower.js';
import { relations } from './relations.js';
export function assemble({ shards, positives, exclusions = [] }) {
  const offsets = unpackShards(shards);
  const first = shards.find(shard => shard.left.length)?.left[0];
  const width = first?.vector?.length;
  if (!Number.isSafeInteger(width) || width < 1) throw new RangeError('Left tower is empty or missing embeddings');
  const left = tower(shards,'left',width), right = tower(shards,'right',width);
  if (!right.ids.size) throw new RangeError('Right tower is empty');
  const pairing = relations(positives,exclusions,left.ids,right.ids);
  return { offsets, left: left.vectors, right: right.vectors, width, ...pairing };
}
