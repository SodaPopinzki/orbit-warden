import * as THREE from 'three';

export function projectToSurface(point, planetCenter, radius) {
  const dir = new THREE.Vector3().subVectors(point, planetCenter).normalize();
  return planetCenter.clone().add(dir.multiplyScalar(radius));
}

export function surfaceUp(position, planetCenter) {
  return new THREE.Vector3().subVectors(position, planetCenter).normalize();
}

export function surfaceTangent(position, forwardDir, planetCenter) {
  const up = surfaceUp(position, planetCenter);
  const tangent = forwardDir.clone().sub(up.clone().multiplyScalar(forwardDir.dot(up)));

  if (tangent.lengthSq() <= Number.EPSILON) {
    const fallback = Math.abs(up.y) < 0.99
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    tangent.copy(fallback).sub(up.multiplyScalar(fallback.dot(up)));
  }

  return tangent.normalize();
}

export function moveAlongSurface(position, tangent, distance, radius, planetCenter) {
  if (Math.abs(distance) <= Number.EPSILON || tangent.lengthSq() <= Number.EPSILON) {
    return projectToSurface(position, planetCenter, radius);
  }

  const up = surfaceUp(position, planetCenter);
  const surfaceDir = surfaceTangent(position, tangent, planetCenter);
  const axis = new THREE.Vector3().crossVectors(up, surfaceDir).normalize();
  const angle = distance / radius;
  const offset = position.clone().sub(planetCenter).applyAxisAngle(axis, angle);

  return projectToSurface(planetCenter.clone().add(offset), planetCenter, radius);
}

export function tangentFrame(position, planetCenter) {
  const up = surfaceUp(position, planetCenter);
  const reference = Math.abs(up.y) < 0.98
    ? new THREE.Vector3(0, 1, 0)
    : new THREE.Vector3(0, 0, 1);
  const right = new THREE.Vector3().crossVectors(reference, up).normalize();
  const forward = new THREE.Vector3().crossVectors(up, right).normalize();

  return { up, right, forward };
}

export function headingToTangent(position, heading, planetCenter) {
  const frame = tangentFrame(position, planetCenter);

  return frame.forward
    .multiplyScalar(Math.cos(heading))
    .add(frame.right.multiplyScalar(Math.sin(heading)))
    .normalize();
}

export function greatCircleStep(position, heading, distance, radius, planetCenter) {
  return moveAlongSurface(
    position,
    headingToTangent(position, heading, planetCenter),
    distance,
    radius,
    planetCenter,
  );
}
