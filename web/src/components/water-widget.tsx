"use client"

import { useState, useTransition, useOptimistic } from "react"
import Link from "next/link"
import { Droplet, ChevronRight } from "lucide-react"
import { addWater } from "@/app/water/actions"
import { SegBar } from "@/components/seg-bar"
import { playSound } from "@/lib/sounds"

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
    playSound("water")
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

  const filled = Math.round(Math.min(1, optimisticConsumedMl / goalMl) * 12)

  return (
    <div className="flex h-full flex-col justify-between rounded-card bg-card p-3.5 shadow-card">
      <div>
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1 label-mono font-doto text-[10px] tracking-[0.16em] text-text-muted uppercase">
            <Droplet size={11} className="text-info" />
            Water
          </p>
          <Link
            href="/timeline"
            prefetch={false}
            aria-label="Edit logged water"
            className="flex size-5 items-center justify-center text-text-faint transition-colors hover:text-text-muted"
          >
            <ChevronRight size={13} />
          </Link>
        </div>
        <p className="mt-1 font-mono text-xs font-semibold text-text">
          {(optimisticConsumedMl / 1000).toFixed(2)}
          <span className="ml-0.5 font-normal text-text-muted">
            / {(goalMl / 1000).toFixed(1)}L
          </span>
        </p>
        <div className="mt-2">
          <SegBar filled={filled} total={12} color="var(--color-info)" height={6} gap={2} />
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-1">
          {QUICK_AMOUNTS.map((ml) => (
            <button
              key={ml}
              type="button"
              disabled={pending}
              onClick={() => logAmount(ml)}
              className="rounded-pill border border-hairline bg-surface py-1.5 font-mono text-[10px] text-text transition-all duration-150 hover:bg-card-alt active:scale-95 disabled:opacity-50"
            >
              +{ml}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <input
            type="number"
            inputMode="decimal"
            step="1"
            min={1}
            max={5000}
            placeholder="ml"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") logCustomAmount()
            }}
            className="min-w-0 flex-1 rounded-pill border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-text outline-none [appearance:textfield] focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            disabled={pending || !customAmount}
            onClick={logCustomAmount}
            className="rounded-pill bg-info px-2.5 py-1 font-mono text-[10px] font-bold text-bg transition-all duration-150 active:scale-95 disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  )
}
