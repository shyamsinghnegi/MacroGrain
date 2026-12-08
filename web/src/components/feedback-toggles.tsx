"use client"

import { useEffect, useState } from "react"
import { Volume2, VolumeX, Smartphone } from "lucide-react"
import {
  isSoundEnabled,
  setSoundEnabled,
  isHapticsEnabled,
  setHapticsEnabled,
  playSound,
  triggerHaptic,
} from "@/lib/sounds"

export function FeedbackToggles() {
  const [sound, setSound] = useState(true)
  const [haptics, setHaptics] = useState(true)

  useEffect(() => {
    setSound(isSoundEnabled())
    setHaptics(isHapticsEnabled())
  }, [])

  function toggleSound() {
    const next = !sound
    setSound(next)
    setSoundEnabled(next)
    if (next) {
      playSound("toggle")
    } else {
      triggerHaptic("toggle")
    }
  }

  function toggleHaptics() {
    const next = !haptics
    setHaptics(next)
    setHapticsEnabled(next)
    if (next) {
      playSound("toggle")
    } else if (sound) {
      // Play audio toggle confirmation without firing haptics when turning off
      playSound("toggle")
    }
  }

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3.5">
        <div className="flex items-center gap-2">
          {sound ? (
            <Volume2 size={14} className="text-accent" />
          ) : (
            <VolumeX size={14} className="text-text-faint" />
          )}
          <span className="text-sm text-text">Sound effects</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sound}
          onClick={toggleSound}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            sound ? "bg-accent" : "border border-hairline bg-card-alt"
          }`}
        >
          <span
            className={`block size-5 rounded-full bg-bg transition-transform ${
              sound ? "translate-x-5.5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Smartphone
            size={14}
            className={haptics ? "text-accent" : "text-text-faint"}
          />
          <span className="text-sm text-text">Vibration feedback</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={haptics}
          onClick={toggleHaptics}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            haptics ? "bg-accent" : "border border-hairline bg-card-alt"
          }`}
        >
          <span
            className={`block size-5 rounded-full bg-bg transition-transform ${
              haptics ? "translate-x-5.5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </>
  )
}
