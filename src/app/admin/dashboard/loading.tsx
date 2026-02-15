export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <div className="h-8 w-40 bg-secondary/60 rounded-lg animate-pulse" />
        <div className="h-4 w-72 bg-secondary/60 rounded-lg animate-pulse mt-3" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="bento-card lg:col-span-4 h-40 bg-secondary/30 animate-pulse"
            style={{ animationDelay: `${i * 40}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

