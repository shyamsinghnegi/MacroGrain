"use client"

import { Suspense, useEffect, useState, useActionState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { createAiFoodAndLog } from "@/app/log/actions"
import { FieldError } from "@/components/input"
import { Button } from "@/components/button"
import { SourceBadge } from "@/components/source-badge"
import type { FoodPhotoResult } from "@/lib/gemini"

function readStashedResult(): FoodPhotoResult | "invalid" {
  if (typeof window === "undefined") return "invalid"
  const raw = sessionStorage.getItem("mg_ai_photo_result")
  if (!raw) return "invalid"
  try {
    return JSON.parse(raw) as FoodPhotoResult
  } catch {
    return "invalid"
  }
}

export function PhotoConfirmClient() {
  return (
    <Suspense fallback={null}>
      <PhotoConfirmContent />
    </Suspense>
  )
}

function PhotoConfirmContent() {
  const [result] = useState<FoodPhotoResult | "invalid">(readStashedResult)
  const searchParams = useSearchParams()
  const returnTo = searchParams.get("returnTo") || "/scan"
  const type = searchParams.get("type") || "photo"

  if (result === "invalid") {
    return (
      <div className="mx-auto flex min-h-screen w-full flex-col items-center justify-center gap-4 px-4 sm:px-6 pb-28 text-center sm:max-w-xl">
        <p className="text-lg font-semibold text-text">No photo scan found</p>
        <p className="text-sm text-text-muted">
          Start a new scan to estimate a meal from a photo.
        </p>
        <Link href={returnTo} className="rounded-pill bg-text px-5 py-2 text-sm font-medium text-bg">
          Back to scan
        </Link>
      </div>
    )
  }

  return <ConfirmForm estimate={result} returnTo={returnTo} type={type} />
}

function ConfirmForm({ estimate, returnTo, type }: { estimate: FoodPhotoResult; returnTo: string; type: string }) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(createAiFoodAndLog, undefined)

  useEffect(() => {
    if (state?.redirectTo) {
      sessionStorage.removeItem("mg_ai_photo_result")
      router.replace(state.redirectTo)
    }
  }, [state?.redirectTo, router])
  const hasIngredients = Array.isArray(estimate.ingredients) && estimate.ingredients.length > 0
  const [ingredientGrams, setIngredientGrams] = useState<number[]>(() =>
    hasIngredients ? estimate.ingredients!.map((i) => i.grams) : []
  )
  const [portion, setPortion] = useState(() => {
    const match = estimate.portionDescription.match(/(\d+)\s*g/i)
    return match ? match[1] : "250"
  })

  const basePortion = Number(estimate.portionDescription.match(/(\d+)\s*g/i)?.[1]) || 250
  const portionValue = hasIngredients
    ? Math.max(1, Math.round(ingredientGrams.reduce((s, g) => s + (Number.isFinite(g) ? g : 0), 0)))
    : Math.max(1, Number(portion) || 0)

  const scale = hasIngredients ? 1 : portionValue / basePortion
  const isLow = estimate.confidence === "low"

  const totals = hasIngredients
    ? estimate.ingredients!.reduce(
        (acc, ing, idx) => {
          const g = Math.max(0, ingredientGrams[idx] ?? ing.grams)
          const r = g / 100
          acc.calories += ing.per100g.calories * r
          acc.protein += ing.per100g.protein * r
          acc.carbs += ing.per100g.carbs * r
          acc.fat += ing.per100g.fat * r
          if (ing.per100g.fiber != null) {
            acc.fiber = (acc.fiber ?? 0) + ing.per100g.fiber * r
          }
          if (ing.per100g.vitaminB12Mcg != null) {
            acc.vitaminB12Mcg = (acc.vitaminB12Mcg ?? 0) + ing.per100g.vitaminB12Mcg * r
          }
          if (ing.per100g.vitaminDIu != null) {
            acc.vitaminDIu = (acc.vitaminDIu ?? 0) + ing.per100g.vitaminDIu * r
          }
          if (ing.per100g.omega3AlaG != null) {
            acc.omega3AlaG = (acc.omega3AlaG ?? 0) + ing.per100g.omega3AlaG * r
          }
          return acc
        },
        {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: null as number | null,
          vitaminB12Mcg: null as number | null,
          vitaminDIu: null as number | null,
          omega3AlaG: null as number | null,
        }
      )
    : {
        calories: estimate.caloriesEstimate * scale,
        protein: estimate.proteinEstimate * scale,
        carbs: estimate.carbsEstimate * scale,
        fat: estimate.fatEstimate * scale,
        fiber: estimate.fiberEstimate != null ? estimate.fiberEstimate * scale : null,
        vitaminB12Mcg: estimate.vitaminB12McgEstimate != null ? estimate.vitaminB12McgEstimate * scale : null,
        vitaminDIu: estimate.vitaminDIuEstimate != null ? estimate.vitaminDIuEstimate * scale : null,
        omega3AlaG: estimate.omega3AlaGEstimate != null ? estimate.omega3AlaGEstimate * scale : null,
      }

  return (
    <div className="mx-auto flex w-full flex-col gap-5 px-4 sm:px-6 pt-16 pb-28 sm:max-w-xl">
      <div className="flex items-center justify-between">
        <Link href={returnTo} className="font-mono text-lg text-text-muted">
          ←
        </Link>
        <p className="text-base font-semibold text-text">Confirm entry</p>
        <SourceBadge source={type === "text" ? "ai_text" : "ai_photo"} />
      </div>

      <div className="flex items-center gap-3.5">
        <div className="size-16 shrink-0 rounded-card bg-[repeating-linear-gradient(45deg,var(--color-card-alt)_0_5px,var(--color-surface)_5px_10px)]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold text-text">{estimate.name}</p>
          <p className="text-sm text-text-muted">
            estimated from {type === "text" ? "text" : "photo"} · {estimate.portionDescription}
          </p>
        </div>
      </div>

      <div
        className={`flex items-center gap-2.5 rounded-card border-[1.5px] px-3.5 py-3 ${
          isLow ? "border-warning/40 bg-warning/10" : "border-accent/25 bg-accent/8"
        }`}
      >
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 w-4 rounded-[2px] ${
                isLow ? (i === 0 ? "bg-warning" : "bg-hairline") : "bg-accent"
              }`}
            />
          ))}
        </div>
        <p
          className={`font-mono text-xs tracking-wide uppercase ${
            isLow ? "text-warning" : "text-accent"
          }`}
        >
          {isLow ? "Low confidence · verify values" : "High confidence"}
        </p>
      </div>

      {estimate.notes && (
        <p className="text-sm leading-relaxed text-text-muted">{estimate.notes}</p>
      )}

      <form action={formAction} className="flex flex-col gap-5">
        <input type="hidden" name="name" value={estimate.name} />
        <input type="hidden" name="returnTo" value="/" />

        {hasIngredients ? (
          <div className="flex flex-col gap-2 rounded-card border border-hairline bg-card p-3.5">
            <div className="flex items-center justify-between">
              <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
                Ingredients ({portionValue} g total)
              </p>
              <span className="font-mono text-[10px] text-text-faint">IFCT / USDA / OFF</span>
            </div>
            <div className="flex flex-col divide-y divide-hairline">
              {estimate.ingredients!.map((ing, idx) => (
                <div key={`${ing.displayName}-${idx}`} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-text">{ing.displayName}</p>
                    <p className="truncate font-mono text-[10px] text-text-faint">
                      <span className="mr-1.5 rounded bg-card-alt px-1.5 py-0.5 text-[9px] text-accent uppercase">
                        {ing.source}
                      </span>
                      {ing.matchedName}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="1"
                      value={ingredientGrams[idx] ?? ing.grams}
                      onChange={(e) => {
                        const nextVal = Math.max(0, Number(e.target.value) || 0)
                        setIngredientGrams((prev) => prev.map((v, i) => (i === idx ? nextVal : v)))
                      }}
                      className="w-14 rounded-input border border-hairline bg-surface px-2 py-1 text-right font-mono text-xs text-text outline-none focus:border-accent"
                    />
                    <span className="font-mono text-xs text-text-muted">g</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-card border border-hairline bg-card px-4 py-3.5">
            <div>
              <p className="text-xs text-text-muted">Portion</p>
              <div className="mt-0.5 flex items-baseline gap-1">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={1}
                  value={portion}
                  onChange={(e) => setPortion(e.target.value)}
                  className="w-16 bg-transparent font-mono text-base text-text outline-none"
                />
                <span className="font-mono text-sm text-text-muted">g</span>
              </div>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setPortion(String(Math.max(1, portionValue - 25)))}
                className="flex size-9 items-center justify-center rounded-input border border-hairline text-lg text-text"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setPortion(String(portionValue + 25))}
                className="flex size-9 items-center justify-center rounded-input bg-text text-lg text-bg"
              >
                +
              </button>
            </div>
          </div>
        )}
        <input type="hidden" name="portionG" value={portionValue} />
        <FieldError message={state?.errors?.portionG?.[0]} />
        <FieldError message={state?.errors?.name?.[0]} />

        <div className={`rounded-hero p-5 ${isLow ? "border border-warning/25 bg-surface" : "bg-surface shadow-hero"}`}>
          <div className="mb-4 flex items-baseline justify-between">
            <p className="label-mono font-doto text-[11px] tracking-[0.2em] text-text-faint uppercase">
              Calories{isLow ? " · est" : ""}
            </p>
            <p className="flex items-baseline gap-1.5">
              {isLow && <span className="font-mono text-base text-warning">≈</span>}
              <span className="font-doto text-4xl font-black text-text">
                {Math.round(totals.calories)}
              </span>
            </p>
          </div>
          <input type="hidden" name="calories" value={totals.calories} />
          <div className="flex flex-col gap-3.5">
            {(
              [
                ["Protein", "protein", totals.protein, "var(--color-protein)"],
                ["Carbs", "carbs", totals.carbs, "var(--color-carbs)"],
                ["Fat", "fat", totals.fat, "var(--color-fat)"],
              ] as const
            ).map(([label, field, value, color]) => (
              <div key={field}>
                <div className="mb-1.5 flex justify-between">
                  <span className="text-sm" style={{ color }}>
                    {label}
                  </span>
                  <span className={`font-mono text-sm ${isLow ? "text-warning" : "text-text"}`}>
                    {isLow && "≈ "}
                    {value.toFixed(1)} g
                  </span>
                </div>
                <input type="hidden" name={field} value={value} />
              </div>
            ))}
          </div>

          {(totals.fiber != null || totals.vitaminB12Mcg != null || totals.vitaminDIu != null || totals.omega3AlaG != null) && (
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-hairline pt-3 font-mono text-[11px] text-text-muted">
              {totals.fiber != null && <span>Fiber: {totals.fiber.toFixed(1)} g</span>}
              {totals.vitaminB12Mcg != null && <span>B12: {totals.vitaminB12Mcg.toFixed(2)} mcg</span>}
              {totals.vitaminDIu != null && <span>Vit D: {Math.round(totals.vitaminDIu)} IU</span>}
              {totals.omega3AlaG != null && <span>Omega-3: {totals.omega3AlaG.toFixed(2)} g</span>}
            </div>
          )}

          {totals.fiber != null && <input type="hidden" name="fiber" value={totals.fiber} />}
          {totals.vitaminB12Mcg != null && <input type="hidden" name="vitaminB12Mcg" value={totals.vitaminB12Mcg} />}
          {totals.vitaminDIu != null && <input type="hidden" name="vitaminDIu" value={totals.vitaminDIu} />}
          {totals.omega3AlaG != null && <input type="hidden" name="omega3AlaG" value={totals.omega3AlaG} />}
        </div>

        <div className="flex gap-3">
          <Link
            href={returnTo}
            className="flex-1 rounded-pill border-[1.5px] border-hairline py-4 text-center text-sm font-semibold text-text"
          >
            Discard
          </Link>
          <Button type="submit" variant="accent" disabled={pending} className="flex-1 py-4">
            {pending ? "Saving…" : "Verify & add"}
          </Button>
        </div>
        {state?.message && <p className="text-center text-sm text-warning">{state.message}</p>}
      </form>
    </div>
  )
}
