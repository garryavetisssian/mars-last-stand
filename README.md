# MARS: LAST STAND

An elevated 2.5D survival shooter set in a destructible Martian military outpost. Fight escalating alien waves, choose upgrades, manage ammunition and suit energy, and survive the Hive Tyrant and Blackout Protocol.

**Play the public development build:** [MARS: LAST STAND](https://mars-last-stand.vercel.app/) — opens directly in a desktop browser; no repository login required.

**Status:** playable development project. Release readiness remains open, especially sustained performance and asset publication rights. This repository is a source handoff, not a commercially cleared asset distribution.

## Gameplay

- Camera-relative movement, sprinting, jumping and gas-assisted dodging.
- Eight weapon slots, independent ammunition reserves and a separate M-EX1 grenade supply.
- Five alien species with distinct close-range, phased, acid, artillery and ranged combat roles.
- Persistent environmental destruction, physical wreckage, alien remains and hazardous effects.
- Wave upgrades, health/armor/ammunition pickups and suit-energy management.
- Hive Tyrant encounters with artillery, cannons, close attacks and minion spawning.
- Blackout Protocol on designated wave checkpoints, including combined boss encounters.

Features describe the implementation; they are not a claim that every animation, encounter or long-session edge case has passed release acceptance.

## Real gameplay media

Actual game screenshots and recordings are preserved locally in `docs/project-handoff/`. They are intentionally excluded from this initial repository because they depict assets whose redistribution rights still need review.

Local review paths:

- `docs/project-handoff/media/03-gameplay.webp` — actual arena gameplay.
- `docs/project-handoff/media/05-hive-artillery.webp` — actual Hive Tyrant encounter.
- `docs/project-handoff/media/07-blackout-boss.webp` — actual Blackout boss encounter.
- `docs/project-handoff/media/08-collapse.webp` — actual structural destruction.
- `docs/project-handoff/portfolio-videos/` — requested video exports and capture notes; consult its README for actual completed files and limitations.

These are not remote download links. A GitHub screenshot gallery and public portfolio footage must wait for rights clearance. Portfolio URL: **to be supplied**.

## Arsenal

| Slot | Weapon |
| --- | --- |
| 1 | SP-18 |
| 2 | AR-01 — starting rifle |
| 3 | VPR-7 |
| 4 | BRK-12 |
| 5 | PX-9 — energy weapon |
| 6 | HX-40 |
| 7 | GL-6 — grenade launcher |
| 8 | OMEGA-6 — heavy explosive weapon |

M-EX1 throwable grenades remain separate from the eight slots. Availability follows the existing progression; developer mode can unlock weapons for testing.

## Hostiles and special encounters

Ravagers close distance; Phantoms phase and flank; Spitters launch acid; Bombardiers lob explosive projectiles; Reapers use ranged attacks. Hive Tyrants add large animated bosses with head-anchored health displays, multiple attack phases and biological minion chambers. Wave 20 is a boss checkpoint, Wave 10 demonstrates Blackout, and Wave 30 combines both.

Destruction updates gameplay cover and navigation rather than relying on visual rubble alone. Collision, debris persistence and long-session performance still require continued regression testing.

## Technology

TypeScript 5.9, Three.js 0.180, Rapier 0.12 and Vite 7.3. The game uses real GLB geometry, skinned actors, native animation clips, shared materials, a custom HUD and browser spatial audio. Exact dependency versions are pinned by the lockfile.

## Run locally

Use Node.js 22.12 or newer (Node 24 was used for the current checks).

```sh
npm ci
# Restore the separately held, authorized public/assets/ bundle first.
npm run dev
```

Open the address printed by Vite. `?dev=1` enables the existing development controls in a development server; production builds hide those controls.

**Complete local-project ZIP (2026-10-29):** the owner’s complete-project archive includes the original `public/assets/` tree, GLBs, animations, textures, audio, Blender sources and production tools. No separate asset restoration is needed when using that archive. The following restriction applies to the source-only Git snapshot, not to the complete local archive.

**Required asset restoration:** this source repository deliberately omits the model, image, texture, music and sound binaries pending rights clearance. A clone alone is not the complete visual/audio game. Restore the original `public/assets/` tree from an authorized local backup without changing filenames. See [asset requirements](docs/repository/ASSET_REQUIREMENTS.md). Missing-asset fallback behavior is not a substitute for the approved game.

```sh
npm test
npx tsc --noEmit
npm run build
npm run preview
```

The automated suite includes asset-dependent checks. Those checks need the restored asset bundle. A successful source build alone does not verify that missing runtime assets have been restored.

## Controls

| Action | Input |
| --- | --- |
| Move | W / A / S / D, relative to the view |
| Aim / fire | Mouse / hold left mouse button |
| Sprint | Shift |
| Jump | Space |
| Dodge | Control (on Mac: Control, not Command) |
| Reload | R |
| Throw M-EX1 | G |
| Select / cycle weapon | 1–8 / Q and E |
| Pause | Escape |

The pause menu includes audio settings. Start the mission with a click to satisfy browser audio interaction requirements.

## Asset production and authorship

The project was directed by its owner with Codex/AI assistance for programming, debugging, documentation, Blender automation and production iteration. Blender Python batches produced modular environmental props and exports; supplied character models were integrated with animation and combat systems. Image and audio generation were also used. This disclosure does not assign ownership or infer commercial rights for supplied or generated assets.

## Performance and validation

The last documented HIGH-preset 1280×720 checkpoint samples ranged approximately 11–31 FPS. Later intervals of a sustained combat run fell to approximately 8–12 FPS, with significant frame spikes and aiming latency. These results failed performance acceptance. Different viewports and capture conditions must not be treated as a matched optimization benchmark.

Video recording may use LOW graphics at 720p. Its measured game FPS and encoded frame cadence are separate quantities; consult the local capture README. No 60 FPS or fully optimized release claim is made.

Tests, type checking and production build are useful gates, not evidence that every visual, physics or high-wave issue is resolved. Current repository preparation does not redesign gameplay or regenerate assets.

## Licensing and publication

No open-source license has been authorized. Supplied GLBs, concept art, music, generated audio and derivative media have unresolved redistribution/commercial-use questions. The documented ElevenLabs Free-tier source is not established as commercially cleared. These files are excluded even from a prospective private remote.

See [publication checklist](docs/repository/PUBLICATION.md). Private repository access would be limited to invited users; ordinary portfolio visitors could not browse it. Public visibility requires explicit owner approval after rights, privacy and binary-size review.

### Performance pass — 2026-10-28

An isolated120-second HIGH720pDPR1 prepared Wave70 workload measured53.1FPS before and56.4FPS after unchanged-pose bone-upload deduplication and spatial remains batching. P95 frame time33.3→16.8ms; mean GPU time16.8→11.8ms. This is partial progress: random encounters differ, a repeat of the original short test also approached60FPS, and the final worst frame remained333.3ms. No stutter-free or sustained60FPS claim. Models, textures, native animation synchronization and physics are preserved.158automated tests/type/build and27focused browser checks pass.
