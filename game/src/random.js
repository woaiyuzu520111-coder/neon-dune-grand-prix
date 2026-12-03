// A tiny deterministic random source (mulberry32). The same seed always makes the same
// dunes, rocks and decoration, so a screenshot staged from a seed is reproducible.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random in [min, max) from a createRandom source. */
export function range(next, min, max) {
  return min + next() * (max - min);
}
