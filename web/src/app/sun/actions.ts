"use server"

import { auth } from "@/auth"
import { db } from "@/db"
import { sunLogs } from "@/db/schema"
import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

const ToggleSunSchema = z.object({
  date: z.string().date(),
  checked: z.enum(["true", "false"]),
})

export async function toggleMiddaySun(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) redirect("/")

  const parsed = ToggleSunSchema.safeParse({
    date: formData.get("date"),
    checked: formData.get("checked"),
  })
  if (!parsed.success) return

  const { date, checked } = parsed.data
  if (checked === "true") {
    await db
      .insert(sunLogs)
      .values({ userId: session.user.id, date, minutes: 15 })
      .onConflictDoNothing({ target: [sunLogs.userId, sunLogs.date] })
  } else {
    await db
      .delete(sunLogs)
      .where(and(eq(sunLogs.userId, session.user.id), eq(sunLogs.date, date)))
  }

  revalidatePath("/")
}
