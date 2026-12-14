import type { Voyage } from './voyage'

type Voice = 'intro' | 'payoff'
type Track = Voice | 'score'

// Only the active simulation can start playback. A late download can populate
// the cache while paused or after a restart, but cannot trigger an old cue.
export class VoyageTracks {
  private buffers: Partial<Record<Track, AudioBuffer | null>> = {}
  private loop?: AudioBufferSourceNode
  private voice?: AudioBufferSourceNode
  private bed?: GainNode
  private queue: Voice[] = []
  private started = false
  private rewarded = false

  load(ctx: AudioContext) {
    const loadTrack = async (track: Track, url: string) => {
      try {
        const response = await fetch(url)
        if (!response.ok) throw new Error('Audio unavailable')
        this.buffers[track] = await ctx.decodeAudioData(await response.arrayBuffer())
      } catch {
        this.buffers[track] = null
      }
    }
    return Promise.all([
      loadTrack('intro', '/intro.mp3'),
      loadTrack('payoff', '/payoff.mp3'),
      loadTrack('score', '/score.mp3'),
    ])
  }

  update(v: Voyage, output?: GainNode) {
    if (!v.underway || v.outcome !== 'sailing') return
    if (!this.started) {
      this.started = true
      if (output) this.queue.push('intro')
    }
    if (v.encouraged && !this.rewarded) {
      this.rewarded = true
      if (output) this.queue.push('payoff')
    }
    if (!output) return
    const ctx = output.context
    if (!this.loop && this.buffers.score) {
      this.bed = ctx.createGain()
      this.bed.gain.value = this.voice ? 0.13 : 0.28
      this.loop = ctx.createBufferSource()
      this.loop.buffer = this.buffers.score
      this.loop.loop = true
      this.loop.connect(this.bed).connect(output)
      this.loop.start()
    }
    if (this.voice || !this.queue.length) return
    const clip = this.buffers[this.queue[0]]
    if (clip === undefined) return
    this.queue.shift()
    if (!clip) return
    const voice = ctx.createBufferSource()
    this.voice = voice
    voice.buffer = clip
    voice.connect(output)
    this.bed?.gain.setTargetAtTime(0.13, ctx.currentTime, 0.06)
    voice.onended = () => {
      this.voice = undefined
      this.bed?.gain.setTargetAtTime(0.28, ctx.currentTime, 0.3)
    }
    voice.start()
  }

  silence() {
    this.queue.length = 0
    if (this.voice) {
      this.voice.onended = null
      this.voice.stop()
      this.voice = undefined
    }
    if (this.bed) this.bed.gain.setTargetAtTime(0.28, this.bed.context.currentTime, 0.1)
  }

  reset() {
    this.silence()
    this.loop?.stop()
    this.loop = undefined
    this.bed = undefined
    this.started = this.rewarded = false
  }
}
