[![best racing game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/JACKETAGENT-ID/racing-v2-nurz/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/JACKETAGENT-ID/racing-v2-nurz/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Neon Harbor Nights

A 3D night street-circuit racer built for make.fun's "Make the best racing game" bounty. Race three rivals around the wet neon streets of Harbor Pier 7 — a lighthouse beam sweeps the circuit, rain slicks the asphalt, boost pads glow magenta, and the harbor's cranes and container stacks line every corner.

**The race:** 3 laps, 4 cars, chase camera. Brake early for the lighthouse hairpin, drift the rain-slick S-curves past the container yard, ride the boost pads on the pier straight, and beat VEX, LUMEN and ORCHID to the checkered gantry.

**Controls:** W / ↑ accelerate · S / ↓ brake · A D / ← → steer · SPACE boost · P pause · R restart · M mute. Mouse works on every menu button.

**What's inside:**

- `game/src/track.js` — harbor circuit centerline, road ribbon, neon edges, start gantry, boost pads, containers, cranes, lighthouse, neon signs
- `game/src/car.js` — low-poly race car factory; three distinct silhouettes (GT wing, coupe ducktail, muscle wing)
- `game/src/physics.js` — arcade driving: throttle, braking, drift, off-track drag, boost, lap timing
- `game/src/rivals.js` — three AI rivals with their own pace, driving line and gentle rubber-banding
- `game/src/render3d.js` — Three.js night scene, chase camera, rain, drift smoke, lighthouse beam
- `game/src/input.js` — keyboard + mouse input
- `game/src/audio.js` — synthesized WebAudio: engine, skid, boost sweep, rain, countdown, finish chime
- `game/src/ui.js` — HUD: lap, position, speed, gear, timers, boost bar, minimap, results
- `game/src/main.js` — bootstrap, race state machine (menu → countdown → racing → finish), screenshot modes
- `game/vendor/three.module.min.js` — vendored Three.js r160

**Play it:** serve `game/` with any static server and open `index.html` — it runs fully offline, no network requests. Built with Three.js, standard library only in `main.ts`.
