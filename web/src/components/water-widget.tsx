"use client"

import { useState, useTransition, useOptimistic } from "react"
import Link from "next/link"
import { Droplet, ChevronRight } from "lucide-react"
import { addWater } from "@/app/water/actions"
import { SegBar } from "@/components/seg-bar"

const QUICK_AMOUNTS = [250, 500, 750] as const

export function WaterWidget({
  consumedMl,
  goalMl,
}: {
  consumedMl: number
  goalMl: number
}) {
  const [pending, startTransition] = useTransition()
  const [customAmount, setCustomAmount] = useState("")

  const [optimisticConsumedMl, addOptimisticConsumedMl] = useOptimistic(
    consumedMl,
    (state, amount: number) => state + amount
  )

  function logAmount(amountMl: number) {
    const formData = new FormData()
    formData.set("amountMl", String(amountMl))
    startTransition(async () => {
      addOptimisticConsumedMl(amountMl)
      await addWater(formData)
    })
  }

  function logCustomAmount() {
    const amount = Number(customAmount)
    if (!Number.isFinite(amount) || amount <= 0) return
    logAmount(amount)
    setCustomAmount("")
  }

  const filled = Math.round(Math.min(1, optimisticConsumedMl / goalMl) * 20)

  return (
    <div className="rounded-card bg-card p-4 shadow-card">
      <div className="flex items-baseline justify-between">
        <p className="flex items-center gap-1.5 label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
          <Droplet size={11} className="text-info" />
          Water
        </p>
        <div className="flex items-center gap-1">
          <p className="font-mono text-sm text-text">
            {(optimisticConsumedMl / 1000).toFixed(2)} / {(goalMl / 1000).toFixed(1)} L
          </p>
          <Link
            href="/timeline"
            aria-label="Edit logged water"
            className="flex size-7 items-center justify-center text-text-faint transition-colors hover:text-text-muted"
          >
            <ChevronRight size={14} />
          </Link>
        </div>
      </div>
      <div className="mt-2">
        <SegBar filled={filled} total={20} color="var(--color-info)" height={8} />
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <div className="flex gap-2">
          {QUICK_AMOUNTS.map((ml) => (
            <button
              key={ml}
              type="button"
              disabled={pending}
              onClick={() => logAmount(ml)}
              className="flex-1 rounded-pill border border-hairline bg-surface py-2 font-mono text-xs text-text transition-all duration-150 hover:bg-card-alt active:scale-95 disabled:opacity-50"
            >
              +{ml} ml
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            step="1"
            min={1}
            max={5000}
            placeholder="Custom ml"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") logCustomAmount()
            }}
            className="min-w-0 flex-1 rounded-pill border border-hairline bg-surface px-3 py-2 font-mono text-xs text-text outline-none [appearance:textfield] focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            disabled={pending || !customAmount}
            onClick={logCustomAmount}
            className="rounded-pill bg-info px-4 py-2 font-mono text-xs font-bold text-bg transition-all duration-150 active:scale-95 disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  )
}
