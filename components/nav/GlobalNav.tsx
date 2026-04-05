'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { User } from '@supabase/supabase-js';
import { signOut } from '@/app/actions/auth';

type Props = { user: User | null };

const NAV_LINKS = [
  { href: '/', label: '홈' },
  { href: '/complex', label: '단지 목록' },
  { href: '/deals', label: '공동구매' },
];

export default function GlobalNav({ user }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(() => signOut());
  }

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
      <nav className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* 로고 */}
        <Link href="/" className="text-xl font-bold text-blue-600 tracking-tight">
          단지모아
        </Link>

        {/* 데스크탑 메뉴 */}
        <ul className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-700">
          {NAV_LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="hover:text-blue-600 transition-colors">
                {label}
              </Link>
            </li>
          ))}

          {/* 로그인 상태 */}
          {user ? (
            <li className="flex items-center gap-3">
              <Link href="/my/orders" className="hover:text-blue-600 transition-colors">내 주문</Link>
              <span className="text-xs text-gray-400 max-w-[140px] truncate">
                {user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isPending}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                로그아웃
              </button>
            </li>
          ) : (
            <li className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 transition-colors"
              >
                로그인
              </Link>
              <Link
                href="/auth/signup"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
              >
                회원가입
              </Link>
            </li>
          )}
        </ul>

        {/* 모바일 햄버거 */}
        <button
          type="button"
          className="md:hidden p-2 rounded-md text-gray-600 hover:bg-gray-100"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="메뉴 열기"
        >
          <span className="block w-5 h-0.5 bg-current mb-1" />
          <span className="block w-5 h-0.5 bg-current mb-1" />
          <span className="block w-5 h-0.5 bg-current" />
        </button>
      </nav>

      {/* 모바일 드롭다운 */}
      {menuOpen && (
        <ul className="md:hidden border-t border-gray-100 bg-white text-sm font-medium text-gray-700">
          {NAV_LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                className="block px-4 py-3 hover:bg-gray-50 hover:text-blue-600 transition-colors"
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            </li>
          ))}
          <li className="border-t border-gray-100">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isPending}
                className="w-full text-left px-4 py-3 text-red-500 hover:bg-gray-50 disabled:opacity-50"
              >
                로그아웃
              </button>
            ) : (
              <Link
                href="/auth/login"
                className="block px-4 py-3 text-blue-600 hover:bg-gray-50"
                onClick={() => setMenuOpen(false)}
              >
                로그인 / 회원가입
              </Link>
            )}
          </li>
        </ul>
      )}
    </header>
  );
}
