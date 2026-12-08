import { auth } from "@/auth"
import { db } from "@/db"
import { users, verificationTokens } from "@/db/schema"
import { and, eq, gt, like } from "drizzle-orm"
import { encode } from "next-auth/jwt"
import { NextRequest, NextResponse } from "next/server"
import { createPairingCode, hashPairingCode } from "@/lib/mobile-pair"

const SESSION_MAX_AGE = 30 * 24 * 60 * 60
const RATE_WINDOW_MS = 5 * 60 * 1000
const RATE_MAX_ATTEMPTS = 10
const attemptsByIp = new Map<string, { count: number; resetAt: number }>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = attemptsByIp.get(ip)
  if (!entry || entry.resetAt <= now) {
    attemptsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > RATE_MAX_ATTEMPTS
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return new Response(null, { status: 401 })
  }

  const { code, expires } = await createPairingCode(session.user.id)
  return Response.json({ code, expiresAt: expires.toISOString() })
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  if (isRateLimited(ip)) {
    return Response.json(
      { error: "Too many pairing attempts. Please wait a few minutes." },
      { status: 429 }
    )
  }

  const body = await request.json().catch(() => null)
  const rawCode = typeof body?.code === "string" ? body.code.trim().toUpperCase() : ""
  if (!/^[A-Z0-9]{6}$|^[A-Z0-9]{32}$/.test(rawCode)) {
    return Response.json({ error: "Enter the 6-character pairing code." }, { status: 400 })
  }

  const tokenHash = hashPairingCode(rawCode)
  const now = new Date()

  const row = await db.query.verificationTokens.findFirst({
    where: and(
      like(verificationTokens.identifier, "mobile-pair:%"),
      eq(verificationTokens.token, tokenHash),
      gt(verificationTokens.expires, now)
    ),
  })

  if (!row) {
    return Response.json({ error: "Invalid or expired pairing code." }, { status: 401 })
  }

  await db
    .delete(verificationTokens)
    .where(and(eq(verificationTokens.identifier, row.identifier), eq(verificationTokens.token, tokenHash)))

  const userId = row.identifier.slice("mobile-pair:".length)
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
  if (!user) {
    return Response.json({ error: "Account not found." }, { status: 404 })
  }

  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) {
    return Response.json({ error: "Server auth secret missing." }, { status: 500 })
  }

  const isSecure = request.nextUrl.protocol === "https:"
  const cookieName = isSecure ? "__Secure-authjs.session-token" : "authjs.session-token"

  const jwt = await encode({
    token: {
      id: user.id,
      sub: user.id,
      name: user.name,
      email: user.email,
      picture: user.image,
    },
    secret,
    salt: cookieName,
    maxAge: SESSION_MAX_AGE,
  })

  const res = NextResponse.json({ ok: true })
  res.cookies.set(cookieName, jwt, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
  return res
}
