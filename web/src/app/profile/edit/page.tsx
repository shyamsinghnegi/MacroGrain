import { auth, signOut } from "@/auth"
import { db } from "@/db"
import { profiles, weightLogs } from "@/db/schema"
import { desc, eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import { ProfileForm } from "./profile-form"
import { DitherBg } from "@/components/dither-bg"
import { GrainBuddy } from "@/components/grain-buddy"
import { SignOutButton } from "@/components/sign-out-button"
import { getUnitSystem } from "@/lib/unit-preference"
import { clearOnboardingComplete } from "@/lib/onboarding"

export default async function EditProfilePage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/")
  }

  const [profile, latestWeight] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, session.user.id) }),
    db.query.weightLogs.findFirst({
      where: eq(weightLogs.userId, session.user.id),
      orderBy: desc(weightLogs.date),
    }),
  ])

  const unitSystem = await getUnitSystem(profile?.unitSystem)

  return (
    <div className="relative mx-auto w-full overflow-hidden px-4 pt-14 pb-8 sm:max-w-xl sm:px-6">
      <DitherBg height={300} fadeAt={30} />

      <div className="relative z-10 mb-6 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          {!profile && <GrainBuddy mood="idle" size={40} />}
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-text-muted uppercase">
              {profile ? "Account" : "Welcome"}
            </p>
            <h1 className="text-2xl font-semibold text-text">
              {profile ? "Edit profile" : "Set up your profile"}
            </h1>
          </div>
        </div>
        {!profile && (
          <form
            action={async () => {
              "use server"
              await clearOnboardingComplete()
              await signOut()
            }}
          >
            <SignOutButton
              label="Not you? Sign out"
              pendingLabel="Signing out…"
              className="mt-1 shrink-0 rounded-pill border border-hairline bg-card px-3 py-1.5 font-mono text-[11px] text-text-muted transition-all hover:text-text active:scale-95"
            />
          </form>
        )}
      </div>
      <div className="relative z-10">
        <ProfileForm profile={profile} weightKg={latestWeight?.weightKg} unitSystem={unitSystem} />
      </div>
    </div>
  )
}
