import Link from 'next/link';
import type { ReactNode } from 'react';

const navItems = [
  { href: '/admin/complexes',  label: '단지 관리' },
  { href: '/admin/products',   label: '품목 가격' },
  { href: '/admin/orders',     label: '주문 현황' },
  { href: '/admin/referrals',  label: '레퍼럴 수익' },
  { href: '/admin/vendors',    label: '업체 관리' },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* 사이드바 */}
      <aside className="w-48 shrink-0 bg-white border-r border-gray-200 pt-8">
        <p className="px-5 text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
          관리자
        </p>
        <nav className="space-y-0.5">
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="block px-5 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-blue-600 transition-colors"
            >
              {label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* 메인 */}
      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}
