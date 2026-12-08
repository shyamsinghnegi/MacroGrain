"use client"

import { useState } from "react"
import { triggerHaptic } from "@/lib/sounds"

const WIDTH = 330
const HEIGHT = 148
const PADDING_BOTTOM = 20
const PADDING_TOP = 18

type DaySteps = { date: string; steps: number }

export function StepChart({
  days,
  goal,
}: {
  days: DaySteps[]
  goal: number
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  if (days.length === 0) {
    return (
      <div className="flex h-[148px] items-center justify-center rounded-card border border-dashed border-hairline">
        <p className="text-sm text-text-muted">No step data yet</p>
      </div>
    )
  }

  const maxValue = Math.max(goal, ...days.map((d) => d.steps)) * 1.1
  const barWidth = (WIDTH / days.length) * 0.6
  const gap = WIDTH / days.length

  const yFor = (steps: number) =>
    HEIGHT -
    PADDING_BOTTOM -
    (steps / maxValue) * (HEIGHT - PADDING_BOTTOM - PADDING_TOP)
  const goalY = yFor(goal)
  const labelEvery = days.length > 14 ? 7 : days.length > 7 ? 2 : 1

  function handleBarTap(date: string) {
    triggerHaptic("toggle")
    setSelectedDate((prev) => (prev === date ? null : date))
  }

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label="Daily steps chart"
      >
        <line
          x1={0}
          x2={WIDTH}
          y1={goalY}
          y2={goalY}
          stroke="var(--color-text-faint)"
          strokeDasharray="3 3"
        />
        {days.map((day, i) => {
          const hitGoal = day.steps >= goal
          const x = i * gap + (gap - barWidth) / 2
          const y = yFor(day.steps)
          const h = HEIGHT - PADDING_BOTTOM - y
          const isSelected = selectedDate === day.date
          const labelX = Math.min(Math.max(i * gap + gap / 2, 22), WIDTH - 22)
          const labelY = Math.max(12, y - 5)

          return (
            <g
              key={day.date}
              onClick={() => handleBarTap(day.date)}
              className="cursor-pointer"
            >
              <rect x={i * gap} y={0} width={gap} height={HEIGHT} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(h, day.steps > 0 ? 2 : 0)}
                rx={2}
                fill={hitGoal ? "var(--color-accent)" : "var(--color-info)"}
                opacity={
                  selectedDate && !isSelected
                    ? day.steps === 0
                      ? 0.1
                      : 0.45
                    : day.steps === 0
                      ? 0.15
                      : 1
                }
              />
              {isSelected && (
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  fill={hitGoal ? "var(--color-accent)" : "var(--color-text)"}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {day.steps.toLocaleString()}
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
