import * as THREE from 'three';

// Spherical math: tangent-plane projection, surface walking helpers.
// Implemented in Prompt 2.
export function surfaceTangent(position, forward, planetCenter) {
  /* implemented in Prompt 2 */
  return new THREE.Vector3();
}

export function projectToSurface(point, planetCenter, radius) {
  const dir = new THREE.Vector3().subVectors(point, planetCenter).normalize();
  return planetCenter.clone().add(dir.multiplyScalar(radius));
}
