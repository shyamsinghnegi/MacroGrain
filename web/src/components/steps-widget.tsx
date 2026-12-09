import Link from "next/link"
import { Footprints } from "lucide-react"
import { activityLevelFromSteps, estimateStepCalories } from "@/lib/targets"

const STEP_GOAL = 8000

const TIER_LABEL = {
  sedentary: "Sedentary",
  light: "Light",
  moderate: "Moderate",
  active: "Active",
  very_active: "Very Active",
} as const

export function StepsWidget({
  steps,
  weightKg,
}: {
  steps: number
  weightKg: number
}) {
  const pct = Math.min(1, steps / STEP_GOAL)
  const burnedKcal = estimateStepCalories(steps, weightKg)
  const tier = TIER_LABEL[activityLevelFromSteps(steps)]

  const radius = 28
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - pct)

  return (
    <Link
      href="/steps"
      prefetch={false}
      className="flex h-full flex-col justify-between rounded-card bg-card p-3.5 shadow-card transition-opacity active:opacity-80"
    >
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1 label-mono font-doto text-[10px] tracking-[0.16em] text-text-muted uppercase">
          <Footprints size={11} className="text-accent" />
          Steps →
        </p>
        <span className="font-mono text-[9px] text-text-faint uppercase">{tier}</span>
      </div>

      <div className="my-2 flex items-center justify-center">
        <div className="relative flex size-[72px] items-center justify-center">
          <svg className="size-full -rotate-90" viewBox="0 0 72 72">
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="var(--color-hairline)"
              strokeWidth="6"
            />
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-xs font-bold text-text">
              {steps.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-baseline justify-between font-mono text-[10px]">
        <span className="text-text-faint">/ 8,000</span>
        <span className="text-accent">~{burnedKcal} kcal</span>
      </div>
    </Link>
  )
}
