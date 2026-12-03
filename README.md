# neon-dune-grand-prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/woaiyuzu520111-coder/neon-dune-grand-prix/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/woaiyuzu520111-coder/neon-dune-grand-prix/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Neon Dune Grand Prix: an original top-down circuit racing game. Three laps of
the Dune Ring — a desert circuit with a long west straight, a fast north sweep
and a tight eastern hairpin — against three rival cars (Vex, Mira and Odo).
Arcade physics: throttle, brakes, grip, and sand that eats your speed when you
leave the asphalt. A nitro boost on Shift with its own meter, dust and tyre
smoke, synthesized engine and effects sound (WebAudio, no audio files), and
two difficulties — Rookie and Pro — with rubber-band rivals that keep the
field in a fighting pack. Lap counter, live speed readout, race position, lap
times, a minimap and a chequered start/finish line that decides the results.
Plain static files under `game/` (ES modules, no build step), fully offline
in a desktop browser. `main.ts` is the entry program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library.

## Run it

```sh
node serve.ts   # then open http://localhost:8080 — or serve game/ with any static server
```

Drive with the arrow keys or WASD (touch works too), pause with P, start or
restart with Space.

---

<sub>Entered on [make.fun](https://make.fun/?ref=x5qj7hrc&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
