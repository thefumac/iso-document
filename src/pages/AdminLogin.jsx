import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/admin');
    } catch (err) {
      console.error('로그인 에러:', err);
      setError('로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = () => {
    sessionStorage.setItem('admin_demo_auth', 'true');
    navigate('/admin');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="border-t border-b border-slate-200 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">관리자 로그인</h1>
          <p className="text-xs text-slate-500 mt-1">발급 신청 리드 및 규격 배포 상태 관리</p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-300 rounded-[2px] flex items-center gap-2 text-rose-800 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">관리자 이메일</label>
            <input
              type="email"
              required
              placeholder="admin@iso-document.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-[2px] border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">비밀번호</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-[2px] border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-[2px] bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : '로그인'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 text-center">
          <button
            type="button"
            onClick={handleDemoAccess}
            className="text-xs text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 underline underline-offset-4"
          >
            <span>관리자 모드로 즉시 접속 (Demo)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
