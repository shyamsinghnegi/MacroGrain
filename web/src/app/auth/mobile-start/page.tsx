import { signIn } from "@/auth"
import { MobileStartClient } from "./mobile-start-client"

export default async function MobileStartPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>
}) {
  const { mode } = await searchParams
  const authMode = mode === "create" ? "create" : "login"

  async function startGoogle() {
    "use server"
    await signIn(
      "google",
      { redirectTo: "/api/auth/mobile-callback" },
      { prompt: "select_account" }
    )
  }

  return <MobileStartClient startGoogle={startGoogle} mode={authMode} />
}
