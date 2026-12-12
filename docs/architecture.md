# Architecture — Out of Office

Decisions recorded on first need, as required by the project instructions. Change this file (with
the reason) before deviating from it.

## 1. Entity model: plain classes + pure systems (no ECS)

- **Decision:** class-based entities (`src/entities/`) that own pooled `InstancedMesh`es, plus pure,
  three.js-free logic modules in `src/systems/`. `bitecs` is not used.
- **Why:** the game has a handful of entity kinds whose per-frame work is "move a few hundred
  instances along a straight track". Pools of plain objects with swap-remove compaction keep this
  allocation-free and cheap without an ECS layer. Pure systems (generator, collision, runner
  kinematics, scoring, power-ups, stumble rule, state machine, input mapping) are unit-tested in
  Node without a renderer.

## 2. Physics: none — kinematic AABB collision

- **Decision:** no physics engine (neither Rapier nor cannon-es). Collision is kinematic AABB in
  track space (`src/systems/collision.js`), as the design asks (§3).
- **Why:** every motion is scripted (lanes, jump arc, slide). Hits are classified as head-on or
  glancing from the previous and swept player boxes; a swept box along the track prevents tunnelling
  at dash speed. The empty `src/physics/` folder from the template is therefore not used.

## 3. Simulation loop

- `renderer.setAnimationLoop`, frame delta clamped to 0.1 s (`src/core/loop.js`).
- Gameplay runs on a fixed 1/60 s step with an accumulator; rendering interpolates Gary's visual
  position between the last two steps.
- Input is drained once per frame before the fixed steps.

## 4. Coordinates

- **Track space** for gameplay: `d` = metres along the path, `lateral` = offset from the centre
  lane (lane 1), `y` = height above the deck. The generator, collision and pickups work only in
  track space.
- **Legs:** the path is a chain of straight legs. Each leg has a world origin, a cardinal direction
  and `startD`. A turn happens at the junction centre and keeps `d` continuous, so generated content
  is valid for either branch of a T-split; both branches are built until Gary commits, then the
  other one is released.
- **World space** = leg origin + forward·(d − startD) + right·lateral. 1 unit = 1 m, Y-up.
- **Floating origin:** when Gary is more than 500 m from the origin, everything is shifted by a
  multiple of 200 m. The water shader's waves are periodic over 200 m, so the shift is seamless.

## 5. Speed

- Base speed is computed from distance with v² = v0² + 2·a·d (a = 16 m/s ÷ 150 s), which equals
  the §3 linear time ramp for an uninterrupted run and lets the pure generator know the exact speed
  at any `d` (needed for the "speed × 0.7 s" spacing guarantee). Stumbles only slow Gary down;
  dashes are invincible, so the generator's spacing stays conservative.

## 6. Rendering

- `WebGLRenderer` (WebGL2), `outputColorSpace = SRGBColorSpace`, `NeutralToneMapping`, pixel ratio
  capped at 2, `PCFShadowMap` (`PCFSoftShadowMap` was removed in r187).
- All geometry is procedural and low-poly. Static parts of a model are merged into one geometry
  with a vertex `color` attribute and drawn with shared flat-shaded materials.
- Instanced and non-instanced meshes never share a material: the characters use their own material
  and their own `customDepthMaterial`. Sharing made three re-resolve shader programs (and allocate)
  every time the render list alternated between the two kinds.
- Repeated things (boardwalk segments, junction decks, torches, signs, obstacles per type, coins,
  pickups per type, decorations per type, particles) are `InstancedMesh` pools; a pool hides its
  mesh when empty so it costs no draw call. Pools upload their whole (small) instance buffer when
  dirty instead of using `updateRanges`, which three clears after each upload and which would
  therefore reallocate every frame.
- One directional light casts shadows; its shadow camera follows Gary. Characters, obstacles and
  tall decorations cast; the boardwalk and sand receive.
- Sky dome and water are custom `ShaderMaterial`s (`src/shaders/*.glsl`, imported with `?raw`)
  that include three's fog/tone-mapping/colour-space chunks so they match the rest of the frame.

## 7. State

- `zustand/vanilla` store (`src/state/appStore.js`) for low-frequency app state: phase (driven by the
  pure state machine in `src/systems/gameState.js`), best score, mute, last run result. UI screens
  subscribe to it.
- Per-frame run data (distance, score, timers) lives in plain mutable objects owned by the run so the
  store is never updated every frame.

## 8. Audio

- Native Web Audio API (`src/core/audio.js`); `howler` is not used because there are no audio files.
  All effects are synthesised from oscillators and a noise buffer. The steel-drum loop is also
  built from oscillators, but rendered once into a buffer with an `OfflineAudioContext` and played
  as a looping source, so music creates no audio nodes at runtime. The `AudioContext` is created on
  the first user gesture.

## 9. Debug

- `lil-gui` and `stats.js` are loaded with a dynamic `import()` guarded by `import.meta.env.DEV`, so
  they are not part of production builds. In dev, `window.__ooo` exposes the game for inspection and
  the GUI adds a time-scale control (0 freezes the simulation).

## Module map

| Folder          | Contents                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------- |
| `src/core/`     | renderer, loop, input, audio, tuning, geometry helpers, instance pools                        |
| `src/systems/`  | pure logic: rng, speed, generator, collision, player, scoring, power-ups, stumble, game state |
| `src/entities/` | Gary, wife, boardwalk, obstacles, coins, pickups, decorations, particles                      |
| `src/scenes/`   | environment (sky, water, lights, day cycle), track/leg spawner, camera rig, the run scene     |
| `src/shaders/`  | GLSL for sky and water                                                                        |
| `src/state/`    | zustand store                                                                                 |
| `src/ui/`       | HTML/CSS overlay: title, HUD, pause, game over                                                |
| `src/debug/`    | lil-gui, stats.js, hitbox overlay (dev only)                                                  |
