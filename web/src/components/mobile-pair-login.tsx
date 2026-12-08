"use client"

import { useEffect, useState } from "react"
import { playSound } from "@/lib/sounds"

type CapacitorAuthWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      Browser?: {
        open: (opts: { url: string }) => Promise<void>
        close: () => Promise<void>
      }
      App?: {
        addListener: (
          event: "appUrlOpen",
          cb: (data: { url: string }) => void
        ) => Promise<{ remove: () => void }>
      }
    }
  }
}

export function MobilePairLogin() {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function exchangeCode(rawCode: string) {
    const clean = rawCode.trim().toUpperCase()
    if (clean.length !== 6 && clean.length !== 32) return
    setPending(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/mobile-pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        playSound("remove")
        setError(data?.error ?? "Could not pair app.")
        setPending(false)
        return
      }
      playSound("success")
      window.location.replace("/")
    } catch {
      playSound("remove")
      setError("Network error. Try again.")
      setPending(false)
    }
  }

  useEffect(() => {
    const win = window as CapacitorAuthWindow
    if (!win.Capacitor?.isNativePlatform?.()) return
    const appPlugin = win.Capacitor.Plugins?.App
    if (!appPlugin) return

    let handle: { remove: () => void } | null = null
    Promise.resolve(
      appPlugin.addListener("appUrlOpen", async ({ url }) => {
        try {
          const parsed = new URL(url)
          if (parsed.protocol === "app.macrograin.mobile:" && parsed.host === "auth") {
            const deepCode = parsed.searchParams.get("code")
            await win.Capacitor?.Plugins?.Browser?.close().catch(() => {})
            if (deepCode) {
              await exchangeCode(deepCode)
            }
          }
        } catch {
          // ignore malformed deep link
        }
      })
    )
      .then((h) => {
        handle = h
      })
      .catch(() => {})

    return () => {
      handle?.remove()
    }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return
    playSound("toggle")
    await exchangeCode(code)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          playSound("toggle")
          setOpen(true)
        }}
        className="w-full rounded-pill border-[1.5px] border-hairline bg-card py-3.5 text-sm font-semibold text-text-muted transition-colors hover:text-text active:scale-95"
      >
        Sign in with pairing code
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-card border border-hairline bg-card p-3">
      <div className="flex gap-2">
        <input
          type="text"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="6-char code"
          className="min-w-0 flex-1 rounded-input border border-hairline bg-surface px-3 py-2 text-center font-mono text-sm tracking-[0.2em] text-text uppercase outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={pending || code.trim().length !== 6}
          className="rounded-input bg-accent px-4 py-2 font-mono text-xs font-bold text-bg disabled:opacity-40"
        >
          {pending ? "…" : "Link"}
        </button>
      </div>
      {error && <p className="text-center font-mono text-[11px] text-warning">{error}</p>}
    </form>
  )
}
