"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"

export type BuddyMood = "idle" | "sleep" | "sip" | "bloom" | "sun" | "scan" | "celebrate"

// 16x16 theme-adaptive pixel-grid mascot ("Grain Buddy") using CSS color
// tokens so it automatically re-tints across every accent & palette preset.
export function GrainBuddy({
  mood = "idle",
  size = 44,
  className = "",
  triggerNextTip = false,
}: {
  mood?: BuddyMood
  size?: number
  className?: string
  triggerNextTip?: boolean
}) {
  const rootRef = useRef<SVGSVGElement>(null)
  const scanBeamRef = useRef<SVGRectElement>(null)
  const sparkRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      if (mood === "idle" || mood === "sun" || mood === "sleep") {
        gsap.fromTo(
          el,
          { y: 2 },
          {
            y: -7,
            duration: 1.0,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          }
        )
      } else if (mood === "sip" || mood === "celebrate" || mood === "bloom") {
        gsap.fromTo(
          el,
          { scaleY: 0.86, scaleX: 1.1, y: 2 },
          {
            scaleY: 1,
            scaleX: 1,
            y: -7,
            duration: 0.6,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          }
        )
      } else if (mood === "scan" && scanBeamRef.current) {
        gsap.fromTo(
          scanBeamRef.current,
          { attr: { y: 2 } },
          { attr: { y: 13 }, duration: 0.9, repeat: -1, yoyo: true, ease: "sine.inOut" }
        )
      }

      if (sparkRef.current && (mood === "bloom" || mood === "celebrate" || mood === "sip")) {
        gsap.fromTo(
          sparkRef.current,
          { opacity: 0, scale: 0.6, transformOrigin: "center" },
          { opacity: 1, scale: 1.05, duration: 0.5, repeat: -1, yoyo: true, ease: "sine.inOut" }
        )
      }
    })

    return () => mm.revert()
  }, [mood])

  const bodyColor = mood === "sip" ? "var(--color-info)" : "var(--color-accent)"

  return (
    <svg
      ref={rootRef}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      onClick={
        triggerNextTip
          ? () => window.dispatchEvent(new Event("macrograin-next-tip"))
          : undefined
      }
      role={triggerNextTip ? "button" : undefined}
      aria-label={triggerNextTip ? "Next health tip" : undefined}
      aria-hidden={triggerNextTip ? undefined : true}
      className={`shrink-0 outline-none focus:outline-none [-webkit-tap-highlight-color:transparent] select-none ${triggerNextTip ? "cursor-pointer transition-transform active:scale-90" : ""} ${className}`}
    >
      {/* Sprout / leaf stem */}
      <rect x="7" y="1" width="2" height="2" fill={bodyColor} />
      {mood === "bloom" || mood === "celebrate" ? (
        <>
          <rect x="5" y="1" width="2" height="1" fill={bodyColor} />
          <rect x="9" y="1" width="2" height="1" fill={bodyColor} />
        </>
      ) : (
        <rect x="8" y="1" width="2" height="1" fill={bodyColor} />
      )}

      {/* Grain body */}
      <rect x="5" y="3" width="6" height="1" fill={bodyColor} />
      <rect x="4" y="4" width="8" height="2" fill={bodyColor} />
      <rect x="3" y="6" width="10" height="5" fill={bodyColor} />
      <rect x="4" y="11" width="8" height="2" fill={bodyColor} />
      <rect x="5" y="13" width="6" height="1" fill={bodyColor} />

      {/* Little feet */}
      <rect x="5" y="14" width="2" height="1" fill={bodyColor} />
      <rect x="9" y="14" width="2" height="1" fill={bodyColor} />

      {/* Celebrate arms */}
      {mood === "celebrate" && (
        <>
          <rect x="1" y="5" width="2" height="2" fill={bodyColor} />
          <rect x="13" y="5" width="2" height="2" fill={bodyColor} />
        </>
      )}

      {/* Eyes / Expression */}
      {mood === "sleep" ? (
        <>
          <rect x="5" y="8" width="2" height="1" fill="var(--color-bg)" />
          <rect x="9" y="8" width="2" height="1" fill="var(--color-bg)" />
          <rect x="13" y="2" width="2" height="1" fill="var(--color-text-muted)" />
          <rect x="14" y="1" width="1" height="1" fill="var(--color-text-muted)" />
        </>
      ) : mood === "sun" ? (
        <>
          {/* Pixel sunglasses */}
          <rect x="4" y="7" width="3" height="2" fill="var(--color-bg)" />
          <rect x="9" y="7" width="3" height="2" fill="var(--color-bg)" />
          <rect x="7" y="7" width="2" height="1" fill="var(--color-bg)" />
          <rect x="7" y="10" width="2" height="1" fill="var(--color-bg)" />
        </>
      ) : (
        <>
          <rect x="5" y="7" width="1.5" height="2" fill="var(--color-bg)" />
          <rect x="9.5" y="7" width="1.5" height="2" fill="var(--color-bg)" />
          <rect x="7" y="10" width="2" height="1" fill="var(--color-bg)" />
        </>
      )}

      {/* Sparkles for bloom / celebrate / sip */}
      {(mood === "bloom" || mood === "celebrate" || mood === "sip") && (
        <g ref={sparkRef}>
          <rect x="1" y="2" width="1" height="1" fill={bodyColor} />
          <rect x="14" y="3" width="1" height="1" fill={bodyColor} />
          <rect x="2" y="12" width="1" height="1" fill={bodyColor} />
        </g>
      )}

      {/* Scanner beam */}
      {mood === "scan" && (
        <rect
          ref={scanBeamRef}
          x="2"
          y="3"
          width="12"
          height="1"
          fill="var(--color-text)"
          opacity="0.85"
        />
      )}
    </svg>
  )
}
