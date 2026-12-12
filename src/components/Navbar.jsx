import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react';

export default function Navbar() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="w-full px-6 h-14 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <span className="w-2 h-5 bg-slate-900 inline-block rounded-[2px] shrink-0" />
          <span className="text-base font-semibold text-slate-900 tracking-tight whitespace-nowrap shrink-0">
            ISO 표준문서 자동 발급 시스템
          </span>
        </Link>

        <nav className="flex items-center shrink-0">
          <Link
            to="/admin"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
              isAdmin
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
            <span>관리자 대시보드</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
