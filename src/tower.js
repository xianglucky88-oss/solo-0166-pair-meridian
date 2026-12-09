import { identities } from './registry.js';
import { readVector } from './vector.js';
import { sampleWeight } from './weights.js';
import { unit } from './unit.js';
export function tower(shards, side, width) {
  const records = shards.flatMap(shard => shard[side].map(entry => ({ entry, shard: shard.name })));
  const ids = identities(records.map(r => r.entry), side);
  return { ids, vectors: records.map(({entry, shard}) => ({
    id: entry.id, shard, weight: sampleWeight(entry.weight), ...unit(readVector(entry.vector, width)),
  })) };
}
