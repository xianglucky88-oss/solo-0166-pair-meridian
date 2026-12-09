function relationIndex(rows, left, right, forward, reverse) {
  if (!Array.isArray(rows)) throw new TypeError('Expected relation pairs');
  for (const pair of rows) {
    if (!Array.isArray(pair) || pair.length !== 2 || !left.has(pair[0]) || !right.has(pair[1])) {
      throw new RangeError('Relation refers to an absent sample');
    }
    const i = left.get(pair[0]), j = right.get(pair[1]);
    if (forward[i].has(j)) throw new RangeError('Repeated sample relation');
    forward[i].add(j);
    reverse[j].add(i);
  }
}
export function relations(positive, excluded, left, right) {
  const rows = count => Array.from({ length: count }, () => new Set());
  const forward = { positive: rows(left.size), excluded: rows(left.size) };
  const reverse = { positive: rows(right.size), excluded: rows(right.size) };
  relationIndex(positive,left,right,forward.positive,reverse.positive);
  relationIndex(excluded,left,right,forward.excluded,reverse.excluded);
  for (const [i, row] of forward.positive.entries()) {
    for (const j of row) if (forward.excluded[i].has(j)) throw new RangeError('Excluded positive relation');
  }
  return { forward, reverse };
}
