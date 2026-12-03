// Neon Harbor Nights — race car factory: low-poly street racers built from
// boxes, cylinders and emissive neon trim. Each car gets its own silhouette
// (spoiler shape, cabin, neon accent) so rivals read apart at a glance.
import * as THREE from 'three';

/**
 * Build one race car.
 * @param {number} bodyColor - main paint color
 * @param {number} accentColor - neon trim / underglow color
 * @param {'gt'|'coupe'|'muscle'} style - silhouette variant
 * @returns {THREE.Group} car group, forward = +Z, origin at road level
 */
export function buildRaceCar(bodyColor, accentColor, style = 'gt') {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color: bodyColor, roughness: 0.28, metalness: 0.75,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0f16, roughness: 0.35, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x0a2536, roughness: 0.08, metalness: 0.9,
  });
  const neon = new THREE.MeshStandardMaterial({
    color: accentColor, emissive: accentColor, emissiveIntensity: 1.6, roughness: 0.4,
  });

  const bodyLen = style === 'muscle' ? 4.9 : 4.5;
  const bodyWid = 2.0;
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyWid, 0.55, bodyLen), paint);
  body.position.y = 0.55;
  body.castShadow = true;
  car.add(body);

  // Nose wedge + hood scoop.
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.34, 0.9), paint);
  nose.position.set(0, 0.48, bodyLen / 2 + 0.25);
  car.add(nose);
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.7), dark);
  scoop.position.set(0, 0.88, 1.1);
  car.add(scoop);

  // Cabin: shape differs per style.
  const cabinGeo = style === 'coupe'
    ? new THREE.BoxGeometry(1.5, 0.5, 1.7)
    : new THREE.BoxGeometry(1.6, 0.62, 2.0);
  const cabin = new THREE.Mesh(cabinGeo, glass);
  cabin.position.set(0, 1.08, style === 'muscle' ? -0.35 : -0.15);
  car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.6), paint);
  roof.position.set(0, 1.4, style === 'muscle' ? -0.35 : -0.15);
  car.add(roof);

  // Spoiler: GT wing, coupe ducktail, muscle tall wing.
  if (style === 'gt') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.5), dark);
    wing.position.set(0, 1.25, -bodyLen / 2 - 0.15);
    car.add(wing);
    for (const s of [-0.8, 0.8]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.3), dark);
      strut.position.set(s, 1.0, -bodyLen / 2 - 0.1);
      car.add(strut);
    }
  } else if (style === 'coupe') {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.45), paint);
    tail.position.set(0, 0.92, -bodyLen / 2 + 0.05);
    tail.rotation.x = -0.18;
    car.add(tail);
  } else {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.7), dark);
    wing.position.set(0, 1.45, -bodyLen / 2 - 0.2);
    car.add(wing);
    for (const s of [-0.85, 0.85]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.35), dark);
      strut.position.set(s, 1.12, -bodyLen / 2 - 0.15);
      car.add(strut);
    }
  }

  // Wheels with neon rim rings.
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.TorusGeometry(0.2, 0.045, 8, 18);
  rimGeo.rotateY(Math.PI / 2);
  const wheelSpots = [
    [-0.95, 1.45], [0.95, 1.45], [-0.95, -1.45], [0.95, -1.45],
  ];
  const wheels = [];
  for (const [wx, wz] of wheelSpots) {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, dark);
    wheel.add(tire);
    const rim = new THREE.Mesh(rimGeo, neon);
    rim.position.x = wx > 0 ? 0.17 : -0.17;
    wheel.add(rim);
    wheel.position.set(wx, 0.38, wz);
    car.add(wheel);
    wheels.push(wheel);
  }

  // Headlights (bright) and tail light bar (red glow).
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c9 });
  for (const s of [-0.6, 0.6]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
    head.position.set(s, 0.62, bodyLen / 2 + 0.7);
    car.add(head);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2233 }));
  tail.position.set(0, 0.72, -bodyLen / 2 - 0.02);
  car.add(tail);

  // Neon underglow strip and side skirts.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, bodyLen + 0.4),
    new THREE.MeshBasicMaterial({
      color: accentColor, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  car.add(glow);
  for (const s of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, bodyLen * 0.8), neon);
    skirt.position.set(s * 1.02, 0.32, 0);
    car.add(skirt);
  }

  // Headlight beams: two spotlights aimed forward (only the player car
  // enables them; rivals keep cheap emissive cones instead).
  const beams = [];
  for (const s of [-0.6, 0.6]) {
    const spot = new THREE.SpotLight(0xfff2b0, 0, 55, 0.5, 0.5, 1.6);
    spot.position.set(s, 0.7, bodyLen / 2);
    const target = new THREE.Object3D();
    target.position.set(s * 1.4, 0, 26);
    car.add(target);
    spot.target = target;
    car.add(spot);
    beams.push(spot);
  }

  car.userData = { wheels, beams, neonMat: neon, bodyLen };
  return car;
}

/** Spin the wheels to match forward speed (m/s). */
export function spinWheels(car, speed, dt) {
  const rate = speed / 0.38;
  for (const wheel of car.userData.wheels) {
    wheel.rotation.x += rate * dt;
  }
}
