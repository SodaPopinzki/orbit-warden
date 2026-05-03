# Orbit Warden

Asteroids movement meets Vampire Survivors progression on a 3D rotating planet.

[orbit-warden.pages.dev](https://orbit-warden.pages.dev)

## Quickstart

```bash
npm install
npm run dev
```

Open http://localhost:5173, pick a ship, fly. SPACE in-game fires your Ultimate when its ring is full.

## Controls

| Key            | Action                          |
| -------------- | ------------------------------- |
| W A S D / ←↑→↓ | Steer ship along planet surface |
| SPACE          | Trigger Ultimate / start a run  |
| Q E F G        | Active skills (slots 1–4)       |
| 1 / 2 / 3      | Pick level-up / relic / ult card|
| H              | Hangar (from title)             |
| ESC            | Settings (from title)           |
| R              | Restart on game over            |
| T              | Back to title on game over      |

## Features

- 5 playable ships: Drifter, Gunship, Phantom, Bulwark, Stargazer
- 14 base weapons + 7 evolutions
- 18 passive items, 8 active skills, 8 ultimate abilities, 12 relics
- 5 biome stages — Equatorial Reefs, Iron Tundra, Volcanic Spine, Drifting Forest, Crystal Storm Pole
- 5 multi-phase stage bosses + the Voidwalker for Endless mode
- Hangar meta-progression: persistent gold, ship unlocks, hull/engine/weapon-bay tiers
- Wave modifiers, screen shake, slow-mo on death, damage flash
- Procedural Web Audio SFX + ambient biome music beds

## Stack

Vite + Three.js. Zero other runtime deps. No audio files. No image assets — everything is procedural geometry, lighting, and oscillators.

See [AGENTS.md](./AGENTS.md) for the project contract, locked file structure, balance constants, and quality gates.

## Credits

Designed by James (SodaPopinzki). Built across 9 sequential prompts — eight by Codex, the final polish + meta + audio + boss systems pass by Claude Code.
