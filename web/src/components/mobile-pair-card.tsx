"use client"

import { useState } from "react"
import { Smartphone } from "lucide-react"

export function MobilePairCard() {
  const [code, setCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function generateCode() {
    setLoading(true)
    try {
      const res = await fetch("/api/auth/mobile-pair")
      if (res.ok) {
        const data = await res.json()
        setCode(data.code)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2.5 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-text">
          <Smartphone size={13} className="text-accent" />
          Link Android App
        </span>
        <button
          type="button"
          disabled={loading}
          onClick={generateCode}
          className="rounded-pill border border-hairline bg-surface px-3 py-1 font-mono text-[10px] text-text-muted transition-colors hover:text-text disabled:opacity-50"
        >
          {loading ? "Generating…" : code ? "New code" : "Get code"}
        </button>
      </div>
      {code ? (
        <div className="flex items-center justify-between rounded-input border border-accent/30 bg-accent/10 px-3 py-2">
          <span className="font-mono text-base font-bold tracking-[0.25em] text-accent">
            {code}
          </span>
          <span className="font-mono text-[10px] text-text-muted">expires in 5m</span>
        </div>
      ) : (
        <p className="font-mono text-[11px] text-text-faint">
          Generate a 1-time code to sign into the MacroGrain Android APK without WebView OAuth.
        </p>
      )}
    </div>
  )
}
