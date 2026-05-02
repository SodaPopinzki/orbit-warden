import * as THREE from 'three';
import {
  CAMERA_BOOT_FOV,
  CAMERA_NEAR,
  CAMERA_RENDER_FAR,
  GAME_TITLE,
  SHIP_HP_BASE,
} from './config.js';
import { InputSystem } from './core/input.js';
import { startLoop } from './core/gameLoop.js';
import { GameState } from './core/state.js';
import { Ship } from './entities/ship.js';
import { ChaseCamera } from './world/camera.js';
import { Planet } from './world/planet.js';
import { Starfield } from './world/starfield.js';
import './style.css';

const app = document.querySelector('#app');
const hud = document.querySelector('#hud');

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07071f, 0.0017);

const camera = new THREE.PerspectiveCamera(
  CAMERA_BOOT_FOV,
  window.innerWidth / window.innerHeight,
  CAMERA_NEAR,
  CAMERA_RENDER_FAR,
);
camera.position.set(0, 120, 200);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0x9bd8ff, 0x11224a, 2.1);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 2.8);
sunLight.position.set(120, 80, 160);
scene.add(sunLight);

const state = new GameState();
const input = new InputSystem();
const planet = new Planet(scene);
const starfield = new Starfield(scene);
const ship = new Ship(scene, planet);
const chaseCamera = new ChaseCamera(camera, ship);

input.attach();

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);

function updateHud() {
  const headingDegrees = THREE.MathUtils.radToDeg(ship.heading) % 360;
  const normalizedHeading = headingDegrees < 0 ? headingDegrees + 360 : headingDegrees;

  hud.innerHTML = `
    <div class="hud-title">${GAME_TITLE}</div>
    <div>Stage 1</div>
    <div>Speed ${ship.speed.toFixed(1)} u/s</div>
    <div>Heading ${normalizedHeading.toFixed(0)} deg</div>
    <div>HP ${ship.hp}/${SHIP_HP_BASE}</div>
  `;
}

function update(dt) {
  state.now += dt;
  planet.update(dt);
  ship.update(dt, input, state.now, planet);
  chaseCamera.update(dt);
  updateHud();
}

function render() {
  renderer.render(scene, camera);
}

startLoop(update, render);

window.addEventListener('beforeunload', () => input.detach());

void starfield;
