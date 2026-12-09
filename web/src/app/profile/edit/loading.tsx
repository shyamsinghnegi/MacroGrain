import { Skeleton } from "@/components/skeleton"

export default function ProfileEditLoading() {
  return (
    <div className="mx-auto flex min-h-screen w-full flex-col gap-6 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <Skeleton className="h-7 w-40" />
      <div className="rounded-hero bg-surface p-5 shadow-hero">
        <Skeleton className="h-4 w-28" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton className="h-16 w-full rounded-card" />
          <Skeleton className="h-16 w-full rounded-card" />
        </div>
        <Skeleton className="mt-4 h-12 w-full rounded-card" />
      </div>
      <Skeleton className="h-12 w-full rounded-pill" />
    </div>
  )
}
