"use client"

import { useState } from "react"
import { Button } from "./button"
import { MobilePairLogin } from "./mobile-pair-login"
import { GrainBuddy } from "./grain-buddy"
import { DitherBg } from "./dither-bg"
import { playSound } from "@/lib/sounds"

type CapacitorBrowserWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      Browser?: {
        open: (opts: { url: string }) => Promise<void>
      }
    }
  }
}

export function OnboardingActions({
  createAccount,
  logIn,
}: {
  createAccount: () => Promise<void>
  logIn: () => Promise<void>
}) {
  const [authPhase, setAuthPhase] = useState<"create" | "login" | null>(null)

  function handleAuthSubmit(mode: "create" | "login") {
    return (e: React.FormEvent) => {
      playSound("toggle")
      setAuthPhase(mode)

      const win = window as CapacitorBrowserWindow
      if (!win.Capacitor?.isNativePlatform?.()) return
      const browser = win.Capacitor.Plugins?.Browser
      if (!browser) return

      e.preventDefault()
      browser
        .open({ url: `${window.location.origin}/auth/mobile-start?mode=${mode}` })
        .catch(() => setAuthPhase(null))
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <form action={createAccount} onSubmit={handleAuthSubmit("create")}>
          <Button type="submit" className="w-full py-4.5 text-base">
            Create account
          </Button>
        </form>
        <form action={logIn} onSubmit={handleAuthSubmit("login")}>
          <button
            type="submit"
            className="w-full rounded-pill border-[1.5px] border-hairline py-4 text-base font-semibold text-text transition-transform active:scale-95"
          >
            Log in
          </button>
        </form>
        <MobilePairLogin />
      </div>

      {authPhase && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden bg-bg px-6 text-center">
          <DitherBg height={360} fadeAt={30} />
          <div className="relative z-10 flex flex-col items-center gap-4">
            <GrainBuddy mood="bloom" size={60} />
            <div>
              <p className="font-doto text-xl font-black text-text">
                {authPhase === "create" ? "Creating your account…" : "Logging you in…"}
              </p>
              <p className="mt-1.5 font-mono text-xs text-text-muted">
                Choose your Google account in the browser
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound("toggle")
                setAuthPhase(null)
              }}
              className="mt-3 rounded-pill border border-hairline bg-card px-5 py-2 font-mono text-xs text-text-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  )
}
