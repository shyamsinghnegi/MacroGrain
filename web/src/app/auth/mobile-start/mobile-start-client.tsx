"use client"

import { useEffect, useRef } from "react"
import { DitherBg } from "@/components/dither-bg"
import { GrainBuddy } from "@/components/grain-buddy"

export function MobileStartClient({
  startGoogle,
  mode = "login",
}: {
  startGoogle: () => Promise<void>
  mode?: "create" | "login"
}) {
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    formRef.current?.requestSubmit()
  }, [])

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 overflow-hidden bg-bg px-6 text-center">
      <DitherBg height={360} fadeAt={30} />
      <div className="relative z-10 flex flex-col items-center gap-4">
        <GrainBuddy mood="scan" size={56} />
        <div>
          <p className="font-doto text-lg font-bold text-text">
            {mode === "create" ? "Creating your account…" : "Logging you in…"}
          </p>
          <p className="mt-1 font-mono text-xs text-text-muted">
            Opening Google account picker
          </p>
        </div>
        <form ref={formRef} action={startGoogle}>
          <button
            type="submit"
            className="mt-2 rounded-pill bg-accent px-5 py-2.5 text-sm font-bold text-bg shadow-accent-glow"
          >
            Continue with Google
          </button>
        </form>
      </div>
    </div>
  )
}
