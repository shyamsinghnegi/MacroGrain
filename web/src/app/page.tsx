import { Suspense } from "react"
import { auth, signIn } from "@/auth"
import { db } from "@/db"
import { foodLogs, profiles, weightLogs, sunLogs, activityLogs } from "@/db/schema"
import { and, eq, gte, lt, sum, desc } from "drizzle-orm"
import Link from "next/link"
import { redirect } from "next/navigation"
import { resolveTarget, dailyMacroTargets } from "@/lib/targets"
import { dayBounds, toDateParam } from "@/lib/dates"
import { buttonClass } from "@/components/button"
import { SegBar } from "@/components/seg-bar"
import { Settings } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { Onboarding } from "@/components/onboarding"
import { DitherBg } from "@/components/dither-bg"
import { CalorieChart } from "@/components/calorie-chart"
import { WaterWidget } from "@/components/water-widget"
import { todayWaterTotal } from "@/app/water/actions"
import { OnboardingCookieSync } from "@/components/onboarding-cookie-sync"
import { MicronutrientStrip } from "@/components/micronutrient-strip"
import { GrainBuddy, type BuddyMood } from "@/components/grain-buddy"
import { AnimatedNumber } from "@/components/animated-number"

async function signInWithGoogle() {
  "use server"
  await signIn("google")
}

const chartRanges = { "7D": 7, "30D": 30 } as const
type ChartRange = keyof typeof chartRanges

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ chart?: string }>
}) {
  const session = await auth()

  if (!session?.user?.id) {
    return <Onboarding createAccount={signInWithGoogle} logIn={signInWithGoogle} />
  }

  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.userId, session.user.id),
  })

  if (!profile) {
    redirect("/profile/edit")
  }

  const { chart: chartParam } = await searchParams
  const chartRange: ChartRange =
    chartParam && chartParam in chartRanges ? (chartParam as ChartRange) : "7D"

  const tz = profile.timezone
  const { startOfDay, startOfNextDay } = dayBounds(new Date(), tz)
  const todayDateParam = toDateParam(new Date(), tz)

  const rangeDays = chartRanges[chartRange]
  const rangeStart = new Date(startOfDay.getTime() - (rangeDays - 1) * 86_400_000)

  const [todayTotalsResult, latestWeight, waterConsumedMl, todaySun, todayActivity] = await Promise.all([
    db
      .select({
        calories: sum(foodLogs.calories),
        protein: sum(foodLogs.protein),
        carbs: sum(foodLogs.carbs),
        fat: sum(foodLogs.fat),
        fiber: sum(foodLogs.fiber),
        vitaminB12Mcg: sum(foodLogs.vitaminB12Mcg),
        vitaminDIu: sum(foodLogs.vitaminDIu),
        omega3AlaG: sum(foodLogs.omega3AlaG),
      })
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, session.user.id),
          gte(foodLogs.datetime, startOfDay),
          lt(foodLogs.datetime, startOfNextDay)
        )
      ),
    db.query.weightLogs.findFirst({
      where: eq(weightLogs.userId, session.user.id),
      orderBy: desc(weightLogs.date),
    }),
    todayWaterTotal(session.user.id, startOfDay, startOfNextDay),
    db.query.sunLogs.findFirst({
      where: and(eq(sunLogs.userId, session.user.id), eq(sunLogs.date, todayDateParam)),
    }),
    db.query.activityLogs.findFirst({
      where: and(eq(activityLogs.userId, session.user.id), eq(activityLogs.date, todayDateParam)),
    }),
  ])
  const todayTotals = todayTotalsResult[0]

  const consumed = {
    calories: Number(todayTotals?.calories ?? 0),
    protein: Number(todayTotals?.protein ?? 0),
    carbs: Number(todayTotals?.carbs ?? 0),
    fat: Number(todayTotals?.fat ?? 0),
    fiber: Number(todayTotals?.fiber ?? 0),
    vitaminB12Mcg: Number(todayTotals?.vitaminB12Mcg ?? 0),
    vitaminDIu: Number(todayTotals?.vitaminDIu ?? 0),
    omega3AlaG: Number(todayTotals?.omega3AlaG ?? 0),
  }

  const hasLoggedToday = consumed.calories > 0

  const target = resolveTarget(profile, latestWeight?.weightKg)
  const remaining = target - consumed.calories

  const calorieBlocksFilled = Math.round(
    Math.min(1, consumed.calories / target) * 26
  )

  const macroTargets = dailyMacroTargets(target, latestWeight?.weightKg ?? 70)

  const buddyMood: BuddyMood = todaySun
    ? "sun"
    : consumed.protein >= macroTargets.proteinG
      ? "celebrate"
      : waterConsumedMl >= profile.waterGoalMl
        ? "bloom"
        : "idle"

  const macros = [
    { label: "PROTEIN", value: consumed.protein, limit: macroTargets.proteinG, color: "var(--color-protein)" },
    { label: "CARBS", value: consumed.carbs, limit: macroTargets.carbsG, color: "var(--color-carbs)" },
    { label: "FAT", value: consumed.fat, limit: macroTargets.fatG, color: "var(--color-fat)" },
  ]

  const todayLabel = new Date()
    .toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: tz })
    .toUpperCase()
    .replace(",", " ·")

  // (Moved into AsyncCalorieChart)

  return (
    <div className="relative mx-auto flex min-h-screen w-full flex-col gap-8 overflow-hidden pt-16 pb-36 sm:max-w-xl">
      <DitherBg height={430} fadeAt={30} />

      <div className="relative z-10 flex items-center justify-between px-4 sm:px-6">
        <div>
          <p className="font-mono text-xs text-text-muted">{todayLabel}</p>
          <p className="mt-0.5 text-xl font-semibold text-text">Today</p>
        </div>
        <Link
          href="/settings"
          className="flex size-11 items-center justify-center rounded-input border border-hairline bg-card text-text-muted"
          aria-label="Settings"
        >
          <Settings size={16} />
        </Link>
      </div>

      <Link
        href="/macros"
        className="relative z-10 mx-4 block rounded-hero bg-surface p-6 shadow-hero transition-opacity active:opacity-80 sm:mx-6"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="label-mono font-doto text-[11px] tracking-[0.18em] text-text-muted uppercase">
              Today
            </p>
            <p className="mt-2 font-doto text-5xl font-black text-text">
              <AnimatedNumber value={consumed.calories} />
              <span className="ml-2 font-sans text-lg font-normal text-text-muted">
                / {target} kcal
              </span>
            </p>
            <p className="mt-1 font-mono text-sm text-text-muted">
              {remaining >= 0
                ? `${Math.round(remaining)} kcal remaining`
                : `${Math.round(-remaining)} kcal over`}
            </p>
          </div>
          {profile.showCompanion && <GrainBuddy mood={buddyMood} size={42} />}
        </div>
        <div className="mt-4">
          <SegBar
            filled={calorieBlocksFilled}
            total={26}
            color="var(--color-accent)"
          />
        </div>
        <p className="mt-3 font-mono text-[10px] text-text-faint">
          Tap for full macro breakdown →
        </p>
      </Link>

      <div className="relative z-10 mx-4 sm:mx-6 rounded-hero bg-surface p-5 shadow-hero">
        <div className="flex items-center justify-between">
          <p className="label-mono font-doto text-[10px] tracking-[0.2em] text-text-muted uppercase">
            Calories vs target
          </p>
          <div className="flex gap-1.5">
            {(Object.keys(chartRanges) as ChartRange[]).map((r) => (
              <Link
                key={r}
                href={`/?chart=${r}`}
                className={`rounded-pill px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  r === chartRange
                    ? "bg-text text-bg"
                    : "bg-card text-text-muted"
                }`}
              >
                {r}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <Suspense fallback={<div className="h-32 w-full animate-pulse rounded-md bg-hairline" />}>
            <AsyncCalorieChart
              userId={session.user.id}
              rangeStart={rangeStart}
              startOfNextDay={startOfNextDay}
              rangeDays={rangeDays}
              tz={tz}
              target={target}
            />
          </Suspense>
        </div>
      </div>

      <div className="relative z-10 mx-4 sm:mx-6 flex flex-col gap-4">
        {macros.map((macro) => (
          <div key={macro.label} className="rounded-card bg-card p-4 shadow-card">
            <div className="flex items-baseline justify-between">
              <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
                {macro.label}
              </p>
              <p className="font-mono text-sm text-text">
                {Math.round(macro.value)} / {macro.limit}g
              </p>
            </div>
            <div className="mt-2">
              <SegBar
                filled={Math.round(Math.min(1, macro.value / macro.limit) * 20)}
                total={20}
                color={macro.color}
                height={8}
              />
            </div>
          </div>
        ))}
        <WaterWidget consumedMl={waterConsumedMl} goalMl={profile.waterGoalMl} />
        <MicronutrientStrip
          fiberG={consumed.fiber}
          vitaminB12Mcg={consumed.vitaminB12Mcg}
          vitaminDIu={consumed.vitaminDIu}
          omega3AlaG={consumed.omega3AlaG}
          middaySunDone={Boolean(todaySun)}
          dateParam={todayDateParam}
        />
        {todayActivity && (
          <div className="flex items-center justify-between rounded-card bg-card px-4 py-3 shadow-card">
            <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
              Steps
            </p>
            <p className="font-mono text-sm text-text">
              {todayActivity.steps.toLocaleString()}
              <span className="ml-1 text-xs text-text-muted">/ 8,000</span>
            </p>
          </div>
        )}
      </div>

      <OnboardingCookieSync />

      {hasLoggedToday ? (
        <div className="relative z-10 mx-4 sm:mx-6 flex gap-2.5">
          <Link href="/scan" className={`flex-1 ${buttonClass("primary")}`}>
            + Scan
          </Link>
          <Link href="/log" className={`flex-1 ${buttonClass("secondary")}`}>
            Search
          </Link>
          <Link href="/log" className={`flex-1 ${buttonClass("secondary")}`}>
            Manual
          </Link>
        </div>
      ) : (
        <div className="relative z-10 mx-4 sm:mx-6">
          <EmptyState
            headline="Nothing logged yet"
            description="Scan a barcode, snap a photo, or search to add your first entry."
            ctaLabel="+ Add first food"
            ctaHref="/log"
          />
        </div>
      )}

      <div className="relative z-10 mx-4 sm:mx-6 flex justify-center gap-4">
        <Link href="/history" className="font-mono text-xs text-text-muted underline">
          View log history
        </Link>
        <Link href="/weekly-summary" className="font-mono text-xs text-text-muted underline">
          Weekly summary
        </Link>
      </div>
    </div>
  )
}

async function AsyncCalorieChart({
  userId,
  rangeStart,
  startOfNextDay,
  rangeDays,
  tz,
  target,
}: {
  userId: string
  rangeStart: Date
  startOfNextDay: Date
  rangeDays: number
  tz: string
  target: number
}) {
  const rangeRows = await db
    .select({
      calories: foodLogs.calories,
      datetime: foodLogs.datetime,
    })
    .from(foodLogs)
    .where(
      and(
        eq(foodLogs.userId, userId),
        gte(foodLogs.datetime, rangeStart),
        lt(foodLogs.datetime, startOfNextDay)
      )
    )

  const caloriesByDate = new Map<string, number>()
  for (const row of rangeRows) {
    const key = toDateParam(row.datetime, tz)
    caloriesByDate.set(key, (caloriesByDate.get(key) ?? 0) + row.calories)
  }
  
  const chartDays = Array.from({ length: rangeDays }, (_, i) => {
    const date = new Date(rangeStart.getTime() + i * 86_400_000)
    const key = toDateParam(date, tz)
    return { date: key, calories: caloriesByDate.get(key) ?? 0 }
  })

  return <CalorieChart days={chartDays} target={target} />
}

