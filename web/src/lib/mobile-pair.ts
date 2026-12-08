import "server-only"
import { db } from "@/db"
import { verificationTokens } from "@/db/schema"
import { eq } from "drizzle-orm"
import { createHash, randomInt } from "crypto"

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const TTL_MS = 5 * 60 * 1000

export function hashPairingCode(code: string) {
  return createHash("sha256").update(`mobile-pair:${code}`).digest("hex")
}

export async function createPairingCode(userId: string, length: 6 | 32 = 6) {
  let code = ""
  for (let i = 0; i < length; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)]
  }

  const identifier = `mobile-pair:${userId}`
  const expires = new Date(Date.now() + TTL_MS)

  await db.delete(verificationTokens).where(eq(verificationTokens.identifier, identifier))
  await db.insert(verificationTokens).values({
    identifier,
    token: hashPairingCode(code),
    expires,
  })

  return { code, expires }
}
