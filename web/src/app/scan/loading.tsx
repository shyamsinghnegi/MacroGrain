import { Skeleton } from "@/components/skeleton"

export default function ScanLoading() {
  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between bg-black px-6 pt-14 pb-28">
      <div className="flex items-center justify-between">
        <Skeleton className="size-10 rounded-full bg-white/10" />
        <Skeleton className="h-9 w-36 rounded-pill bg-white/10" />
        <Skeleton className="size-10 rounded-full bg-white/10" />
      </div>
      <div className="mx-auto size-64 rounded-3xl border border-white/15" />
      <div className="flex items-center justify-center gap-6">
        <Skeleton className="size-12 rounded-full bg-white/10" />
        <Skeleton className="size-18 rounded-full bg-white/20" />
        <Skeleton className="size-12 rounded-full bg-white/10" />
      </div>
    </div>
  )
}
