"use client"

import { useFormStatus } from "react-dom"
import { playSound } from "@/lib/sounds"

export function SignOutButton({
  label = "Sign out",
  pendingLabel = "Signing out…",
  className = "w-full rounded-pill border-[1.5px] border-warning/40 px-5 py-2 text-sm font-medium text-warning transition-all hover:border-warning/70 active:scale-95",
}: {
  label?: string
  pendingLabel?: string
  className?: string
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={() => playSound("remove")}
      className={className}
    >
      {pending ? pendingLabel : label}
    </button>
  )
}
