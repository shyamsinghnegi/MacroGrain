"use client"

import { useEffect, useState } from "react"
import { playMascotBlip, triggerHaptic } from "@/lib/sounds"

const HEALTH_TIPS = [
  "Aim for 25–35g protein per meal to stay fuller longer.",
  "Drink a glass of water before meals to aid hydration & satiety.",
  "15 mins of morning sun helps top up Vitamin D naturally.",
  "Pair iron-rich greens with lemon for better absorption.",
  "30g+ daily fiber supports gut health and steady energy.",
  "A 10-min walk after dinner blunts post-meal glucose spikes.",
  "Omega-3s from walnuts, flax, or fish support recovery.",
  "7–9 hours of sleep keeps hunger hormones (ghrelin) balanced.",
  "Log foods right after eating so nothing slips through the cracks.",
  "Consistency beats perfection — even rough logs build awareness.",
  "Spread protein evenly across breakfast, lunch, and dinner.",
  "Swap sugary drinks for sparkling water or black coffee.",
  "8,000+ daily steps quietly add 250–350 kcal of NEAT burn.",
  "Slow down while eating — fullness signals take ~15 minutes.",
]

export function MascotTipBubble() {
  const [index, setIndex] = useState(0)
  const [typedLen, setTypedLen] = useState(0)

  const tip = HEALTH_TIPS[index]

  useEffect(() => {
    const rotateId = setInterval(() => {
      if (document.hidden) return
      setIndex((prev) => (prev + 1) % HEALTH_TIPS.length)
      setTypedLen(0)
    }, 20_000)
    const onNextTip = () => {
      if (document.hidden) return
      triggerHaptic("mascot")
      setIndex((prev) => (prev + 1) % HEALTH_TIPS.length)
      setTypedLen(0)
    }
    window.addEventListener("macrograin-next-tip", onNextTip)
    return () => {
      clearInterval(rotateId)
      window.removeEventListener("macrograin-next-tip", onNextTip)
    }
  }, [])

  useEffect(() => {
    const typeId = setInterval(() => {
      if (document.hidden) return
      setTypedLen((len) => {
        if (len >= tip.length) {
          clearInterval(typeId)
          return len
        }
        const next = len + 1
        const ch = tip[next - 1]
        if (next % 2 === 1 && /[a-z0-9]/i.test(ch)) {
          playMascotBlip(next)
        }
        return next
      })
    }, 28)
    return () => clearInterval(typeId)
  }, [tip])

  function nextTip() {
    triggerHaptic("mascot")
    setIndex((prev) => (prev + 1) % HEALTH_TIPS.length)
    setTypedLen(0)
  }

  return (
    <button
      type="button"
      onClick={nextTip}
      aria-label="Next health tip"
      className="relative flex min-h-[54px] max-w-[240px] items-center rounded-hero border border-hairline bg-surface/95 px-3.5 py-2.5 text-left shadow-card transition-transform active:scale-95 sm:max-w-[280px] md:max-w-xl md:flex-1"
    >
      <p className="font-mono text-xs leading-snug font-semibold text-text">
        {tip.slice(0, typedLen)}
        {typedLen < tip.length && (
          <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-accent align-middle" />
        )}
      </p>
      <span
        aria-hidden="true"
        className="absolute -bottom-1.5 right-6 size-3 rotate-45 border-r border-b border-hairline bg-surface/95 md:right-auto md:left-32"
      />
    </button>
  )
}
