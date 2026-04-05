import Link from 'next/link';

// Server Component — 전역 404 처리
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <p className="text-6xl font-extrabold text-blue-600 mb-4">404</p>
      <h2 className="text-xl font-semibold text-gray-800 mb-2">페이지를 찾을 수 없어요</h2>
      <p className="text-sm text-gray-500 mb-8">
        존재하지 않거나 삭제된 페이지입니다.
      </p>
      <Link
        href="/"
        className="inline-block rounded-xl bg-blue-600 px-6 py-3 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
      >
        홈으로 돌아가기
      </Link>
    </div>
  );
}
