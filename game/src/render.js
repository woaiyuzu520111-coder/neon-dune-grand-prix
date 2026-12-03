// Drawing only: the race state and the current screen in, pixels out. The camera
// follows the player's car across the 2500x1700 world; the HUD (lap counter, speed
// readout, position, lap times, minimap) is painted in the fixed 1280x720 view,
// which is scaled to fit the window and letterboxed.

import { FONT, RACE_LAPS, TRACK_WIDTH, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SAND = '#c99e5f';
const SAND_DARK = '#b8894a';
const ASPHALT = '#3d3a38';
const ASPHALT_EDGE = '#e8e2d4';
const KERB = '#c93a30';
const TEXT = '#fff7e8';
const MUTED = '#d8c9a8';
const PANEL = 'rgba(24, 16, 8, 0.82)';
const GOLD = '#f2c94c';

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds * 1000) % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let camX = 0;
  let camY = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 600) {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h) {
    context.fillStyle = PANEL;
    context.beginPath();
    context.roundRect(x, y, w, h, 12);
    context.fill();
  }

  function drawWorld(state) {
    const track = state.track;
    // Sand base with a darker vignette of noise patches from the decoration shades.
    context.fillStyle = SAND;
    context.fillRect(0, 0, WORLD.width, WORLD.height);
    for (const d of track.decor) {
      if (d.kind !== 'dune') continue;
      context.fillStyle = d.shade > 0.5 ? SAND_DARK : '#d4ab6b';
      context.beginPath();
      context.ellipse(d.x, d.y, d.size * 1.7, d.size * 0.62, d.shade * 2, 0, Math.PI * 2);
      context.fill();
    }
    // Road: pale shoulder, red kerb dashes, asphalt, dashed centre line.
    context.lineJoin = 'round';
    context.lineCap = 'round';
    const path = () => {
      context.beginPath();
      track.samples.forEach((s, i) => (i === 0 ? context.moveTo(s.x, s.y) : context.lineTo(s.x, s.y)));
      context.closePath();
    };
    path();
    context.strokeStyle = ASPHALT_EDGE;
    context.lineWidth = TRACK_WIDTH + 18;
    context.stroke();
    path();
    context.strokeStyle = KERB;
    context.lineWidth = TRACK_WIDTH + 10;
    context.setLineDash([26, 26]);
    context.stroke();
    context.setLineDash([]);
    path();
    context.strokeStyle = ASPHALT;
    context.lineWidth = TRACK_WIDTH;
    context.stroke();
    path();
    context.strokeStyle = 'rgba(255,247,232,0.5)';
    context.lineWidth = 3;
    context.setLineDash([30, 34]);
    context.stroke();
    context.setLineDash([]);

    // Start/finish: a chequered strip across the road at sample 0.
    const start = track.pointAt(0);
    context.save();
    context.translate(start.x, start.y);
    context.rotate(start.angle + Math.PI / 2);
    const cell = TRACK_WIDTH / 8;
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? '#14100c' : '#f5efe2';
        context.fillRect(-TRACK_WIDTH / 2 + c * cell, -13 + r * 9, cell, 9);
      }
    }
    context.restore();

    // Remaining decoration sits on top of the sand, under the cars.
    for (const d of track.decor) {
      if (d.kind === 'rock') {
        context.fillStyle = d.shade > 0.5 ? '#8a6a44' : '#9c7a4e';
        context.beginPath();
        context.arc(d.x, d.y, d.size * 0.42, 0, Math.PI * 2);
        context.fill();
      } else if (d.kind === 'palm') {
        context.strokeStyle = '#7a5a30';
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(d.x, d.y);
        context.lineTo(d.x + 6, d.y - d.size * 0.8);
        context.stroke();
        context.strokeStyle = '#3f7d3a';
        context.lineWidth = 4;
        for (let f = 0; f < 5; f += 1) {
          const a = (f / 5) * Math.PI * 2 + d.shade;
          context.beginPath();
          context.moveTo(d.x + 6, d.y - d.size * 0.8);
          context.quadraticCurveTo(
            d.x + 6 + Math.cos(a) * d.size * 0.7, d.y - d.size * 0.8 + Math.sin(a) * d.size * 0.3 - 6,
            d.x + 6 + Math.cos(a) * d.size, d.y - d.size * 0.55 + Math.sin(a) * d.size * 0.5,
          );
          context.stroke();
        }
      } else if (d.kind === 'cactus') {
        context.fillStyle = '#4a7d43';
        context.beginPath();
        context.roundRect(d.x - 5, d.y - d.size * 0.7, 10, d.size * 0.7, 5);
        context.roundRect(d.x - 14, d.y - d.size * 0.45, 8, d.size * 0.3, 4);
        context.roundRect(d.x + 6, d.y - d.size * 0.55, 8, d.size * 0.38, 4);
        context.fill();
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const t = p.life / p.maxLife; // 0 fresh, 1 dead
      context.fillStyle = p.kind === 'dust'
        ? `rgba(214, 171, 107, ${(1 - t) * 0.5})`
        : `rgba(226, 222, 216, ${(1 - t) * 0.42})`;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (0.7 + t * 0.9), 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCar(car) {
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle);
    if (car.boosting) {
      // Nitro flames off the tail: two flickering tongues, gold inside white-hot.
      const flick = 0.75 + Math.random() * 0.5;
      context.fillStyle = 'rgba(242, 140, 40, 0.85)';
      context.beginPath();
      context.moveTo(-22, -6);
      context.lineTo(-22 - 26 * flick, 0);
      context.lineTo(-22, 6);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 226, 150, 0.9)';
      context.beginPath();
      context.moveTo(-22, -3.4);
      context.lineTo(-22 - 15 * flick, 0);
      context.lineTo(-22, 3.4);
      context.closePath();
      context.fill();
    }
    // Wheels.
    context.fillStyle = '#17130f';
    for (const [wx, wy] of [[-14, -13], [14, -13], [-14, 13], [14, 13]]) {
      context.save();
      context.translate(wx, wy);
      if (wy < 0 || true) context.rotate(car.steerVis * 0.0); // body roll sells speed better than wheel angle here
      context.fillRect(-5, -3.4, 10, 6.8);
      context.restore();
    }
    // Body with a nose taper, cockpit and stripe.
    context.fillStyle = car.color;
    context.beginPath();
    context.roundRect(-22, -11, 44, 22, 8);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.fillRect(-22, -2.6, 44, 5.2);
    context.fillStyle = '#20242c';
    context.beginPath();
    context.roundRect(-6, -8, 15, 16, 6);
    context.fill();
    context.fillStyle = '#f5efe2';
    context.beginPath();
    context.arc(16, 0, 3.4, 0, Math.PI * 2);
    context.fill();
    if (car.isPlayer) {
      context.strokeStyle = GOLD;
      context.lineWidth = 2.4;
      context.beginPath();
      context.roundRect(-22, -11, 44, 22, 8);
      context.stroke();
    }
    context.restore();
    if (car.offroad && Math.hypot(car.vx, car.vy) > 40) {
      context.fillStyle = 'rgba(214, 171, 107, 0.55)';
      context.beginPath();
      context.arc(car.x - Math.cos(car.angle) * 30, car.y - Math.sin(car.angle) * 30, 13, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, world) {
    const player = state.player;
    const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * 0.36);
    const lap = world.lapOf(player);
    panel(18, 16, 252, 118);
    text(`LAP ${lap} / ${RACE_LAPS}`, 36, 56, 30, TEXT);
    text(`POS ${world.playerPosition()} / ${state.cars.length}`, 36, 92, 24, GOLD);
    text(`TIME ${formatTime(state.time)}`, 36, 122, 19, MUTED);
    panel(VIEW.width - 218, 16, 200, 118);
    text(`${speedKmh}`, VIEW.width - 118, 84, 52, TEXT, 'center', 800);
    text('km/h', VIEW.width - 118, 112, 18, MUTED, 'center');
    const lastLap = player.lapTimes[player.lapTimes.length - 1];
    const bestLap = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
    panel(VIEW.width - 218, VIEW.height - 96, 200, 78);
    text(`LAST ${formatTime(lastLap ?? 0)}`, VIEW.width - 200, VIEW.height - 58, 17, MUTED);
    text(`BEST ${formatTime(bestLap)}`, VIEW.width - 200, VIEW.height - 32, 17, MUTED);
    if (player.offroad) text('OFF TRACK — SAND!', VIEW.width / 2, 52, 24, '#ffb3a7', 'center', 800);
    // Nitro meter, bottom centre: gold fill, with the key that spends it.
    panel(VIEW.width / 2 - 150, VIEW.height - 48, 300, 34);
    text('NITRO', VIEW.width / 2 - 136, VIEW.height - 26, 15, MUTED, 'left', 800);
    context.fillStyle = 'rgba(255,247,232,0.18)';
    context.beginPath();
    context.roundRect(VIEW.width / 2 - 62, VIEW.height - 39, 150, 12, 6);
    context.fill();
    if (player.boost > 0.01) {
      context.fillStyle = player.boosting ? '#f28c28' : GOLD;
      context.beginPath();
      context.roundRect(VIEW.width / 2 - 62, VIEW.height - 39, 150 * player.boost, 12, 6);
      context.fill();
    }
    text('SHIFT', VIEW.width / 2 + 104, VIEW.height - 26, 15, player.boost > 0.25 ? GOLD : MUTED, 'left', 800);
    drawMinimap(state);
  }

  function drawMinimap(state) {
    const w = 216;
    const h = 146;
    const x = 18;
    const y = VIEW.height - h - 16;
    panel(x, y, w, h);
    const sx = (w - 24) / WORLD.width;
    const sy = (h - 24) / WORLD.height;
    context.strokeStyle = 'rgba(255,247,232,0.75)';
    context.lineWidth = 2.4;
    context.beginPath();
    state.track.samples.forEach((s, i) => {
      const px = x + 12 + s.x * sx;
      const py = y + 12 + s.y * sy;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.stroke();
    for (const car of state.cars) {
      context.fillStyle = car.color;
      context.beginPath();
      context.arc(x + 12 + car.x * sx, y + 12 + car.y * sy, car.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawLights(countdownLeft) {
    // Three red lamps, then green: lit count from the countdown clock.
    const lit = countdownLeft > 2.13 ? 1 : countdownLeft > 1.06 ? 2 : countdownLeft > 0 ? 3 : 0;
    panel(VIEW.width / 2 - 110, 88, 220, 84);
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = i < lit ? '#e5534b' : countdownLeft <= 0 ? '#57d977' : '#4a3a28';
      context.beginPath();
      context.arc(VIEW.width / 2 - 52 + i * 52, 130, 20, 0, Math.PI * 2);
      context.fill();
    }
    if (countdownLeft <= 0) text('GO!', VIEW.width / 2, 220, 44, '#57d977', 'center', 800);
  }

  function drawTitle(state, best, difficultyLabel) {
    context.fillStyle = 'rgba(20, 12, 4, 0.45)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('NEON DUNE', VIEW.width / 2, 190, 84, GOLD, 'center', 800);
    text('GRAND PRIX', VIEW.width / 2, 262, 84, TEXT, 'center', 800);
    text('Three laps of the Dune Ring against Vex, Mira and Odo.', VIEW.width / 2, 316, 24, MUTED, 'center');
    text('Drive with ↑ ↓ ← → or WASD, hold Shift for nitro. Stay off the sand — it eats your speed.', VIEW.width / 2, 352, 21, MUTED, 'center');
    text(`Difficulty: ${difficultyLabel} — press 1 for Rookie, 2 for Pro`, VIEW.width / 2, 388, 21, TEXT, 'center');
    text('Press Space or click to race', VIEW.width / 2, 442, 28, GOLD, 'center', 800);
    if (best > 0) text(`Your best race: ${formatTime(best / 1000)}`, VIEW.width / 2, 486, 20, MUTED, 'center');
    void state;
  }

  function drawOver(state, world, best) {
    context.fillStyle = 'rgba(20, 12, 4, 0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const pos = world.playerPosition();
    const title = pos === 1 ? 'YOU WIN THE GRAND PRIX!' : `FINISHED ${pos}${pos === 2 ? 'ND' : pos === 3 ? 'RD' : 'TH'}`;
    text(title, VIEW.width / 2, 170, 46, GOLD, 'center', 800);
    panel(VIEW.width / 2 - 260, 210, 520, 240);
    text('RESULTS', VIEW.width / 2, 252, 24, MUTED, 'center', 800);
    state.positions.forEach((car, i) => {
      const y = 292 + i * 38;
      text(`${i + 1}.  ${car.name}`, VIEW.width / 2 - 220, y, 23, car.isPlayer ? GOLD : TEXT);
      text(car.finished ? formatTime(car.finishTime) : 'DNF', VIEW.width / 2 + 220, y, 23, car.isPlayer ? GOLD : MUTED, 'right');
    });
    text(`Your race: ${formatTime(state.player.finishTime)}   Best: ${formatTime(best / 1000)}`, VIEW.width / 2, 508, 21, MUTED, 'center');
    text('Press Space or click to race again', VIEW.width / 2, 556, 25, GOLD, 'center', 800);
  }

  /**
   * Paint one frame. `screen` is one of the SCREEN_* values; `extra` carries
   * { countdownLeft, best } (best in milliseconds).
   */
  function draw(state, screen, world, extra = {}) {
    const player = state.player;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#191008';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Camera: follow the player, clamped so the world edge never shows past the sand.
    const targetX = Math.min(WORLD.width - VIEW.width, Math.max(0, player.x - VIEW.width / 2));
    const targetY = Math.min(WORLD.height - VIEW.height, Math.max(0, player.y - VIEW.height / 2));
    camX += (targetX - camX) * (screen === SCREEN_TITLE ? 1 : 0.12);
    camY += (targetY - camY) * (screen === SCREEN_TITLE ? 1 : 0.12);
    if (screen === SCREEN_TITLE) {
      // Title shows the start straight: park the camera on the grid.
      camX = Math.min(WORLD.width - VIEW.width, Math.max(0, state.track.samples[0].x - 420));
      camY = Math.min(WORLD.height - VIEW.height, Math.max(0, state.track.samples[0].y - 500));
    }
    context.save();
    context.translate(-camX, -camY);
    drawWorld(state);
    drawParticles(state);
    for (const car of state.cars) drawCar(car);
    context.restore();

    if (screen === SCREEN_TITLE) drawTitle(state, extra.best ?? 0, extra.difficulty ?? 'PRO');
    else {
      drawHud(state, world);
      if (screen === SCREEN_COUNTDOWN) drawLights(extra.countdownLeft ?? 0);
      else if (screen === SCREEN_PAUSED) {
        context.fillStyle = 'rgba(20,12,4,0.5)';
        context.fillRect(0, 0, VIEW.width, VIEW.height);
        text('PAUSED', VIEW.width / 2, VIEW.height / 2, 52, TEXT, 'center', 800);
        text('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 48, 24, GOLD, 'center');
      } else if (screen === SCREEN_OVER) drawOver(state, world, extra.best ?? 0);
    }
  }

  /** Put the camera straight onto the player (screenshot staging paints only
   *  twice, so the smoothed follow never arrives there on its own). */
  function snap(state) {
    camX = Math.min(WORLD.width - VIEW.width, Math.max(0, state.player.x - VIEW.width / 2));
    camY = Math.min(WORLD.height - VIEW.height, Math.max(0, state.player.y - VIEW.height / 2));
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, snap };
}
