"use client"

import { useState } from "react"
import { Activity, Copy, Check } from "lucide-react"
import { generateSyncToken } from "@/app/settings/actions"

export function StepSyncCard({ syncToken }: { syncToken: string | null }) {
  const [copied, setCopied] = useState(false)

  function copyToken() {
    if (!syncToken) return
    navigator.clipboard.writeText(syncToken).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }).catch(() => {})
  }

  return (
    <div className="flex flex-col gap-2.5 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-text">
          <Activity size={13} className="text-accent" />
          Step Sync (Watch / Phone)
        </span>
        <form action={generateSyncToken}>
          <button
            type="submit"
            className="rounded-pill border border-hairline bg-surface px-3 py-1 font-mono text-[10px] text-text-muted transition-colors hover:text-text"
          >
            {syncToken ? "Rotate key" : "Generate key"}
          </button>
        </form>
      </div>
      {syncToken ? (
        <div className="flex items-center justify-between gap-2 rounded-input border border-hairline bg-surface px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-text-muted">
            POST /api/activity/sync · ••••••••••••
          </code>
          <button
            type="button"
            onClick={copyToken}
            className="flex items-center gap-1 font-mono text-[10px] text-accent"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : (
        <p className="font-mono text-[11px] text-text-faint">
          Generate a Bearer token to push Realme Watch S2 steps from Health Connect / MacroDroid / Shortcuts.
        </p>
      )}
    </div>
  )
}
