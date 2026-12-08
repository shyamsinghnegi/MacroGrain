"use client"

// Lightweight Web Audio API UI sound synthesizer — zero external audio
// files, instant playback, works offline in both PWA and Capacitor APK.

export type SoundEffect = "boot" | "water" | "nav" | "toggle" | "success"

let audioCtx: AudioContext | null = null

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
  gainPeak = 0.08,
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
  const ctx = getCtx()
  if (!ctx) return

  try {
    if (effect === "nav") {
      tone(ctx, 320, 240, 0.04, 0, 0.045, "triangle")
    } else if (effect === "toggle") {
      tone(ctx, 420, 580, 0.055, 0, 0.055, "sine")
    } else if (effect === "water") {
      tone(ctx, 440, 880, 0.09, 0, 0.075, "sine")
      tone(ctx, 660, 1120, 0.08, 0.055, 0.055, "sine")
    } else if (effect === "boot") {
      tone(ctx, 523.25, 523.25, 0.14, 0, 0.06, "sine")
      tone(ctx, 783.99, 783.99, 0.22, 0.11, 0.06, "sine")
    } else if (effect === "success") {
      tone(ctx, 523.25, 523.25, 0.09, 0, 0.055, "sine")
      tone(ctx, 659.25, 659.25, 0.09, 0.07, 0.055, "sine")
      tone(ctx, 783.99, 783.99, 0.16, 0.14, 0.065, "sine")
    }
  } catch {
    // ignore audio errors when autoplay is restricted
  }
}
