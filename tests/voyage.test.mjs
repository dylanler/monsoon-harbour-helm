import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Voyage, finish, gate, waterHeight } from '../src/voyage.ts'

const dt = 1 / 60
const idle = new Set()

test('The boat stays afloat with the engine idling and no player input', () => {
  const v = new Voyage()
  let min = 0,
    max = 0
  for (let i = 0; i < 3600; i++) {
    v.step(dt, idle)
    min = Math.min(min, v.y)
    max = Math.max(max, v.y)
    assert.ok(Number.isFinite(v.roll + v.pitch + v.y))
  }
  assert.equal(v.x, 0)
  assert.equal(v.z, 0)
  assert.equal(v.hull, 100)
  assert.ok(max - min > 3.5)
})

test('The storm subsides beyond the drawbridge', () => {
  for (let t = 0; t <= 20; t += 0.03) assert.ok(Math.abs(waterHeight(0, finish, t)) < 0.5)
})

test('The throttle holds its setting and the helm returns to centre', () => {
  const v = new Voyage()
  for (let i = 0; i < 60; i++) v.step(dt, new Set(['w', 'd']))
  const throttle = v.throttle
  for (let i = 0; i < 120; i++) v.step(dt, idle)
  assert.equal(v.throttle, throttle)
  assert.ok(v.rudder < 0.01 && v.heading > 0 && v.x > 0)
  for (let i = 0; i < 120; i++) v.step(dt, new Set(['s', 'a']))
  assert.equal(v.throttle, 0)
  assert.ok(v.heading < 0)
})

test('Driving into the shoals repeatedly wrecks the boat', () => {
  const v = new Voyage()
  const forward = new Set(['w'])
  for (let i = 0; i < 3600 && v.outcome === 'sailing'; i++) v.step(dt, forward)
  assert.equal(v.hull, 0)
  assert.equal(v.outcome, 'wrecked')
})

// Pilot with the same steering and throttle commands available in the browser.
function traverse(power) {
  const v = new Voyage()
  const route = [
    [-1, -42],
    [-23, -119],
    [-18, -148],
    [5, -203],
    [5, -284],
    [0, -375],
    [0, finish - 1],
  ]
  const warnings = new Set()
  for (let frame = 0; frame < 7200 && v.outcome === 'sailing'; frame++) {
    if (v.z < route[0][1] + 5 && route.length > 1) route.shift()
    const [x, z] = route[0]
    const error = Math.atan2(x - v.x, v.z - z) - (v.heading + 0.075 * v.rudder)
    const keys = new Set()
    if (v.throttle < power) keys.add('w')
    if (Math.abs(error) > 0.01) keys.add(error > 0 ? 'd' : 'a')
    v.step(dt, keys)
    if (v.warning) warnings.add(v.warning)
    if (v.z < gate && v.z > finish) assert.ok(Math.abs(v.bearing) < 0.01)
  }
  assert.equal(v.outcome, 'arrived')
  assert.ok(v.z <= finish)
  return { v, warnings }
}
test('A safe channel and reduced throttle allow an undamaged finish', () => {
  const { v } = traverse(0.61)
  assert.equal(v.hull, 100)
})
test('Running the same channel at high speed warns of a crossing swell and damages the hull', () => {
  const { v, warnings } = traverse(0.95)
  assert.ok([...warnings].some((w) => w.includes('Cross-wave')))
  assert.equal(v.hull, 88)
})
