"use client"

import { useActionState, useState } from "react"
import { saveProfile } from "./actions"
import { Label, FieldError } from "@/components/input"
import { Button } from "@/components/button"
import { SelectableList } from "@/components/selectable-list"
import { StepProgress } from "@/components/step-progress"
import { DobPicker } from "@/components/dob-picker"
import { playSound } from "@/lib/sounds"
import { Minus, Ruler, Scale, TrendingDown, TrendingUp } from "lucide-react"
import Link from "next/link"
import {
  cmToFtIn,
  ftInToCm,
  kgToLb,
  lbToKg,
  type UnitSystem,
} from "@/lib/units"

// Standard Harris-Benedict/Mifflin activity multipliers — displayed now,
// used for real TDEE math in Phase 6.
const activityLevels = [
  { value: "sedentary", short: "Desk", label: "Sedentary", desc: "Little to no exercise", meta: "×1.2" },
  { value: "light", short: "Light", label: "Light", desc: "1–3 days/week", meta: "×1.375" },
  { value: "moderate", short: "Mod", label: "Moderate", desc: "3–5 days/week", meta: "×1.55" },
  { value: "active", short: "Active", label: "Active", desc: "6–7 days/week", meta: "×1.725" },
  { value: "very_active", short: "Max", label: "Very active", desc: "2× daily / physical job", meta: "×1.9" },
] as const

const sexes = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const

const goals = [
  { value: "cut", label: "Cut", sub: "Lose fat", icon: TrendingDown },
  { value: "maintain", label: "Maintain", sub: "Stay steady", icon: Minus },
  { value: "bulk", label: "Bulk", sub: "Build mass", icon: TrendingUp },
] as const

const paces = [
  { value: "slow", label: "Slow", meta: "gentle" },
  { value: "steady", label: "Steady", meta: "recommended" },
  { value: "aggressive", label: "Aggressive", meta: "faster" },
] as const

type Profile = {
  heightCm: number | null
  sex: "male" | "female" | null
  birthDate: string | null
  activityLevel: (typeof activityLevels)[number]["value"] | null
  goal: (typeof goals)[number]["value"] | null
}

function HeightInput({
  unitSystem,
  defaultValueCm,
}: {
  unitSystem: UnitSystem
  defaultValueCm?: number
}) {
  const initial = defaultValueCm ? cmToFtIn(defaultValueCm) : null
  const [ft, setFt] = useState(initial ? String(initial.ft) : "")
  const [inches, setInches] = useState(initial ? String(initial.in) : "")
  const [cm, setCm] = useState(defaultValueCm ? String(defaultValueCm) : "")

  if (unitSystem === "imperial") {
    const cmValue = ft !== "" && inches !== "" ? ftInToCm(Number(ft), Number(inches)) : ""
    return (
      <div className="flex-1 rounded-card border border-hairline bg-card px-4 py-3.5 transition-colors focus-within:border-accent">
        <label className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-text-muted uppercase">
          <Ruler size={11} className="text-accent" />
          Height
        </label>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <input
            type="number"
            inputMode="numeric"
            step="1"
            min={0}
            placeholder="5"
            value={ft}
            onChange={(e) => setFt(e.target.value)}
            className="w-10 min-w-0 bg-transparent font-doto text-2xl font-bold text-text placeholder-text-ghost outline-none"
          />
          <span className="font-mono text-xs text-text-faint">ft</span>
          <input
            type="number"
            inputMode="numeric"
            step="1"
            min={0}
            max={11}
            placeholder="8"
            value={inches}
            onChange={(e) => setInches(e.target.value)}
            className="w-10 min-w-0 bg-transparent font-doto text-2xl font-bold text-text placeholder-text-ghost outline-none"
          />
          <span className="font-mono text-xs text-text-faint">in</span>
        </div>
        <input type="hidden" name="heightCm" value={cmValue} />
      </div>
    )
  }

  return (
    <div className="flex-1 rounded-card border border-hairline bg-card px-4 py-3.5 transition-colors focus-within:border-accent">
      <label htmlFor="heightCm" className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-text-muted uppercase">
        <Ruler size={11} className="text-accent" />
        Height
      </label>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <input
          id="heightCm"
          name="heightCm"
          type="number"
          inputMode="decimal"
          step="0.1"
          value={cm}
          placeholder="172"
          onChange={(e) => setCm(e.target.value)}
          className="w-full min-w-0 bg-transparent font-doto text-2xl font-bold text-text placeholder-text-ghost outline-none"
        />
        <span className="font-mono text-xs text-text-faint">cm</span>
      </div>
    </div>
  )
}

function WeightInput({
  unitSystem,
  defaultValueKg,
}: {
  unitSystem: UnitSystem
  defaultValueKg?: number
}) {
  const initial =
    defaultValueKg == null
      ? ""
      : unitSystem === "imperial"
        ? String(Math.round(kgToLb(defaultValueKg) * 10) / 10)
        : String(defaultValueKg)
  const [value, setValue] = useState(initial)
  const unitLabel = unitSystem === "imperial" ? "lb" : "kg"
  const kgValue = value === "" ? "" : unitSystem === "imperial" ? lbToKg(Number(value)) : Number(value)

  return (
    <div className="flex-1 rounded-card border border-hairline bg-card px-4 py-3.5 transition-colors focus-within:border-accent">
      <label htmlFor="weightKgInput" className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-text-muted uppercase">
        <Scale size={11} className="text-accent" />
        Weight
      </label>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <input
          id="weightKgInput"
          type="number"
          inputMode="decimal"
          step="0.1"
          value={value}
          placeholder={unitSystem === "imperial" ? "155" : "70"}
          onChange={(e) => setValue(e.target.value)}
          className="w-full min-w-0 bg-transparent font-doto text-2xl font-bold text-text placeholder-text-ghost outline-none"
        />
        <span className="font-mono text-xs text-text-faint">{unitLabel}</span>
      </div>
      <input type="hidden" name="weightKg" value={kgValue} />
    </div>
  )
}

export function ProfileForm({
  profile,
  weightKg,
  unitSystem,
}: {
  profile: Profile | undefined
  weightKg: number | undefined
  unitSystem: UnitSystem
}) {
  const [state, formAction, pending] = useActionState(saveProfile, undefined)
  const [selectedUnit, setSelectedUnit] = useState<UnitSystem>(unitSystem)
  const [selectedSex, setSelectedSex] = useState<(typeof sexes)[number]["value"] | "">(
    profile?.sex ?? ""
  )
  const [selectedActivity, setSelectedActivity] = useState<(typeof activityLevels)[number]["value"]>(
    profile?.activityLevel ?? "moderate"
  )
  const [selectedGoal, setSelectedGoal] = useState<(typeof goals)[number]["value"]>(
    profile?.goal ?? "maintain"
  )
  const activeLevelInfo =
    activityLevels.find((a) => a.value === selectedActivity) ?? activityLevels[2]

  const isFirstTime = !profile

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex items-center gap-3.5">
        {isFirstTime ? (
          <>
            <Link href="/" className="font-mono text-lg text-text-faint">
              ←
            </Link>
            <div className="flex-1">
              <StepProgress step={2} total={3} />
            </div>
          </>
        ) : (
          <Link href="/profile" className="font-mono text-xs text-text-muted hover:text-text">
            ← Back to profile
          </Link>
        )}
      </div>

      <div className="rounded-hero bg-surface p-5 shadow-hero flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
            Body metrics
          </p>
          <input type="hidden" name="unitSystem" value={selectedUnit} />
          <div className="flex rounded-pill border border-hairline bg-card p-0.5">
            {(["metric", "imperial"] as const).map((u) => {
              const active = selectedUnit === u
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    playSound("toggle")
                    setSelectedUnit(u)
                  }}
                  className={`rounded-pill px-2.5 py-1 font-mono text-[10px] outline-none transition-colors [-webkit-tap-highlight-color:transparent] ${
                    active ? "bg-accent font-bold text-bg" : "text-text-muted hover:text-text"
                  }`}
                >
                  {u === "metric" ? "cm · kg" : "ft · lb"}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <div className="flex gap-3">
            <HeightInput unitSystem={selectedUnit} defaultValueCm={profile?.heightCm ?? undefined} />
            <WeightInput unitSystem={selectedUnit} defaultValueKg={weightKg ?? undefined} />
          </div>
          <FieldError message={state?.errors?.heightCm?.[0] ?? state?.errors?.weightKg?.[0]} />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Sex</Label>
          <input type="hidden" name="sex" value={selectedSex} />
          <div className="grid grid-cols-2 gap-2.5">
            {sexes.map((s) => {
              const active = selectedSex === s.value
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => {
                    playSound("toggle")
                    setSelectedSex(s.value)
                  }}
                  aria-pressed={active}
                  className={`flex items-center justify-center gap-2 rounded-card border py-3 text-sm font-semibold outline-none transition-all active:scale-95 [-webkit-tap-highlight-color:transparent] ${
                    active
                      ? "border-accent bg-accent/12 text-accent shadow-card"
                      : "border-hairline bg-card text-text-muted hover:text-text"
                  }`}
                >
                  <span className="font-mono text-base">{s.value === "male" ? "♂" : "♀"}</span>
                  <span className={active ? "text-text" : ""}>{s.label}</span>
                </button>
              )
            })}
          </div>
          <FieldError message={state?.errors?.sex?.[0]} />
        </div>

        <div>
          <DobPicker name="birthDate" defaultValue={profile?.birthDate ?? undefined} />
          <FieldError message={state?.errors?.birthDate?.[0]} />
        </div>
      </div>

      <div className="rounded-hero bg-surface p-5 shadow-hero flex flex-col gap-5">
        <p className="label-mono font-doto text-[10px] tracking-[0.18em] text-text-muted uppercase">
          Activity &amp; goal
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <Label>Activity level</Label>
            <span className="font-mono text-[11px] font-semibold text-accent">
              {activeLevelInfo.meta}
            </span>
          </div>
          <input type="hidden" name="activityLevel" value={selectedActivity} />
          <div className="grid grid-cols-5 gap-1.5">
            {activityLevels.map((lvl, idx) => {
              const active = selectedActivity === lvl.value
              return (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => {
                    playSound("toggle")
                    setSelectedActivity(lvl.value)
                  }}
                  aria-pressed={active}
                  className={`flex flex-col items-center justify-between gap-2 rounded-card border py-2.5 px-1 outline-none transition-all active:scale-95 [-webkit-tap-highlight-color:transparent] ${
                    active
                      ? "border-accent bg-accent/12 text-accent shadow-card"
                      : "border-hairline bg-card text-text-muted hover:text-text"
                  }`}
                >
                  <div className="flex h-4 items-end gap-0.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className={`w-1 rounded-full transition-colors ${
                          bar <= idx
                            ? active
                              ? "bg-accent"
                              : "bg-text-muted"
                            : "bg-hairline"
                        }`}
                        style={{ height: `${6 + bar * 2.5}px` }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] font-semibold">
                    {lvl.short}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="font-mono text-[11px] text-text-muted">
            <span className="text-text">{activeLevelInfo.label}</span> · {activeLevelInfo.desc}
          </p>
          <FieldError message={state?.errors?.activityLevel?.[0]} />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Goal</Label>
          <input type="hidden" name="goal" value={selectedGoal} />
          <div className="grid grid-cols-3 gap-2">
            {goals.map((g) => {
              const active = selectedGoal === g.value
              const Icon = g.icon
              return (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => {
                    playSound("toggle")
                    setSelectedGoal(g.value)
                  }}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-1 rounded-card border px-2 py-3 text-center outline-none transition-all active:scale-95 [-webkit-tap-highlight-color:transparent] ${
                    active
                      ? "border-accent bg-accent/12 text-accent shadow-card"
                      : "border-hairline bg-card text-text-muted hover:text-text"
                  }`}
                >
                  <Icon size={15} />
                  <span className="text-xs font-semibold text-text">{g.label}</span>
                  <span className="font-mono text-[10px] text-text-faint">{g.sub}</span>
                </button>
              )
            })}
          </div>
          <FieldError message={state?.errors?.goal?.[0]} />
        </div>

        {selectedGoal !== "maintain" && (
          <div className="flex flex-col gap-1.5">
            <Label>How aggressive?</Label>
            <SelectableList name="pace" options={paces} defaultValue="steady" />
            <FieldError message={state?.errors?.pace?.[0]} />
          </div>
        )}
        {selectedGoal === "maintain" && <input type="hidden" name="pace" value="steady" />}
      </div>

      <Button type="submit" variant="accent" disabled={pending} className="mt-2">
        {pending ? "Saving..." : isFirstTime ? "Continue" : "Save changes"}
      </Button>
    </form>
  )
}
