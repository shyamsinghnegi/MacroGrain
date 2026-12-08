import { auth } from "@/auth"
import { db } from "@/db"
import { profiles, weightLogs } from "@/db/schema"
import { desc, eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import Link from "next/link"
import { DitherBg } from "@/components/dither-bg"
import { GrainBuddy } from "@/components/grain-buddy"
import { SegBar } from "@/components/seg-bar"
import { StepProgress } from "@/components/step-progress"
import { dailyMacroTargets, resolveTarget } from "@/lib/targets"
import { completeOnboarding } from "./actions"

export default async function OnboardingTargetPage() {
  const session = await auth()
  if (!session?.user?.id) redirect("/")

  const [profile, latestWeight] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.weightLogs.findFirst({
      where: eq(weightLogs.userId, session.user.id),
      orderBy: desc(weightLogs.date),
    }),
  ])

  if (!profile) redirect("/profile/edit")

  const weightKg = latestWeight?.weightKg ?? 70
  const targetKcal = resolveTarget(profile, weightKg)
  const macros = dailyMacroTargets(targetKcal, weightKg)

  const macroCards = [
    {
      label: "Protein",
      grams: macros.proteinG,
      kcal: macros.proteinG * 4,
      color: "var(--color-protein)",
    },
    {
      label: "Carbs",
      grams: macros.carbsG,
      kcal: macros.carbsG * 4,
      color: "var(--color-carbs)",
    },
    {
      label: "Fat",
      grams: macros.fatG,
      kcal: macros.fatG * 9,
      color: "var(--color-fat)",
    },
  ]

  return (
    <div className="relative mx-auto flex min-h-screen w-full flex-col justify-between overflow-hidden px-4 pt-16 pb-10 sm:max-w-xl sm:px-6">
      <DitherBg height={360} fadeAt={30} />

      <div className="relative z-10 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <GrainBuddy mood="celebrate" size={42} />
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-text-muted uppercase">
                All set
              </p>
              <h1 className="text-2xl font-semibold text-text">Your daily target</h1>
            </div>
          </div>
          <Link
            href="/profile/edit"
            className="rounded-pill border border-hairline bg-card px-3 py-1.5 font-mono text-[11px] text-text-muted hover:text-text"
          >
            Adjust
          </Link>
        </div>

        <StepProgress step={3} total={3} />

        <div className="rounded-hero bg-surface p-6 shadow-hero">
          <div className="flex items-baseline justify-between">
            <p className="label-mono font-doto text-[11px] tracking-[0.18em] text-text-muted uppercase">
              Daily calories
            </p>
            <span className="rounded-pill bg-accent/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent uppercase">
              {profile.goal}
            </span>
          </div>
          <p className="mt-2 font-doto text-5xl font-black text-accent">
            {targetKcal}
            <span className="ml-2 font-sans text-lg font-normal text-text-muted">
              kcal / day
            </span>
          </p>
          <p className="mt-2 font-mono text-xs text-text-muted">
            Calculated from your body metrics, activity level, and goal. Updates
            automatically as you log weight weekly.
          </p>
          <div className="mt-4">
            <SegBar filled={26} total={26} color="var(--color-accent)" />
          </div>
        </div>

        <div className="rounded-hero bg-surface p-5 shadow-hero">
          <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
            Daily macro targets
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {macroCards.map((m) => (
              <div
                key={m.label}
                className="flex flex-col justify-between rounded-card border border-hairline bg-card p-3.5 shadow-card"
              >
                <span
                  className="font-mono text-[10px] font-semibold uppercase"
                  style={{ color: m.color }}
                >
                  {m.label}
                </span>
                <p className="mt-2 font-doto text-2xl font-bold text-text">
                  {m.grams}
                  <span className="ml-0.5 font-mono text-xs font-normal text-text-faint">g</span>
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-text-faint">
                  {m.kcal} kcal
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <form action={completeOnboarding} className="relative z-10 mt-8">
        <button
          type="submit"
          className="w-full rounded-pill bg-accent py-4 text-sm font-bold text-bg shadow-accent-glow transition-transform active:scale-95"
        >
          Go to home page
        </button>
      </form>
    </div>
  )
}
