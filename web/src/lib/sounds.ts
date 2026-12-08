"use client"

// Lightweight Web Audio API UI sound synthesizer + native Capacitor/web
// vibration feedback — zero external audio files, instant playback.

export type SoundEffect = "boot" | "water" | "nav" | "toggle" | "success" | "remove" | "mascot"

const SOUND_KEY = "macrograin_sound_enabled"
const HAPTICS_KEY = "macrograin_haptics_enabled"

type CapacitorHapticsPlugin = {
  impact?: (opts: { style: "LIGHT" | "MEDIUM" | "HEAVY" }) => Promise<void>
  notification?: (opts: { type: "SUCCESS" | "WARNING" | "ERROR" }) => Promise<void>
  vibrate?: (opts: { duration?: number }) => Promise<void>
}

type CapacitorWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      Haptics?: CapacitorHapticsPlugin
    }
  }
}

let audioCtx: AudioContext | null = null
let masterBus: AudioNode | null = null
let visibilityBound = false

function bindVisibilityPause() {
  if (visibilityBound || typeof document === "undefined") return
  visibilityBound = true
  document.addEventListener("visibilitychange", () => {
    if (!audioCtx) return
    if (document.hidden) {
      audioCtx.suspend().catch(() => {})
    }
  })
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "false"
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "true" : "false")
  } catch {
    // ignore storage errors
  }
}

export function isHapticsEnabled(): boolean {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(HAPTICS_KEY) !== "false"
  } catch {
    return true
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(HAPTICS_KEY, enabled ? "true" : "false")
  } catch {
    // ignore storage errors
  }
}

const HAPTIC_DURATIONS_MS: Record<SoundEffect, number> = {
  nav: 40,
  toggle: 60,
  water: 95,
  remove: 115,
  success: 130,
  boot: 85,
  mascot: 35,
}

const HAPTIC_PATTERNS: Record<SoundEffect, number | number[]> = {
  nav: 40,
  toggle: 60,
  water: [45, 35, 65],
  remove: [70, 30, 50],
  success: [50, 35, 90],
  boot: 85,
  mascot: 35,
}

export function triggerHaptic(effect: SoundEffect): void {
  if (typeof window === "undefined") return
  if (typeof document !== "undefined" && document.hidden) return
  if (!isHapticsEnabled()) return

  try {
    const cap = (window as CapacitorWindow).Capacitor
    const haptics = cap?.Plugins?.Haptics
    if (haptics) {
      const duration = HAPTIC_DURATIONS_MS[effect]
      if (typeof haptics.vibrate === "function") {
        haptics.vibrate({ duration }).catch(() => {
          haptics.impact?.({ style: "HEAVY" }).catch(() => {})
        })
        return
      }
      haptics.impact?.({ style: "HEAVY" }).catch(() => {})
      return
    }
  } catch {
    // fall through to web navigator.vibrate
  }

  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(HAPTIC_PATTERNS[effect])
    } catch {
      // ignore when blocked before user gesture
    }
  }
}

function getAudioBus(): { ctx: AudioContext; bus: AudioNode } | null {
  if (typeof window === "undefined") return null
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return null
      audioCtx = new Ctx()
      bindVisibilityPause()

      // Warm gain boost + brickwall limiter keeps tones audible at normal
      // phone volume without harshness or clipping.
      const boost = audioCtx.createGain()
      boost.gain.setValueAtTime(3.2, audioCtx.currentTime)

      const limiter = audioCtx.createDynamicsCompressor()
      limiter.threshold.setValueAtTime(-1.5, audioCtx.currentTime)
      limiter.knee.setValueAtTime(0, audioCtx.currentTime)
      limiter.ratio.setValueAtTime(20, audioCtx.currentTime)
      limiter.attack.setValueAtTime(0.001, audioCtx.currentTime)
      limiter.release.setValueAtTime(0.08, audioCtx.currentTime)

      boost.connect(limiter)
      limiter.connect(audioCtx.destination)
      masterBus = boost
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {})
    }
    return { ctx: audioCtx, bus: masterBus ?? audioCtx.destination }
  } catch {
    return null
  }
}

function tone(
  ctx: AudioContext,
  bus: AudioNode,
  freqStart: number,
  freqEnd: number,
  duration: number,
  delay = 0,
  gainPeak = 0.7,
  type: OscillatorType = "sine"
) {
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)

  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(bus)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

const MASCOT_SCALE = [260, 290, 320, 345, 370, 405, 330, 390]

export function playMascotBlip(step = 0): void {
  if (typeof document !== "undefined" && document.hidden) return
  if (!isSoundEnabled()) return
  const audio = getAudioBus()
  if (!audio) return
  const { ctx, bus } = audio

  try {
    const base = MASCOT_SCALE[step % MASCOT_SCALE.length]
    const jitter = (Math.random() - 0.5) * 35
    const start = base + jitter
    const end = start * (step % 2 === 0 ? 1.1 : 0.92)
    tone(ctx, bus, start, end, 0.045, 0, 0.85, "sine")
  } catch {
    // ignore audio errors when autoplay is restricted
  }
}

export function playSound(effect: SoundEffect) {
  if (typeof document !== "undefined" && document.hidden) return
  triggerHaptic(effect)

  if (!isSoundEnabled()) return
  const audio = getAudioBus()
  if (!audio) return
  const { ctx, bus } = audio

  try {
    if (effect === "nav") {
      tone(ctx, bus, 300, 210, 0.05, 0, 0.8, "sine")
    } else if (effect === "toggle") {
      tone(ctx, bus, 280, 390, 0.07, 0, 0.9, "sine")
    } else if (effect === "water") {
      tone(ctx, bus, 260, 480, 0.1, 0, 0.95, "sine")
      tone(ctx, bus, 340, 580, 0.095, 0.055, 0.9, "sine")
    } else if (effect === "remove") {
      tone(ctx, bus, 280, 140, 0.1, 0, 0.95, "sine")
      tone(ctx, bus, 180, 110, 0.09, 0.045, 0.85, "sine")
    } else if (effect === "boot") {
      tone(ctx, bus, 293.66, 293.66, 0.15, 0, 0.9, "sine")
      tone(ctx, bus, 440, 440, 0.24, 0.1, 0.95, "sine")
    } else if (effect === "success") {
      tone(ctx, bus, 329.63, 329.63, 0.095, 0, 0.9, "sine")
      tone(ctx, bus, 415.3, 415.3, 0.095, 0.065, 0.9, "sine")
      tone(ctx, bus, 493.88, 493.88, 0.17, 0.13, 1.0, "sine")
    } else if (effect === "mascot") {
      // Animal Crossing-style rapid pitched syllable chatter (warm register)
      const syllables = [260, 320, 290, 360, 310, 390, 340]
      syllables.forEach((baseFreq, idx) => {
        const jitter = (Math.random() - 0.5) * 35
        const start = baseFreq + jitter
        const end = start * (idx % 2 === 0 ? 1.1 : 0.92)
        tone(ctx, bus, start, end, 0.048, idx * 0.052, 0.85, "sine")
      })
    }
  } catch {
    // ignore audio errors when autoplay is restricted
  }
}
