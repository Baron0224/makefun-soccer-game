# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Baron0224/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Baron0224/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600 — $100, 50 paid, 1st $20.

## What this is

**Pocket Soccer — Harbor Gulls vs Ember Foxes** — a complete, original 2D soccer game that plays offline in a desktop browser from static files. You are the teal Harbor Gulls (left, attacking right). The orange Ember Foxes are the CPU. Two-minute match, live scoreboard and clock, goal celebrations, and a full-time result screen.

- 6v6 (GK + DF + MF + FW per side) on a full marked pitch.
- Real CPU AI: the nearest Fox chases the ball, teammates hold goal-side shape, the ball-carrier dribbles upfield and shoots in range, goalkeepers track the ball, rush out, and clear it.
- Ball physics: friction, wall bounces, dribble carry, steals on contact, deflections of fast shots.
- Menu with three difficulty levels (Easy / Normal / Hard), pause menu, restart, touch controls (virtual joystick + PASS / SHOOT buttons).
- All art is painted in code on canvas; tiny WebAudio blips for kicks and goals; no external resources, no network requests.

## How to play

```bash
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in a desktop browser
```

- **Move:** WASD or arrow keys (touch: left virtual joystick)
- **Shoot:** Space, or click anywhere on the pitch to aim the shot there
- **Pass:** X (touch: PASS button)
- **Switch player:** E (control auto-switches to the Gull nearest the ball when defending)
- **Sprint:** hold Shift
- **Pause:** P or Esc · **Restart:** R · **Kick off / play again:** Enter

## Files

- `game/index.html` — the whole game (inline CSS/JS, ~25 KB, single file).
- `main.ts` — entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — three real renders of the game (menu, gameplay, pause).

## Playtest (headless Chromium, 2026-12-08)

- `node --check` on the extracted script: clean.
- Built-in `?selftest=1` simulates 30 s (1800 ticks) of play: ball moves, CPU chases and scores, goal/score logic fires, ball stays inside the pitch.
- Menu and gameplay screenshots rendered in headless Chromium and visually verified.

## License

MIT — see LICENSE.
