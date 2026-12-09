export function coverage(anchors, relation) {
  let weight = 0, active = 0, positivePairs = 0;
  for (const [i, anchor] of anchors.entries()) {
    if (!anchor.weight || !relation.positive[i].size) continue;
    active++;
    weight += anchor.weight;
    positivePairs += relation.positive[i].size;
  }
  return { weight, active, positivePairs, skipped: anchors.length - active };
}
