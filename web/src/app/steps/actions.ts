"use server"

import { auth } from "@/auth"
import { db } from "@/db"
import { activityLogs } from "@/db/schema"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { toDateParam } from "@/lib/dates"
import { getTimezone } from "@/lib/timezone"
import { z } from "zod"

const LogStepsSchema = z.object({
  steps: z.coerce.number().int().min(0, "Steps cannot be negative").max(200_000, "Steps look too high"),
})

export type LogStepsFormState =
  | { errors?: { steps?: string[] }; message?: string }
  | undefined

export async function logSteps(
  _prevState: LogStepsFormState,
  formData: FormData
): Promise<LogStepsFormState> {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/")
  }

  const validated = LogStepsSchema.safeParse({
    steps: formData.get("steps"),
  })
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors }
  }

  const tz = await getTimezone()
  const today = toDateParam(new Date(), tz)

  await db
    .insert(activityLogs)
    .values({
      userId: session.user.id,
      date: today,
      steps: validated.data.steps,
      source: "manual",
    })
    .onConflictDoUpdate({
      target: [activityLogs.userId, activityLogs.date],
      set: {
        steps: validated.data.steps,
        source: "manual",
      },
    })

  revalidatePath("/steps")
  revalidatePath("/")
  redirect(`/steps?toast=${encodeURIComponent(`Steps updated · ${validated.data.steps.toLocaleString()}`)}`)
}
