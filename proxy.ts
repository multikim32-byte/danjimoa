import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Next.js 16: middleware.ts → proxy.ts (함수명도 proxy)
 * 역할: 모든 요청에서 Supabase 세션 쿠키를 갱신
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // 요청 쿠키 갱신
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // 응답 쿠키 갱신
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // 세션 갱신 (만료된 Access Token → Refresh Token으로 교체)
  const { data: { user } } = await supabase.auth.getUser();

  // ?ref=AGENT01 파라미터 → 쿠키에 30일 저장
  const ref = request.nextUrl.searchParams.get('ref');
  if (ref && /^[A-Z0-9]{3,20}$/.test(ref)) {
    response.cookies.set('ref_code', ref, {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30일
      sameSite: 'lax',
    });
  }

  const pathname = request.nextUrl.pathname;

  // /admin 경로: app_metadata.role === 'admin' 만 접근 허용
  if (pathname.startsWith('/admin')) {
    const isAdmin = user?.app_metadata?.role === 'admin';
    if (!isAdmin) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // /vendor 경로: role === 'vendor' 또는 role === 'admin' 만 접근 허용
  if (pathname.startsWith('/vendor')) {
    const role = user?.app_metadata?.role;
    if (role !== 'vendor' && role !== 'admin') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // 정적 파일·이미지 최적화 경로 제외, 나머지 전부 실행
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
