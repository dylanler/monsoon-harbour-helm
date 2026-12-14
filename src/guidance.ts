import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import type { Voyage } from './voyage'

const point = new Vector3()

// Follow the flare horizontally through camera changes and roll. Keep the label
// in its own band below the compass, even if the mast or a crest covers the raft.
export function flareMarker(v: Voyage, camera: PerspectiveCamera, width: number, height: number) {
  const target = v.nearestFlare
  if (!target) return
  point.set(target.x, 2, target.z).applyMatrix4(camera.matrixWorldInverse)
  let screenX: number
  // The chase camera can still see a raft the bow has already passed.
  const relative = target.bearing - v.heading
  if (point.z >= -camera.near || Math.cos(relative) <= 0) {
    const turn = Math.sin(relative)
    screenX = turn < 0 ? -1 : 1
  } else {
    screenX = point.applyMatrix4(camera.projectionMatrix).x
  }
  const projected = (screenX + 1) * width * 0.5
  const x = MathUtils.clamp(projected, 66, width - 66)
  const belowCompass = height <= 530 ? 82 : width <= 650 ? 148 : 118
  const y = Math.max(belowCompass, height * 0.2)
  return { x, y, edge: Math.sign(projected - x), distance: target.distance, bearing: target.bearing }
}
