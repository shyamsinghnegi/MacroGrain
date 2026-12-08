"use client"

import { useOptimistic, useTransition } from "react"
import { Sun } from "lucide-react"
import { toggleMiddaySun } from "@/app/sun/actions"
import { MICRONUTRIENT_TARGETS } from "@/lib/targets"
import { playSound } from "@/lib/sounds"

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
    playSound("toggle")
    const next = !optimisticSun
    const formData = new FormData()
    formData.set("date", dateParam)
    formData.set("checked", String(next))
    startTransition(async () => {
      setOptimisticSun(next)
      try {
        await toggleMiddaySun(formData)
      } catch {
        // revert optimistic state cleanly if D1 fails
      }
    })
  }

  const items = [
    {
      label: "B12 · µg",
      value: vitaminB12Mcg.toFixed(1),
      target: `${MICRONUTRIENT_TARGETS.vitaminB12Mcg}`,
      met: vitaminB12Mcg >= MICRONUTRIENT_TARGETS.vitaminB12Mcg,
    },
    {
      label: "VIT D · IU",
      value: `${Math.round(vitaminDIu + (optimisticSun ? MICRONUTRIENT_TARGETS.vitaminDIu : 0))}`,
      target: `${MICRONUTRIENT_TARGETS.vitaminDIu}`,
      met: vitaminDIu >= MICRONUTRIENT_TARGETS.vitaminDIu || optimisticSun,
    },
    {
      label: "FIBER · g",
      value: `${Math.round(fiberG)}`,
      target: `${MICRONUTRIENT_TARGETS.fiberG}`,
      met: fiberG >= MICRONUTRIENT_TARGETS.fiberG,
    },
    {
      label: "Ω-3 · g",
      value: omega3AlaG.toFixed(1),
      target: `${MICRONUTRIENT_TARGETS.omega3AlaG}`,
      met: omega3AlaG >= MICRONUTRIENT_TARGETS.omega3AlaG,
    },
  ]

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-card bg-card p-3.5 shadow-card">
      <div className="flex items-center justify-between gap-1">
        <p className="label-mono font-doto text-[10px] tracking-[0.14em] text-text-muted uppercase">
          Micros
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={handleSunToggle}
          aria-pressed={optimisticSun}
          className={`flex shrink-0 items-center gap-1 rounded-pill border px-2 py-0.5 font-mono text-[9px] transition-colors ${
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
            className="min-w-0 rounded-input border border-hairline bg-surface px-2 py-1.5"
          >
            <p className="truncate font-mono text-[8px] text-text-faint">{item.label}</p>
            <p className={`truncate font-mono text-[10px] font-semibold ${item.met ? "text-accent" : "text-text"}`}>
              {item.value}
              <span className="font-normal text-text-muted">/{item.target}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
