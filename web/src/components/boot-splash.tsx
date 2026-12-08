"use client"

import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { GrainBuddy } from "./grain-buddy"
import { playSound } from "@/lib/sounds"

// Seamless handoff from the static OS PWA splash screen into an animated
// hardware boot sequence (once per browser session, ~550ms total).
export function BootSplash() {
  const [visible, setVisible] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const wordmarkRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (sessionStorage.getItem("mg_booted")) return

    sessionStorage.setItem("mg_booted", "1")
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(true)
  }, [])

  useEffect(() => {
    if (!visible || !overlayRef.current || !wordmarkRef.current) return

    const tl = gsap.timeline({
      onStart: () => playSound("boot"),
      onComplete: () => setVisible(false),
    })

    tl.fromTo(
      wordmarkRef.current,
      { autoAlpha: 0, y: 8 },
      { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }
    ).to(overlayRef.current, {
      autoAlpha: 0,
      duration: 0.28,
      delay: 0.22,
      ease: "power2.inOut",
    })

    return () => {
      tl.kill()
    }
  }, [visible])

  if (!visible) return null

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#0a0a0a]"
      aria-hidden="true"
    >
      <GrainBuddy mood="bloom" size={64} />
      <div ref={wordmarkRef} className="text-center opacity-0">
        <p className="font-doto text-2xl font-black tracking-tight text-[#ededed]">
          MACRO<span className="text-[#c6f24d]">GRAIN</span>
        </p>
        <p className="mt-1 font-mono text-[10px] tracking-[0.2em] text-[#9e9e9e] uppercase">
          macro engine · online
        </p>
      </div>
    </div>
  )
}
