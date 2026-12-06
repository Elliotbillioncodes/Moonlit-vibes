export function HomeSkeleton() {
  return (
    <div className="space-y-10 animate-pulse" aria-busy="true" aria-label="Loading music catalogue">
      <div className="h-52 rounded-2xl bg-[#171629] border border-white/5" />
      <div className="space-y-4">
        <div className="h-6 w-48 rounded-lg bg-[#171629]" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl bg-[#171629] p-3 space-y-3 border border-white/5">
              <div className="aspect-square rounded-lg bg-white/5" />
              <div className="h-4 w-3/4 rounded bg-white/5" />
              <div className="h-3 w-1/2 rounded bg-white/5" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-6 w-40 rounded-lg bg-[#171629]" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-[#171629] border border-white/5" />
        ))}
      </div>
    </div>
  );
}

export function SearchSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Searching catalogue">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl bg-[#171629] border border-white/5" />
        ))}
      </div>
    </div>
  );
}
