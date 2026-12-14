import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Voyage, castaways, finish, gate, waterHeight } from '../src/voyage.ts'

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
function traverse(power, rescue = false) {
  const v = new Voyage()
  const route = rescue ? [
    [-1, -42], castaways[0], [-23, -126], [-18, -148], [10, -198],
    castaways[1], [12, -278], castaways[2], [0, -390], [0, finish - 2],
  ] : [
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
    if (rescue && v.eta < 0.4) v.brace()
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
  assert.equal(v.waveNumber, 4)
  assert.equal(v.hull, 100 - 12 * v.waveNumber)
})

test('A timed route can bring all three fishermen home without damage', () => {
  const { v } = traverse(1, true)
  assert.equal(v.hull, 100)
  assert.deepEqual([...v.rescued], [0, 1, 2])
  assert.equal(v.rides, 3)
  assert.ok(v.elapsed < 50)
  const elapsed = v.elapsed
  v.step(dt, new Set(['w']))
  assert.equal(v.elapsed, elapsed)
  const replay = new Voyage()
  assert.equal(replay.rescued.size, 0)
  assert.equal(replay.encouraged, false)
  assert.equal(replay.incoming, false)
})

function firstBreaker(tapAt, idleFrames = 0, fps = 60) {
  const v = new Voyage()
  const throttle = new Set(['w'])
  for (let i = 0; i < idleFrames; i++) v.step(dt, idle)
  for (let i = 0; i < 10 * fps && !v.crossing; i++) {
    if (v.eta <= tapAt) v.brace()
    v.step(1 / fps, throttle)
  }
  return v
}

test('Idle time does not move the first breaker or buy a free ride', () => {
  const a = firstBreaker(-1)
  const b = firstBreaker(-1, 1450)
  assert.equal(a.elapsed, b.elapsed)
  assert.equal(b.crossing, 'hit')
  assert.equal(b.hull, 88)
  assert.equal(b.encouraged, false)
})

test('An early brace trades speed for protection and repeated taps cannot upgrade it', () => {
  const v = firstBreaker(2)
  assert.equal(v.crossing, 'braced')
  assert.equal(v.hull, 100)
  assert.equal(v.rides, 0)
  assert.ok(v.speed < 6)
  assert.equal(v.encouraged, true)
})

test('Buffered and late taps ride the crest across frame rates, braking cancels boost', () => {
  for (const fps of [30, 60, 120]) {
    for (const tap of [0.72, 0.35, 0]) {
      const v = firstBreaker(tap, 0, fps)
      assert.equal(v.crossing, 'surf')
      assert.equal(v.rides, 1)
      assert.equal(v.hull, 100)
      assert.equal(v.boost, 3)
      for (let i = 0; i < fps; i++) v.step(1 / fps, idle)
      assert.ok(v.speed > 11)
      v.step(dt, new Set(['s']))
      assert.equal(v.boost, 0)
    }
  }
})

test('A tap after the grace period cannot reverse damage', () => {
  const v = firstBreaker(-1)
  v.brace()
  v.step(dt, idle)
  assert.equal(v.crossing, 'hit')
  assert.equal(v.hull, 88)
  assert.equal(v.braced, '')
})

test('Rescue requires approaching the flare and cannot be collected twice', () => {
  const v = new Voyage()
  v.underway = true
  const [x, z] = castaways[0]
  v.x = x + 11
  v.z = z
  v.step(dt, idle)
  assert.equal(v.rescued.size, 0)
  v.x = x + 9
  v.step(dt, idle)
  assert.equal(v.rescued.size, 1)
  assert.ok(v.encouraged)
  const pickup = v.pickup
  v.step(dt, idle)
  assert.ok(v.pickup < pickup)
})
