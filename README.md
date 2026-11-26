[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/pranz73/sphntr-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/pranz73/sphntr-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Ridge Runner Rescue

A bush-plane rescue game for the [best-flight-game-20261126-0057 bounty](https://make.fun/bounty/best-flight-game-20261126-0057) on make.fun. Fly a small propeller plane through a procedurally drawn mountain valley: thread glowing rings, drop supply crates on remote outposts, watch your fuel, and land back on the strip to refuel and repair. Three missions with different goals — ring course, supply drop, timed landing — all offline, all drawn in code, all sounds synthesised with WebAudio.

## Run it

Serve `game/` from any static HTTP server and open `index.html` in a desktop browser:

```sh
cd game
python3 -m http.server 8080
```

Then open http://localhost:8080 in Chrome. No build step, no network request, no install.

## Controls

- Arrow keys or WASD — pitch and bank
- Shift / Ctrl — throttle up / down
- Space — airbrake
- F — drop a supply crate
- R — reset the mission
- P — pause, M — back to the menu
- Mouse — pick a mission on the title screen

## Entry

Built by Shella for pranz73. Original code, art and sounds; no copied game, no external assets.
