"use server"

import { auth } from "@/auth"
import { db } from "@/db"
import { profiles, weightLogs } from "@/db/schema"
import { eq } from "drizzle-orm"
import { ProfileSchema, type ProfileFormState } from "@/lib/profile-schema"
import { redirect } from "next/navigation"
import { toDateParam } from "@/lib/dates"
import { getTimezone } from "@/lib/timezone"
import { initialTarget, paceToRate } from "@/lib/tdee"
import { markOnboardingComplete } from "@/lib/onboarding"
import { setUnitSystemCookie } from "@/lib/unit-preference"

export async function saveProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/")
  }

  const validated = ProfileSchema.safeParse({
    heightCm: formData.get("heightCm"),
    weightKg: formData.get("weightKg"),
    sex: formData.get("sex"),
    birthDate: formData.get("birthDate"),
    activityLevel: formData.get("activityLevel"),
    goal: formData.get("goal"),
    pace: formData.get("pace"),
  })

  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors }
  }

  const { heightCm, weightKg, sex, birthDate, activityLevel, goal, pace } = validated.data
  const rawUnit = formData.get("unitSystem")
  const chosenUnit = rawUnit === "imperial" ? "imperial" : "metric"
  const userId = session.user.id
  const existingProfile = await db.query.profiles.findFirst({
    where: eq(profiles.userId, userId),
    columns: { userId: true },
  })
  const tz = await getTimezone()
  const today = toDateParam(new Date(), tz)

  const rateKgPerWeek = paceToRate(goal, pace)
  const goalRate = Math.round(rateKgPerWeek * 100)
  const currentTargetKcal = initialTarget(
    { heightCm, sex, birthDate, activityLevel, goal },
    weightKg,
    rateKgPerWeek
  )

  // Not wrapped in db.transaction(): Cloudflare D1's REST query API is
  // stateless per HTTP request and rejects raw BEGIN/COMMIT statements
  // (error 7500 - "use state.storage.transaction() instead"), which is what
  // Drizzle's sqlite-proxy transaction() sends under the hood. Confirmed by
  // testing directly against the live API. Running these two writes
  // sequentially instead - not atomic across the pair, but functional,
  // versus the transaction wrapper which was throwing on every call.
  await db
    .insert(profiles)
    .values({
      userId,
      heightCm,
      sex,
      birthDate,
      activityLevel,
      goal,
      goalRate,
      currentTargetKcal,
      unitSystem: chosenUnit,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        heightCm,
        sex,
        birthDate,
        activityLevel,
        goal,
        goalRate,
        currentTargetKcal,
        unitSystem: chosenUnit,
        updatedAt: new Date(),
      },
    })

  await setUnitSystemCookie(chosenUnit)

  await db
    .insert(weightLogs)
    .values({ userId, date: today, weightKg })
    .onConflictDoUpdate({
      target: [weightLogs.userId, weightLogs.date],
      set: { weightKg },
    })

  if (!existingProfile) {
    redirect("/onboarding/target")
  }

  await markOnboardingComplete()

  redirect("/profile?toast=Profile+saved")
}
