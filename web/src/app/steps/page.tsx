import { auth } from "@/auth"
import { db } from "@/db"
import { activityLogs, profiles, weightLogs } from "@/db/schema"
import { asc, desc, eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Footprints } from "lucide-react"
import { dayBounds, toDateParam } from "@/lib/dates"
import { activityLevelFromSteps, estimateStepCalories } from "@/lib/targets"
import { StepChart } from "@/components/step-chart"
import { SegBar } from "@/components/seg-bar"
import { ToastFromParam } from "@/components/toast"
import { LogStepsForm } from "./log-steps-form"

const STEP_GOAL = 8000
const ranges = { "7D": 7, "30D": 30 } as const
type Range = keyof typeof ranges

const TIER_LABEL = {
  sedentary: "Sedentary",
  light: "Light",
  moderate: "Moderate",
  active: "Active",
  very_active: "Very Active",
} as const

export default async function StepsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>
}) {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/")
  }

  const { range: rangeParam } = await searchParams
  const range: Range = rangeParam && rangeParam in ranges ? (rangeParam as Range) : "7D"

  const [entries, profile, latestWeight] = await Promise.all([
    db.query.activityLogs.findMany({
      where: eq(activityLogs.userId, session.user.id),
      orderBy: asc(activityLogs.date),
    }),
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.weightLogs.findFirst({
      where: eq(weightLogs.userId, session.user.id),
      orderBy: desc(weightLogs.date),
    }),
  ])

  const tz = profile?.timezone ?? "UTC"
  const todayParam = toDateParam(new Date(), tz)
  const { startOfDay } = dayBounds(new Date(), tz)
  const weightKg = latestWeight?.weightKg ?? 70

  const stepsByDate = new Map(entries.map((e) => [e.date, e.steps]))
  const todaySteps = stepsByDate.get(todayParam) ?? 0
  const todayBurn = estimateStepCalories(todaySteps, weightKg)
  const todayTier = TIER_LABEL[activityLevelFromSteps(todaySteps)]
  const blocksFilled = Math.round(Math.min(1, todaySteps / STEP_GOAL) * 24)

  const rangeDays = ranges[range]
  const rangeStart = new Date(startOfDay.getTime() - (rangeDays - 1) * 86_400_000)
  const chartDays = Array.from({ length: rangeDays }, (_, i) => {
    const d = new Date(rangeStart.getTime() + i * 86_400_000)
    const key = toDateParam(d, tz)
    return { date: key, steps: stepsByDate.get(key) ?? 0 }
  })

  const avgSteps =
    entries.length > 0
      ? Math.round(entries.reduce((sum, e) => sum + e.steps, 0) / entries.length)
      : 0

  return (
    <div className="mx-auto flex w-full flex-col gap-6 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <ToastFromParam />
      <div className="flex items-center gap-3.5">
        <Link href="/" className="font-mono text-lg text-text-muted">
          ←
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-text">
          <Footprints size={20} className="text-accent" />
          Daily Steps
        </h1>
      </div>

      <div className="rounded-hero bg-surface p-6 shadow-hero">
        <div className="flex items-baseline justify-between">
          <p className="label-mono font-doto text-[11px] tracking-[0.18em] text-text-muted uppercase">
            Today
          </p>
          <span className="font-mono text-xs text-accent uppercase">{todayTier}</span>
        </div>
        <p className="mt-2 font-doto text-5xl font-black text-text">
          {todaySteps.toLocaleString()}
          <span className="ml-2 font-sans text-lg font-normal text-text-muted">
            / {STEP_GOAL.toLocaleString()}
          </span>
        </p>
        <div className="mt-2 flex items-center gap-3 font-mono text-xs text-text-muted">
          <span>~{todayBurn} kcal burned</span>
          {avgSteps > 0 && (
            <span className="text-text-faint">· avg {avgSteps.toLocaleString()}/day</span>
          )}
        </div>
        <div className="mt-4">
          <SegBar filled={blocksFilled} total={24} color="var(--color-accent)" />
        </div>
      </div>

      <LogStepsForm currentSteps={todaySteps} />

      <div className="rounded-hero bg-surface p-5 shadow-hero">
        <div className="flex items-center justify-between">
          <p className="label-mono font-doto text-[10px] tracking-[0.2em] text-text-muted uppercase">
            Steps vs 8,000 goal
          </p>
          <div className="flex gap-1.5">
            {(Object.keys(ranges) as Range[]).map((r) => (
              <Link
                key={r}
                href={`/steps?range=${r}`}
                className={`rounded-pill px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  r === range ? "bg-text text-bg" : "bg-card text-text-muted"
                }`}
              >
                {r}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <StepChart days={chartDays} goal={STEP_GOAL} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-faint uppercase">
          Daily history
        </p>
        {entries.length === 0 ? (
          <div className="rounded-card border border-dashed border-hairline bg-card p-4 text-center">
            <p className="text-sm text-text-muted">
              No daily step entries yet. Sync Health Connect or log today&apos;s steps above.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-hairline rounded-card border border-hairline bg-card">
            {[...entries].reverse().map((entry) => {
              const tier = TIER_LABEL[activityLevelFromSteps(entry.steps)]
              const kcal = estimateStepCalories(entry.steps, weightKg)
              const dateLabel = new Date(`${entry.date}T00:00:00.000Z`).toLocaleDateString(
                "en-US",
                {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                }
              )
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-text">{dateLabel}</p>
                    <p className="font-mono text-[11px] text-text-muted">
                      {tier} · ~{kcal} kcal
                    </p>
                  </div>
                  <p
                    className={`font-doto text-xl font-bold ${
                      entry.steps >= STEP_GOAL ? "text-accent" : "text-text"
                    }`}
                  >
                    {entry.steps.toLocaleString()}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
