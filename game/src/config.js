// Neon Dune Grand Prix — shared constants.
// A top-down circuit racer: one original desert circuit, four cars, three laps.

/** Fixed simulation step, seconds. The world only ever advances by this much at a time. */
export const STEP = 1 / 60;

/** Internal render resolution; the canvas is scaled to fit the window, letterboxed. */
export const VIEW = { width: 1280, height: 720 };

/** World size in pixels. The circuit lives inside it; dunes and rocks fill the rest. */
export const WORLD = { width: 2500, height: 1700 };

/** Total road width in pixels (the asphalt ribbon). */
export const TRACK_WIDTH = 104;

/** Laps in a full race. */
export const RACE_LAPS = 3;

/** Car physics, pixels and seconds. */
export const CAR = {
  length: 44,
  width: 22,
  accel: 265,
  brake: 430,
  reverseMax: 95,
  maxSpeed: 355,
  dragK: 0.42,
  rollDrag: 24,
  grip: 9.5,
  steerRate: 2.7,
  offroadMax: 128,
  offroadDrag: 200,
};

/** localStorage key for the player's best total race time in milliseconds. */
export const BEST_KEY = 'neon-dune-gp-best-ms';

/** Countdown before the lights go out, seconds. */
export const COUNTDOWN = 3.2;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
