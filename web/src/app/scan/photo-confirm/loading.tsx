import { Skeleton } from "@/components/skeleton"

export default function ConfirmLoading() {
  return (
    <div className="mx-auto flex min-h-screen w-full flex-col gap-5 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <div className="flex items-center justify-between">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-6 w-20 rounded-pill" />
      </div>
      <div className="rounded-hero bg-surface p-5 shadow-hero">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-2 h-3 w-36" />
        <div className="mt-5 flex flex-col gap-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-12 flex-1 rounded-pill" />
        <Skeleton className="h-12 flex-1 rounded-pill" />
      </div>
    </div>
  )
}
