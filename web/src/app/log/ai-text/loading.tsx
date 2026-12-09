import { Skeleton } from "@/components/skeleton"

export default function AiTextLoading() {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full flex-col gap-6 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <div className="flex items-center justify-between">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-5 w-24" />
        <div className="w-5" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-full" />
      </div>
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="mt-auto h-14 w-full rounded-pill" />
    </div>
  )
}
