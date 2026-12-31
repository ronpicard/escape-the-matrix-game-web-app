# AGENTS.md

Guidance for coding agents working in this repository.

## Layout

The app lives in `matrix-escape/`. The repository root holds a short `README.md`, `LICENSE` and CI (`.github/workflows/ci.yml`).

Modules in `matrix-escape/src/`:

- `App.jsx`: screens (title, loading, play, ending), settings and saved progress.
- `ui/`: React components. `Hud.jsx` renders what changes rarely. The engine writes per-frame values (health, marker, crosshair) straight to refs.
- `engine.js`: one run of the game. `startGame()` builds the scene, runs the loop and returns `pause`, `resume` and `dispose`.
- `story.js`, `combat.js`, `critters.js`, `input.js`: plot and pickups, shooting and agents, animals, and keyboard, mouse and touch.
- `logic.js`: pure rules with no Three.js: collision, bullets, paths, objectives, checkpoints. Put new rules here and test them.
- `constants.js`: tuning numbers, level tables and quotes.
- `world.js`, `setPieces.js`, `characters.js`, `AgentSmith.js`, `weapons.js`: models.
- `materials.js`, `rain.js`, `lights.js`, `bake.js`, `fx.js`, `view.js`: shaders, code rain, light pool, mesh merging, effects and post-processing.
- `audio.js`: synthesized sound. Every function does nothing when there is no `AudioContext`.
- `storage.js`, `endings.js`: saved data and ending text.

## Commands

Run these from `matrix-escape/`:

- `npm ci`: install
- `npm run dev`: Vite dev server
- `npm test`: Vitest unit tests (`src/*.test.js`)
- `npm run lint` and `npm run format:check`
- `npm run build`: production build in `dist/`

There is no type checker. CI runs lint, format check, tests and build on every push and pull request. A push to `main` also publishes `dist/` to GitHub Pages.

## Rules for the renderer

- Keep the number of lights fixed. Register an emitter with the light pool (`pool.add`) instead of adding a `PointLight`, which would recompile every shader during play.
- `bake()` merges a model's plain parts into one mesh. Parts that must move or change material need their own group.
- Every bullet and line of sight goes through `segmentHit()` and `buildSolids()`. Call `ctx.rebuild()` after a door or an obstacle changes.
- Every ending must stay reachable. In development `window.__game` exposes the run, and `window.__game.step(1 / 60)` advances it, which is enough to script a play-through.

## Conventions

- The game modules use `var` and `function`. Match the file you are editing.
- Tests sit next to the source. Never weaken a test to make it pass.
- Reuse helpers before adding one, and avoid new dependencies.
- Check changes at phone and desktop sizes, by touch and by keyboard, and with reduced motion.
- Models, textures and sounds are made in code. Add an outside asset only when its license allows redistribution, and credit it in `matrix-escape/README.md`.
- Commit, push or branch only when asked. Never force-push.
- `eslint-plugin-react-hooks` is pinned to v5.
