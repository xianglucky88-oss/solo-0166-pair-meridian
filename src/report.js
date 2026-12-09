import { projectGradient } from './normalize-gradient.js';
export function shardGradients(shards, offsets, left, right, dl, dr) {
  function collect(embeddings, derivatives, start, count) {
    return embeddings.slice(start,start+count).map((entry,index) => ({
      id:entry.id, gradient:Array.from(projectGradient(entry,derivatives[start+index])),
    }));
  }
  return shards.map(shard => {
    const offset = offsets.get(shard.name);
    return { name:shard.name,
      left:collect(left,dl,offset.left,shard.left.length),
      right:collect(right,dr,offset.right,shard.right.length),
    };
  });
}
