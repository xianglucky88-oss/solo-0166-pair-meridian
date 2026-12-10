export function perturbed(input, side, sample, axis, change) {
  return {...input, shards:input.shards.map(shard=>({...shard,[side]:shard[side].map(row=>{
    if (row.id!==sample) return row;
    const vector = Array.from(row.vector);
    vector[axis] += change;
    return {...row,vector};
  })}))};
}

// Place the targeted coordinate at an explicitly resolved value. The value
// assigned here is exactly the coordinate that later enters normalization and
// the full-batch loss, so callers can report the actually reached coordinates
// without a second rounding step.
export function placedCoordinate(input, side, sample, axis, coordinate) {
  return {...input, shards:input.shards.map(shard=>({...shard,[side]:shard[side].map(row=>{
    if (row.id!==sample) return row;
    const vector = Array.from(row.vector);
    vector[axis] = coordinate;
    return {...row,vector};
  })}))};
}
