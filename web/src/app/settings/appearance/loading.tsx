import { Skeleton } from "@/components/skeleton"

export default function AppearanceLoading() {
  return (
    <div className="mx-auto flex min-h-screen w-full flex-col gap-6 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <Skeleton className="h-7 w-36" />
      <div className="rounded-hero bg-surface p-5 shadow-hero">
        <Skeleton className="h-4 w-24" />
        <div className="mt-4 grid grid-cols-3 gap-3">
          <Skeleton className="h-20 w-full rounded-card" />
          <Skeleton className="h-20 w-full rounded-card" />
          <Skeleton className="h-20 w-full rounded-card" />
        </div>
      </div>
    </div>
  )
}
