"use client"

import { useOptimistic, useTransition } from "react"
import Link from "next/link"
import { Sun } from "lucide-react"
import { toggleMiddaySun } from "@/app/sun/actions"
import { MICRONUTRIENT_TARGETS } from "@/lib/targets"

export function MicronutrientStrip({
  fiberG,
  vitaminB12Mcg,
  vitaminDIu,
  omega3AlaG,
  middaySunDone,
  dateParam,
}: {
  fiberG: number
  vitaminB12Mcg: number
  vitaminDIu: number
  omega3AlaG: number
  middaySunDone: boolean
  dateParam: string
}) {
  const [pending, startTransition] = useTransition()
  const [optimisticSun, setOptimisticSun] = useOptimistic(middaySunDone, (_s, next: boolean) => next)

  function handleSunToggle() {
    const next = !optimisticSun
    const formData = new FormData()
    formData.set("date", dateParam)
    formData.set("checked", String(next))
    startTransition(async () => {
      setOptimisticSun(next)
      await toggleMiddaySun(formData)
    })
  }

  const items = [
    {
      label: "B12",
      value: vitaminB12Mcg.toFixed(1),
      target: `${MICRONUTRIENT_TARGETS.vitaminB12Mcg}µg`,
      met: vitaminB12Mcg >= MICRONUTRIENT_TARGETS.vitaminB12Mcg,
    },
    {
      label: "VIT D",
      value: `${Math.round(vitaminDIu)}`,
      target: `${MICRONUTRIENT_TARGETS.vitaminDIu}IU`,
      met: vitaminDIu >= MICRONUTRIENT_TARGETS.vitaminDIu || optimisticSun,
    },
    {
      label: "FIBER",
      value: `${Math.round(fiberG)}`,
      target: `${MICRONUTRIENT_TARGETS.fiberG}g`,
      met: fiberG >= MICRONUTRIENT_TARGETS.fiberG,
    },
    {
      label: "Ω-3",
      value: omega3AlaG.toFixed(1),
      target: `${MICRONUTRIENT_TARGETS.omega3AlaG}g`,
      met: omega3AlaG >= MICRONUTRIENT_TARGETS.omega3AlaG,
    },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-card bg-card p-3.5 shadow-card">
      <div className="flex items-center justify-between gap-1">
        <Link
          href="/macros"
          className="label-mono font-doto text-[10px] tracking-[0.14em] text-text-muted uppercase hover:text-text"
        >
          Micros →
        </Link>
        <button
          type="button"
          disabled={pending}
          onClick={handleSunToggle}
          aria-pressed={optimisticSun}
          className={`flex items-center gap-1 rounded-pill border px-2 py-0.5 font-mono text-[9px] transition-colors ${
            optimisticSun
              ? "border-accent/50 bg-accent/15 text-accent"
              : "border-hairline bg-surface text-text-muted hover:text-text"
          }`}
        >
          <Sun size={10} />
          +15m
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-input border border-hairline bg-surface px-2 py-1.5"
          >
            <p className="font-mono text-[8px] text-text-faint">{item.label}</p>
            <p className={`font-mono text-[11px] font-semibold ${item.met ? "text-accent" : "text-text"}`}>
              {item.value}
              <span className="ml-0.5 text-[9px] font-normal text-text-muted">/{item.target}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
