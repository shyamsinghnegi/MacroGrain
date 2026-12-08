import { Skeleton } from "@/components/skeleton"

export default function StepsLoading() {
  return (
    <div className="mx-auto flex w-full flex-col gap-6 px-4 pt-16 pb-28 sm:max-w-xl sm:px-6">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-44 w-full rounded-hero" />
      <Skeleton className="h-11 w-full rounded-pill" />
      <Skeleton className="h-52 w-full rounded-hero" />
    </div>
  )
}
