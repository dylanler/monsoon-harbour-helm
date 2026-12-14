import { MathUtils, Vector4 } from 'three'

export const gate = -420
export const finish = gate - 14
export const light = { x: 43, z: -127 }
export const rocks = [
  [light.x, light.z, 19],
  [-45, -74, 13],
  [-58, -83, 16],
  [-29, -85, 5],
  [6, -142, 11],
  [19, -148, 7],
  [-96, -166, 26],
  [-77, -170, 13],
  [-29, -245, 15],
  [-42, -240, 8],
  [57, -262, 15],
  [64, -251, 9],
  [-99, -304, 24],
  [32, -341, 9],
  [41, -335, 6],
  [-74, -368, 15],
  [-69, 35, 10],
  [78, -19, 14],
  [110, -197, 23],
]
export const buoys = [
  [-16, -30],
  [19, -40],
  [-37, -118],
  [-13, -127],
  [-8, -205],
  [23, -206],
  [-7, -280],
  [24, -288],
  [-24, -393],
  [24, -393],
]
export const towerX = 51
export const castaways = [
  [-21, -101],
  [30, -228],
  [-17, -332],
]
export const rescueRadius = 10
export const flareRange = 165
export const safeSpeed = 12 / 1.94384
export const braceWindow = 0.6
export const warningTime = 4.2
const waveSpeed = 14
const inputBuffer = 0.16
const grace = 0.16
export const hazards = [
  ...rocks,
  ...buoys.map(([x, z]) => [x, z, 1.25]),
  [-towerX, gate, 14],
  [towerX, gate, 14],
]

// x, z propagation direction, amplitude and angular wavenumber.
const swell = [
  [0.33, 1, 1.18, 34],
  [-0.52, 1, 0.68, 22],
  [0.92, 0.35, 0.39, 15],
  [-0.26, 1, 0.22, 8.4],
  [-0.88, 0.7, 0.15, 5.4],
  [0.67, 1, 0.088, 3.1],
  [0.1, 1, 0.052, 1.68],
]
export const waves = swell.map(
  ([x, z, a, l]) => new Vector4(x / Math.hypot(x, z), z / Math.hypot(x, z), a, (Math.PI * 2) / l),
)
const omega = waves.map((w) => Math.sqrt(9.81 * w.w))
export const chop = 0.64
export const clamp = MathUtils.clamp
export const mix = MathUtils.lerp
export const smooth = MathUtils.smoothstep
export const damp = MathUtils.damp
export function storm(z: number) {
  return 0.09 + 0.91 * smooth(z, gate - 12, gate + 120)
}
// Shared CPU/GPU plane: unit normal (x, z), travel along the normal, crest height.
export function waterHeight(x: number, z: number, t: number, front?: Vector4) {
  const factor = storm(z)
  let h = 0,
    u = x,
    v = z
  // Invert the horizontal displacement before sampling the crest.
  for (let k = 0; k < 2; k++) {
    let dx = 0,
      dz = 0
    h = 0
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i],
        phase = (w.x * u + w.y * v) * w.w - t * omega[i] + i * 1.7
      if (k === 0) {
        const d = w.z * Math.cos(phase) * chop
        dx += d * w.x
        dz += d * w.y
      } else h += w.z * Math.sin(phase)
    }
    u = x - dx * factor
    v = z - dz * factor
  }
  if (front && front.w > 0) {
    const offset = x * front.x + z * front.y - front.z
    h += front.w * (1 - smooth(Math.abs(offset), 0, 14))
  }
  return h * factor
}
export type Outcome = 'sailing' | 'arrived' | 'wrecked'
type Crossing = 'surf' | 'braced' | 'safe' | 'hit' | ''
export class Voyage {
  x = 0
  z = 0
  y = 0
  heading = 0
  rudder = 0
  roll = 0
  pitch = 0
  throttle = 0
  speed = 0
  hull = 100
  time = 0
  elapsed = 0
  underway = false
  hit = 0
  slam = 0
  spray = 0
  warning = ''
  cooldown = 0
  vertical = 0
  front = new Vector4(0, 0, 0, 0)
  waveNumber = 0
  private nextWave = 2
  private launched = 0
  private contact = -1
  private contactSpeed = 0
  private resolved = true
  incoming = false
  braced: 'early' | 'timed' | '' = ''
  crossing: Crossing = ''
  feedback = 0
  boost = 0
  rides = 0
  rescued = new Set<number>()
  pickup = 0
  encouraged = false
  outcome: Outcome = 'sailing'
  get targetX() {
    return clamp(this.x, 20 - towerX, towerX - 20) * (1 - smooth(this.z, gate, gate + 57))
  }
  get bearing() {
    return Math.atan2(this.targetX - this.x, this.z - finish)
  }
  get distance() {
    return Math.hypot(this.x - this.targetX, this.z - finish)
  }
  get intensity() {
    return storm(this.z)
  }
  get waveDistance() {
    return this.front.x * this.x + this.front.y * this.z - this.front.z
  }
  get eta() {
    if (this.resolved) return Infinity
    const along = this.front.x * Math.sin(this.heading) - this.front.y * Math.cos(this.heading)
    return Math.max(0, this.waveDistance / (waveSpeed - this.speed * along))
  }
  get nearestFlare() {
    let closest
    for (const [i, [x, z]] of castaways.entries()) {
      if (this.rescued.has(i)) continue
      const distance = Math.hypot(x - this.x, z - this.z)
      if (distance < (closest?.distance ?? flareRange)) {
        closest = { x, z, distance, bearing: Math.atan2(x - this.x, this.z - z) }
      }
    }
    return closest
  }
  brace() {
    if (this.outcome !== 'sailing' || this.braced || !this.incoming) return
    this.braced = this.eta <= braceWindow + inputBuffer ? 'timed' : 'early'
  }
  constructor() {
    this.float(1, true)
  }

  step(dt: number, keys: Set<string>) {
    if (this.outcome !== 'sailing' || dt <= 0) return
    const drive = +keys.has('w') - +keys.has('s')
    const steer = +keys.has('d') - +keys.has('a')
    this.time += dt
    if (drive || steer) this.underway = true
    if (this.underway) this.elapsed += dt
    this.throttle = clamp(this.throttle + drive * dt * 0.56, 0, 1)
    this.boost = drive < 0 ? 0 : Math.max(0, this.boost - dt)
    this.speed = damp(this.speed, (this.boost ? 13 : 9.4) * this.throttle, this.boost ? 2 : 0.69, dt)
    this.rudder = damp(this.rudder, steer, 5, dt)
    this.heading += this.rudder * (0.27 + (0.24 * this.speed) / 9.4) * dt
    this.x += Math.sin(this.heading) * this.speed * dt
    this.z -= Math.cos(this.heading) * this.speed * dt
    this.hit = Math.max(0, this.hit - dt * 1.3)
    this.cooldown -= dt
    this.warning = ''
    if (this.underway) {
      this.feedback = Math.max(0, this.feedback - dt)
      this.pickup = Math.max(0, this.pickup - dt)
      this.collide()
      this.breakers(dt)
      if (this.hull > 0) {
        castaways.forEach(([x, z], i) => {
          if (!this.rescued.has(i) && Math.hypot(this.x - x, this.z - z) <= rescueRadius) {
            this.rescued.add(i)
            this.pickup = 2.6
            this.encouraged = true
          }
        })
      }
      if (this.z < finish && Math.abs(this.x) < towerX - 14) this.outcome = 'arrived'
      if (this.z > 110 || Math.abs(this.x) > 145) this.warning = 'Return to the channel'
    }
    this.float(dt)
    if (this.hull <= 0) this.outcome = 'wrecked'
  }
  private breakers(dt: number) {
    if (this.elapsed >= this.nextWave && this.intensity > 0.92) {
      this.waveNumber++
      const nx = this.waveNumber % 2 ? 0.8 : -0.8
      this.front.set(nx, 0.6, nx * this.x + 0.6 * this.z - 92, 0)
      this.launched = this.elapsed
      this.nextWave = Infinity
      this.contact = -1
      this.resolved = false
      this.braced = ''
    }
    if (this.resolved && this.front.w === 0) return
    this.front.z += waveSpeed * dt
    const fade = this.contact < 0 ? 1 : 1 - smooth(this.elapsed - this.contact, 3, 6)
    const height = 3.1 + Math.min(1.3, (this.waveNumber - 1) * 0.45)
    this.front.w = height * smooth(this.elapsed - this.launched, 0, 1.3) * fade
    if (this.resolved) return
    // Keep the cue up if a change of heading delays the estimated arrival.
    if (this.eta <= warningTime) this.incoming = true
    if (this.incoming && !this.warning) this.warning = 'Cross-wave'
    if (this.contact < 0) {
      if (this.waveDistance > 0) return
      this.contact = this.elapsed
      this.contactSpeed = this.speed
    }
    // Judge speed at contact, but still accept a tap just after the crest.
    if (!this.braced && this.elapsed - this.contact < grace) return
    this.resolved = true
    this.incoming = false
    this.nextWave = this.elapsed + Math.max(6.5, 9 - this.waveNumber)
    this.feedback = 2
    if (this.braced === 'timed' && this.contactSpeed > 1 && this.cooldown <= 0) {
      this.crossing = 'surf'
      this.rides++
      this.boost = 3
    } else if (this.contactSpeed <= safeSpeed || this.intensity < 0.6) {
      this.crossing = 'safe'
    } else if (this.braced) {
      this.speed *= 0.56
      this.crossing = 'braced'
    } else {
      this.damage(12)
      this.crossing = 'hit'
    }
    if (this.crossing !== 'hit' && this.contactSpeed > 1 && this.cooldown <= 0) this.encouraged = true
  }
  private damage(n: number) {
    if (this.cooldown > 0) return
    this.hull = Math.max(0, this.hull - n)
    this.cooldown = 1.5
    this.speed *= 0.38
    this.hit = 1
    this.boost = 0
  }
  private collide() {
    const dx = Math.sin(this.heading),
      dz = -Math.cos(this.heading)
    for (let i = 0; i < hazards.length; i++) {
      const [x, z, r] = hazards[i]
      const rx = x - this.x,
        rz = z - this.z
      const along = rx * dx + rz * dz,
        side = rx * dz - rz * dx
      const p = clamp(along, -3.5, 3.8)
      const ex = p * dx - rx,
        ez = p * dz - rz
      const d = Math.hypot(ex, ez) || 0.001
      if (along > 0 && along < r + 27 && Math.abs(side) < r + 5 && this.speed > 1)
        this.warning = (r < 2 ? 'Buoy' : 'Shoal') + ' ahead'
      if (d < r + 2.1) {
        if (this.speed > 0.45) this.damage(r < 2 ? 8 : Math.round(9 + this.speed * 2.5))
        this.x += (ex / d) * (r + 2.2 - d)
        this.z += (ez / d) * (r + 2.2 - d)
        this.speed = 0
      }
    }
    if (this.z < gate + 10 && Math.abs(this.x) > towerX - 14) {
      this.z = gate + 10
      if (this.speed > 1) this.damage(20)
      this.speed = 0
      this.warning = 'Pass between the towers'
    }
    if (Math.abs(this.x) > 188 || this.z > 155) {
      this.speed = 0
      this.x = clamp(this.x, -188, 188)
      this.z = Math.min(this.z, 155)
    }
  }
  private float(dt: number, init = false) {
    const c = Math.cos(this.heading),
      s = Math.sin(this.heading)
    const sample = (x: number, z: number) =>
      waterHeight(this.x + c * x - s * z, this.z + s * x + c * z, this.time, this.front)
    const front = sample(0, -4.4),
      back = sample(0, 4.4)
    const left = (sample(-2, -1.8) + sample(-2, 1.8)) * 0.5,
      right = (sample(2, -1.8) + sample(2, 1.8)) * 0.5
    const mid = sample(0, 0)
    const height = (mid * 2 + front + back + left + right) / 6
    const pitch = Math.atan2(front - back, 8.8) + this.speed * 0.004
    const roll = Math.atan2(right - left, 4) * 0.86 - this.rudder * this.speed * 0.012
    const oldV = this.vertical
    if (init) {
      this.y = height
      this.pitch = pitch
      this.roll = roll
    }
    this.vertical += ((height - this.y) * 47 - this.vertical * 8.4) * dt
    this.y += this.vertical * dt
    this.pitch = damp(this.pitch, pitch, 5.7, dt)
    this.roll = damp(this.roll, roll, 4.1, dt)
    this.slam = clamp(((this.vertical - oldV) / dt) * 0.09 - 0.39, 0, 1)
    this.spray = clamp((front - this.y - 4.4 * this.pitch) * 0.6 + this.slam + 0.042 * this.speed, 0, 1)
  }
}
