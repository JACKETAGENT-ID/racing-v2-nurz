// Neon Harbor Nights — arcade driving physics in track coordinates.
// The car lives at (u along the circuit, d lateral offset, heading drift
// angle vs the centerline tangent). Speed in m/s; the HUD shows km/h.
import {
  HALF_WIDTH, LAP_COUNT, TRACK_LENGTH, BOOST_PADS,
  headingAt, trackToWorld,
} from './track.js';
import * as THREE from 'three';

export const MAX_SPEED = 62;          // ~223 km/h
export const BOOST_SPEED = 78;        // ~281 km/h on a pad
export const ACCEL = 26;
export const BRAKE = 48;
export const OFFTRACK_DRAG = 34;
export const DRIFT_THRESHOLD = 0.55;  // steer * speed fraction that starts a drift

export class PlayerPhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.u = 0.985;          // start just behind the gantry
    this.d = 0;
    this.driftAngle = 0;     // heading offset from the tangent, radians
    this.speed = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.raceTime = 0;
    this.lastLapMs = null;
    this.bestLapMs = null;
    this.topSpeed = 0;
    this.boost = 0;          // seconds of boost remaining
    this.boostCharge = 1;    // 0..1, refills slowly, spent by SPACE
    this.drifting = false;
    this.offTrack = false;
    this.finished = false;
    this.finishTimeMs = null;
    this.lastPadU = -1;
    this.raceStarted = false;
  }

  /** Advance one step. Returns events: { lapDone, finished, padHit }. */
  update(dt, input) {
    const events = { lapDone: false, finished: false, padHit: false };
    if (!this.raceStarted || this.finished) return events;
    this.raceTime += dt;

    // Longitudinal: throttle, brake/reverse, drag, boost.
    const top = this.boost > 0 ? BOOST_SPEED : MAX_SPEED;
    if (input.up) this.speed += ACCEL * dt;
    if (input.down) this.speed -= (this.speed > 0.5 ? BRAKE : 14) * dt;
    if (!input.up && !input.down) this.speed -= 6 * dt;
    if (this.boost > 0) this.boost = Math.max(0, this.boost - dt);
    if (input.boost && this.boostCharge > 0.98 && this.boost <= 0) {
      this.boost = 1.6;
      this.boostCharge = 0;
      events.padHit = true;
    }
    this.boostCharge = Math.min(1, this.boostCharge + dt * 0.12);

    // Off-track: wet grass/concrete apron drags hard and rattles the car.
    this.offTrack = Math.abs(this.d) > HALF_WIDTH - 0.4;
    if (this.offTrack) this.speed -= OFFTRACK_DRAG * dt;

    // Steering: sharper at low speed, drift angle grows with hard steering.
    const steerAuthority = 1.9 * (1 - Math.min(0.62, Math.abs(this.speed) / MAX_SPEED * 0.62));
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const speedSign = this.speed >= 0 ? 1 : -1;
    const speedFrac = Math.min(1, Math.abs(this.speed) / 34);
    this.drifting = Math.abs(steer) > 0 && speedFrac > DRIFT_THRESHOLD && Math.abs(this.speed) > 14;
    if (this.drifting) {
      this.driftAngle += steer * steerAuthority * 0.9 * dt * speedSign;
      this.driftAngle = THREE.MathUtils.clamp(this.driftAngle, -0.38, 0.38);
      this.speed -= 3.5 * dt; // drift scrubs a little speed
    } else {
      this.driftAngle *= Math.max(0, 1 - 5 * dt);
    }
    // Heading follows the tangent plus drift; lateral velocity follows it.
    const heading = headingAt(this.u) + this.driftAngle + steer * 0.08 * speedFrac;
    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);
    const tangentX = Math.sin(headingAt(this.u));
    const tangentZ = Math.cos(headingAt(this.u));
    // Lateral motion: component of velocity perpendicular to the tangent.
    const lateralSpeed = (forwardX * -tangentZ + forwardZ * tangentX) * this.speed;
    this.d += lateralSpeed * dt * -1;
    // Keep the car from leaving the world: soft wall far outside the road.
    this.d = THREE.MathUtils.clamp(this.d, -(HALF_WIDTH + 14), HALF_WIDTH + 14);

    this.speed = THREE.MathUtils.clamp(this.speed, -9, top);
    // Off-track the car cannot hold top speed even at full throttle.
    if (this.offTrack) this.speed = Math.min(this.speed, 30);
    if (Math.abs(this.speed) < 0.05 && !input.up) this.speed = 0;
    this.topSpeed = Math.max(this.topSpeed, this.speed * 3.6);

    // Advance along the circuit (arc length).
    const prevU = this.u;
    this.u = (this.u + (this.speed * dt) / TRACK_LENGTH) % 1;
    if (this.u < 0) this.u += 1;

    // Boost pads: crossing a pad's u gives a surge.
    for (const padU of BOOST_PADS) {
      const crossed = prevU < padU && this.u >= padU;
      if (crossed && this.speed > 4) {
        this.boost = Math.max(this.boost, 1.4);
        this.boostCharge = 1;
        events.padHit = true;
      }
    }

    // Lap line: wrapping past u = 0 completes a lap. The opening wrap just
    // after the start line (u starts at 0.985) is not a lap: ignore wraps
    // in the first 8 seconds of a lap.
    if (prevU > 0.9 && this.u < 0.1 && this.speed > 0 && this.raceTime - this.lapStart > 8) {
      const lapMs = Math.round((this.raceTime - this.lapStart) * 1000);
      this.lastLapMs = lapMs;
      if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
      this.lapStart = this.raceTime;
      if (this.lap >= LAP_COUNT) {
        this.finished = true;
        this.finishTimeMs = Math.round(this.raceTime * 1000);
        events.finished = true;
      } else {
        this.lap += 1;
        events.lapDone = true;
      }
    }
    return events;
  }

  /** World transform for the car mesh. */
  applyTo(object) {
    const pos = trackToWorld(this.u, this.d, 0);
    object.position.copy(pos);
    object.rotation.y = headingAt(this.u) + this.driftAngle;
    // Slight body roll in corners, pitch under braking.
    object.rotation.z = -this.driftAngle * 0.22;
    object.rotation.x = 0;
  }
}
