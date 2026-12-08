"use client"

import { useRef, useState } from "react"
import { Check, Copy, Smartphone } from "lucide-react"
import { playSound } from "@/lib/sounds"

export function MobilePairCard() {
  const [code, setCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function copyCode(value: string) {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    playSound("success")
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 2000)
  }

  async function generateCode() {
    playSound("toggle")
    setLoading(true)
    try {
      const res = await fetch("/api/auth/mobile-pair")
      if (res.ok) {
        const data = await res.json()
        setCode(data.code)
        await copyCode(data.code)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex flex-col gap-2.5 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-text">
          <Smartphone size={13} className="text-accent" />
          Link Android App
        </span>
        <button
          type="button"
          disabled={loading}
          onClick={generateCode}
          className="rounded-pill border border-hairline bg-surface px-3 py-1 font-mono text-[10px] text-text-muted transition-all hover:text-text active:scale-95 disabled:opacity-50"
        >
          {loading ? "Generating…" : code ? "New code" : "Get code"}
        </button>
      </div>

      {code ? (
        <button
          type="button"
          onClick={() => copyCode(code)}
          aria-label="Copy pairing code"
          className="flex items-center justify-between rounded-input border border-accent/30 bg-accent/10 px-3 py-2 text-left transition-transform active:scale-98"
        >
          <span className="flex items-center gap-2 font-mono text-base font-bold tracking-[0.25em] text-accent">
            {code}
            {copied ? <Check size={14} className="text-accent" /> : <Copy size={13} className="text-accent/70" />}
          </span>
          <span className="font-mono text-[10px] text-text-muted">
            {copied ? "copied!" : "tap to copy · 5m"}
          </span>
        </button>
      ) : (
        <p className="font-mono text-[11px] text-text-faint">
          Generate a 1-time code to sign into the MacroGrain Android APK without WebView OAuth.
        </p>
      )}

      {copied && (
        <div
          role="status"
          className="animate-scale-in fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-pill border border-accent/40 bg-surface px-4 py-2 font-mono text-xs font-semibold text-accent shadow-hero"
        >
          Copied {code} to clipboard
        </div>
      )}
    </div>
  )
}
