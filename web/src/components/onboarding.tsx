import Link from "next/link"
import { Camera, Flame, Sparkles } from "lucide-react"
import { DitherBg } from "./dither-bg"
import { GrainBuddy } from "./grain-buddy"
import { OnboardingActions } from "./onboarding-actions"

const HIGHLIGHTS = [
  {
    icon: Camera,
    title: "Scan & snap",
    desc: "Barcode scanner + AI meal photos",
  },
  {
    icon: Sparkles,
    title: "Indian macros",
    desc: "IFCT database + container tare weights",
  },
  {
    icon: Flame,
    title: "Adaptive TDEE",
    desc: "Smart weekly calorie check-ins",
  },
] as const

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

        <div className="mt-10 rounded-hero bg-surface/90 p-6 shadow-hero backdrop-blur-sm">
          <div className="font-doto text-[52px] leading-[0.9] font-black tracking-tight text-text sm:text-[62px]">
            MACRO
          </div>
          <div className="font-doto text-[52px] leading-[0.9] font-black tracking-tight text-accent sm:text-[62px]">
            GRAIN
          </div>
          <p className="mt-4 text-sm leading-relaxed text-text-muted">
            Track calories, macros, micronutrients, water, and steps with barcode
            scanning and AI photo recognition.
          </p>
        </div>

        <div className="mt-4 flex flex-col divide-y divide-hairline rounded-hero border border-hairline bg-card/80 shadow-card">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="flex items-center gap-3.5 px-4 py-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-input bg-accent/12 text-accent">
                  <Icon size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-text">{item.title}</p>
                  <p className="truncate font-mono text-[11px] text-text-muted">
                    {item.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex-1 min-h-6" />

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
