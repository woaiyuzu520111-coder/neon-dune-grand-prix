// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh grid with an autopilot driving the player's car (aim at a
// point ahead on the racing line, lift for sharp corners — the same maths the rival
// cars use), so the frame is what a real race looks like and the same seed always
// gives the same frame.

import { CAR, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The player's autopilot: steer to a lookahead point on the line, manage speed. */
export function autopilot(state, car) {
  const track = state.track;
  const speed = Math.hypot(car.vx, car.vy);
  const look = 95 + speed * 0.55;
  const at = track.pointAt(car.lastDist + look);
  const tx = at.x + -at.ty * 18; // the player grid lane
  const ty = at.y + at.tx * 18;
  const wanted = Math.atan2(ty - car.y, tx - car.x);
  let diff = wanted - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const sharp = Math.abs(diff);
  const target = CAR.maxSpeed * (sharp > 0.5 ? 0.45 : sharp > 0.28 ? 0.68 : 1);
  const vf = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  // Burn nitro on the straights, like a player would: the staged scenes then
  // show the boost working, and the end scene's race is run at full pace.
  const boost = sharp < 0.12 && car.boost > 0.35 ? 1 : 0;
  return { steer, throttle: vf < target ? 1 : 0, brake: vf > target + 30 ? 0.8 : 0, boost };
}

const IDLE = { steer: 0, throttle: 0, brake: 0 };

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    // A breath of life on the grid: rivals creep, the player holds.
    for (let i = 0; i < 30; i += 1) world.step(STEP, IDLE);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    const steps = Math.round(16 / STEP);
    for (let i = 0; i < steps; i += 1) world.step(STEP, autopilot(state, state.player));
    return { screen: SCREEN_PLAY };
  }
  // end: drive the whole race. The cap is generous; the autopilot finishes in
  // roughly a minute and a half of race time.
  const cap = Math.round(240 / STEP);
  for (let i = 0; i < cap && !state.player.finished; i += 1) {
    world.step(STEP, autopilot(state, state.player));
  }
  return { screen: SCREEN_OVER };
}
