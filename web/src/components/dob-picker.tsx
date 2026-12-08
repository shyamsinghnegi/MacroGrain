"use client"

import { useState } from "react"
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react"
import { playSound } from "@/lib/sounds"

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const

function parseIso(iso?: string): { year: number; month: number; day: number } | null {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) }
}

function toIso(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, "0")
  const dd = String(day).padStart(2, "0")
  return `${year}-${mm}-${dd}`
}

function formatDisplay(iso: string): string {
  const parsed = parseIso(iso)
  if (!parsed) return ""
  const shortMonth = MONTHS[parsed.month].slice(0, 3)
  return `${String(parsed.day).padStart(2, "0")} ${shortMonth} ${parsed.year}`
}

export function DobPicker({
  name = "birthDate",
  defaultValue,
}: {
  name?: string
  defaultValue?: string
}) {
  const initialParsed = parseIso(defaultValue)
  const currentYear = new Date().getFullYear()
  const maxYear = currentYear - 10
  const minYear = 1935

  const [value, setValue] = useState(defaultValue ?? "")
  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(initialParsed?.year ?? 2000)
  const [viewMonth, setViewMonth] = useState(initialParsed?.month ?? 0)

  const selected = parseIso(value)
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7

  const years: number[] = []
  for (let y = maxYear; y >= minYear; y--) {
    years.push(y)
  }

  function prevMonth() {
    playSound("toggle")
    if (viewMonth === 0) {
      if (viewYear > minYear) {
        setViewYear((y) => y - 1)
        setViewMonth(11)
      }
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  function nextMonth() {
    playSound("toggle")
    if (viewMonth === 11) {
      if (viewYear < maxYear) {
        setViewYear((y) => y + 1)
        setViewMonth(0)
      }
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  function selectDay(day: number) {
    playSound("success")
    setValue(toIso(viewYear, viewMonth, day))
    setOpen(false)
  }

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => {
          playSound("toggle")
          if (selected) {
            setViewYear(selected.year)
            setViewMonth(selected.month)
          }
          setOpen(true)
        }}
        className="flex w-full items-center justify-between rounded-card border border-hairline bg-card px-4 py-3.5 text-left outline-none transition-colors hover:border-accent/50 active:scale-[0.99] [-webkit-tap-highlight-color:transparent]"
      >
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-text-muted uppercase">
            <Calendar size={11} className="text-accent" />
            Date of birth
          </span>
          <p
            className={`mt-1.5 font-doto text-xl font-bold ${
              value ? "text-text" : "text-text-ghost"
            }`}
          >
            {value ? formatDisplay(value) : "dd · mmm · yyyy"}
          </p>
        </div>
        <Calendar size={18} className="shrink-0 text-text-faint" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"
          onClick={() => {
            playSound("toggle")
            setOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select date of birth"
            onClick={(e) => e.stopPropagation()}
            className="animate-scale-in w-full max-w-xs rounded-hero border border-hairline bg-surface p-4 shadow-hero"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Month"
                  value={viewMonth}
                  onChange={(e) => {
                    playSound("toggle")
                    setViewMonth(Number(e.target.value))
                  }}
                  className="rounded-input border border-hairline bg-card px-2 py-1.5 font-mono text-xs font-semibold text-text outline-none focus:border-accent"
                >
                  {MONTHS.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Year"
                  value={viewYear}
                  onChange={(e) => {
                    playSound("toggle")
                    setViewYear(Number(e.target.value))
                  }}
                  className="rounded-input border border-hairline bg-card px-2 py-1.5 font-mono text-xs font-semibold text-text outline-none focus:border-accent"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="flex size-8 items-center justify-center rounded-full border border-hairline bg-card text-text-muted hover:text-text"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="flex size-8 items-center justify-center rounded-full border border-hairline bg-card text-text-muted hover:text-text"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="mb-1.5 grid grid-cols-7 text-center">
              {WEEKDAYS.map((d) => (
                <span key={d} className="font-mono text-[10px] font-semibold text-text-faint">
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }, (_, i) => (
                <span key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1
                const isSelected =
                  selected?.year === viewYear &&
                  selected?.month === viewMonth &&
                  selected?.day === day
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => selectDay(day)}
                    className={`flex h-9 items-center justify-center rounded-input font-mono text-xs transition-colors outline-none [-webkit-tap-highlight-color:transparent] ${
                      isSelected
                        ? "bg-accent font-bold text-bg shadow-accent-glow"
                        : "text-text hover:bg-card"
                    }`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex justify-between border-t border-hairline pt-3">
              <button
                type="button"
                onClick={() => {
                  playSound("toggle")
                  setValue("")
                  setOpen(false)
                }}
                className="font-mono text-xs text-text-faint hover:text-text"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("toggle")
                  setOpen(false)
                }}
                className="font-mono text-xs font-semibold text-accent"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
