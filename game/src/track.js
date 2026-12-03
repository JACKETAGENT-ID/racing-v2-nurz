// Neon Harbor Nights — harbor circuit: centerline, road ribbon, curbs,
// neon edge strips, start gantry, boost pads and the harbor set dressing
// (container stacks, dock cranes, lighthouse, neon signs, dark water).
import * as THREE from 'three';

export const TRACK_WIDTH = 15;
export const HALF_WIDTH = TRACK_WIDTH / 2;
export const LAP_COUNT = 3;

// Harbor circuit control points (x, z): long pier straight, hairpin at the
// lighthouse point, S-curves past the container yard, back along the quay.
const CONTROL_POINTS = [
  [0, -128], [72, -118], [122, -78], [138, -18], [118, 42],
  [66, 96], [2, 116], [-66, 104], [-118, 62], [-136, -4],
  [-118, -72], [-58, -116],
];

export const trackCurve = new THREE.CatmullRomCurve3(
  CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true, 'catmullrom', 0.55,
);
export const TRACK_LENGTH = trackCurve.getLength();

const UP = new THREE.Vector3(0, 1, 0);

/** Arc-length point on the centerline for u in [0, 1). */
export function pointAt(u, out = new THREE.Vector3()) {
  const wrapped = ((u % 1) + 1) % 1;
  return trackCurve.getPointAt(wrapped, out);
}

/** Arc-length tangent on the centerline for u in [0, 1). */
export function tangentAt(u, out = new THREE.Vector3()) {
  const wrapped = ((u % 1) + 1) % 1;
  return trackCurve.getTangentAt(wrapped, out);
}

/** World position from track coordinate (u along, d lateral, y up). */
export function trackToWorld(u, d, y, out = new THREE.Vector3()) {
  const p = pointAt(u);
  const t = tangentAt(u);
  const side = new THREE.Vector3().crossVectors(UP, t).normalize();
  return out.copy(p).addScaledVector(side, d).setY(y);
}

/** Heading (radians, atan2 of the tangent) at u. */
export function headingAt(u) {
  const t = tangentAt(u);
  return Math.atan2(t.x, t.z);
}

/** Lateral side vector at u (unit, points to the right of travel). */
export function sideAt(u, out = new THREE.Vector3()) {
  const t = tangentAt(u);
  return out.crossVectors(UP, t).normalize();
}

/** Boost pad centerline positions (u) — glowing strips across the road. */
export const BOOST_PADS = [0.16, 0.47, 0.78];

function ribbonGeometry(width, y, uSteps, inset = 0) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const p = pointAt(u);
    const side = sideAt(u);
    const half = width / 2 - inset;
    positions.push(p.x - side.x * half, y, p.z - side.z * half);
    positions.push(p.x + side.x * half, y, p.z + side.z * half);
    uvs.push(0, u * 120, 1, u * 120);
  }
  for (let i = 0; i < uSteps; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Ribbon like ribbonGeometry but shifted laterally by `offset` metres. */
function offsetRibbonGeometry(width, y, offset, uSteps = 420) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const p = pointAt(u);
    const side = sideAt(u);
    const c = offset;
    positions.push(
      p.x + side.x * (c - width / 2), y, p.z + side.z * (c - width / 2),
      p.x + side.x * (c + width / 2), y, p.z + side.z * (c + width / 2),
    );
  }
  for (let i = 0; i < uSteps; i++) {
    const a = i * 2, b = a + 1, c2 = a + 2, d = a + 3;
    indices.push(a, b, c2, b, d, c2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Center line broken into dashes: short quads, gaps between them. */
function dashedCenterGeometry() {
  const positions = [];
  const indices = [];
  const uSteps = 420;
  let quad = 0;
  for (let i = 0; i < uSteps; i++) {
    if (i % 6 >= 3) continue; // gap half of each 6-step run
    const u0 = i / uSteps;
    const u1 = (i + 1) / uSteps;
    for (const [u, sideSign] of [[u0, -1], [u0, 1], [u1, -1], [u1, 1]]) {
      const p = pointAt(u);
      const side = sideAt(u);
      positions.push(p.x + side.x * sideSign * 0.28, 0.05, p.z + side.z * sideSign * 0.28);
    }
    const a = quad * 4;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    quad++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Canvas texture with glowing text, for neon signs and the gantry banner. */
export function neonSignTexture(text, fg, bg, width = 640, height = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, width - 12, height - 12);
  ctx.font = 'bold 54px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = fg;
  ctx.shadowBlur = 26;
  ctx.fillStyle = fg;
  ctx.fillText(text, width / 2, height / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build every static harbor mesh and add it to the scene. Returns handles. */
export function buildHarbor(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Wet asphalt: blue-grey, glossy, catches the neon point lights.
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x3d4a68, roughness: 0.32, metalness: 0.55,
  });
  const road = new THREE.Mesh(ribbonGeometry(TRACK_WIDTH, 0.02, 420), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // Center dashed line (pale cyan, broken into dashes) and neon edge
  // strips (pink left, cyan right) laid along the road.
  const edgeMatL = new THREE.MeshBasicMaterial({ color: 0xff2d95 });
  const edgeMatR = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const edgeGeoL = offsetRibbonGeometry(0.9, 0.05, -HALF_WIDTH + 0.55);
  const edgeGeoR = offsetRibbonGeometry(0.9, 0.05, HALF_WIDTH - 0.55);
  group.add(new THREE.Mesh(edgeGeoL, edgeMatL));
  group.add(new THREE.Mesh(edgeGeoR, edgeMatR));
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x9beaff });
  const dashGeo = dashedCenterGeometry();
  group.add(new THREE.Mesh(dashGeo, dashMat));

  // Start / finish gantry: two posts, a checkered beam and a neon banner.
  const gantry = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a3145, roughness: 0.5, metalness: 0.7 });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7.5, 0.9), postMat);
    post.position.set(s * (HALF_WIDTH + 0.6), 3.75, 0);
    gantry.add(post);
  }
  const checkerCanvas = document.createElement('canvas');
  checkerCanvas.width = 256; checkerCanvas.height = 32;
  const cctx = checkerCanvas.getContext('2d');
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
    cctx.fillStyle = (x + y) % 2 ? '#111111' : '#f5f5f5';
    cctx.fillRect(x * 16, y * 16, 16, 16);
  }
  const checkerTex = new THREE.CanvasTexture(checkerCanvas);
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  const gantryBeam = new THREE.Mesh(
    new THREE.BoxGeometry(TRACK_WIDTH + 2.4, 1.1, 0.7),
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6 }),
  );
  gantryBeam.position.y = 7.1;
  gantry.add(gantryBeam);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 2.2),
    new THREE.MeshBasicMaterial({ map: neonSignTexture('NEON HARBOR GP', '#00e5ff', '#06101f'), side: THREE.DoubleSide }),
  );
  banner.position.y = 5.2;
  banner.rotation.y = Math.PI; // face the oncoming cars, not the finish
  gantry.add(banner);
  const startP = pointAt(0);
  const startHeading = headingAt(0);
  gantry.position.copy(startP).setY(0);
  gantry.rotation.y = startHeading;
  group.add(gantry);

  // Boost pads: glowing magenta strips laid across the road.
  const padMat = new THREE.MeshBasicMaterial({ color: 0xff2d95 });
  const pads = [];
  for (const u of BOOST_PADS) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH - 1.5, 3.2), padMat);
    pad.rotation.x = -Math.PI / 2;
    const p = pointAt(u);
    pad.position.set(p.x, 0.07, p.z);
    pad.rotateOnWorldAxis(UP, headingAt(u));
    group.add(pad);
    pads.push(pad);
  }

  // Harbor ground: dark concrete apron under everything.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(560, 560),
    new THREE.MeshStandardMaterial({ color: 0x1a2338, roughness: 0.85, metalness: 0.2 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  group.add(ground);

  // Dark harbor water on the east side, with a few glowing buoys.
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 420),
    new THREE.MeshStandardMaterial({ color: 0x06182e, roughness: 0.15, metalness: 0.85 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(300, -0.35, 0);
  group.add(water);
  const buoyMat = new THREE.MeshBasicMaterial({ color: 0xffb300 });
  for (const [bx, bz] of [[196, -60], [210, 30], [200, 120], [224, -120]]) {
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), buoyMat);
    buoy.position.set(bx, 0.1, bz);
    group.add(buoy);
  }

  // Container stacks in the yard, kept clear of the road.
  const containerColors = [0xd94f30, 0x2f7fc1, 0x3aa655, 0xd9a62e, 0x8e44ad, 0x1f8a8a];
  const boxGeo = new THREE.BoxGeometry(12, 2.6, 2.6);
  let colorIdx = 0;
  const yardSpots = [
    [40, -40, 0.3], [52, -34, -0.2], [46, -38, 0.3], [58, -44, 0.9],
    [-40, 40, 0.6], [-52, 48, -0.4], [-46, 46, 0.6],
    [90, 70, 1.2], [96, 78, -0.5], [-90, -50, 0.2], [-96, -58, 0.8],
    [20, 70, -0.3], [30, 76, 0.4], [-20, -70, 0.7], [-30, -76, -0.2],
  ];
  for (const [cx, cz, rot] of yardSpots) {
    const mat = new THREE.MeshStandardMaterial({
      color: containerColors[colorIdx++ % containerColors.length], roughness: 0.7, metalness: 0.35,
    });
    const stack = Math.floor(Math.random() * 2) + 1;
    for (let level = 0; level < stack; level++) {
      const box = new THREE.Mesh(boxGeo, mat);
      box.position.set(cx, 1.3 + level * 2.65, cz);
      box.rotation.y = rot;
      box.castShadow = true;
      group.add(box);
    }
  }

  // Trackside floodlight poles: cool white pools of light on the asphalt
  // every quarter of the lap, so the road reads even between the neon signs.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3145, roughness: 0.5, metalness: 0.7 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xd6ecff });
  for (let i = 0; i < 8; i++) {
    const u = i / 8 + 0.06;
    const sideSign = i % 2 === 0 ? 1 : -1;
    const base = trackToWorld(u, sideSign * (HALF_WIDTH + 3.5), 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 10, 8), poleMat);
    pole.position.set(base.x, 5, base.z);
    group.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), lampMat);
    lamp.position.set(base.x, 10.2, base.z);
    group.add(lamp);
    if (i % 2 === 0) {
      const flood = new THREE.PointLight(0xcfe6ff, 70, 60, 1.7);
      flood.position.set(base.x, 10, base.z);
      group.add(flood);
    }
  }

  // Two dock cranes: lattice-ish towers with a long jib and a hook cable.
  function buildCrane(x, z, rotY, accent) {
    const crane = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x5a6a88, roughness: 0.55, metalness: 0.75 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4, 42, 4), steel);
    tower.position.y = 21;
    crane.add(tower);
    const jib = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 2.2), steel);
    jib.position.set(12, 40, 0);
    crane.add(jib);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 3), steel);
    counter.position.set(-7, 39, 0);
    crane.add(counter);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 18, 6),
      new THREE.MeshBasicMaterial({ color: 0x888888 }));
    cable.position.set(24, 30, 0);
    crane.add(cable);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4),
      new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4, metalness: 0.5, emissive: accent, emissiveIntensity: 0.35 }));
    hook.position.set(24, 20.5, 0);
    crane.add(hook);
    const lamp = new THREE.PointLight(accent, 60, 60, 1.8);
    lamp.position.set(0, 42, 0);
    crane.add(lamp);
    crane.position.set(x, 0, z);
    crane.rotation.y = rotY;
    group.add(crane);
  }
  buildCrane(185, -95, 0.5, 0xff2d95);
  buildCrane(-185, 85, -2.2, 0x00e5ff);

  // Neon signs on poles around the circuit.
  const signDefs = [
    ['PIER 07', '#ff2d95', 60, -150, 0.4],
    ['NIGHT GP', '#00e5ff', -60, 140, 2.6],
    ['TIDE & LIGHT', '#ffd166', 160, 60, 4.2],
    ['HARBOR', '#7CFC9A', -160, -40, 1.4],
  ];
  for (const [text, color, sx, sz, rot] of signDefs) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a3145, roughness: 0.5, metalness: 0.7 }));
    pole.position.set(sx, 4.5, sz);
    group.add(pole);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.75),
      new THREE.MeshBasicMaterial({ map: neonSignTexture(text, color, '#05070f'), side: THREE.DoubleSide }),
    );
    sign.position.set(sx, 9.4, sz);
    sign.rotation.y = rot;
    group.add(sign);
    const glow = new THREE.PointLight(new THREE.Color(color), 45, 42, 1.8);
    glow.position.set(sx, 9.4, sz);
    group.add(glow);
  }

  // Lighthouse on the point, with a rotating beam (mesh + spotlight).
  const lightHouse = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 26, 12), towerMat);
  tower.position.y = 13;
  lightHouse.add(tower);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd94f30, roughness: 0.6 });
  for (const by of [8, 18]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.85, 3, 12), bandMat);
    band.position.y = by;
    lightHouse.add(band);
  }
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.3, metalness: 0.8, emissive: 0xfff2b0, emissiveIntensity: 0.9 }));
  lampRoom.position.y = 27.5;
  lightHouse.add(lampRoom);
  const beamGeo = new THREE.ConeGeometry(7, 90, 16, 1, true);
  beamGeo.translate(0, -45, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff2b0, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 27.5;
  lightHouse.add(beam);
  const spot = new THREE.SpotLight(0xfff2b0, 900, 260, 0.22, 0.45, 1.4);
  spot.position.y = 27.5;
  lightHouse.add(spot);
  lightHouse.position.set(168, 0, -128);
  group.add(lightHouse);

  return { group, pads, beam, spot, lighthousePos: new THREE.Vector3(168, 27.5, -128) };
}
