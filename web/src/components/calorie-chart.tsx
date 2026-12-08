"use client"

import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { triggerHaptic } from "@/lib/sounds"

// Calorie-vs-target bar chart for the dashboard's weekly/monthly view.
// One bar per day: lime if at/under target, warning-orange if over —
// same semantic as the weight-delta coloring on /weight.

const WIDTH = 330
const HEIGHT = 148
const PADDING_BOTTOM = 20
const PADDING_TOP = 18

type DayTotal = { date: string; calories: number }

export function CalorieChart({
  days,
  target,
}: {
  days: DayTotal[]
  target: number
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const bars = svg.querySelectorAll("rect[data-bar]")
    if (bars.length === 0) return

    const mm = gsap.matchMedia()
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        bars,
        { scaleY: 0, transformOrigin: "bottom center" },
        { scaleY: 1, duration: 0.35, stagger: 0.025, ease: "power2.out" }
      )
    })

    return () => mm.revert()
  }, [days])

  if (days.length === 0) {
    return (
      <div className="flex h-[148px] items-center justify-center rounded-card border border-dashed border-hairline">
        <p className="text-sm text-text-muted">No data for this range</p>
      </div>
    )
  }

  const maxValue = Math.max(target, ...days.map((d) => d.calories)) * 1.1
  const barWidth = (WIDTH / days.length) * 0.6
  const gap = WIDTH / days.length

  const yFor = (calories: number) =>
    HEIGHT -
    PADDING_BOTTOM -
    (calories / maxValue) * (HEIGHT - PADDING_BOTTOM - PADDING_TOP)
  const targetY = yFor(target)

  // Thin the x-axis labels so they don't overlap on longer ranges.
  const labelEvery = days.length > 14 ? 7 : days.length > 7 ? 2 : 1

  function handleBarTap(date: string) {
    triggerHaptic("toggle")
    setSelectedDate((prev) => (prev === date ? null : date))
  }

  return (
    <div className="flex flex-col gap-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label="Calories vs target chart"
      >
        <line
          x1={0}
          x2={WIDTH}
          y1={targetY}
          y2={targetY}
          stroke="var(--color-text-faint)"
          strokeDasharray="3 3"
        />
        {days.map((day, i) => {
          const over = day.calories > target
          const x = i * gap + (gap - barWidth) / 2
          const y = yFor(day.calories)
          const h = HEIGHT - PADDING_BOTTOM - y
          const isSelected = selectedDate === day.date
          const labelX = Math.min(Math.max(i * gap + gap / 2, 18), WIDTH - 18)
          const labelY = Math.max(12, y - 5)

          return (
            <g
              key={day.date}
              onClick={() => handleBarTap(day.date)}
              className="cursor-pointer"
            >
              <rect
                x={i * gap}
                y={0}
                width={gap}
                height={HEIGHT}
                fill="transparent"
              />
              <rect
                data-bar="true"
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(h, day.calories > 0 ? 2 : 0)}
                rx={2}
                fill={over ? "var(--color-warning)" : "var(--color-accent)"}
                opacity={
                  selectedDate && !isSelected
                    ? day.calories === 0
                      ? 0.1
                      : 0.45
                    : day.calories === 0
                      ? 0.15
                      : 1
                }
              />
              {isSelected && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  fill={over ? "var(--color-warning)" : "var(--color-accent)"}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {Math.round(day.calories)}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      <div className="flex font-mono text-[10px] font-semibold text-text-muted">
        {days.map((day, i) => (
          <span key={day.date} className="flex-1 text-center">
            {i % labelEvery === 0
              ? new Date(`${day.date}T00:00:00.000Z`).toLocaleDateString("en-US", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                })
              : ""}
          </span>
        ))}
      </div>
    </div>
  )
}
