"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { playSound } from "@/lib/sounds"

type BackButtonEvent = { canGoBack: boolean }
type ListenerHandle = { remove: () => Promise<void> }

type CapacitorAppPlugin = {
  addListener?: (
    event: "backButton",
    cb: (data: BackButtonEvent) => void
  ) => Promise<ListenerHandle> | ListenerHandle
  exitApp?: () => Promise<void>
}

type CapacitorWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      App?: CapacitorAppPlugin
    }
  }
}

export function NativeBackHandler() {
  const pathname = usePathname()
  const router = useRouter()
  const [showExitPrompt, setShowExitPrompt] = useState(false)

  useEffect(() => {
    const cap = (window as CapacitorWindow).Capacitor
    if (!cap?.isNativePlatform?.()) return
    const appPlugin = cap.Plugins?.App
    if (!appPlugin?.addListener) return

    let active = true
    let handle: ListenerHandle | null = null

    const maybePromise = appPlugin.addListener("backButton", ({ canGoBack }) => {
      if (!active) return
      if (showExitPrompt) {
        setShowExitPrompt(false)
        return
      }
      if (pathname !== "/" && canGoBack) {
        router.back()
        return
      }
      playSound("toggle")
      setShowExitPrompt(true)
    })

    Promise.resolve(maybePromise)
      .then((h) => {
        if (active) {
          handle = h
        } else {
          h?.remove?.().catch(() => {})
        }
      })
      .catch(() => {})

    return () => {
      active = false
      handle?.remove?.().catch(() => {})
    }
  }, [pathname, router, showExitPrompt])

  if (!showExitPrompt) return null

  function handleCancel() {
    playSound("toggle")
    setShowExitPrompt(false)
  }

  function handleExit() {
    playSound("nav")
    const appPlugin = (window as CapacitorWindow).Capacitor?.Plugins?.App
    appPlugin?.exitApp?.().catch(() => {})
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
      onClick={handleCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exit-app-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-scale-in w-full max-w-xs rounded-hero border border-hairline bg-surface p-5 shadow-hero"
      >
        <p className="font-doto text-[10px] tracking-[0.18em] text-text-faint uppercase">
          MacroGrain
        </p>
        <h2 id="exit-app-title" className="mt-1.5 text-lg font-semibold text-text">
          Close the app?
        </h2>
        <p className="mt-1.5 text-sm text-text-muted">
          Your logs and settings are saved automatically.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 rounded-pill border border-hairline bg-card px-4 py-2.5 font-mono text-xs font-medium text-text"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={handleExit}
            className="flex-1 rounded-pill bg-accent px-4 py-2.5 font-mono text-xs font-bold text-bg shadow-accent-glow"
          >
            Close app
          </button>
        </div>
      </div>
    </div>
  )
}
