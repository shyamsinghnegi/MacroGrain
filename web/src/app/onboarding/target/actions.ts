"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { markOnboardingComplete } from "@/lib/onboarding"

export async function completeOnboarding() {
  await markOnboardingComplete()
  revalidatePath("/", "layout")
  redirect("/")
}
