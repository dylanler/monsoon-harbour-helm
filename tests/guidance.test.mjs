import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Voyage, castaways, flareRange } from '../src/voyage.ts'
import { flareMarker } from '../src/guidance.ts'

test('Flare bearing and range stay true as steering moves the raft across both camera views', () => {
  const v = new Voyage()
  const bearing = Math.atan2(-21, 101)
  for (const [width, height] of [[390, 844], [844, 390], [1920, 1080]]) {
    for (const chase of [true, false]) {
      const camera = new PerspectiveCamera(chase ? 55 : 76, width / height, 0.055, 1320)
      for (const offset of [0, 0.7, -0.7, 2.9, -2.9]) {
        v.heading = bearing + offset
        const back = chase ? 18.35 : -1.13
        camera.position.set(-Math.sin(v.heading) * back, chase ? 6.6 : 3, Math.cos(v.heading) * back)
        camera.rotation.set(-0.14, -v.heading, 0, 'YXZ')
        camera.updateMatrixWorld()
        const cue = flareMarker(v, camera, width, height)
        assert.equal(cue.bearing, bearing)
        assert.equal(cue.distance, Math.hypot(21, 101))
        assert.ok(cue.y < height * 0.3)
        assert.ok(cue.x >= 66 && cue.x <= width - 66)
        if (!offset) assert.ok(Math.abs(cue.x - width / 2) < 1e-6)
        else assert.equal(Math.sign(cue.x - width / 2), -Math.sign(offset))
        if (Math.abs(offset) > Math.PI / 2) assert.equal(cue.edge, -Math.sign(offset))
      }
    }
  }
})

test('The cue switches immediately on pickup, clears outside flare range and resets on replay', () => {
  const v = new Voyage()
  const camera = new PerspectiveCamera()
  const marker = () => flareMarker(v, camera, 390, 844)
  v.underway = true
  for (const [x, z] of castaways) {
    v.x = x
    v.z = z + 9
    assert.equal(marker().distance, 9)
    v.step(1 / 60, new Set())
    if (v.rescued.size < castaways.length) assert.ok(marker().distance > 100)
  }
  assert.equal(marker(), undefined)
  const replay = new Voyage()
  assert.equal(replay.nearestFlare.x, castaways[0][0])
  replay.z = flareRange
  assert.equal(flareMarker(replay, camera, 390, 844), undefined)
})

test('Bracing during a held turn keeps steering active and the rescue in view', () => {
  const v = new Voyage()
  const camera = new PerspectiveCamera()
  const keys = new Set(['w'])
  for (let frame = 0; frame < 420; frame++) {
    if (frame === 360) keys.add('a')
    if (frame === 378) {
      assert.ok(v.incoming)
      v.brace()
      assert.equal(v.braced, 'timed')
    }
    const previous = v.heading
    v.step(1 / 60, keys)
    if (keys.has('a')) assert.ok(v.heading < previous)
    assert.ok(flareMarker(v, camera, 390, 844))
  }
  assert.equal(v.rides, 1)
})
