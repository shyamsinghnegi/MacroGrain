import { Skeleton } from "@/components/skeleton"

export default function LogLoading() {
  return (
    <div className="mx-auto flex min-h-screen w-full flex-col gap-5 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-8 w-20 rounded-pill" />
      </div>
      <Skeleton className="h-12 w-full rounded-input" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-card bg-card p-4 shadow-card">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>
    </div>
  )
}
