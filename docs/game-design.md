# Out of Office — Game Design

An endless runner on a Caribbean island. Gary, a white-collar office worker, has finally taken a vacation and is far too happy to go back. His wife is chasing him, waving his ringing work phone, to bring him back to reality. Run as far as you can.

This is a one-shot build. Implement the whole game described here in a single autonomous session. It is also a test of what an agent can build with no external assets, so everything is procedural.

## 1. Core loop

Title screen → run → failure → caught scene → game-over screen (score, best) → restart.
One failure ends the run. The only exception is the stumble rule in §4.

## 2. Controls

| Key       | Action                                                              |
| --------- | ------------------------------------------------------------------- |
| W / Space | Jump. Buffered for 120 ms if pressed just before landing.           |
| S         | Slide. In the air, slams down quickly and then slides.              |
| A / D     | Change lane left/right. Inside a turn window: turn left/right (§5). |
| Esc / P   | Pause / resume                                                      |
| M         | Mute                                                                |

Any key or click on the title screen starts the run and unlocks audio.

## 3. Movement and tuning (starting values; expose them in the debug GUI)

- 3 lanes, 2.2 m apart. A lane change takes 0.15 s with a slight body lean.
- Speed starts at 12 m/s and rises linearly to 28 m/s over 150 s, then stays there.
- Jump: 1.6 m apex, about 0.7 s in the air. Slide: 0.75 s; the hitbox height drops from 1.8 m to 0.8 m.
- Collision is kinematic with AABBs. No physics engine is expected; record this decision in `docs/architecture.md`.

## 4. Obstacles, failure and the wife

Obstacle types (low-poly, built from primitives):

- **Jump over:** beach lounger, sandcastle, crab crossing.
- **Slide under:** limbo bar between tiki torches, hanging volleyball net, leaning palm trunk.
- **Change lane:** tiki bar cart, stack of luggage, surfboard rack.

Collision rules:

- **Head-on hit** → caught immediately (run ends).
- **Glancing hit** (changing lanes into the side of an obstacle, or clipping an edge by less than 0.3 m) → **stumble**: Gary bounces back to his original lane and slows briefly. His wife sprints into view right behind him and stays there for 6 s, then drops back off-screen.
- **A second stumble within that 6 s** → caught.
- **Missing a turn** → Gary runs off the end of the boardwalk and splashes into the sea → caught.

The wife is normally off-screen behind the camera. A HUD indicator shows how close she is. When a run ends, a 1.5 s scene plays: the camera swings around and she grabs Gary by the collar. The game-over text depends on the cause, for example "Caught slacking", "Went for a swim" or "Tripped over a sandcastle".

## 5. Track and turns

- The track is a wooden boardwalk over shallow turquoise water, built from pooled straight segments. Small sand islands sit beside it.
- **Junctions:** L-turns, R-turns and T-splits. The first comes at about 300 m, then one every 250–500 m, getting closer together as speed rises. A sign and torches mark each junction ahead.
- **Turn window:** the last 0.6 s of travel before the junction centre (distance = speed × 0.6). Inside the window, A/D queues a turn if the junction allows that direction; otherwise it still changes lane. The turn happens at the junction centre, Gary keeps his lane index, and the camera eases around in about 0.25 s.
- The track never curves; all turns are 90°.
- **Floating origin:** when Gary is more than 500 m from the world origin, shift the whole world back so coordinates stay small.

## 6. Procedural generation (pure module, seeded)

- Implement it as a seeded RNG plus a pure generator in `src/systems/` that does not import three.js. `?seed=123` in the URL reproduces a run.
- **Guarantees** (each covered by unit tests):
  - Every obstacle row leaves at least one way through (a free lane, a jump or a slide).
  - Consecutive required actions are at least speed × 0.7 s apart.
  - No obstacles within 40 m before or 20 m after a junction centre.
  - Coins and power-ups never overlap obstacles and are always reachable.
- Difficulty ramps with distance: denser obstacles, more multi-lane blocks, combos (jump then change lane), and more frequent junctions.

## 7. Coins and power-ups

**Coins:** placed as lane lines, arcs over jumpable obstacles, and zig-zags across lanes. They spin and bob, are drawn with a single `InstancedMesh`, and are pooled.

**Power-ups:** one spawns every 250–400 m in a reachable lane. Picking one up while it is active refreshes its timer.

| Power-up      | Pickup                 | Effect                                                                                                         |
| ------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| Coin magnet   | Sunglasses             | 10 s, pulls coins from within 6 m                                                                              |
| Shield        | Life ring              | Absorbs one head-on hit or stumble, then gives 1 s of invulnerability. Does not save a missed turn.            |
| 2× multiplier | Cocktail with umbrella | 10 s, doubles score gained                                                                                     |
| Coconut dash  | Coconut                | 3 s at 1.8× speed, invincible, magnet on, takes turns automatically (picks a branch at random), then 1 s grace |

The HUD shows each active power-up with a radial timer.

## 8. Scoring

- Every frame, score increases by metres run this frame × multiplier.
- Each coin adds 1.2 × multiplier.
- The displayed score is `Math.floor(score)`.
- The game-over screen breaks the score into metres, coins and multiplier bonus. The best score is saved in `localStorage` (key `ooo.highScore`), and a new record is highlighted.
- The HUD shows metres, coins and score.

## 9. Presentation (all procedural, no asset files)

- **Style:** bright low-poly with flat shading and a saturated Caribbean palette.
- **Gary:** a hierarchy of primitives: white shirt, loose tie that flaps, rolled-up trousers, a big grin. Run, jump-tuck, slide, stumble-wobble and turn-lean animations are all procedural; Gary throws his arms up for joy now and then.
- **Wife:** sundress and sun hat, holding a phone that is ringing. She has her own procedural run cycle.
- **World:** palms, beach umbrellas, tiki huts, flamingos and rocks, drawn as instanced decorations that are recycled with the track segments.
- **Water:** a custom GLSL shader on a plane that follows the player: vertex waves, depth-like colour gradient, sun glints.
- **Sky:** a gradient sky dome shader with a sun disc. Fog colour matches the sky.
- **Day cycle:** morning → golden hour → sunset → dusk over about 4 minutes, then fades back to morning. It drives sun direction, light colours, sky, fog and water tint.
- **Lighting:** one directional light casts shadows, and its shadow camera follows the player.
- **Juice:** camera shake on stumble and landing, field-of-view kick during dash, coin pickup pop, dust/sand puffs, a splash when Gary falls in the sea.
- **Audio:** sound effects generated with the native Web Audio API (no files): coin, jump, slide, power-up, stumble, splash, caught. Add a light steel-drum style loop made from oscillators. Audio starts on the first user gesture; M mutes it.

## 10. UI (HTML/CSS overlay)

- **Title screen:** title, a one-line story, controls, best score, "Press any key".
- **HUD:** see §7–§8, plus the wife-distance indicator.
- **Pause screen:** shown on Esc/P, and automatically when the tab loses focus.
- **Game-over screen:** cause of failure, score breakdown, best score, and restart (Space/Enter or a button).

## 11. Debug (dev only, `import.meta.env.DEV`)

- `lil-gui`: tuning values from §3, god mode, spawn any power-up, force the next junction type, show hitboxes, current seed.
- `stats.js`.

## 12. Performance budget (desktop, 60 FPS)

- ≤ 150 draw calls and ≤ 250k triangles during play.
- No per-frame allocations; pool all segments, obstacles, coins and decorations.
- `renderer.info.memory` must stay flat across 3 consecutive restarts.

## 13. Definition of done

- [ ] All of §2–§11 implemented and playable from title screen to restart.
- [ ] Unit tests pass for: seeded RNG, generator guarantees (§6), scoring, input mapping (lane vs turn inside the window), stumble window, power-up timers, game state machine.
- [ ] lint, typecheck and tests pass; no console errors.
- [ ] Browser check: screenshots of the title screen, gameplay (with a junction ahead) and game-over screen. Verify jump, slide, lane change, a turn, a coin pickup and a failure by sending key input.
- [ ] Report includes `renderer.info` numbers measured during gameplay and after restarts.
- [ ] Report includes a checklist of every numbered section (§2–§12) marked **done / partial / skipped**, with a reason for anything not done.
