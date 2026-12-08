import { auth } from "@/auth"
import { db } from "@/db"
import { profiles, weightLogs } from "@/db/schema"
import { asc, eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Activity, Cake, Ruler, Scale, Target, User } from "lucide-react"
import { buttonClass } from "@/components/button"
import { WeightChart } from "@/components/weight-chart"
import { OnboardingCookieSync } from "@/components/onboarding-cookie-sync"
import { DitherBg } from "@/components/dither-bg"
import { GrainBuddy } from "@/components/grain-buddy"
import { getUnitSystem } from "@/lib/unit-preference"
import { formatWeight, formatHeight } from "@/lib/units"

const activityLabels: Record<string, { label: string; sub: string }> = {
  sedentary: { label: "Sedentary", sub: "Desk · ×1.2" },
  light: { label: "Light", sub: "1–3 d/wk · ×1.375" },
  moderate: { label: "Moderate", sub: "3–5 d/wk · ×1.55" },
  active: { label: "Active", sub: "6–7 d/wk · ×1.725" },
  very_active: { label: "Very active", sub: "Max · ×1.9" },
}

const goalLabels: Record<string, { label: string; sub: string }> = {
  cut: { label: "Cut", sub: "Lose fat" },
  maintain: { label: "Maintain", sub: "Stay steady" },
  bulk: { label: "Bulk", sub: "Build mass" },
}

function ageFromBirthDate(birthDate: string) {
  const today = new Date()
  const dob = new Date(`${birthDate}T00:00:00.000Z`)
  let age = today.getUTCFullYear() - dob.getUTCFullYear()
  const hasHadBirthdayThisYear =
    today.getUTCMonth() > dob.getUTCMonth() ||
    (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() >= dob.getUTCDate())
  if (!hasHadBirthdayThisYear) age -= 1
  return age
}

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/")
  }

  const [profile, weightHistory] = await Promise.all([
    db.query.profiles.findFirst({
      where: eq(profiles.userId, session.user.id),
    }),
    db.query.weightLogs.findMany({
      where: eq(weightLogs.userId, session.user.id),
      orderBy: asc(weightLogs.date),
    }),
  ])

  if (!profile) {
    redirect("/profile/edit")
  }

  const latestWeight = weightHistory.at(-1)
  const unitSystem = await getUnitSystem(profile.unitSystem)

  const activityInfo = profile.activityLevel ? activityLabels[profile.activityLevel] : null
  const goalInfo = profile.goal ? goalLabels[profile.goal] : null

  const details = [
    {
      label: "HEIGHT",
      value: profile.heightCm ? formatHeight(profile.heightCm, unitSystem) : "—",
      sub: unitSystem === "imperial" ? "Imperial" : "Metric",
      icon: Ruler,
    },
    {
      label: "WEIGHT",
      value: latestWeight ? formatWeight(latestWeight.weightKg, unitSystem) : "—",
      sub: "Latest log",
      icon: Scale,
    },
    {
      label: "AGE",
      value: profile.birthDate ? `${ageFromBirthDate(profile.birthDate)} yrs` : "—",
      sub: profile.birthDate ?? "Not set",
      icon: Cake,
    },
    {
      label: "SEX",
      value: profile.sex ? profile.sex : "—",
      sub: "BMR baseline",
      icon: User,
    },
    {
      label: "ACTIVITY",
      value: activityInfo?.label ?? "—",
      sub: activityInfo?.sub ?? "Not set",
      icon: Activity,
    },
    {
      label: "GOAL",
      value: goalInfo?.label ?? "—",
      sub: goalInfo?.sub ?? "Not set",
      icon: Target,
    },
  ]

  return (
    <div className="relative mx-auto flex w-full flex-col gap-6 overflow-hidden px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <DitherBg height={300} fadeAt={30} />
      <OnboardingCookieSync />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            aria-label="Back to settings"
            className="font-mono text-lg text-text-muted transition-colors hover:text-text"
          >
            ←
          </Link>
          <GrainBuddy mood="idle" size={38} />
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-text-muted uppercase">
              {profile.currentTargetKcal ? `${profile.currentTargetKcal} kcal / day` : "Account"}
            </p>
            <h1 className="text-2xl font-semibold text-text">
              {session.user.name ?? "Profile"}
            </h1>
          </div>
        </div>
        <Link href="/profile/edit" className={buttonClass("secondary")}>
          Edit
        </Link>
      </div>

      <div className="relative z-10 rounded-hero bg-surface p-6 shadow-hero">
        <p className="label-mono font-doto text-[11px] tracking-[0.18em] text-text-muted uppercase">
          Weight trend
        </p>
        <div className="mt-3">
          <WeightChart
            entries={weightHistory.map((w) => ({ date: w.date, weightKg: w.weightKg }))}
          />
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-2 gap-3 md:grid-cols-3">
        {details.map((detail) => {
          const Icon = detail.icon
          return (
            <div
              key={detail.label}
              className="flex flex-col justify-between rounded-card border border-hairline bg-card p-4 shadow-card"
            >
              <p className="label-mono flex items-center gap-1.5 font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
                <Icon size={11} className="text-accent" />
                {detail.label}
              </p>
              <p className="mt-2 font-doto text-2xl font-bold text-text capitalize">
                {detail.value}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-text-faint">{detail.sub}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
