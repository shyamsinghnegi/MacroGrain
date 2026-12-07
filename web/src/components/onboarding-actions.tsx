"use client"

import { Button } from "./button"
import { MobilePairLogin } from "./mobile-pair-login"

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
  function handleNativeAuth(e: React.FormEvent) {
    const win = window as CapacitorBrowserWindow
    if (!win.Capacitor?.isNativePlatform?.()) return
    const browser = win.Capacitor.Plugins?.Browser
    if (!browser) return

    e.preventDefault()
    browser.open({ url: `${window.location.origin}/auth/mobile-start` }).catch(() => {})
  }

  return (
    <div className="flex flex-col gap-3">
      <form action={createAccount} onSubmit={handleNativeAuth}>
        <Button type="submit" className="w-full py-4.5 text-base">
          Create account
        </Button>
      </form>
      <form action={logIn} onSubmit={handleNativeAuth}>
        <button
          type="submit"
          className="w-full rounded-pill border-[1.5px] border-hairline py-4 text-base font-semibold text-text"
        >
          Log in
        </button>
      </form>
      <MobilePairLogin />
    </div>
  )
}
