// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, countdown,
// play, paused and the results screen.
//
// ?seed=N fixes the track decoration. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, CAR, COUNTDOWN, STEP } from './config.js';
import { createWorld, EVENT_CRASH, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PRO, ACTION_ROOKIE, createInput } from './input.js';
import {
  createRenderer, formatTime,
  SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const IDLE = { steer: 0, throttle: 0, brake: 0 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261202;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let difficultyName = 'pro';
let world = createWorld(seed, difficultyName);
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.screen !== SCREEN_TITLE) renderer.snap(world.state);
  const best = world.state.player.finished ? Math.round(world.state.player.finishTime * 1000) : readBest();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world, { best, countdownLeft: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let countdownLeft = 0;

  function announce(message) {
    status.textContent = message;
  }

  let lastCountdownWhole = Math.ceil(COUNTDOWN);

  function startRace() {
    sound.unlock();
    world.reset();
    countdownLeft = COUNTDOWN;
    lastCountdownWhole = Math.ceil(COUNTDOWN);
    screen = SCREEN_COUNTDOWN;
    announce('Race starting. Three laps of the Dune Ring.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    const ms = Math.round(world.state.player.finishTime * 1000);
    if (ms > 0 && (best === 0 || ms < best)) {
      best = ms;
      saveBest(best);
    }
    sound.finish(world.playerPosition() === 1);
    announce(`Race over. You finished ${world.playerPosition()} of ${world.state.cars.length} in ${formatTime(world.state.player.finishTime)}.`);
  }

  function setDifficulty(name) {
    if (difficultyName === name) return;
    difficultyName = name;
    world = createWorld(seed, difficultyName);
    announce(`Difficulty ${world.state.difficulty.label}. Press Space or click to race.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE && (actions & ACTION_ROOKIE)) setDifficulty('rookie');
    else if (screen === SCREEN_TITLE && (actions & ACTION_PRO)) setDifficulty('pro');
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdownLeft -= STEP;
      world.step(STEP, IDLE, true); // everyone holds on the grid, clock stopped
      const whole = Math.ceil(Math.max(0, countdownLeft));
      if (whole < lastCountdownWhole) {
        lastCountdownWhole = whole;
        if (whole > 0) sound.beep(false); // one beep per lamp
      }
      if (countdownLeft <= 0) {
        screen = SCREEN_PLAY;
        sound.beep(true);
        announce('Go!');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.controls());
    if (events & EVENT_CRASH) sound.crash();
    if (events & EVENT_FINISH) finishRace();
    else if (events & EVENT_LAP) {
      sound.lap();
      announce(`Lap ${world.lapOf(world.state.player)} of ${world.totalLaps}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen !== SCREEN_OVER && screen !== SCREEN_PAUSED) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const shownScreen = screen;
    renderer.draw(world.state, shownScreen, world, { best, countdownLeft, difficulty: world.state.difficulty.label });
    const player = world.state.player;
    const ratio = Math.min(1, Math.hypot(player.vx, player.vy) / CAR.maxSpeed);
    sound.engine(ratio, player.boosting, shownScreen === SCREEN_PLAY || shownScreen === SCREEN_COUNTDOWN);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Dune Grand Prix. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
