import "server-only"
import { db } from "@/db"
import { foodLogs, weightLogs, weeklyTargetUpdates, profiles } from "@/db/schema"
import { and, eq, gte, lt, lte, asc, desc } from "drizzle-orm"
import { lastCompletedWeek, toDateParam } from "@/lib/dates"
import { weeklyTargetSuggestion } from "@/lib/tdee"
import { resolveTarget } from "@/lib/targets"

// Computes (and caches, one row per user per week) the adaptive TDEE
// checkpoint for the most recently completed week. Idempotent: if a row
// for this weekStart already exists, returns it unchanged rather than
// recomputing - the whole point is a stable weekly snapshot, and this
// also means visiting the summary screen repeatedly doesn't burn extra
// D1 queries recalculating something that can't have changed.
export async function getOrComputeWeeklySummary(userId: string, timezone: string) {
  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) })
  if (!profile) return null

  const { weekStart, weekEnd } = lastCompletedWeek(new Date(), timezone)
  const weekStartParam = toDateParam(weekStart, timezone)

  const existing = await db.query.weeklyTargetUpdates.findFirst({
    where: and(eq(weeklyTargetUpdates.userId, userId), eq(weeklyTargetUpdates.weekStart, weekStartParam)),
  })
  if (existing) return existing

  let previousTargetKcal = profile.currentTargetKcal ?? 0
  if (!previousTargetKcal) {
    const latestWeight = await db.query.weightLogs.findFirst({
      where: eq(weightLogs.userId, userId),
      orderBy: [desc(weightLogs.createdAt)],
    })
    previousTargetKcal = resolveTarget(profile, latestWeight?.weightKg)
  }

  const dailyRows = await db
    .select({ calories: foodLogs.calories, datetime: foodLogs.datetime })
    .from(foodLogs)
    .where(
      and(
        eq(foodLogs.userId, userId),
        gte(foodLogs.datetime, weekStart),
        lt(foodLogs.datetime, weekEnd)
      )
    )

  const caloriesByDate = new Map<string, number>()
  for (const row of dailyRows) {
    const key = toDateParam(row.datetime, timezone)
    caloriesByDate.set(key, (caloriesByDate.get(key) ?? 0) + row.calories)
  }
  const dailyIntakesKcal = Array.from(caloriesByDate.values())

  const weekStartStr = toDateParam(weekStart, timezone)
  const weekEndStr = toDateParam(new Date(weekEnd.getTime() - 1), timezone)
  const weightRows = await db.query.weightLogs.findMany({
    where: and(
      eq(weightLogs.userId, userId),
      // weightLogs.date is a plain calendar string, so an inclusive
      // lower/upper bound compare works directly - no lt() needed against
      // an exclusive UTC instant boundary here like the datetime columns.
      gte(weightLogs.date, weekStartStr),
      lte(weightLogs.date, weekEndStr)
    ),
    orderBy: asc(weightLogs.date),
  })
  const weightEntries = weightRows.map((w) => w.weightKg)

  const suggestion = weeklyTargetSuggestion({
    previousTargetKcal,
    dailyIntakesKcal,
    weightEntries,
    userGoal: profile.goal ?? "maintain",
  })
  if (!suggestion) return null

  const [inserted] = await db
    .insert(weeklyTargetUpdates)
    .values({
      userId,
      weekStart: weekStartParam,
      previousTargetKcal,
      suggestedTargetKcal: suggestion.suggestedTargetKcal,
      estimatedTdeeKcal: suggestion.estimatedTdeeKcal,
      avgIntakeKcal: suggestion.avgIntakeKcal,
      weightDeltaKg: suggestion.weightDeltaKg,
      daysLogged: suggestion.daysLogged,
      confidence: suggestion.confidence,
    })
    .onConflictDoNothing({ target: [weeklyTargetUpdates.userId, weeklyTargetUpdates.weekStart] })
    .returning()

  // A concurrent request for the same week won the race and inserted first
  // - onConflictDoNothing() means `inserted` is undefined here, not an
  // error, so return the row it just created instead of a second one.
  if (inserted) return inserted

  return db.query.weeklyTargetUpdates.findFirst({
    where: and(eq(weeklyTargetUpdates.userId, userId), eq(weeklyTargetUpdates.weekStart, weekStartParam)),
  })
}
