"use client"

// Lightweight Web Audio API UI sound synthesizer + native Capacitor/web
// vibration feedback — zero external audio files, instant playback.

export type SoundEffect = "boot" | "water" | "nav" | "toggle" | "success" | "remove"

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

const HAPTIC_PATTERNS: Record<SoundEffect, number | number[]> = {
  nav: 12,
  toggle: 18,
  water: [20, 30, 25],
  remove: [30, 25, 20],
  success: [20, 40, 35],
  boot: 20,
}

export function triggerHaptic(effect: SoundEffect): void {
  if (typeof window === "undefined") return
  if (!isHapticsEnabled()) return

  try {
    const cap = (window as CapacitorWindow).Capacitor
    const haptics = cap?.Plugins?.Haptics
    if (haptics) {
      if (effect === "success") {
        haptics.notification?.({ type: "SUCCESS" }).catch(() => {})
        return
      }
      if (effect === "remove") {
        haptics.notification?.({ type: "WARNING" }).catch(() => {})
        return
      }
      if (effect === "water" || effect === "boot") {
        haptics.impact?.({ style: "MEDIUM" }).catch(() => {})
        return
      }
      haptics.impact?.({ style: "LIGHT" }).catch(() => {})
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

      // Dynamics compressor + full-scale master gain makes UI tones
      // punchy and clearly audible on phone speakers at normal volume.
      const compressor = audioCtx.createDynamicsCompressor()
      compressor.threshold.setValueAtTime(-16, audioCtx.currentTime)
      compressor.knee.setValueAtTime(12, audioCtx.currentTime)
      compressor.ratio.setValueAtTime(6, audioCtx.currentTime)
      compressor.attack.setValueAtTime(0.003, audioCtx.currentTime)
      compressor.release.setValueAtTime(0.12, audioCtx.currentTime)

      const master = audioCtx.createGain()
      master.gain.setValueAtTime(1.0, audioCtx.currentTime)

      compressor.connect(master)
      master.connect(audioCtx.destination)
      masterBus = compressor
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
  gainPeak = 0.65,
  type: OscillatorType = "triangle"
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

export function playSound(effect: SoundEffect) {
  triggerHaptic(effect)

  if (!isSoundEnabled()) return
  const audio = getAudioBus()
  if (!audio) return
  const { ctx, bus } = audio

  try {
    if (effect === "nav") {
      tone(ctx, bus, 680, 480, 0.045, 0, 0.55, "triangle")
    } else if (effect === "toggle") {
      tone(ctx, bus, 620, 920, 0.065, 0, 0.65, "triangle")
    } else if (effect === "water") {
      tone(ctx, bus, 580, 1180, 0.095, 0, 0.75, "triangle")
      tone(ctx, bus, 880, 1480, 0.09, 0.055, 0.65, "sine")
    } else if (effect === "remove") {
      tone(ctx, bus, 540, 260, 0.09, 0, 0.7, "triangle")
      tone(ctx, bus, 320, 180, 0.08, 0.045, 0.55, "triangle")
    } else if (effect === "boot") {
      tone(ctx, bus, 659.25, 659.25, 0.14, 0, 0.65, "triangle")
      tone(ctx, bus, 987.77, 987.77, 0.22, 0.1, 0.7, "triangle")
    } else if (effect === "success") {
      tone(ctx, bus, 659.25, 659.25, 0.09, 0, 0.65, "triangle")
      tone(ctx, bus, 830.61, 830.61, 0.09, 0.065, 0.65, "triangle")
      tone(ctx, bus, 987.77, 987.77, 0.16, 0.13, 0.75, "triangle")
    }
  } catch {
    // ignore audio errors when autoplay is restricted
  }
}
