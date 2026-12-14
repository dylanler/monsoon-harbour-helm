import * as T from 'three'
import { hud } from './hud'
import { StormAudio } from './audio'
import { Voyage, damp, waterHeight } from './voyage'
import { fishingBoat } from './boat'
import { ocean } from './sea'
import { harbour } from './harbour'
import { renderer, weather } from './effects'

const display = renderer(document.querySelector('#game')!)
const scene = new T.Scene()
const mist = new T.Color(0.028, 0.054, 0.091)
scene.fog = new T.FogExp2(mist, 0.00187)
const camera = new T.PerspectiveCamera(52, 1, 0.055, 1320)
const water = ocean(scene, mist)
const trawler = fishingBoat()
scene.add(trawler.group)
const port = harbour(scene)
const particles = weather(scene)
const sun = new T.DirectionalLight('#aedaff', 1.84)
sun.position.set(-32, 26, -26)
const hemi = new T.HemisphereLight('#bedcff', '#5a8298', 1.04)
scene.add(sun, hemi)
const ui = hud()
const audio = new StormAudio()
let v = new Voyage()
let first = false,
  paused = false
const keys = new Set<string>()
let quality = 1,
  slow = 0,
  fast = 0,
  refresh = true
function resize() {
  camera.aspect = innerWidth / innerHeight
  display.resize(quality)
  refresh = true
}
resize()
window.addEventListener('resize', resize)
function shoulder() {
  return T.MathUtils.clamp((camera.aspect - 0.718) * 0.3, -0.091, 0.205)
}
let camY = 6.55,
  follow = shoulder(),
  tilt = 0.139,
  rush = 0
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
function look(dt: number) {
  const mobile = camera.aspect < 1
  rush = damp(rush, reducedMotion.matches ? 0 : Math.min(1, v.boost), 5, dt)
  if (first) {
    camera.fov = mobile ? 93 : 76
    camera.position
      .set(0, 2.937 + 0.41 * v.pitch, -1.131)
      .applyQuaternion(trawler.group.quaternion)
      .add(trawler.group.position)
    camera.rotation.set(-0.214 + v.pitch * 0.66, -v.heading, v.roll * 0.77, 'YXZ')
  } else {
    camera.fov = mobile ? 64 : 55
    follow = damp(follow, v.underway ? (mobile ? 0 : 0.097) : shoulder(), 1.16, dt)
    const a = v.heading - follow
    const compact = mobile && innerHeight < 750
    const d = compact ? 22 : mobile ? 20 : 18.35
    const x = v.x - Math.sin(a) * d,
      z = v.z + Math.cos(a) * d
    const height = 6.6 + 0.72 * v.y + 0.23 * waterHeight(x, z, v.time, v.front)
    camY = damp(camY, height, 3.7, dt)
    camera.position.set(x, camY, z)
    const sternAngle = Math.atan2(camY - v.y + 0.15 + 5.45 * v.pitch, d - 5.45)
    tilt = damp(tilt, Math.max(compact ? 0.183 : 0.139, sternAngle - 0.35), 5, dt)
    camera.rotation.set(-tilt + 0.012 * v.pitch, -a, v.roll * 0.078, 'YXZ')
  }
  camera.fov += rush * (first ? 5 : 7)
  if (!reducedMotion.matches) {
    camera.rotateZ(Math.sin(v.time * 39) * v.hit * v.hit * 0.024)
    camera.position.y += Math.sin(v.time * 55) * v.hit * v.hit * 0.11
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
function setPause(val: boolean) {
  if (v.outcome !== 'sailing' || (!val && document.hidden)) return
  paused = val
  prev = 0
  keys.clear()
  ui.menu(v, paused)
  audio.mute(paused)
}
function restart() {
  v = new Voyage()
  first = false
  follow = shoulder()
  camY = 6.55
  tilt = 0.139
  rush = 0
  particles.reset()
  audio.reset()
  setPause(false)
}
function swap() {
  if (!paused && v.outcome === 'sailing') first = !first
}
function toggleAudio() {
  audio.enabled = !audio.enabled
  if (audio.enabled) audio.start()
  audio.mute(document.hidden || paused || v.outcome !== 'sailing')
  ui.audio(audio.enabled)
}
function activate() {
  if (document.hidden || paused || v.outcome !== 'sailing') return
  audio.start()
  audio.mute(false)
}
const arrows: Record<string, string> = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' }
function press(k: string) {
  if (paused || v.outcome !== 'sailing' || !['w', 'a', 's', 'd'].includes(k)) return
  // A tap makes a small adjustment, even between two rendered frames.
  if (!keys.has(k)) {
    v.underway = true
    if (k === 's') v.boost = 0
    if (k === 'w' || k === 's')
      v.throttle = T.MathUtils.clamp(v.throttle + (k === 'w' ? 0.037 : -0.037), 0, 1)
    else v.rudder = T.MathUtils.clamp(v.rudder + (k === 'd' ? 0.19 : -0.19), -1, 1)
  }
  keys.add(k)
}
function brace() {
  if (!paused && !document.hidden) v.brace()
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === ' ' && !paused && v.outcome === 'sailing' && v.incoming) {
    e.preventDefault()
    if (!e.repeat) brace()
    return
  }
  if (e.repeat) return
  activate()
  if (k === 'escape' || k === 'p') setPause(!paused)
  else if (k === 'm') toggleAudio()
  else if (k === 'v') swap()
  else press(arrows[k] || k)
})
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase()
  keys.delete(arrows[k] || k)
})
window.addEventListener('blur', () => {
  keys.clear()
  if (v.underway) setPause(true)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && v.underway) setPause(true)
  audio.mute(document.hidden || paused || v.outcome !== 'sailing')
})
window.addEventListener('pointerdown', activate)
for (const id of ['brace', 'thumb-brace']) {
  const button = document.getElementById(id)!
  button.onpointerdown = (e) => {
    e.preventDefault()
    brace()
  }
  button.onclick = (e) => {
    if (e.detail === 0) brace()
  }
}
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((el) => {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    press(el.dataset.key!)
  }
  el.onlostpointercapture = () => keys.delete(el.dataset.key!)
  el.oncontextmenu = (e) => e.preventDefault()
})
for (const [id, handler] of Object.entries({
  view: swap,
  swap,
  sound: toggleAudio,
  pause: () => setPause(true),
  continue: () => setPause(false),
  restart,
}))
  document.getElementById(id)!.onclick = handler
let prev = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  const elapsed = prev ? (now - prev) / 1000 : 0.016
  prev = now
  const stopped = paused || v.outcome !== 'sailing'
  if (stopped && !refresh) return
  // Adapt only during play. Keep the DOM instruments at native display resolution.
  if (v.underway && !stopped) {
    slow = elapsed > 0.038 ? slow + 1 : Math.max(0, slow - 1)
    fast = elapsed < 0.02 ? fast + 1 : 0
    if (slow > 6 && quality > 0.55) {
      quality = Math.max(0.55, quality - 0.15)
      slow = 0
      resize()
    } else if (fast > 180 && quality < 1) {
      quality = Math.min(1, quality + 0.1)
      fast = 0
      resize()
    }
  }
  refresh = false
  const dt = stopped ? 0 : v.underway ? Math.min(0.24, elapsed) : Math.min(0.067, elapsed * 0.67)
  const steps = Math.ceil(dt * 60)
  for (let i = 0; i < steps; i++) {
    v.step(dt / steps, keys)
    if (v.outcome !== 'sailing') {
      ui.menu(v, false)
      audio.mute(true)
      break
    }
  }
  const t = v.time
  const lamp = v.heading + Math.sin(0.78 * t - 0.93) * 0.73
  const angle = -1.62 + Math.sin(0.62 * t) * 0.72
  const { flash, thunder } = water.update(v, lamp, angle)
  const dawn = 1 - v.intensity
  mist.setRGB(
    0.028 + 0.13 * flash + 0.37 * dawn,
    0.054 + 0.21 * flash + 0.1 * dawn,
    0.091 + 0.32 * flash + 0.065 * dawn,
  )
  sun.color.setRGB(0.42 + dawn, 0.7 + 0.11 * dawn, 1 - 0.41 * dawn)
  sun.intensity = 1.84 + flash * 4.14
  hemi.intensity = 1.04 + flash * 1.15
  trawler.update(v, first, lamp)
  port(v, angle, water.markers)
  look(dt)
  particles.update(v, dt, flash)
  display.draw(scene, camera)
  ui.update(v, camera, first, keys)
  if (!stopped && v.outcome === 'sailing') audio.update(v, thunder)
}
requestAnimationFrame(frame)
