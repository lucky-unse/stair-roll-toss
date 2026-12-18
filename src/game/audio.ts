import type { Material } from './types'

const materials = new Set<Material>(['glass', 'ceramic', 'clay', 'crystal', 'metal'])

export class Sfx {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private muted = false
  private last = new Map<string, number>()

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.master && this.ctx) this.master.gain.setValueAtTime(muted ? 0 : 0.85, this.ctx.currentTime)
  }

  unlock() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx()
        const compressor = this.ctx.createDynamicsCompressor()
        compressor.threshold.setValueAtTime(-16, this.ctx.currentTime)
        compressor.knee.setValueAtTime(18, this.ctx.currentTime)
        compressor.ratio.setValueAtTime(8, this.ctx.currentTime)
        compressor.attack.setValueAtTime(0.003, this.ctx.currentTime)
        compressor.release.setValueAtTime(0.18, this.ctx.currentTime)
        this.master = this.ctx.createGain()
        this.master.gain.value = this.muted ? 0 : 0.85
        this.master.connect(compressor)
        compressor.connect(this.ctx.destination)
        const length = this.ctx.sampleRate
        this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
      } catch {
        this.ctx = null
      }
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume()
  }

  whoosh(intensity: number) {
    this.burst('whoosh', 0.03, () => {
      this.noiseBurst(0.12, 900, 0.7, 0.08 * intensity, 'bandpass', 0)
    })
  }

  clink(material: Material, intensity: number) {
    const gap = material === 'metal' ? 0.045 : 0.028
    this.burst(`clink-${material}`, gap, () => {
      const pitch = 0.92 + Math.random() * 0.16
      const gain = 0.05 + intensity * 0.06
      if (material === 'ceramic' || material === 'clay') {
        this.tone(180 * pitch, 0.09, 'sine', gain * 1.3, 0)
        this.noiseBurst(0.08, 700, 0.8, gain, 'bandpass', 0)
      } else if (material === 'metal') {
        this.tone(240 * pitch, 0.12, 'triangle', gain, 0)
        this.tone(620 * pitch, 0.1, 'sine', gain * 0.6, 0.005)
      } else if (material === 'crystal') {
        this.tone((2400 + Math.random() * 1800) * pitch, 0.12, 'sine', gain, 0)
      } else {
        this.tone((1800 + Math.random() * 1200) * pitch, 0.07, 'triangle', gain, 0)
        this.noiseBurst(0.05, 4200, 1.2, gain * 0.7, 'bandpass', 0)
      }
    })
  }

  crack(material: Material, intensity: number) {
    this.burst('crack', 0.04, () => {
      const gain = 0.08 + intensity * 0.08
      this.noiseBurst(0.09, material === 'clay' ? 600 : 1800, 0.6, gain, 'bandpass', 0)
      this.tone(material === 'ceramic' ? 240 : 900, 0.06, 'triangle', gain * 0.5, 0)
    })
  }

  shatter(material: Material, intensity: number) {
    if (!materials.has(material)) return
    this.burst(`shatter-${material}`, material === 'crystal' ? 0.05 : 0.07, () => {
      const gain = 0.12 + Math.min(1, intensity) * 0.22
      const pitch = 0.94 + Math.random() * 0.12
      if (material === 'ceramic') {
        this.tone(86 * pitch, 0.36, 'sine', gain * 1.5, 0)
        this.tone(150 * pitch, 0.22, 'triangle', gain * 0.6, 0.01)
        this.noiseBurst(0.48, 780, 0.55, gain * 1.1, 'bandpass', 0)
        for (let i = 0; i < 5; i++) this.tone(700 + Math.random() * 900, 0.12, 'sine', gain * 0.25, i * 0.03)
      } else if (material === 'clay') {
        this.tone(96 * pitch, 0.22, 'sine', gain, 0)
        this.noiseBurst(0.28, 420, 0.5, gain, 'lowpass', 0)
      } else if (material === 'crystal') {
        this.noiseBurst(0.22, 5200, 0.8, gain * 0.45, 'highpass', 0)
        for (let i = 0; i < 12; i++) {
          this.tone(1900 + Math.random() * 4600, 0.16 + Math.random() * 0.18, 'sine', gain * 0.28, i * 0.048)
        }
      } else {
        this.tone(170 * pitch, 0.12, 'sine', gain * 0.55, 0)
        this.noiseBurst(0.32, 3600, 0.65, gain, 'bandpass', 0)
        const pings = 6 + Math.floor(Math.random() * 3)
        for (let i = 0; i < pings; i++) {
          this.tone(1400 + Math.random() * 2800, 0.08 + Math.random() * 0.08, 'triangle', gain * 0.35, Math.random() * 0.12)
        }
      }
    })
  }

  private burst(key: string, gap: number, play: () => void) {
    if (!this.ctx || !this.master || this.muted) return
    const now = this.ctx.currentTime
    const prev = this.last.get(key) ?? -10
    if (now - prev < gap) return
    this.last.set(key, now)
    play()
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay: number) {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const amp = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(Math.max(40, freq), t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.62), t + dur)
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(amp)
    amp.connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  private noiseBurst(
    dur: number,
    freq: number,
    q: number,
    gain: number,
    type: BiquadFilterType,
    delay: number,
  ) {
    if (!this.ctx || !this.master || !this.noise) return
    const t = this.ctx.currentTime + delay
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(freq, t)
    filter.Q.setValueAtTime(q, t)
    const amp = this.ctx.createGain()
    amp.gain.setValueAtTime(Math.max(0.0002, gain), t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter)
    filter.connect(amp)
    amp.connect(this.master)
    src.start(t)
    src.stop(t + dur + 0.02)
  }
}

export const sfx = new Sfx()
