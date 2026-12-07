import { auth } from "@/auth"
import { db } from "@/db"
import { activityLogs, activitySyncSource, profiles } from "@/db/schema"
import { eq } from "drizzle-orm"
import { NextRequest } from "next/server"
import { z } from "zod"
import { toDateParam } from "@/lib/dates"

const SyncActivitySchema = z.object({
  date: z.string().date().optional(),
  steps: z.coerce.number().int().min(0).max(200_000),
  activeCalories: z.coerce.number().int().min(0).max(20_000).optional(),
  source: z.enum(activitySyncSource).default("health_connect"),
})

export async function POST(request: NextRequest) {
  let userId: string | null = null
  let timezone = "UTC"

  const authHeader = request.headers.get("authorization")
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim()
    if (token) {
      const profile = await db.query.profiles.findFirst({
        where: eq(profiles.syncToken, token),
      })
      if (profile) {
        userId = profile.userId
        timezone = profile.timezone
      }
    }
  }

  if (!userId) {
    const session = await auth()
    if (!session?.user?.id) {
      return new Response(null, { status: 401 })
    }
    userId = session.user.id
    const profile = await db.query.profiles.findFirst({
      where: eq(profiles.userId, userId),
    })
    if (profile?.timezone) timezone = profile.timezone
  }

  const body = await request.json().catch(() => null)
  const parsed = SyncActivitySchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: "Invalid activity payload" }, { status: 400 })
  }

  const date = parsed.data.date ?? toDateParam(new Date(), timezone)

  await db
    .insert(activityLogs)
    .values({
      userId,
      date,
      steps: parsed.data.steps,
      activeCalories: parsed.data.activeCalories ?? null,
      source: parsed.data.source,
      syncedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [activityLogs.userId, activityLogs.date],
      set: {
        steps: parsed.data.steps,
        activeCalories: parsed.data.activeCalories ?? null,
        source: parsed.data.source,
        syncedAt: new Date(),
      },
    })

  return Response.json({ ok: true, date, steps: parsed.data.steps })
}
