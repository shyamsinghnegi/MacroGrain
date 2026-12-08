"use client"

// Lightweight Web Audio API UI sound synthesizer + vibration feedback —
// zero external audio files, instant playback, works in PWA and Capacitor APK.

export type SoundEffect = "boot" | "water" | "nav" | "toggle" | "success" | "remove"

const SOUND_KEY = "macrograin_sound_enabled"
const HAPTICS_KEY = "macrograin_haptics_enabled"

let audioCtx: AudioContext | null = null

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
  nav: 10,
  toggle: 15,
  water: [18, 28, 22],
  remove: [26, 20, 16],
  success: [16, 36, 28],
  boot: 16,
}

export function triggerHaptic(effect: SoundEffect): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return
  if (!isHapticsEnabled()) return
  try {
    navigator.vibrate(HAPTIC_PATTERNS[effect])
  } catch {
    // ignore when blocked before user gesture
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return null
      audioCtx = new Ctx()
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {})
    }
    return audioCtx
  } catch {
    return null
  }
}

function tone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  delay = 0,
  gainPeak = 0.24,
  type: OscillatorType = "sine"
) {
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export function playSound(effect: SoundEffect) {
  triggerHaptic(effect)

  if (!isSoundEnabled()) return
  const ctx = getCtx()
  if (!ctx) return

  try {
    if (effect === "nav") {
      tone(ctx, 320, 240, 0.045, 0, 0.2, "triangle")
    } else if (effect === "toggle") {
      tone(ctx, 420, 580, 0.06, 0, 0.24, "sine")
    } else if (effect === "water") {
      tone(ctx, 440, 880, 0.095, 0, 0.28, "sine")
      tone(ctx, 660, 1120, 0.085, 0.055, 0.24, "sine")
    } else if (effect === "remove") {
      tone(ctx, 380, 190, 0.09, 0, 0.26, "triangle")
      tone(ctx, 210, 130, 0.07, 0.045, 0.18, "sine")
    } else if (effect === "boot") {
      tone(ctx, 523.25, 523.25, 0.14, 0, 0.24, "sine")
      tone(ctx, 783.99, 783.99, 0.22, 0.11, 0.26, "sine")
    } else if (effect === "success") {
      tone(ctx, 523.25, 523.25, 0.09, 0, 0.24, "sine")
      tone(ctx, 659.25, 659.25, 0.09, 0.07, 0.24, "sine")
      tone(ctx, 783.99, 783.99, 0.16, 0.14, 0.28, "sine")
    }
  } catch {
    // ignore audio errors when autoplay is restricted
  }
}
