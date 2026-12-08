"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { toggleReminders } from "@/app/settings/actions"
import { subscribeToPush, unsubscribeFromPush } from "@/lib/push-subscribe"
import { playSound } from "@/lib/sounds"

type PermissionState = "unsupported" | "default" | "granted" | "denied"
type SubStatus = "unknown" | "subscribed" | "not-subscribed"

type CapacitorLocalNotifications = {
  checkPermissions: () => Promise<{ display: "prompt" | "prompt-with-rationale" | "granted" | "denied" }>
  requestPermissions: () => Promise<{ display: "prompt" | "prompt-with-rationale" | "granted" | "denied" }>
  schedule: (opts: {
    notifications: {
      id: number
      title: string
      body: string
      schedule: { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle?: boolean }
    }[]
  }) => Promise<unknown>
  cancel: (opts: { notifications: { id: number }[] }) => Promise<unknown>
}

type CapacitorNotifWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean
    Plugins?: {
      LocalNotifications?: CapacitorLocalNotifications
    }
  }
}

const REMINDER_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]

function getNativeNotifications(): CapacitorLocalNotifications | null {
  if (typeof window === "undefined") return null
  const win = window as CapacitorNotifWindow
  if (!win.Capacitor?.isNativePlatform?.()) return null
  return win.Capacitor.Plugins?.LocalNotifications ?? null
}

function readPermission(): PermissionState {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported"
  }
  return Notification.permission
}

async function checkSubscribed(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false
  const registration = await navigator.serviceWorker.getRegistration("/sw.js")
  const subscription = await registration?.pushManager.getSubscription()
  return Boolean(subscription)
}

function needsIosInstall(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window)
  if (!isIos) return false
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return !isStandalone
}

async function scheduleNativeReminders(plugin: CapacitorLocalNotifications) {
  await plugin.cancel({
    notifications: REMINDER_HOURS.map((h) => ({ id: 1000 + h })),
  }).catch(() => {})
  await plugin.schedule({
    notifications: REMINDER_HOURS.map((hour) => ({
      id: 1000 + hour,
      title: "Time to drink water",
      body: "Log a quick sip in MacroGrain to stay on track.",
      schedule: { on: { hour, minute: 0 }, repeats: true, allowWhileIdle: true },
    })),
  })
}

export function RemindersToggle({ enabled }: { enabled: boolean }) {
  const [permission, setPermission] = useState<PermissionState>("unsupported")
  const [iosNeedsInstallState, setIosNeedsInstallState] = useState(false)
  const isNative = useSyncExternalStore(
    () => () => {},
    () => Boolean(getNativeNotifications()),
    () => false
  )
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [subStatus, setSubStatus] = useState<SubStatus>("unknown")
  const [subscribing, setSubscribing] = useState(false)
  const [subscribeError, setSubscribeError] = useState<string | null>(null)

  useEffect(() => {
    const native = getNativeNotifications()
    if (native) {
      native
        .checkPermissions()
        .then((res) => {
          const mapped: PermissionState =
            res.display === "granted" ? "granted" : res.display === "denied" ? "denied" : "default"
          setPermission(mapped)
          setSubStatus(res.display === "granted" ? "subscribed" : "not-subscribed")
        })
        .catch(() => setPermission("unsupported"))
      return
    }

    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      setPermission(readPermission())
      setIosNeedsInstallState(needsIosInstall())
    })
    checkSubscribed().then((subscribed) => {
      if (!cancelled) setSubStatus(subscribed ? "subscribed" : "not-subscribed")
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function enablePush() {
    setSubscribing(true)
    setSubscribeError(null)
    try {
      const native = getNativeNotifications()
      if (native) {
        const res = await native.requestPermissions()
        if (res.display === "granted") {
          await scheduleNativeReminders(native)
          setPermission("granted")
          setSubStatus("subscribed")
        } else {
          setPermission("denied")
          setSubStatus("not-subscribed")
        }
        return
      }

      await subscribeToPush()
      setPermission(readPermission())
      setSubStatus("subscribed")
    } catch (e) {
      setSubscribeError(e instanceof Error ? e.message : "Could not enable notifications.")
      setSubStatus("not-subscribed")
    } finally {
      setSubscribing(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5 px-4 py-3.5">
      <form
        action={async (formData) => {
          playSound("toggle")
          const nextEnabled = formData.get("enabled") === "true"
          const native = getNativeNotifications()
          if (native) {
            if (nextEnabled) {
              const res = await native.requestPermissions().catch(() => ({ display: "denied" as const }))
              if (res.display === "granted") {
                await scheduleNativeReminders(native).catch(() => {})
              }
            } else {
              await native
                .cancel({ notifications: REMINDER_HOURS.map((h) => ({ id: 1000 + h })) })
                .catch(() => {})
            }
          } else if (!nextEnabled) {
            await unsubscribeFromPush().catch(() => {})
          }
          await toggleReminders(formData)
        }}
        className="flex items-center justify-between"
      >
        <input type="hidden" name="enabled" value={(!enabled).toString()} />
        <span className="text-sm text-text">Reminders</span>
        <button
          type="submit"
          aria-label="Toggle reminders"
          className={`relative h-6 w-10 rounded-full transition-colors ${
            enabled ? "bg-accent" : "bg-card-alt"
          }`}
        >
          <span
            className={`absolute top-0.5 size-5 rounded-full bg-surface shadow-[0_0_0_1px_var(--color-hairline)] transition-all ${
              enabled ? "left-4.5" : "left-0.5"
            }`}
          />
        </button>
      </form>

      <p className="font-mono text-[10px] text-text-faint">
        {isNative
          ? "Hourly local water reminders (8 AM – 10 PM) — works natively on Android even when the app is closed."
          : "Hourly water nudges, delivered as a real push notification - works even if the app is closed, once notifications are allowed below."}
      </p>

      {mounted && enabled && iosNeedsInstallState && (
        <p className="text-xs text-warning">
          On iPhone, push notifications only work after adding Macrograin to
          your Home Screen: tap Share, then &quot;Add to Home Screen,&quot; then
          open it from there and try this again.
        </p>
      )}

      {mounted && enabled && !iosNeedsInstallState && permission === "denied" && (
        <p className="text-xs text-warning">
          {isNative
            ? "Android notifications are blocked. Allow notifications for MacroGrain in system app settings."
            : "Browser notifications are blocked, so this won't actually notify you. Allow notifications for this site in your browser settings to fix it."}
        </p>
      )}

      {mounted && enabled && !iosNeedsInstallState && permission === "unsupported" && (
        <p className="text-xs text-warning">
          This browser doesn&apos;t support notifications.
        </p>
      )}

      {mounted && enabled &&
        !iosNeedsInstallState &&
        permission !== "denied" &&
        permission !== "unsupported" &&
        subStatus === "not-subscribed" && (
          <button
            type="button"
            onClick={enablePush}
            disabled={subscribing}
            className="w-fit text-xs text-accent underline disabled:opacity-50"
          >
            {subscribing
              ? "Enabling…"
              : permission === "granted"
                ? "Finish enabling notifications"
                : "Allow notifications"}
          </button>
        )}

      {enabled && subscribeError && (
        <p className="text-xs text-warning">{subscribeError}</p>
      )}
    </div>
  )
}
