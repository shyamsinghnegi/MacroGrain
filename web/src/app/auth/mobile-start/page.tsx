import { auth, signIn } from "@/auth"
import { redirect } from "next/navigation"
import { MobileStartClient } from "./mobile-start-client"

export default async function MobileStartPage() {
  const session = await auth()
  if (session?.user?.id) {
    redirect("/api/auth/mobile-callback")
  }

  async function startGoogle() {
    "use server"
    await signIn("google", { redirectTo: "/api/auth/mobile-callback" })
  }

  return <MobileStartClient startGoogle={startGoogle} />
}
