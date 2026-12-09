export function unpackShards(shards) {
  if (!Array.isArray(shards) || !shards.length) throw new RangeError('Expected at least one shard');
  const byShard = new Map();
  let left = 0, right = 0;
  for (const shard of shards) {
    if (!shard || typeof shard.name !== 'string' || !shard.name || byShard.has(shard.name) ||
        !Array.isArray(shard.left) || !Array.isArray(shard.right)) throw new TypeError('Invalid shard');
    byShard.set(shard.name, { left, right });
    left += shard.left.length;
    right += shard.right.length;
  }
  return byShard;
}
