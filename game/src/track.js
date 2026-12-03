// The circuit: a closed loop through hand-placed control points, smoothed with a
// Catmull-Rom spline and sampled into a dense polyline. Everything else — physics,
// progress, laps, the minimap, the AI — reads the samples, never the control points.
//
// The layout is an original desert circuit, "Dune Ring": a long west straight, a fast
// north sweep, a tight hairpin at the east end and a kinked climb back to the line.

import { TRACK_WIDTH, WORLD } from './config.js';
import { createRandom, range } from './random.js';

/** Control points of the centreline, in world pixels, in driving order. */
const CONTROL = [
  [420, 1230], [430, 760], [520, 430], [820, 300], [1230, 360], [1560, 262],
  [1980, 420], [2100, 760], [1960, 1080], [1620, 1300], [1180, 1180],
  [880, 1420], [560, 1400],
];

const SAMPLE_EVERY = 8; // pixels between samples, roughly

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the track for a seed: the sampled centreline with tangents and cumulative
 * distances, plus the deterministic decoration (dunes, rocks, palms, grandstand dots)
 * scattered away from the road.
 */
export function createTrack(seed) {
  const raw = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i + n - 1) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const steps = 26;
    for (let s = 0; s < steps; s += 1) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  // Resample evenly by arc length so progress maths is uniform.
  const samples = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    carry += d;
    if (carry >= SAMPLE_EVERY || i === 0) {
      samples.push({ x: a[0], y: a[1], dist: 0, tx: 0, ty: 0 });
      carry = 0;
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.dist = length;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    a.tx = d === 0 ? 1 : (b.x - a.x) / d;
    a.ty = d === 0 ? 0 : (b.y - a.y) / d;
    length += d;
  }

  /** Distance-along-track lookup: the point and heading at arc distance s (wraps). */
  function pointAt(s) {
    let wrapped = s % length;
    if (wrapped < 0) wrapped += length;
    // Binary search the sample whose dist is the largest <= wrapped.
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].dist <= wrapped) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[(lo + 1) % samples.length];
    const segLen = (b.dist > a.dist ? b.dist : length) - a.dist || 1;
    const f = Math.min(1, Math.max(0, (wrapped - a.dist) / segLen));
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      tx: a.tx,
      ty: a.ty,
      angle: Math.atan2(a.ty, a.tx),
    };
  }

  /**
   * The nearest sample to a world point, searched around a hint index (a car's last
   * sample) so it stays O(1) in practice. Returns the sample index, the signed
   * lateral offset from the centreline (positive = left of travel) and the gap.
   */
  function nearest(x, y, hint) {
    let best = hint;
    let bestD = Infinity;
    for (let off = -30; off <= 30; off += 1) {
      const idx = (hint + off + samples.length) % samples.length;
      const s = samples[idx];
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    }
    const s = samples[best];
    const gap = Math.sqrt(bestD);
    const lateral = (x - s.x) * -s.ty + (y - s.y) * s.tx;
    return { index: best, gap, lateral, dist: s.dist };
  }

  // Decoration, kept off the road: try random spots, keep the ones far from samples.
  const next = createRandom(seed ^ 0x51ab);
  const decor = [];
  for (let tries = 0; tries < 900 && decor.length < 130; tries += 1) {
    const x = range(next, 60, WORLD.width - 60);
    const y = range(next, 60, WORLD.height - 60);
    let clear = true;
    for (let i = 0; i < samples.length; i += 14) {
      const s = samples[i];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < (TRACK_WIDTH / 2 + 90) ** 2) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    const kind = next();
    decor.push({
      x,
      y,
      kind: kind < 0.45 ? 'dune' : kind < 0.72 ? 'rock' : kind < 0.9 ? 'palm' : 'cactus',
      size: range(next, 14, 46),
      shade: next(),
    });
  }

  return { samples, length, pointAt, nearest, decor, startAngle: samples[0] ? Math.atan2(samples[0].ty, samples[0].tx) : 0 };
}
