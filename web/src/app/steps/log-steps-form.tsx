"use client"

import { useActionState, useState } from "react"
import { logSteps } from "./actions"
import { Input, FieldError } from "@/components/input"
import { Button } from "@/components/button"
import { playSound } from "@/lib/sounds"

export function LogStepsForm({ currentSteps }: { currentSteps: number }) {
  const [state, formAction, pending] = useActionState(logSteps, undefined)
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(currentSteps > 0 ? String(currentSteps) : "")

  if (!open) {
    return (
      <Button
        variant="accent"
        onClick={() => {
          playSound("toggle")
          setOpen(true)
        }}
      >
        {currentSteps > 0 ? "Update today's steps" : "+ Log today's steps"}
      </Button>
    )
  }

  return (
    <form
      action={formAction}
      onSubmit={() => {
        if (value !== "") playSound("success")
      }}
      className="flex flex-col gap-3"
    >
      <Input
        name="steps"
        type="number"
        inputMode="numeric"
        min="0"
        max="200000"
        placeholder="Steps today (e.g. 8500)"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <FieldError message={state?.errors?.steps?.[0]} />
      <div className="flex gap-2.5">
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            playSound("toggle")
            setOpen(false)
          }}
        >
          Cancel
        </Button>
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  )
}
