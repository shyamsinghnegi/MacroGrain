"use client"

import { useState } from "react"

export function MobilePairLogin() {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (code.trim().length !== 6 || pending) return
    setPending(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/mobile-pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(data?.error ?? "Could not pair app.")
        setPending(false)
        return
      }
      window.location.replace("/")
    } catch {
      setError("Network error. Try again.")
      setPending(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 text-center font-mono text-[11px] text-text-muted underline"
      >
        Using the Android app? Sign in with pairing code
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mt-1 flex flex-col gap-2 rounded-card border border-hairline bg-card p-3">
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
