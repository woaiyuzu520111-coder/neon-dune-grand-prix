// The race itself, with no drawing and no browser in it: four cars on the Dune Ring,
// arcade physics (engine, brakes, grip, sand that slows you down), three rival cars
// that follow the racing line, lap and position tracking from spline progress, and
// a finish order. step() advances one fixed step; the caller feeds it the player's
// controls and reads events back as bit flags.

import { BOOST, CAR, DIFFICULTY, RACE_LAPS, TRACK_WIDTH } from './config.js';
import { createTrack } from './track.js';

export const EVENT_LAP = 1; // the player finished a lap (not the race)
export const EVENT_FINISH = 2; // the player finished the race
export const EVENT_OFFROAD = 4; // the player left the asphalt this step
export const EVENT_CRASH = 8; // the player bumped another car at speed

/** The player's grid slot is last: the race is about climbing to first. */
const GRID = [
  { name: 'Vex', color: '#e5534b', skill: 0.965, offset: -24 },
  { name: 'Mira', color: '#f2c94c', skill: 0.925, offset: 24 },
  { name: 'Odo', color: '#7ee081', skill: 0.885, offset: -24 },
  { name: 'You', color: '#39c2d7', skill: 1, offset: 24 },
];

function makeCar(def, index) {
  return {
    name: def.name,
    color: def.color,
    skill: def.skill,
    laneOffset: def.offset,
    isPlayer: index === GRID.length - 1,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    progress: 0, // continuous arc distance travelled, unwrapped
    lastDist: 0,
    sampleHint: 0,
    lateral: def.offset,
    offroad: false,
    lapTimes: [],
    lapStart: 0,
    finished: false,
    finishTime: 0,
    steerVis: 0,
    boost: 0, // nitro meter 0..1 (only the player's car spends it)
    boosting: false, // the boost is firing this step (flames, engine note)
  };
}

export function createWorld(seed, difficultyName = 'pro') {
  const track = createTrack(seed);
  const cars = GRID.map(makeCar);
  const state = {
    track,
    cars,
    player: cars[cars.length - 1],
    time: 0, // race clock, runs only while racing
    positions: [], // cars sorted by progress, best first
    running: false,
    difficulty: DIFFICULTY[difficultyName] ?? DIFFICULTY.pro,
    particles: [], // dust and tyre smoke, world-space, aged by step()
    crashCooldown: 0, // seconds until the next player bump can raise EVENT_CRASH
    playerBumped: false, // set by separateCars when a push involves the player
  };

  function placeOnGrid() {
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      // Grid staggers backwards from the line, two by two.
      const back = (Math.floor(i / 2) + 1) * 58;
      const at = track.pointAt(-back);
      car.x = at.x + -at.ty * car.laneOffset;
      car.y = at.y + at.tx * car.laneOffset;
      car.angle = at.angle;
      car.vx = 0;
      car.vy = 0;
      car.progress = -back;
      car.lastDist = track.length - back;
      car.sampleHint = track.nearest(car.x, car.y, 0).index;
      car.lateral = car.laneOffset;
      car.offroad = false;
      car.lapTimes = [];
      car.lapStart = 0;
      car.finished = false;
      car.finishTime = 0;
      car.boost = car.isPlayer ? BOOST.start : 0;
      car.boosting = false;
    }
    state.time = 0;
    state.running = false;
    state.particles = [];
    state.crashCooldown = 0;
    state.playerBumped = false;
    sortPositions();
  }

  function sortPositions() {
    state.positions = [...cars].sort((a, b) => b.progress - a.progress);
  }

  /** The player's race position, 1..4. */
  function playerPosition() {
    return state.positions.indexOf(state.player) + 1;
  }

  /** Current lap number for a car (1-based), capped at RACE_LAPS for finishers. */
  function lapOf(car) {
    return Math.min(RACE_LAPS, Math.floor(Math.max(0, car.progress) / track.length) + 1);
  }

  function stepCar(car, control, dt) {
    const speed = Math.hypot(car.vx, car.vy);
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const forwardSpeed = car.vx * fx + car.vy * fy;

    // Steering bites in proportion to speed and reverses when reversing, like a real car.
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 120);
    car.angle += control.steer * CAR.steerRate * speedFactor * Math.sign(forwardSpeed || 1) * dt;
    car.steerVis = control.steer;

    const nfx = Math.cos(car.angle);
    const nfy = Math.sin(car.angle);
    // Split velocity into forward and lateral parts in the new heading, kill most slide.
    let vf = car.vx * nfx + car.vy * nfy;
    let vl = car.vx * -nfy + car.vy * nfx;
    const slide = Math.abs(vl); // remembered for tyre smoke before grip kills it
    vl *= Math.max(0, 1 - CAR.grip * dt);

    // Nitro: only the player's car carries a meter. Boosting multiplies the
    // engine force and lifts the speed cap; the meter drains while it fires
    // and refills the rest of the time.
    car.boosting = Boolean(car.isPlayer && control.boost && control.throttle > 0 && car.boost > 0.01 && vf > 20);
    if (car.isPlayer) {
      car.boost = Math.max(0, Math.min(1, car.boost + (car.boosting ? -BOOST.drain : BOOST.regen) * dt));
    }
    const accelNow = CAR.accel * (car.boosting ? BOOST.accelMul : 1);
    const capNow = car.boosting ? BOOST.maxSpeed : CAR.maxSpeed;

    if (control.throttle > 0) vf += accelNow * control.throttle * dt;
    if (control.brake > 0) {
      if (vf > 8) vf -= CAR.brake * control.brake * dt;
      else vf = Math.max(-CAR.reverseMax, vf - CAR.accel * 0.55 * control.brake * dt);
    }
    vf -= (CAR.dragK * vf * Math.abs(vf) * 0.01 + CAR.rollDrag * Math.sign(vf)) * dt * (Math.abs(vf) > 1 ? 1 : 0);
    if (car.offroad) {
      vf -= CAR.offroadDrag * Math.sign(vf) * dt * (Math.abs(vf) > 1 ? 1 : 0);
      if (vf > CAR.offroadMax) vf = Math.max(CAR.offroadMax, vf - 320 * dt);
    }
    if (vf > capNow) vf = capNow;

    car.vx = nfx * vf + -nfy * vl;
    car.vy = nfy * vf + nfx * vl;
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Track contact: where is the car relative to the centreline?
    const near = track.nearest(car.x, car.y, car.sampleHint);
    car.sampleHint = near.index;
    car.lateral = near.lateral;
    car.offroad = near.gap > TRACK_WIDTH / 2 - 10;

    // Progress: unwrap the arc distance so laps accumulate.
    let delta = near.dist - car.lastDist;
    if (delta < -track.length / 2) delta += track.length;
    else if (delta > track.length / 2) delta -= track.length;
    car.progress += delta;
    car.lastDist = near.dist;

    // Dust and smoke: kicked up behind the car, aged by step(). Sand throws a
    // tan plume whenever the car is moving on it; hard sliding on asphalt
    // smokes the tyres. Spawning is capped so a long drift cannot flood it.
    const pace = Math.hypot(car.vx, car.vy);
    if (state.particles.length < 260) {
      const bx = car.x - nfx * 26;
      const by = car.y - nfy * 26;
      if (car.offroad && pace > 55) {
        state.particles.push({ x: bx, y: by, vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0, maxLife: 0.55, size: 9 + pace * 0.03, kind: 'dust' });
      } else if (!car.offroad && slide > 42 && pace > 130) {
        state.particles.push({ x: bx, y: by, vx: -car.vx * 0.08, vy: -car.vy * 0.08, life: 0, maxLife: 0.45, size: 7 + slide * 0.08, kind: 'smoke' });
      }
    }
    void speed;
  }

  /** Rival control: aim at a point ahead on the line, with a per-car lane and pace. */
  function aiControl(car) {
    const look = 90 + Math.hypot(car.vx, car.vy) * 0.55;
    const at = track.pointAt(car.lastDist + look);
    const tx = at.x + -at.ty * car.laneOffset;
    const ty = at.y + at.tx * car.laneOffset;
    const wanted = Math.atan2(ty - car.y, tx - car.x);
    let diff = wanted - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, diff * 2.4));
    // Slow for sharp turns: the sharper the aim error, the less throttle.
    const sharp = Math.abs(diff);
    // Rubber band: a rival well behind the player gains a little pace, one
    // well ahead sheds a little, scaled by the difficulty's rubber setting —
    // the field stays a pack to fight through, not a parade.
    const gap = state.player.progress - car.progress;
    const rubberMul = 1 + Math.max(-0.035, Math.min(0.05, gap * 0.000045)) * state.difficulty.rubber;
    const target = CAR.maxSpeed * car.skill * state.difficulty.aiScale * rubberMul
      * (sharp > 0.5 ? 0.45 : sharp > 0.28 ? 0.68 : 1);
    const vf = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
    return { steer, throttle: vf < target ? 1 : 0, brake: vf > target + 30 ? 0.8 : 0, boost: 0 };
  }

  function separateCars() {
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = 30;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          if (a.isPlayer || b.isPlayer) state.playerBumped = true;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
          // Trade a little speed so bumps cost both cars.
          a.vx *= 0.985;
          a.vy *= 0.985;
          b.vx *= 0.985;
          b.vy *= 0.985;
        }
      }
    }
  }

  /**
   * One fixed step. `control` is the player's {steer, throttle, brake}. With
   * `holdAll` set (the countdown), every car holds on the grid and the race clock
   * does not run. Returns EVENT_* flags about the player.
   */
  function step(dt, control, holdAll = false) {
    let events = 0;
    if (holdAll) {
      for (const car of cars) stepCar(car, { steer: 0, throttle: 0, brake: 1 }, dt);
      sortPositions();
      return events;
    }
    state.time += dt;
    state.crashCooldown = Math.max(0, state.crashCooldown - dt);
    state.playerBumped = false;
    const playerPaceBefore = Math.hypot(state.player.vx, state.player.vy);
    const playerBefore = Math.floor(Math.max(0, state.player.progress) / track.length);
    for (const car of cars) {
      if (car.finished) continue;
      stepCar(car, car.isPlayer ? control : aiControl(car), dt);
    }
    separateCars();
    if (state.playerBumped && playerPaceBefore > 85 && state.crashCooldown <= 0) {
      events |= EVENT_CRASH;
      state.crashCooldown = 0.4;
    }
    // Age the dust and smoke; dead particles are dropped in place.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) state.particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    for (const car of cars) {
      if (!car.finished && car.progress >= RACE_LAPS * track.length) {
        car.finished = true;
        car.finishTime = state.time;
      }
    }
    const playerAfter = Math.floor(Math.max(0, state.player.progress) / track.length);
    if (playerAfter > playerBefore) {
      state.player.lapTimes.push(state.time - state.player.lapStart);
      state.player.lapStart = state.time;
      events |= state.player.finished ? EVENT_FINISH : EVENT_LAP;
    }
    if (state.player.offroad) events |= EVENT_OFFROAD;
    sortPositions();
    return events;
  }

  placeOnGrid();
  return { state, reset: placeOnGrid, step, lapOf, playerPosition, totalLaps: RACE_LAPS };
}
