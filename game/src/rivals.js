// Neon Harbor Nights — the three AI rivals. Each has its own paint, style,
// target pace and driving line; they rubber-band gently so the field stays
// close for a whole race instead of spreading out and dying.
import { HALF_WIDTH, TRACK_LENGTH, headingAt, trackToWorld } from './track.js';
import { buildRaceCar } from './car.js';
import * as THREE from 'three';

export const RIVAL_DEFS = [
  { name: 'VEX', color: 0xff5a1f, accent: 0xff7a00, style: 'muscle', pace: 0.965, line: -3.4, phase: 0.0 },
  { name: 'LUMEN', color: 0x2fd6ff, accent: 0x00e5ff, style: 'coupe', pace: 0.945, line: 3.1, phase: 2.1 },
  { name: 'ORCHID', color: 0xb46bff, accent: 0xff2d95, style: 'gt', pace: 0.925, line: 1.2, phase: 4.2 },
];

const BASE_SPEED = 44; // m/s cruise on the straights, corners slow them

export class Rival {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.mesh = buildRaceCar(def.color, def.accent, def.style);
    // Rivals start ahead of the player on the grid, staggered by lane.
    this.u = 0.995 + index * 0.004;
    this.d = def.line;
    this.speed = 0;
    this.lap = 1;
    this.finished = false;
    this.finishMs = null;
    this.progress = 0; // laps completed + u, for position math
  }

  reset() {
    this.u = 0.995 + this.index * 0.004;
    this.d = this.def.line;
    this.speed = 0;
    this.lap = 1;
    this.finished = false;
    this.finishMs = null;
    this.progress = 0;
  }

  /** Advance one step; playerProgress keeps the field close. */
  update(dt, raceTime, playerProgress) {
    if (this.finished) return;
    // Corner factor: the circuit's curvature slows everyone on the bends.
    const corner = 0.72 + 0.28 * Math.abs(Math.sin(this.u * Math.PI * 6));
    let target = BASE_SPEED * this.def.pace * corner;
    // Gentle rubber-band: fall behind and the rival finds a little pace,
    // pull ahead and it eases off — the pack stays within a few seconds.
    const gap = playerProgress - this.progress;
    target += THREE.MathUtils.clamp(gap * 14, -3.5, 4.5);
    this.speed += THREE.MathUtils.clamp(target - this.speed, -30 * dt, 18 * dt);
    this.speed = Math.max(0, this.speed);

    const prevU = this.u;
    this.u = (this.u + (this.speed * dt) / TRACK_LENGTH) % 1;
    if (prevU > 0.9 && this.u < 0.1 && raceTime > 8) {
      this.lap += 1;
      if (this.lap > 3) {
        this.finished = true;
        this.finishMs = Math.round(raceTime * 1000);
      }
    }
    this.progress = (this.lap - 1) + this.u;
    // Weaving driving line: a slow sine around the rival's preferred lane.
    this.d = this.def.line + Math.sin(raceTime * 0.45 + this.def.phase) * 1.8;
    this.d = THREE.MathUtils.clamp(this.d, -(HALF_WIDTH - 1.6), HALF_WIDTH - 1.6);

    const pos = trackToWorld(this.u, this.d, 0);
    this.mesh.position.copy(pos);
    this.mesh.rotation.y = headingAt(this.u)
      + Math.cos(raceTime * 0.45 + this.def.phase) * 0.05;
  }
}

/** Build the three rivals and add them to the scene. */
export function buildRivals(scene) {
  const rivals = RIVAL_DEFS.map((def, i) => new Rival(def, i));
  for (const rival of rivals) scene.add(rival.mesh);
  return rivals;
}
