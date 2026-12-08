import { auth } from "@/auth"
import { createPairingCode } from "@/lib/mobile-pair"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/auth/mobile-start", request.url))
  }

  const { code } = await createPairingCode(session.user.id, 32)
  return NextResponse.redirect(`app.macrograin.mobile://auth?code=${encodeURIComponent(code)}`)
}
