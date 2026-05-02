import * as THREE from 'three';
import { PLANET_RADIUS } from './config.js';
import './style.css';

const app = document.querySelector('#app');
const hud = document.querySelector('#hud');

hud.innerHTML = `
  <svg class="hud-mark" viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="12,2 22,20 2,20" fill="none" stroke="#8ff7ef" stroke-width="2" />
  </svg>
  <span>ORBIT WARDEN — Scaffold OK</span>
`;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07071f, 0.0017);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 0, 200);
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

function createPlanetTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, '#071536');
  gradient.addColorStop(0.5, '#129c9b');
  gradient.addColorStop(1, '#071536');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const radius = Math.random() * 1.8 + 0.2;
    ctx.fillStyle = `rgba(${40 + Math.random() * 60}, ${170 + Math.random() * 70}, ${180 + Math.random() * 60}, ${0.08 + Math.random() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const planetGeometry = new THREE.SphereGeometry(PLANET_RADIUS, 64, 64);
const planetMaterial = new THREE.MeshStandardMaterial({
  map: createPlanetTexture(),
  roughness: 0.92,
  metalness: 0.02,
});
const planet = new THREE.Mesh(planetGeometry, planetMaterial);
scene.add(planet);

function createStarField() {
  const count = 5000;
  const radius = 900;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const shellJitter = radius + Math.random() * 70;
    const index = i * 3;

    positions[index] = shellJitter * Math.sin(phi) * Math.cos(theta);
    positions[index + 1] = shellJitter * Math.cos(phi);
    positions[index + 2] = shellJitter * Math.sin(phi) * Math.sin(theta);

    const blueTint = 0.82 + Math.random() * 0.18;
    colors[index] = blueTint;
    colors[index + 1] = blueTint;
    colors[index + 2] = 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 1.35,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
  });

  return new THREE.Points(geometry, material);
}

scene.add(createStarField());

const clock = new THREE.Clock();

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);

function animate() {
  const dt = clock.getDelta();
  planet.rotation.y += 0.05 * dt;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
