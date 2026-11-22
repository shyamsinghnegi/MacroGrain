import { auth } from "@/auth"
import { db } from "@/db"
import { mealPresets } from "@/db/schema"
import { and, desc, eq } from "drizzle-orm"
import { NextRequest } from "next/server"
import { z } from "zod"

const CreatePresetSchema = z.object({
  name: z.string().trim().min(1).max(80),
  descriptionText: z.string().trim().min(1).max(2000),
})

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return new Response(null, { status: 401 })
  }

  const rows = await db
    .select({
      id: mealPresets.id,
      name: mealPresets.name,
      descriptionText: mealPresets.descriptionText,
      lastUsedAt: mealPresets.lastUsedAt,
    })
    .from(mealPresets)
    .where(eq(mealPresets.userId, session.user.id))
    .orderBy(desc(mealPresets.lastUsedAt))
    .limit(20)

  return Response.json({ presets: rows })
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return new Response(null, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const parsed = CreatePresetSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: "Invalid preset payload" }, { status: 400 })
  }

  const [created] = await db
    .insert(mealPresets)
    .values({
      userId: session.user.id,
      name: parsed.data.name,
      descriptionText: parsed.data.descriptionText,
    })
    .returning({
      id: mealPresets.id,
      name: mealPresets.name,
      descriptionText: mealPresets.descriptionText,
    })

  return Response.json({ preset: created }, { status: 201 })
}

export async function DELETE(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return new Response(null, { status: 401 })
  }

  const id = request.nextUrl.searchParams.get("id")?.trim()
  if (!id) {
    return Response.json({ error: "Missing preset id" }, { status: 400 })
  }

  await db
    .delete(mealPresets)
    .where(and(eq(mealPresets.id, id), eq(mealPresets.userId, session.user.id)))

  return Response.json({ ok: true })
}
