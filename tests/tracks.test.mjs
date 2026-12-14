import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VoyageTracks } from '../src/tracks.ts'
import { Voyage } from '../src/voyage.ts'

function rig(t, missing = []) {
  const started = []
  t.mock.method(globalThis, 'fetch', async url => ({
    ok: !missing.includes(url),
    arrayBuffer: async () => url,
  }))
  const context = {
    currentTime: 0,
    decodeAudioData: async url => url,
    createGain: () => ({
      context,
      gain: { setTargetAtTime() {} },
      connect(destination) { return destination },
    }),
    createBufferSource: () => ({
      connect(destination) { return destination },
      start() { started.push(this) },
      stop() { this.stopped = true },
    }),
  }
  const tracks = new VoyageTracks()
  const loaded = tracks.load(context)
  return { tracks, loaded, started, output: context.createGain() }
}

test('One loop and two ordered voice cues per active round, including restart', async t => {
  const { tracks, loaded, started, output } = rig(t)
  await loaded
  const v = new Voyage()
  tracks.update(v, output)
  assert.equal(started.length, 0)
  v.underway = true
  tracks.update(v, output)
  assert.deepEqual(started.map(s => s.buffer), ['/score.mp3', '/intro.mp3'])
  assert.ok(started[0].loop)
  v.encouraged = true
  tracks.update(v, output)
  assert.equal(started.length, 2)
  started[1].onended()
  tracks.update(v, output)
  assert.equal(started[2].buffer, '/payoff.mp3')
  started[2].onended()
  tracks.update(v, output)
  assert.equal(started.length, 3)
  tracks.reset()
  assert.ok(started[0].stopped)
  v.encouraged = false
  tracks.update(v, output)
  assert.deepEqual(started.slice(3).map(s => s.buffer), ['/score.mp3', '/intro.mp3'])
})

test('Muting drops queued speech, and loads cannot trigger cues from a stale voyage', async t => {
  const { tracks, loaded, started, output } = rig(t)
  const v = new Voyage()
  v.underway = true
  tracks.update(v, output)
  tracks.reset()
  await loaded
  assert.equal(started.length, 0)
  tracks.update(v, undefined)
  tracks.update(v, output)
  assert.deepEqual(started.map(s => s.buffer), ['/score.mp3'])
  v.encouraged = true
  tracks.update(v, output)
  tracks.silence()
  tracks.update(v, output)
  assert.equal(started.length, 2)
  assert.ok(started[1].stopped)
  assert.equal(started[1].onended, null)
})

test('A missing score and intro leave the payoff available', async t => {
  const { tracks, loaded, started, output } = rig(t, ['/score.mp3', '/intro.mp3'])
  await loaded
  const v = new Voyage()
  v.underway = true
  tracks.update(v, output)
  v.encouraged = true
  tracks.update(v, output)
  assert.deepEqual(started.map(s => s.buffer), ['/payoff.mp3'])
})
