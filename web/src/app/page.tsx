import { Suspense } from "react"
import { auth, signIn } from "@/auth"
import { db } from "@/db"
import { foodLogs, profiles, weightLogs, sunLogs, activityLogs } from "@/db/schema"
import { and, eq, gte, lt, sum, desc } from "drizzle-orm"
import Link from "next/link"
import { redirect } from "next/navigation"
import { resolveTarget, dailyMacroTargets, estimateStepCalories } from "@/lib/targets"
import { dayBounds, toDateParam } from "@/lib/dates"
import { SegBar } from "@/components/seg-bar"
import { EmptyState } from "@/components/empty-state"
import { MascotTipBubble } from "@/components/mascot-tip-bubble"
import { Onboarding } from "@/components/onboarding"
import { DitherBg } from "@/components/dither-bg"
import { CalorieChart } from "@/components/calorie-chart"
import { WaterWidget } from "@/components/water-widget"
import { todayWaterTotal } from "@/app/water/actions"
import { OnboardingCookieSync } from "@/components/onboarding-cookie-sync"
import { MicronutrientStrip } from "@/components/micronutrient-strip"
import { GrainBuddy, type BuddyMood } from "@/components/grain-buddy"
import { AnimatedNumber } from "@/components/animated-number"
import { StepsWidget } from "@/components/steps-widget"

async function signInWithGoogle() {
  "use server"
  await signIn("google", undefined, { prompt: "select_account" })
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
    { label: "PROTEIN", short: "P", value: consumed.protein, limit: macroTargets.proteinG, color: "var(--color-protein)" },
    { label: "CARBS", short: "C", value: consumed.carbs, limit: macroTargets.carbsG, color: "var(--color-carbs)" },
    { label: "FAT", short: "F", value: consumed.fat, limit: macroTargets.fatG, color: "var(--color-fat)" },
  ]

  const todaySteps = todayActivity?.steps ?? 0
  const stepBurnKcal = estimateStepCalories(todaySteps, latestWeight?.weightKg ?? 70)

  const todayLabel = new Date()
    .toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: tz })
    .toUpperCase()
    .replace(",", " ·")

  // (Moved into AsyncCalorieChart)

  return (
    <div className="relative mx-auto flex min-h-screen w-full flex-col gap-8 overflow-hidden pt-16 pb-36 sm:max-w-xl">
      <DitherBg height={430} fadeAt={30} />

      <div className="relative z-10 flex items-center justify-between gap-4 px-4 sm:px-6">
        <div className="shrink-0">
          <p className="font-mono text-xs text-text-muted">{todayLabel}</p>
          <p className="mt-0.5 text-xl font-semibold text-text">Today</p>
        </div>
        {profile.showCompanion && <MascotTipBubble />}
      </div>

      <div className="relative z-10 mx-4 flex flex-col gap-8 sm:mx-6 md:grid md:grid-cols-2 md:items-stretch md:gap-4">
        <div className="flex flex-col justify-between rounded-hero bg-surface p-6 shadow-hero">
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
                {stepBurnKcal > 0 && (
                  <span className="ml-2 text-xs text-accent">· +{stepBurnKcal} burned</span>
                )}
              </p>
            </div>
            {profile.showCompanion && <GrainBuddy mood={buddyMood} size={42} triggerNextTip />}
          </div>
          <div className="mt-4">
            <SegBar
              filled={calorieBlocksFilled}
              total={26}
              color="var(--color-accent)"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-hero bg-surface p-5 shadow-hero">
          <div className="flex items-center justify-between">
            <p className="label-mono font-doto text-[10px] tracking-[0.2em] text-text-muted uppercase">
              Calories vs target
            </p>
            <div className="flex gap-1.5">
              {(Object.keys(chartRanges) as ChartRange[]).map((r) => (
                <Link
                  key={r}
                  href={`/?chart=${r}`}
                  prefetch={false}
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
            <Suspense
              fallback={
                <div className="flex flex-col gap-2">
                  <div className="aspect-[330/148] w-full animate-pulse rounded-md bg-hairline" />
                  <div className="h-[15px]" />
                </div>
              }
            >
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
      </div>

      <div className="relative z-10 mx-4 grid grid-cols-2 gap-3 sm:mx-6 md:gap-4">
        <Link
          href="/macros"
          prefetch={false}
          className="flex h-full flex-col justify-between rounded-card bg-card p-3.5 shadow-card transition-opacity active:opacity-80"
        >
          <p className="label-mono font-doto text-[10px] tracking-[0.16em] text-text-muted uppercase">
            Macros →
          </p>
          <div className="mt-2.5 flex flex-col gap-2.5">
            {macros.map((macro) => (
              <div key={macro.label}>
                <div className="flex items-baseline justify-between font-mono text-[10px]">
                  <span style={{ color: macro.color }}>{macro.short}</span>
                  <span className="text-text">
                    {Math.round(macro.value)}
                    <span className="text-text-faint">/{macro.limit}g</span>
                  </span>
                </div>
                <div className="mt-1">
                  <SegBar
                    filled={Math.round(Math.min(1, macro.value / macro.limit) * 10)}
                    total={10}
                    color={macro.color}
                    height={5}
                    gap={2}
                  />
                </div>
              </div>
            ))}
          </div>
        </Link>

        <StepsWidget steps={todaySteps} weightKg={latestWeight?.weightKg ?? 70} />

        <WaterWidget consumedMl={waterConsumedMl} goalMl={profile.waterGoalMl} />

        <MicronutrientStrip
          fiberG={consumed.fiber}
          vitaminB12Mcg={consumed.vitaminB12Mcg}
          vitaminDIu={consumed.vitaminDIu}
          omega3AlaG={consumed.omega3AlaG}
          middaySunDone={Boolean(todaySun)}
          dateParam={todayDateParam}
        />
      </div>

      <OnboardingCookieSync />

      {!hasLoggedToday && (
        <div className="relative z-10 mx-4 sm:mx-6">
          <EmptyState
            headline="Nothing logged yet"
            description="Scan a barcode, snap a photo, or search to add your first entry."
            ctaLabel="+ Add first food"
            ctaHref="/log"
          />
        </div>
      )}

      <div className="relative z-10 mx-4 sm:mx-6 grid grid-cols-2 gap-3">
        <Link
          href="/history"
          prefetch={false}
          className="flex flex-col justify-between rounded-hero bg-surface p-4 shadow-card transition-opacity active:opacity-80"
        >
          <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
            History →
          </p>
          <p className="mt-2 text-sm font-medium text-text">View log history</p>
        </Link>
        <Link
          href="/weekly-summary"
          prefetch={false}
          className="flex flex-col justify-between rounded-hero bg-surface p-4 shadow-card transition-opacity active:opacity-80"
        >
          <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
            Check-in →
          </p>
          <p className="mt-2 text-sm font-medium text-text">Weekly summary</p>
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

