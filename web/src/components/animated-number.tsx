"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"

export function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prevRef = useRef(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = String(Math.round(value))
      prevRef.current = value
      return
    }

    const obj = { n: prevRef.current }
    const tween = gsap.to(obj, {
      n: value,
      duration: 0.45,
      ease: "power2.out",
      onUpdate: () => {
        if (el) el.textContent = String(Math.round(obj.n))
      },
      onComplete: () => {
        prevRef.current = value
      },
    })

    return () => {
      tween.kill()
    }
  }, [value])

  return <span ref={ref}>{Math.round(value)}</span>
}
