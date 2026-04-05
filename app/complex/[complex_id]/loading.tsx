// Server Component — Suspense 경계로 자동 래핑됨
export default function ComplexLoading() {
  return (
    <>
      {/* 헤더 스켈레톤 */}
      <div className="bg-blue-600 px-4 py-6 md:py-10 animate-pulse">
        <div className="max-w-5xl mx-auto">
          <div className="h-3 w-24 bg-blue-400 rounded mb-2" />
          <div className="h-7 w-56 bg-blue-400 rounded mb-4" />
          <div className="flex gap-3">
            <div className="h-6 w-24 bg-blue-400 rounded-full" />
            <div className="h-6 w-36 bg-blue-400 rounded-full" />
          </div>
          <div className="h-3 w-48 bg-blue-400 rounded mt-3" />
        </div>
      </div>

      {/* 본문 스켈레톤 */}
      <div className="max-w-5xl mx-auto px-4 py-8 animate-pulse">
        <div className="h-5 w-36 bg-gray-200 rounded mb-4" />
        <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          <div className="h-4 bg-gray-200 rounded w-2/3" />
        </div>
      </div>
    </>
  );
}
