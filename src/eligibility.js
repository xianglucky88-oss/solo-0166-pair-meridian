export function eligibleTiles(count, size, excluded) {
  return {
    *[Symbol.iterator]() {
      for (let from = 0; from < count; from += size) {
        const to = Math.min(count, from + size);
        const indices = [];
        for (let index = from; index < to; index++) if (!excluded.has(index)) indices.push(index);
        if (indices.length) yield indices;
      }
    },
  };
}
