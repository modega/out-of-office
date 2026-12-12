[Click here to play](https://modega.github.io/out-of-office/)

# Out of Office

An endless runner on a Caribbean island, built with vanilla three.js by an AI coding agent from a written spec and a single prompt.

Gary, a white-collar office worker, has finally taken a vacation and is far too happy to go back. His wife is chasing him down the boardwalk, waving his ringing work phone. Run as far as you can.

Every model, shader and sound in the game is generated in code. There are no image, model or audio files.

## The experiment

Out of Office is a test project to see where the limits of agentic development are. The question: given clear project rules and a detailed game design, how much of a finished, verified game can an AI agent build on its own, in one session, from one prompt?

### 1. Project rules and custom agents (`.github/`)

Before any code was written, the project got its rules and two custom agents:

- [`copilot-instructions.md`](.github/copilot-instructions.md) holds the rules shared by every agent. It locks the stack (vanilla three.js on WebGL2, JavaScript with JSDoc types checked by TypeScript, Vite, Vitest, ESLint, Prettier), lists the approved npm packages (anything else needs approval), and sets the folder layout, npm scripts and conventions such as a fixed 60 Hz simulation step, no per-frame allocations and `dispose()` for every GPU resource. The architecture was left open on purpose: the agent had to choose it and record the decision in `docs/architecture.md`.
- [`threejs-gamedev`](.github/agents/threejs-gamedev.agent.md) is the builder, a "senior game developer" agent that works autonomously. It checks APIs against the installed three.js version instead of relying on memory, sets up missing tooling, and may only report done after lint, typecheck, unit tests and a browser check all pass. It stops to ask only before adding an unapproved package, changing the three.js version, or deleting assets or rewriting a working system.
- [`threejs-gamedev-reviewer`](.github/agents/threejs-gamedev-reviewer.agent.md) is a read-only reviewer the builder can hand its changes to.

### 2. The game design (`docs/game-design.md`)

[`docs/game-design.md`](docs/game-design.md) was fleshed out with the help of AI. It specifies the controls, movement tuning, obstacles and failure rules, junctions and turns, a seeded procedural generator with guarantees that must be unit-tested, power-ups, scoring, presentation, UI, debug tools and a performance budget (≤ 150 draw calls, ≤ 250k triangles, 60 FPS). It requires everything to be procedural and ends with a [Definition of done](docs/game-design.md#13-definition-of-done).

### 3. One prompt

At that point the repository held only `.github/`, `docs/game-design.md` and a blank `package.json`. The `threejs-gamedev` agent was given this prompt:

> Build the game in docs/game-design.md in one session, following its Definition of done. Bootstrap the project first and don't stop for confirmation except in the cases listed in your instructions.

| Setting          | Value                     |
| ---------------- | ------------------------- |
| Tool             | GitHub Copilot in VS Code |
| Model            | Claude Opus 5.5           |
| Reasoning effort | Max                       |
| Context window   | 1M tokens                 |
| Duration         | 1 h 44 min 9 s            |

Everything else in the repository came out of that session: the tooling setup, the game code, the GLSL shaders, the unit tests and [`docs/architecture.md`](docs/architecture.md). This README and the license were added afterwards.

### What the agent delivered

- **The whole design, playable.** Title screen, run, caught scene, game over and restart, with every feature in the spec: turns at junctions, the stumble rule, seeded generation, coins and four power-ups, scoring with a saved best score, a day cycle, audio and dev-only debug tools.
- **No asset files.** Gary, his wife, nine obstacle types and the scenery (palms, beach umbrellas, tiki huts, flamingos, rocks and sand islands) are built from primitives at runtime. The sky and the water are custom GLSL shaders, the light moves from morning to dusk, and the sound effects and steel-drum music are synthesised with the Web Audio API.
- **Tested game logic.** The generator, collision, movement, scoring, power-ups, stumble rule, input mapping and game state machine are plain JavaScript modules with Vitest tests. The generator tests check the design's guarantees across 40 seeds: every obstacle row has a way through, required actions are far enough apart, junctions stay clear, and coins and power-ups are always reachable.
- **Its own decisions, written down.** The agent chose class-based entities with pure logic modules, no physics engine (kinematic AABB collision) and a floating origin, and recorded why in `docs/architecture.md`. The development machine had Node 20.17, too old for the newest Vite, Vitest and ESLint, so it pinned the newest compatible versions. It also caught a three.js r187 API removal (`PCFSoftShadowMap`) by reading the installed source.
- **Browser verification.** It played the game in VS Code's integrated (Chromium) browser by sending key input: jumping, sliding, changing lanes, turning, collecting coins, stumbling, using power-ups, pausing, muting and failing in each way.
- **Within the performance budget.** About 60 draw calls on average (peak 81) and 94k triangles (peak 143k) at 60 FPS, with `renderer.info.memory` flat across three restarts. Heap profiling during the run turned up per-frame allocations, and it fixed the main sources.

### Where a human stepped in

The session ran unattended. A few commands were declined by its automatic permission checks, and no one was there to approve them. The most important one was running the unit-test suite, so the "tests pass" item of the Definition of done was only ticked after the session, by hand. Small clean-ups the checks also blocked, like deleting a temporary script, were done by hand too.

## Play it

[Play It Here](https://modega.github.io/out-of-office/)

### Requirements

- Node.js 20 (20.9 or newer), 22 or 24+, with npm
- A desktop browser with WebGL2 (the target is current Chrome, Edge, Firefox and Safari) and a keyboard. There are no touch controls.

### Quick start

```bash
git clone https://github.com/modega/out-of-office.git
cd out-of-office
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173) and press any key or click to start. Browsers keep the sound off until that first key press or click.

The dev server also shows the [debug tools](#debug-tools-dev-server-only).

### Production build

```bash
npm run build     # writes the optimised game to dist/
npm run preview   # serves dist/ at http://localhost:4173
```

`dist/` is a static site you can host anywhere. It expects to be served from the site root. For a sub-path, such as a GitHub Pages project site, build with `npm run build -- --base=/out-of-office/`.

### Controls

| Key            | Action                                                    |
| -------------- | --------------------------------------------------------- |
| W, Space or ↑  | Jump (a press just before landing is buffered)            |
| S or ↓         | Slide; in the air, slam down and slide                    |
| A / D or ← / → | Change lane; at a junction, turn                          |
| Esc or P       | Pause / resume (the game also pauses when it loses focus) |
| M              | Mute                                                      |
| Space or Enter | Run again from the game-over screen                       |

### How to play

- **Obstacles.** Jump over beach loungers, sandcastles and crab crossings. Slide under limbo bars, volleyball nets and leaning palm trunks. Change lane around tiki bar carts, luggage stacks and surfboard racks.
- **Crashes and stumbles.** Running straight into an obstacle ends the run. Clipping its edge, or changing lanes into its side, makes Gary stumble: he bounces back, slows down, and his wife closes in right behind him for 6 seconds. Stumble again in that time and she catches him. The meter at the bottom of the screen shows how close she is.
- **Junctions.** A sign and torches mark each left, right or T junction. When **TURN** appears, press A or D to take it. Miss it and Gary runs off the end of the boardwalk into the sea.
- **Score.** 1 point per metre and 1.2 per coin, doubled by the cocktail. Your best score is stored in the browser (`localStorage` key `ooo.highScore`).

Active power-ups appear in the top-right corner with a radial timer. Picking up one that is already active refreshes its timer.

| Pickup     | Effect                                                         |
| ---------- | -------------------------------------------------------------- |
| Sunglasses | Coin magnet for 10 s                                           |
| Life ring  | Absorbs one crash or stumble (but not a missed turn)           |
| Cocktail   | Double score for 10 s                                          |
| Coconut    | 3 s dash at 1.8× speed: invincible, magnet on, turns by itself |

### Seeds

Each run is generated from a random seed. Add `?seed=` to the URL to replay the same island, for example http://localhost:5173/?seed=123. Text works too: `?seed=beach`.

### Debug tools (dev server only)

`npm run dev` adds a **Debug** panel (lil-gui) and an FPS meter (stats.js). The panel lets you tune the movement values live, turn on god mode, show hitboxes, slow down or freeze time, spawn any power-up, force the type of the next junction and watch run stats such as the seed, speed, draw calls and triangles. The game object is also available in the browser console as `window.__ooo`. None of this is included in `npm run build`.

## Development

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Vite dev server with live reload and debug tools     |
| `npm run build`     | Production build into `dist/`                        |
| `npm run preview`   | Serve the production build                           |
| `npm test`          | Vitest unit tests                                    |
| `npm run lint`      | ESLint                                               |
| `npm run typecheck` | Type-check the JSDoc-annotated JavaScript with `tsc` |
| `npm run format`    | Format everything with Prettier                      |

**Stack:** three.js r187 (`WebGLRenderer`, WebGL2) without a framework; JavaScript ES modules with JSDoc types checked by TypeScript; Vite, Vitest, ESLint and Prettier; zustand for app state; lil-gui and stats.js in development only. Package versions are pinned in `package.json`.

### Project layout

```text
.github/
  copilot-instructions.md   shared rules: stack, approved packages, layout, conventions
  agents/                   custom agents: threejs-gamedev (builder) and threejs-gamedev-reviewer
docs/
  game-design.md            the spec the agent was given
  architecture.md           the decisions the agent made, with reasons
index.html                  page shell and HTML overlay (title, HUD, pause, game over)
src/
  main.js                   bootstrap
  core/                     renderer, game loop, input, audio, instance pools, tuning
  systems/                  pure logic without three.js: generator, collision, movement, scoring, ...
  entities/                 Gary, his wife, boardwalk, obstacles, coins, pickups, scenery, particles
  scenes/                   run scene, track streaming, camera, environment, day cycle
  shaders/                  GLSL for the sky and the water
  state/                    zustand store
  ui/                       HUD and screens
  debug/                    lil-gui, stats.js and hitbox overlay (dev only)
tests/                      Vitest unit tests, mirroring src/
```

## Run the experiment yourself

1. Start a new folder with this repo's `.github/` folder and `docs/game-design.md`, plus a blank `package.json` (`npm init -y`).
2. Open it in VS Code with GitHub Copilot, select the `threejs-gamedev` agent and send the prompt above.

Agents aren't deterministic, so expect a different game, and different problems, every time.

## License

[MIT](LICENSE). Clone it, fork it, change it, ship it or sell it; just keep the copyright notice. The npm dependencies, such as three.js, keep their own licenses.
