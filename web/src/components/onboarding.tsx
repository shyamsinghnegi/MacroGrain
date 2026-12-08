import Link from "next/link"
import { DitherBg } from "./dither-bg"
import { GrainBuddy } from "./grain-buddy"
import { OnboardingActions } from "./onboarding-actions"

export function Onboarding({
  createAccount,
  logIn,
}: {
  createAccount: () => Promise<void>
  logIn: () => Promise<void>
}) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-bg">
      <DitherBg height={540} fadeAt={35} />

      <div className="relative z-10 mx-auto flex w-full flex-1 flex-col px-6 pt-16 pb-8 sm:max-w-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-[11px] tracking-wide text-text-muted">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" />
            macro engine · online
          </div>
          <GrainBuddy mood="bloom" size={44} />
        </div>

        <div className="mt-14">
          <div className="font-doto text-[56px] leading-[0.9] font-black tracking-tight text-text sm:text-[66px]">
            MACRO
          </div>
          <div className="font-doto text-[56px] leading-[0.9] font-black tracking-tight text-accent sm:text-[66px]">
            GRAIN
          </div>
          <p className="mt-5 max-w-[300px] text-base leading-relaxed text-text-muted">
            Track calories, macros, micronutrients, water, and steps with barcode
            scanning and AI photo recognition.
          </p>
        </div>

        <div className="flex-1 min-h-8" />

        <OnboardingActions createAccount={createAccount} logIn={logIn} />
        <p className="mt-2.5 text-center font-mono text-[11px] text-text-faint">
          by continuing you accept the{" "}
          <Link href="/terms" className="text-text-muted underline">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-text-muted underline">
            privacy policy
          </Link>
        </p>
      </div>
    </div>
  )
}
