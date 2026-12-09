export function collectCoordinates(report,side) {
  const rows=new Map();
  for(const shard of report.gradients) for(const row of shard[side]) {
    if(rows.has(row.id)) throw new RangeError('Repeated gradient identity');
    rows.set(row.id,row.gradient);
  }
  return rows;
}
export function compareCoordinates(first, second) {
  if(first.size!==second.size) throw new RangeError('Gradient identity sets do not match');
  let max=0, coordinates=0;
  for(const [id,gradient] of first) {
    const other=second.get(id);
    if(!other||gradient.length!==other.length) throw new RangeError(`Mismatched gradient ${id}`);
    gradient.forEach((value,i)=>{
      if(!Number.isFinite(value)||!Number.isFinite(other[i])) throw new RangeError(`Nonfinite gradient ${id}`);
      max=Math.max(max,Math.abs(value-other[i]));
      coordinates++;
    });
  }
  return {max,coordinates};
}
