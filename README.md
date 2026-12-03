# Neon Dune Grand Prix

An original top-down circuit racing game built for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

Three laps of the Dune Ring — a desert circuit with a long west straight, a fast
north sweep and a tight eastern hairpin — against three rival cars (Vex, Mira and
Odo). Arcade physics: throttle, brakes, grip and sand that eats your speed when
you leave the asphalt. Lap counter, live speed readout, race position, lap
times, a minimap and a chequered start/finish line that decides the results.

## Play

Serve the folder with any static HTTP server and open `game/index.html` in a
desktop browser — the game loads no network resources and plays fully offline.

```sh
node serve.ts   # then open http://localhost:8080
```

Drive with the arrow keys or WASD (touch controls work too), pause with P,
start or restart with Space.

## Layout

- `game/` — the game itself: plain static files, ES modules, no build step
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — the three staged scenes (start, play, end), reproducible
  with `?shot=start|play|end&seed=1`

## License

MIT — see `LICENSE`.
