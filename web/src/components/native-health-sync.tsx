"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

type CapacitorHealthPlugin = {
  isAvailable: () => Promise<{ available: boolean }>
  checkAuthorization: (opts: { read: string[] }) => Promise<{ readAuthorized: string[] }>
  requestAuthorization: (opts: { read: string[] }) => Promise<{ readAuthorized: string[] }>
  queryAggregated: (opts: {
    dataType: string
    startDate: string
    endDate: string
    bucket: string
    aggregation: string
  }) => Promise<{ samples: { value: number }[] }>
}

type CapacitorWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      Health?: CapacitorHealthPlugin
    }
  }
}

const SYNC_COOLDOWN_MS = 5 * 60 * 1000

export function NativeHealthSync() {
  const router = useRouter()

  useEffect(() => {
    const win = window as CapacitorWindow
    if (!win.Capacitor?.isNativePlatform?.()) return
    const health = win.Capacitor.Plugins?.Health
    if (!health) return

    const lastSync = Number(sessionStorage.getItem("mg_last_step_sync") || "0")
    if (Date.now() - lastSync < SYNC_COOLDOWN_MS) return

    let cancelled = false

    async function syncSteps() {
      if (!health) return
      try {
        const avail = await health.isAvailable()
        if (!avail.available || cancelled) return

        let auth = await health.checkAuthorization({ read: ["steps"] })
        if (!auth.readAuthorized?.includes("steps")) {
          auth = await health.requestAuthorization({ read: ["steps"] })
        }
        if (!auth.readAuthorized?.includes("steps") || cancelled) return

        const now = new Date()
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        const res = await health.queryAggregated({
          dataType: "steps",
          startDate: start.toISOString(),
          endDate: now.toISOString(),
          bucket: "day",
          aggregation: "sum",
        })

        const totalSteps = Math.round(
          (res.samples ?? []).reduce((sum, s) => sum + (Number(s.value) || 0), 0)
        )

        sessionStorage.setItem("mg_last_step_sync", String(Date.now()))
        const prevSteps = Number(sessionStorage.getItem("mg_last_steps") || "-1")
        if (totalSteps === prevSteps) return

        const apiRes = await fetch("/api/activity/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ steps: totalSteps, source: "health_connect" }),
        })

        if (apiRes.ok && !cancelled) {
          sessionStorage.setItem("mg_last_steps", String(totalSteps))
          router.refresh()
        }
      } catch (e) {
        console.warn("[NativeHealthSync] Step sync failed:", e)
      }
    }

    syncSteps()
    return () => {
      cancelled = true
    }
  }, [router])

  return null
}
