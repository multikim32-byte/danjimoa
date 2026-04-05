import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: '이메일 인증 안내' };

// 이메일 인증이 필요한 경우 안내 페이지 (Server Component)
export default function ConfirmPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <div className="text-5xl mb-4">📧</div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">이메일을 확인해주세요</h1>
        <p className="text-sm text-gray-500 mb-6">
          가입하신 이메일로 인증 링크를 보냈습니다.
          <br />
          링크를 클릭하면 로그인할 수 있습니다.
        </p>
        <p className="text-xs text-gray-400 mb-6">
          이메일이 오지 않으면 스팸함을 확인해주세요.
          <br />
          빠른 테스트를 원하시면 Supabase 대시보드 &gt; Auth &gt; Email 에서
          <br />
          <strong>Confirm email</strong>을 OFF로 설정하세요.
        </p>
        <Link
          href="/auth/login"
          className="inline-block rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          로그인 페이지로
        </Link>
      </div>
    </div>
  );
}
