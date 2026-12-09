export function perturbed(input, side, sample, axis, change) {
  return {...input, shards:input.shards.map(shard=>({...shard,[side]:shard[side].map(row=>{
    if (row.id!==sample) return row;
    const vector = Array.from(row.vector);
    vector[axis] += change;
    return {...row,vector};
  })}))};
}
