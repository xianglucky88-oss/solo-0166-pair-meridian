export function identities(entries, side) {
  const positions = new Map();
  for (const [i, entry] of entries.entries()) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || positions.has(entry.id)) {
      throw new RangeError(`Missing or repeated ${side} identity`);
    }
    positions.set(entry.id, i);
  }
  return positions;
}
