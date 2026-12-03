// Neon Harbor Nights — bootstrap and race loop: menu, countdown, racing,
// pause, finish and results. Also drives the ?shot= modes the maker uses
// to capture the entry's screenshots from the game's own code.
import * as THREE from 'three';
import { createWorld } from './render3d.js';
import { buildRaceCar, spinWheels } from './car.js';
import { buildRivals } from './rivals.js';
import { PlayerPhysics } from './physics.js';
import { Input } from './input.js';
import { RaceAudio } from './audio.js';
import { Hud } from './ui.js';
import { LAP_COUNT, headingAt, trackToWorld } from './track.js';

const canvas = document.getElementById('scene');
const world = createWorld(canvas);
const hud = new Hud();
const input = new Input();
const audio = new RaceAudio();
const physics = new PlayerPhysics();
const rivals = buildRivals(world.scene);

// The player's car: cyan paint, magenta neon — the harbor's own colors.
const playerCar = buildRaceCar(0x19b8d6, 0xff2d95, 'gt');
playerCar.userData.beams.forEach((beam) => { beam.intensity = 260; });
world.scene.add(playerCar);

let phase = 'menu'; // menu | countdown | racing | paused | finished
let countdownT = 0;
let countdownStep = -1;
let pausedFrom = 'racing';
let elapsed = 0;
const smoothLook = { look: new THREE.Vector3(0, 2, -100) };
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

/** Place every car on the grid and reset the race state. */
function resetRace() {
  physics.reset();
  for (const rival of rivals) rival.reset();
  physics.applyTo(playerCar);
  hud.hideResults();
  hud.hideCenter();
  hud.update({ physics, position: 4, rivals });
}

function playerProgress() {
  return (physics.lap - 1) + physics.u;
}

function racePosition() {
  const mine = playerProgress();
  let ahead = 0;
  for (const rival of rivals) {
    const theirs = (rival.lap - 1) + rival.u;
    if (rival.finished || theirs > mine) ahead++;
  }
  return ahead + 1;
}

function startCountdown() {
  audio.ensure();
  resetRace();
  phase = 'countdown';
  countdownT = 0;
  countdownStep = -1;
  hud.showMenu(false);
}

function startRacing() {
  phase = 'racing';
  physics.raceStarted = true;
  hud.showCenter('GO!', 'NEON HARBOR GP — LAP 1/3');
  audio.beep(990, 0.35, 0.2);
  window.setTimeout(() => hud.hideCenter(), 1100);
}

function finishRace() {
  phase = 'finished';
  const pos = racePosition();
  audio.finishChime();
  hud.showResults(physics, pos);
}

input.onStart = () => {
  if (phase === 'menu' || phase === 'finished') startCountdown();
};
input.onPause = () => {
  if (phase === 'racing') { pausedFrom = 'racing'; phase = 'paused'; hud.showPause(true); }
  else if (phase === 'paused') { phase = pausedFrom; hud.showPause(false); }
};
input.onRestart = () => {
  if (phase !== 'menu') startCountdown();
};
input.onMute = () => {
  audio.setMuted(!audio.muted);
};
document.getElementById('startBtn').addEventListener('click', () => {
  audio.ensure();
  startCountdown();
});
document.getElementById('againBtn').addEventListener('click', () => {
  audio.ensure();
  startCountdown();
});
window.addEventListener('resize', () => world.resize());

// ---- screenshot modes: fixed race states, rendered by the real game ----
// cover: mid-race on the pier straight — rivals ahead, HUD live, gantry near.
// drift: hard cornering with smoke in the rain. beam: lighthouse stretch.
// finish: the results panel over the finished race.
function applyShotMode() {
  if (!shotMode) return;
  let aimBeamAtPlayer = false;
  hud.showMenu(false);
  audio.ensure();
  if (shotMode === 'cover') {
    physics.reset();
    physics.raceStarted = true;
    physics.u = 0.9;
    physics.d = -1.5;
    physics.speed = 46;
    physics.lap = 2;
    physics.raceTime = 78.4;
    physics.bestLapMs = 42130;
    physics.lastLapMs = 43520;
    physics.boostCharge = 0.65;
    rivals[0].u = 0.925; rivals[0].d = 2.5; rivals[0].lap = 2;
    rivals[1].u = 0.912; rivals[1].d = -3.5; rivals[1].lap = 2;
    rivals[2].u = 0.885; rivals[2].d = 0.5; rivals[2].lap = 2;
    phase = 'racing';
  } else if (shotMode === 'drift') {
    physics.reset();
    physics.raceStarted = true;
    physics.u = 0.62;
    physics.d = 3.8;
    physics.speed = 34;
    physics.driftAngle = 0.5;
    physics.drifting = true;
    physics.lap = 2;
    physics.raceTime = 61.2;
    physics.bestLapMs = 42130;
    rivals[0].u = 0.645; rivals[0].d = -2.0; rivals[0].lap = 2;
    rivals[1].u = 0.60; rivals[1].d = 3.0; rivals[1].lap = 2;
    phase = 'racing';
    // Pre-place drift smoke behind the sliding car so the shot reads at once.
    for (let i = 0; i < 10; i++) {
      const smokePos = trackToWorld(0.62 - i * 0.0012, 3.8 + (i % 2 ? 1.2 : -1.2), 0);
      world.puffSmoke(smokePos);
    }
  } else if (shotMode === 'beam') {
    physics.reset();
    physics.raceStarted = true;
    physics.u = 0.06;
    physics.d = 1.0;
    physics.speed = 52;
    physics.lap = 1;
    physics.raceTime = 24.6;
    physics.boost = 1.1;
    physics.boostCharge = 1;
    rivals[0].u = 0.085; rivals[0].d = -2.5; rivals[0].lap = 1;
    rivals[1].u = 0.072; rivals[1].d = 2.8; rivals[1].lap = 1;
    phase = 'racing';
    aimBeamAtPlayer = true;
  } else if (shotMode === 'finish') {
    physics.reset();
    physics.raceStarted = true;
    physics.u = 0.998;
    physics.d = 0;
    physics.speed = 0;
    physics.lap = LAP_COUNT;
    physics.raceTime = 132.87;
    physics.finishTimeMs = 132870;
    physics.bestLapMs = 41890;
    physics.lastLapMs = 42310;
    physics.topSpeed = 218;
    physics.finished = true;
    phase = 'finished';
    hud.showResults(physics, 1);
  }
  physics.applyTo(playerCar);
  for (const rival of rivals) {
    const pos = trackToWorld(rival.u, rival.d, 0);
    rival.mesh.position.copy(pos);
    rival.mesh.rotation.y = headingAt(rival.u);
  }
  // Aim the lighthouse beam at the player so it sweeps across this frame.
  if (aimBeamAtPlayer) {
    const beamDir = playerCar.position.clone().sub(world.harbor.lighthousePos);
    world.setBeamAngle(Math.atan2(beamDir.x, beamDir.z));
  }
  hud.update({ physics, position: racePosition(), rivals });
  // Snap the chase camera onto the car at once: in shot mode there is no
  // time for the usual smooth follow to converge before the picture.
  for (let i = 0; i < 4; i++) {
    world.updateCamera(playerCar.position, playerCar.rotation.y, physics.speed, 1, smoothLook);
  }
  window.__shotReady = false;
  // Let a few frames render (rain, beam, smoke) before the shot is taken.
  let frames = 0;
  const settle = () => {
    frames++;
    if (frames >= 6) {
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(settle);
  };
  requestAnimationFrame(settle);
}

// ---- main loop ----
let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  elapsed += dt;

  if (phase === 'menu') {
    world.menuCamera(elapsed);
    world.updateBeam(elapsed);
    world.updateRain(dt, world.camera.position);
  } else if (phase === 'countdown') {
    countdownT += dt;
    const step = Math.floor(countdownT);
    if (step !== countdownStep) {
      countdownStep = step;
      if (step < 3) {
        hud.showCenter(String(3 - step));
        audio.beep(660, 0.14, 0.16);
      } else {
        startRacing();
      }
    }
    physics.applyTo(playerCar);
    world.updateCamera(playerCar.position, playerCar.rotation.y, 0, dt, smoothLook);
    world.updateBeam(elapsed);
    world.updateRain(dt, playerCar.position);
  } else if (phase === 'racing') {
    const events = physics.update(dt, input);
    for (const rival of rivals) rival.update(dt, physics.raceTime, playerProgress());
    if (events.padHit) audio.boostSweep();
    if (events.lapDone) {
      hud.showCenter(physics.lap === LAP_COUNT ? 'FINAL LAP!' : `LAP ${physics.lap}/${LAP_COUNT}`);
      window.setTimeout(() => hud.hideCenter(), 1200);
      audio.beep(880, 0.2, 0.16);
    }
    if (events.finished) finishRace();
    physics.applyTo(playerCar);
    spinWheels(playerCar, physics.speed, dt);
    for (const rival of rivals) spinWheels(rival.mesh, rival.speed, dt);
    if (physics.drifting && Math.abs(physics.speed) > 12) {
      const rear = trackToWorld(physics.u, physics.d, 0);
      world.puffSmoke(rear);
    }
    world.updateCamera(playerCar.position, playerCar.rotation.y, physics.speed, dt, smoothLook);
    world.updateBeam(elapsed);
    world.updateRain(dt, playerCar.position);
    world.updateSmoke(dt);
    audio.update(physics.speed, physics.drifting, true);
    hud.update({ physics, position: racePosition(), rivals });
  } else if (phase === 'paused') {
    world.updateBeam(elapsed);
  } else if (phase === 'finished') {
    world.updateCamera(playerCar.position, playerCar.rotation.y, 0, dt, smoothLook);
    world.updateBeam(elapsed);
    world.updateRain(dt, playerCar.position);
    world.updateSmoke(dt);
    audio.update(0, false, false);
  }

  world.renderer.render(world.scene, world.camera);
}

resetRace();
applyShotMode();
if (!shotMode) hud.update({ physics, position: 4, rivals });
// Read-only handle for automated playtests (headless checks, not gameplay).
window.__raceState = {
  get phase() { return phase; },
  get position() { return racePosition(); },
  physics,
  rivals,
  playerCar,
};
requestAnimationFrame(frame);
