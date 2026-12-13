import type { Voyage } from './voyage'

export class StormAudio {
  enabled = true
  private context?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private motor: OscillatorNode[] = []
  private diesel?: GainNode
  private wind?: BiquadFilterNode
  private howl?: GainNode
  private lastSlam = 0
  private hornTime = 0
  start() {
    if (!this.enabled || !window.AudioContext) return
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume()
      return
    }
    const ctx = (this.context = new AudioContext())
    const master = (this.master = ctx.createGain())
    master.gain.value = 0.0001
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    master.connect(limiter).connect(ctx.destination)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const diesel = (this.diesel = ctx.createGain())
    diesel.gain.value = 0.22
    const engineFilter = ctx.createBiquadFilter()
    engineFilter.frequency.value = 197
    diesel.connect(engineFilter).connect(master)
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator()
      osc.type = i === 0 ? 'sawtooth' : 'sine'
      osc.frequency.value = [31, 63, 8][i]
      this.motor.push(osc)
      if (i === 2) {
        const depth = ctx.createGain()
        depth.gain.value = 0.128
        osc.connect(depth).connect(diesel.gain)
      } else osc.connect(diesel)
      osc.start()
    }
    this.wind = this.breeze(357, 0.69, 1.6)
    this.howl = this.breeze(668, 0.28, 10).gainNode
    this.breeze(3150, 0.068, 0.35)
    this.breeze(96, 1.15, 0.84)
    this.hornTime = ctx.currentTime + 3
  }
  private breeze(freq: number, vol: number, Q: number) {
    const ctx = this.context!
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = Q
    const gainNode = ctx.createGain()
    gainNode.gain.value = vol
    source.connect(filter).connect(gainNode).connect(this.master!)
    source.start(0, Math.random() * 4)
    return Object.assign(filter, { gainNode })
  }
  private crash(t: number, length: number, filterHz: number, level: number) {
    const ctx = this.context!
    const noise = ctx.createBufferSource()
    noise.buffer = this.noise!
    noise.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(filterHz, t)
    filter.frequency.exponentialRampToValueAtTime(72, t + length)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.001, t)
    amp.gain.exponentialRampToValueAtTime(level, t + 0.035)
    amp.gain.exponentialRampToValueAtTime(0.001, t + length)
    noise.connect(filter).connect(amp).connect(this.master!)
    noise.start(t)
    noise.stop(t + length + 0.1)
  }
  private horn(t: number) {
    const ctx = this.context!
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.001, t)
    amp.gain.linearRampToValueAtTime(0.097, t + 0.41)
    amp.gain.setValueAtTime(0.084, t + 1.79)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 4.2)
    amp.connect(this.master!)
    for (const hz of [114, 170.8, 228.8]) {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.linearRampToValueAtTime(hz * 0.975, t + 3)
      osc.connect(amp)
      osc.start(t)
      osc.stop(t + 4.31)
    }
  }
  mute(paused: boolean) {
    if (!this.context) return
    this.master!.gain.setTargetAtTime(
      paused || !this.enabled ? 0.00001 : 0.56,
      this.context.currentTime,
      0.072,
    )
  }
  update(v: Voyage, thunder: boolean) {
    if (!this.context || !this.enabled) return
    const t = this.context.currentTime
    const rpm = 31 + v.throttle * 37 + Math.sin(t * 19) * 0.56
    this.motor.forEach((o, i) => o.frequency.setTargetAtTime(rpm * [1, 2.013, 0.24][i], t, 0.088))
    this.diesel!.gain.setTargetAtTime(0.155 + v.throttle * 0.19, t, 0.11)
    this.wind!.frequency.setTargetAtTime(296 + Math.sin(t * 0.67) * 88 + v.speed * 6, t, 0.21)
    this.howl!.gain.setTargetAtTime((0.12 + 0.21 * (1 + Math.sin(0.89 * t))) * v.intensity, t, 0.33)
    if (thunder) {
      this.crash(t + 0.44, 1.35, 3275, 0.87)
      for (let i = 0; i < 5; i++)
        this.crash(t + 0.57 + i * 0.42, 4.83 - i * 0.31, 134 + i * 24, 2.21 - i * 0.26)
    }
    if ((v.slam > 0.12 || v.hit > 0.85) && t - this.lastSlam > 0.79) {
      this.lastSlam = t
      this.crash(t, 0.56, 182, 1.6 + v.hit)
      this.crash(t + 0.065, 1.36, 1826, 0.39)
    }
    if (t > this.hornTime) {
      this.horn(t)
      this.hornTime = t + 23 + Math.random() * 12
    }
  }
}
