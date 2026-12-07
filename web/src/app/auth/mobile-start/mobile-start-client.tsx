"use client"

import { useEffect, useRef } from "react"

export function MobileStartClient({ startGoogle }: { startGoogle: () => Promise<void> }) {
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    formRef.current?.requestSubmit()
  }, [])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      <p className="font-mono text-sm text-text-muted">Redirecting to Google Sign-In…</p>
      <form ref={formRef} action={startGoogle}>
        <button
          type="submit"
          className="rounded-pill bg-accent px-5 py-2.5 text-sm font-bold text-bg"
        >
          Continue with Google
        </button>
      </form>
    </div>
  )
}
