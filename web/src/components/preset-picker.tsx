"use client"

import { useEffect, useState } from "react"
import { Bookmark, X } from "lucide-react"

export type MealPreset = {
  id: string
  name: string
  descriptionText: string
}

export function PresetPicker({
  onSelect,
  savePreset,
  onSavePresetChange,
  presetName,
  onPresetNameChange,
  darkOverlay = false,
}: {
  onSelect: (descriptionText: string) => void
  savePreset: boolean
  onSavePresetChange: (checked: boolean) => void
  presetName: string
  onPresetNameChange: (name: string) => void
  darkOverlay?: boolean
}) {
  const [presets, setPresets] = useState<MealPreset[]>([])

  useEffect(() => {
    let cancelled = false
    fetch("/api/presets")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.presets)) {
          setPresets(data.presets)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    setPresets((prev) => prev.filter((p) => p.id !== id))
    await fetch(`/api/presets?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {})
  }

  const labelClass = darkOverlay ? "text-white/80" : "text-text-muted"
  const chipClass = darkOverlay
    ? "border-white/20 bg-white/10 text-white hover:bg-white/15"
    : "border-hairline bg-card text-text hover:bg-card-alt"

  return (
    <div className="flex flex-col gap-2.5">
      {presets.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className={`flex items-center gap-1.5 font-mono text-[10px] tracking-wide uppercase ${labelClass}`}>
            <Bookmark size={11} className="text-accent" />
            My Kitchen Recipes
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <div
                key={preset.id}
                onClick={() => onSelect(preset.descriptionText)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelect(preset.descriptionText)
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded-pill border px-3 py-1 font-mono text-[11px] transition-colors ${chipClass}`}
              >
                <span className="max-w-[160px] truncate">{preset.name}</span>
                <button
                  type="button"
                  onClick={(e) => handleDelete(e, preset.id)}
                  aria-label={`Delete ${preset.name}`}
                  className="opacity-60 hover:opacity-100"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label className={`flex cursor-pointer items-center gap-2 font-mono text-[11px] ${labelClass}`}>
          <input
            type="checkbox"
            checked={savePreset}
            onChange={(e) => onSavePresetChange(e.target.checked)}
            className="size-3.5 accent-[var(--color-accent)]"
          />
          Save as Preset
        </label>
        {savePreset && (
          <input
            type="text"
            value={presetName}
            onChange={(e) => onPresetNameChange(e.target.value)}
            placeholder="Preset name (e.g. Standard Dal or Aloo Gobhi)"
            className={
              darkOverlay
                ? "rounded-input border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder-white/40 outline-none focus:border-accent"
                : "rounded-input border border-hairline bg-card px-3 py-2 text-xs text-text placeholder-text-faint outline-none focus:border-accent"
            }
          />
        )}
      </div>
    </div>
  )
}
