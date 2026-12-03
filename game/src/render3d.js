// Neon Harbor Nights — 3D world: renderer, night lighting, chase camera,
// rain particles and the sweeping lighthouse beam.
import * as THREE from 'three';
import { buildHarbor, headingAt, pointAt } from './track.js';

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1024);
  scene.fog = new THREE.FogExp2(0x0a1024, 0.0021);

  const camera = new THREE.PerspectiveCamera(
    62, window.innerWidth / window.innerHeight, 0.1, 900,
  );

  // Night lighting: dim blue moon, warm harbor ambient, neon accents.
  scene.add(new THREE.AmbientLight(0x4a5a80, 2.0));
  const moon = new THREE.DirectionalLight(0x9db8ff, 1.5);
  moon.position.set(-80, 140, 60);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -160;
  moon.shadow.camera.right = 160;
  moon.shadow.camera.top = 160;
  moon.shadow.camera.bottom = -160;
  scene.add(moon);

  const harbor = buildHarbor(scene);

  // Rain: a box of streaks around the camera, recycled as they fall.
  const RAIN_COUNT = 1400;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 120;
    rainPos[i * 3 + 1] = Math.random() * 40;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0x9fc8ff, size: 0.14, transparent: true, opacity: 0.55,
  }));
  scene.add(rain);

  // Drift smoke: a pool of soft sprites reused by the player and rivals.
  const smokeTexture = makeSmokeTexture();
  const smokePool = [];
  for (let i = 0; i < 90; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTexture, transparent: true, opacity: 0, depthWrite: false,
      color: 0xcfd8e6,
    }));
    sprite.scale.setScalar(1);
    sprite.userData.life = 0;
    scene.add(sprite);
    smokePool.push(sprite);
  }
  let smokeCursor = 0;

  function makeSmokeTexture() {
    const canvasEl = document.createElement('canvas');
    canvasEl.width = 64;
    canvasEl.height = 64;
    const ctx = canvasEl.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvasEl);
  }

  // The lighthouse beam sweeps on its own — unless a screenshot mode pins
  // it to one angle so the beam crosses the frame on purpose.
  let beamFixedAngle = null;

  return {
    renderer, scene, camera, harbor, rain, smokePool,

    /** Emit one puff of drift smoke at a world position. */
    puffSmoke(pos) {
      const sprite = smokePool[smokeCursor];
      smokeCursor = (smokeCursor + 1) % smokePool.length;
      sprite.position.copy(pos).setY(0.5);
      sprite.scale.setScalar(1.6 + Math.random() * 1.4);
      sprite.material.opacity = 0.5;
      sprite.userData.life = 1;
    },

    updateSmoke(dt) {
      for (const sprite of smokePool) {
        if (sprite.userData.life <= 0) continue;
        sprite.userData.life -= dt * 1.4;
        sprite.material.opacity = Math.max(0, sprite.userData.life * 0.5);
        const s = sprite.scale.x + dt * 3.2;
        sprite.scale.setScalar(s);
        sprite.position.y += dt * 1.1;
      }
    },

    /** Rain falls around the camera and recycles above it. */
    updateRain(dt, center) {
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        arr[i * 3 + 1] -= 34 * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3] = center.x + (Math.random() - 0.5) * 120;
          arr[i * 3 + 1] = 34 + Math.random() * 6;
          arr[i * 3 + 2] = center.z + (Math.random() - 0.5) * 120;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(0, 0, 0);
    },

    /** Pin the lighthouse beam to one angle (screenshot modes). */
    setBeamAngle(angle) {
      beamFixedAngle = angle;
    },

    /** Sweep the lighthouse beam around the harbor. */
    updateBeam(time) {
      const angle = beamFixedAngle === null ? time * 0.35 : beamFixedAngle;
      harbor.beam.rotation.y = angle;
      harbor.spot.position.set(
        harbor.lighthousePos.x + Math.sin(angle) * 0.5,
        harbor.lighthousePos.y, harbor.lighthousePos.z,
      );
      const target = harbor.spot.target;
      target.position.set(
        harbor.lighthousePos.x + Math.sin(angle) * 200,
        0, harbor.lighthousePos.z + Math.cos(angle) * 200,
      );
      target.updateMatrixWorld();
    },

    /** Chase camera: behind the car, low, widening its view with speed. */
    updateCamera(carPos, carHeading, speed, dt, smooth) {
      const back = 11.5 + Math.min(3.5, speed * 0.045);
      const height = 4.6 + Math.min(1.2, speed * 0.014);
      const desired = new THREE.Vector3(
        carPos.x - Math.sin(carHeading) * back,
        height,
        carPos.z - Math.cos(carHeading) * back,
      );
      camera.position.lerp(desired, 1 - Math.pow(0.0015, dt));
      const look = new THREE.Vector3(
        carPos.x + Math.sin(carHeading) * 9,
        1.6,
        carPos.z + Math.cos(carHeading) * 9,
      );
      smooth.look.lerp(look, 1 - Math.pow(0.0005, dt));
      camera.lookAt(smooth.look);
      camera.fov = 62 + Math.min(12, speed * 0.16);
      camera.updateProjectionMatrix();
    },

    /** Attract-mode camera: slow orbit over the harbor before the race. */
    menuCamera(time) {
      const angle = time * 0.05;
      const center = pointAt(0.25);
      camera.position.set(
        center.x + Math.sin(angle) * 95,
        34 + Math.sin(time * 0.11) * 5,
        center.z + Math.cos(angle) * 95,
      );
      camera.lookAt(center.x, 0, center.z);
      camera.fov = 55;
      camera.updateProjectionMatrix();
    },

    resize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    },
  };
}
