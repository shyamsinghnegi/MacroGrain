"use client"

import { useRef, useState, useTransition } from "react"
import Link from "next/link"
import { X, GripVertical, Droplet, Copy, Pencil } from "lucide-react"
import { moveEntry, copyEntry, deleteEntry, deleteWaterEntry, updateEntry } from "./actions"
import { SourceBadge } from "@/components/source-badge"
import { hourInTimezone } from "@/lib/dates"
import { playSound } from "@/lib/sounds"

type Entry = {
  id: string
  datetime: string
  quantityG: number
  calories: number
  protein: number
  carbs: number
  fat: number
  source: "barcode" | "ai_photo" | "manual"
  name: string
}

type WaterEntry = {
  id: string
  datetime: string
  amountMl: number
}

// Long-press timing before the Move/Copy action menu appears - matches
// common mobile long-press conventions (iOS/Android context menus).
const LONG_PRESS_MS = 450

export function TimelineClient({
  entries,
  waterEntries,
  dateParam,
  timezone,
}: {
  entries: Entry[]
  waterEntries: WaterEntry[]
  dateParam: string
  timezone: string
}) {
  const [isPending, startTransition] = useTransition()
  const [actionMenuFor, setActionMenuFor] = useState<string | null>(null)
  const [copyingEntryId, setCopyingEntryId] = useState<string | null>(null)
  const [copyHour, setCopyHour] = useState<number>(12)
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "food" | "water"
    id: string
    label: string
    detail: string
  } | null>(null)
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null)
  const [editGrams, setEditGrams] = useState("")
  const [editCalories, setEditCalories] = useState("")
  const [editProtein, setEditProtein] = useState("")
  const [editCarbs, setEditCarbs] = useState("")
  const [editFat, setEditFat] = useState("")
  const [dragEntryId, setDragEntryId] = useState<string | null>(null)
  const [dragMode, setDragMode] = useState<"move" | "copy" | null>(null)

  function openEditModal(entry: Entry) {
    playSound("toggle")
    setEditingEntry(entry)
    setEditGrams(String(Math.round(entry.quantityG)))
    setEditCalories(String(Math.round(entry.calories)))
    setEditProtein(String(Math.round(entry.protein * 10) / 10))
    setEditCarbs(String(Math.round(entry.carbs * 10) / 10))
    setEditFat(String(Math.round(entry.fat * 10) / 10))
  }

  function handleEditGramsChange(nextVal: string) {
    setEditGrams(nextVal)
    const nextG = Number(nextVal)
    if (editingEntry && editingEntry.quantityG > 0 && Number.isFinite(nextG) && nextG > 0) {
      const ratio = nextG / editingEntry.quantityG
      setEditCalories(String(Math.round(editingEntry.calories * ratio)))
      setEditProtein(String(Math.round(editingEntry.protein * ratio * 10) / 10))
      setEditCarbs(String(Math.round(editingEntry.carbs * ratio * 10) / 10))
      setEditFat(String(Math.round(editingEntry.fat * ratio * 10) / 10))
    }
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingEntry) return
    const fd = new FormData()
    fd.set("entryId", editingEntry.id)
    fd.set("quantityG", editGrams)
    fd.set("calories", editCalories)
    fd.set("protein", editProtein)
    fd.set("carbs", editCarbs)
    fd.set("fat", editFat)
    setEditingEntry(null)
    startTransition(async () => {
      await updateEntry(fd)
      playSound("success")
    })
  }

  function handleCopyToHour(entryId: string, targetHour: number) {
    const fd = new FormData()
    fd.set("entryId", entryId)
    fd.set("hour", String(targetHour))
    fd.set("timezone", timezone)
    setCopyingEntryId(null)
    startTransition(async () => {
      await copyEntry(fd)
      playSound("success")
    })
  }
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const entriesByHour = new Map<number, Entry[]>()
  for (const entry of entries) {
    const hour = hourInTimezone(new Date(entry.datetime), timezone)
    const list = entriesByHour.get(hour) ?? []
    list.push(entry)
    entriesByHour.set(hour, list)
  }

  const waterByHour = new Map<number, WaterEntry[]>()
  for (const entry of waterEntries) {
    const hour = hourInTimezone(new Date(entry.datetime), timezone)
    const list = waterByHour.get(hour) ?? []
    list.push(entry)
    waterByHour.set(hour, list)
  }

  function handleDeleteWater(entryId: string) {
    const formData = new FormData()
    formData.set("entryId", entryId)
    playSound("remove")
    startTransition(async () => {
      await deleteWaterEntry(formData)
    })
  }

  function startLongPress(entryId: string) {
    longPressTimer.current = setTimeout(() => {
      setActionMenuFor(entryId)
    }, LONG_PRESS_MS)
  }

  function cancelLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  function handleDrop(hour: number) {
    if (!dragEntryId || !dragMode) return
    const formData = new FormData()
    formData.set("entryId", dragEntryId)
    formData.set("hour", String(hour))
    formData.set("timezone", timezone)
    const action = dragMode === "move" ? moveEntry : copyEntry
    playSound("success")
    startTransition(async () => {
      await action(formData)
    })
    setDragEntryId(null)
    setDragMode(null)
  }

  function handleDelete(entryId: string) {
    const formData = new FormData()
    formData.set("entryId", entryId)
    playSound("remove")
    startTransition(async () => {
      await deleteEntry(formData)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <Link
        href={`/log?returnTo=/timeline&date=${dateParam}`}
        className="mx-auto block w-fit rounded-pill bg-accent px-5 py-2 text-sm font-bold text-bg shadow-accent-glow"
      >
        + Search food
      </Link>

      {dragEntryId && (
        <p className="text-center font-mono text-[10px] text-accent">
          Drop on an hour to {dragMode} · drag cancels if dropped nowhere
        </p>
      )}

      <div className="flex w-full flex-col">
        {Array.from({ length: 24 }, (_, hour) => hour).map((hour) => {
          const hourEntries = entriesByHour.get(hour) ?? []
          const hourWater = waterByHour.get(hour) ?? []
          const nextHour = (hour + 1) % 24
          const period = hour < 12 ? "am" : "pm"
          const nextPeriod = nextHour < 12 ? "am" : "pm"
          const hour12 = hour % 12 === 0 ? 12 : hour % 12
          const nextHour12 = nextHour % 12 === 0 ? 12 : nextHour % 12
          const rangeLabel =
            period === nextPeriod
              ? `${hour12}–${nextHour12}${period}`
              : `${hour12}${period}–${nextHour12}${nextPeriod}`

          return (
            <div
              key={hour}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(hour)}
              className="flex min-h-24 w-full gap-3 border-t border-hairline px-4 py-3 first:border-t-0"
            >
              <div className="flex w-16 shrink-0 flex-col items-start gap-1.5 pt-1">
                <span className="font-mono text-[11px] whitespace-nowrap text-text-faint">
                  {rangeLabel}
                </span>
                <Link
                  href={`/log?returnTo=/timeline&date=${dateParam}&hour=${hour}`}
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border border-hairline text-xs text-text-muted"
                  aria-label={`Add food at ${rangeLabel}`}
                >
                  +
                </Link>
              </div>

              <div className="flex min-h-8 min-w-0 flex-1 flex-col gap-2">
                {hourEntries.length === 0 && hourWater.length === 0 && (
                  <p className="pt-1 font-mono text-[11px] text-text-faint">
                    Nothing logged
                  </p>
                )}
                {hourWater.map((water) => (
                  <div
                    key={water.id}
                    className="animate-fade-in-up flex items-center gap-2 rounded-card border border-info/25 bg-info/8 px-3 py-2"
                  >
                    <Droplet size={14} className="shrink-0 text-info" />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm text-text">{water.amountMl} ml</p>
                      <p className="font-mono text-[11px] text-text-muted">Water</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("toggle")
                        setConfirmDelete({
                          kind: "water",
                          id: water.id,
                          label: `${water.amountMl} ml water`,
                          detail: "Remove this water entry from your log?",
                        })
                      }}
                      disabled={isPending}
                      aria-label="Remove water entry"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-faint transition-colors hover:text-warning"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {hourEntries.map((entry) => (
                  <div key={entry.id} className="flex flex-col gap-1.5">
                    <div
                      draggable
                      onDragStart={() => {
                        setDragEntryId(entry.id)
                        setDragMode("move")
                      }}
                      onDragEnd={() => {
                        setDragEntryId(null)
                        setDragMode(null)
                      }}
                      onPointerDown={() => startLongPress(entry.id)}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      className="animate-fade-in-up relative flex items-center gap-2 rounded-card border border-hairline bg-card px-3 py-2 shadow-card"
                    >
                      <GripVertical
                        size={14}
                        className="shrink-0 cursor-grab text-text-faint"
                      />
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm text-text">{entry.name}</p>
                          <SourceBadge source={entry.source} />
                        </div>
                        <p className="font-mono text-[11px] text-text-muted">
                          {Math.round(entry.quantityG)}g ·{" "}
                          {Math.round(entry.calories)} kcal
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        disabled={isPending}
                        aria-label="Edit entry"
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-faint transition-colors hover:text-accent"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCopyingEntryId(copyingEntryId === entry.id ? null : entry.id)
                          setCopyHour(hour)
                        }}
                        disabled={isPending}
                        aria-label="Copy entry to another hour"
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-faint transition-colors hover:text-accent"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("toggle")
                          setConfirmDelete({
                            kind: "food",
                            id: entry.id,
                            label: entry.name,
                            detail: `${Math.round(entry.quantityG)}g · ${Math.round(entry.calories)} kcal`,
                          })
                        }}
                        disabled={isPending}
                        aria-label="Remove entry"
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-text-faint transition-colors hover:text-warning"
                      >
                        <X size={14} />
                      </button>

                      {actionMenuFor === entry.id && (
                        <div
                          className="animate-scale-in absolute top-full right-0 z-20 mt-1 flex origin-top-right gap-1 rounded-card border border-hairline bg-card-alt p-1 shadow-hero"
                          onPointerLeave={() => setActionMenuFor(null)}
                        >
                          <button
                            type="button"
                            className="rounded-input px-3 py-1.5 text-xs text-text"
                            onPointerDown={() => {
                              setDragEntryId(entry.id)
                              setDragMode("move")
                              setActionMenuFor(null)
                            }}
                          >
                            Move
                          </button>
                          <button
                            type="button"
                            className="rounded-input px-3 py-1.5 text-xs text-accent"
                            onPointerDown={() => {
                              setCopyingEntryId(entry.id)
                              setCopyHour(hour)
                              setActionMenuFor(null)
                            }}
                          >
                            Copy
                          </button>
                        </div>
                      )}
                    </div>

                    {copyingEntryId === entry.id && (
                      <div className="flex flex-wrap items-center gap-2 rounded-card border border-accent/30 bg-card-alt px-3 py-2">
                        <span className="font-mono text-[11px] text-text-muted">Copy to</span>
                        <select
                          value={copyHour}
                          onChange={(e) => setCopyHour(Number(e.target.value))}
                          aria-label="Target hour"
                          className="rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-xs text-text outline-none"
                        >
                          {Array.from({ length: 24 }, (_, h) => {
                            const nh = (h + 1) % 24
                            const p = h < 12 ? "am" : "pm"
                            const np = nh < 12 ? "am" : "pm"
                            const h12 = h % 12 === 0 ? 12 : h % 12
                            const nh12 = nh % 12 === 0 ? 12 : nh % 12
                            const label =
                              p === np ? `${h12}–${nh12}${p}` : `${h12}${p}–${nh12}${np}`
                            return (
                              <option key={h} value={h}>
                                {label}
                              </option>
                            )
                          })}
                        </select>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleCopyToHour(entry.id, copyHour)}
                          className="rounded-pill bg-accent px-3 py-1 font-mono text-[11px] font-bold text-bg"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => setCopyingEntryId(null)}
                          className="font-mono text-[11px] text-text-faint"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
          onClick={() => {
            playSound("toggle")
            setEditingEntry(null)
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-entry-title"
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="animate-scale-in w-full max-w-xs rounded-hero border border-hairline bg-surface p-5 shadow-hero"
          >
            <p className="font-doto text-[10px] tracking-[0.18em] text-accent uppercase">
              Edit entry
            </p>
            <h2 id="edit-entry-title" className="mt-1 truncate text-base font-semibold text-text">
              {editingEntry.name}
            </h2>
            <p className="mt-0.5 font-mono text-[10px] text-text-faint">
              Changing weight auto-scales macros; or edit any field directly.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-text-muted">Weight (g)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="1"
                  required
                  value={editGrams}
                  onChange={(e) => handleEditGramsChange(e.target.value)}
                  className="rounded-input border border-hairline bg-card px-2.5 py-2 font-mono text-xs text-text outline-none focus:border-accent"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-text-muted">Calories (kcal)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={editCalories}
                  onChange={(e) => setEditCalories(e.target.value)}
                  className="rounded-input border border-hairline bg-card px-2.5 py-2 font-mono text-xs text-text outline-none focus:border-accent"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-text-muted">Protein (g)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={editProtein}
                  onChange={(e) => setEditProtein(e.target.value)}
                  className="rounded-input border border-hairline bg-card px-2.5 py-2 font-mono text-xs text-text outline-none focus:border-accent"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-text-muted">Carbs (g)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={editCarbs}
                  onChange={(e) => setEditCarbs(e.target.value)}
                  className="rounded-input border border-hairline bg-card px-2.5 py-2 font-mono text-xs text-text outline-none focus:border-accent"
                />
              </label>
              <label className="col-span-2 flex flex-col gap-1">
                <span className="font-mono text-[10px] text-text-muted">Fat (g)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={editFat}
                  onChange={(e) => setEditFat(e.target.value)}
                  className="rounded-input border border-hairline bg-card px-2.5 py-2 font-mono text-xs text-text outline-none focus:border-accent"
                />
              </label>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playSound("toggle")
                  setEditingEntry(null)
                }}
                className="flex-1 rounded-pill border border-hairline bg-card px-4 py-2.5 font-mono text-xs font-medium text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="flex-1 rounded-pill bg-accent px-4 py-2.5 font-mono text-xs font-bold text-bg shadow-accent-glow"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
          onClick={() => {
            playSound("toggle")
            setConfirmDelete(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-scale-in w-full max-w-xs rounded-hero border border-hairline bg-surface p-5 shadow-hero"
          >
            <p className="font-doto text-[10px] tracking-[0.18em] text-warning uppercase">
              Remove entry
            </p>
            <h2 id="confirm-delete-title" className="mt-1.5 truncate text-base font-semibold text-text">
              {confirmDelete.label}
            </h2>
            <p className="mt-1 font-mono text-xs text-text-muted">{confirmDelete.detail}</p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playSound("toggle")
                  setConfirmDelete(null)
                }}
                className="flex-1 rounded-pill border border-hairline bg-card px-4 py-2.5 font-mono text-xs font-medium text-text"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  const target = confirmDelete
                  setConfirmDelete(null)
                  if (target.kind === "water") {
                    handleDeleteWater(target.id)
                  } else {
                    handleDelete(target.id)
                  }
                }}
                className="flex-1 rounded-pill bg-warning px-4 py-2.5 font-mono text-xs font-bold text-bg"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
