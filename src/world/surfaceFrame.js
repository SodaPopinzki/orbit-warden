import * as THREE from 'three';

// SurfaceFrame: local normal, forward, and right basis for actors on the planet. Implemented in Prompt 2.
export function createSurfaceFrame(position, forward, planetCenter) {
  const normal = new THREE.Vector3().subVectors(position, planetCenter).normalize();
  const tangentForward = forward.clone().projectOnPlane(normal).normalize();
  const right = new THREE.Vector3().crossVectors(tangentForward, normal).normalize();
  return { normal, forward: tangentForward, right };
}
