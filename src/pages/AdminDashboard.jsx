import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { generateAndDownloadDocuments } from '../services/docProcessor';
import manifestData from '../../template_manifest.json';
import { Search, LogOut, Eye, X, Check, Download, Loader2 } from 'lucide-react';

const RECEIPT_LABEL = {
  TAX_INVOICE: '세금계산서',
  CASH_RECEIPT: '현금영수증',
  NONE: '미발행',
};

export default function AdminDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('orders');
  const [approvingId, setApprovingId] = useState(null);
  const [adminDownloading, setAdminDownloading] = useState(false);
  const [adminProgress, setAdminProgress] = useState({ current: 0, total: 0, percent: 0 });

  const [standardsStatus, setStandardsStatus] = useState({
    'ISO 9001': true,
    'IATF 16949': true,
    'ISO 14001': true,
    'ISO 45001': true,
    'ISO 27001': true,
    'ISO 37001': true,
    'ISO 50001': true,
  });

  const navigate = useNavigate();

  useEffect(() => {
    const isDemo = sessionStorage.getItem('admin_demo_auth') === 'true';
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user && !isDemo) {
        navigate('/admin/login');
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const orderList = [];
        snapshot.forEach((d) => orderList.push({ id: d.id, ...d.data() }));
        setOrders(orderList);
        setLoading(false);
      },
      (error) => {
        console.warn('Firestore 구독 경고 (로컬 모드):', error);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // 선택된 주문 실시간 동기화
  useEffect(() => {
    if (!selectedOrder) return;
    const updated = orders.find((o) => o.id === selectedOrder.id);
    if (updated) setSelectedOrder(updated);
  }, [orders]);

  const handleLogout = async () => {
    sessionStorage.removeItem('admin_demo_auth');
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    navigate('/');
  };

  const toggleStandardStatus = (stdName) => {
    setStandardsStatus((prev) => ({ ...prev, [stdName]: !prev[stdName] }));
  };

  // 입금확인 및 발급승인
  const handleApproveOrder = async (order) => {
    setApprovingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'APPROVED',
        approvedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('승인 업데이트 실패:', err);
      alert(`승인 처리 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setApprovingId(null);
    }
  };

  // 홈택스 증빙 발행완료 체크박스 토글
  const handleToggleReceiptIssued = async (order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        receiptIssued: !order.receiptIssued,
      });
    } catch (err) {
      console.error('증빙 상태 업데이트 실패:', err);
      alert(`증빙 발행 상태 변경 중 오류가 발생했습니다: ${err.message}`);
    }
  };

  // 관리자 직접 ZIP 생성 다운로드
  const handleAdminDirectDownload = async (order) => {
    if (!order) return;
    setAdminDownloading(true);
    setAdminProgress({ current: 0, total: order.totalDocs || 0, percent: 0 });
    try {
      const indCode =
        order.effectiveIndustryCode !== undefined
          ? order.effectiveIndustryCode
          : order.industryCode === 'auto_machining'
          ? null
          : order.industryCode || null;

      await generateAndDownloadDocuments({
        selectedStandards: order.selectedStandards || ['ISO 9001'],
        replacements: order.replacements || {
          '{{DOC_PREFIX}}': order.docPrefix || 'KM',
          '{{COMPANY_NAME}}': order.companyName || '',
          '{{REV_DATE}}': order.revDate || '',
          '{{CEO_NAME}}': order.ceoName || '',
          '{{COMPANY_ADDRESS}}': order.companyAddress || '',
          '{{SCOPE_PRODUCTS}}': order.scopeProducts || '',
        },
        companyName: order.companyName || 'Company',
        industryCode: indCode,
        onProgress: (p) => setAdminProgress(p),
      });
    } catch (err) {
      console.error('관리자 ZIP 생성 실패:', err);
      alert(`ZIP 생성 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setAdminDownloading(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    const term = searchTerm.toLowerCase();
    return (
      (o.companyName && o.companyName.toLowerCase().includes(term)) ||
      (o.managerName && o.managerName.toLowerCase().includes(term)) ||
      (o.email && o.email.toLowerCase().includes(term)) ||
      (o.phone && o.phone.includes(term)) ||
      (o.orderId && o.orderId.toLowerCase().includes(term))
    );
  });

  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.status === 'PENDING_PAYMENT').length;
  const totalIssuedDocs = orders.reduce((sum, o) => sum + (o.totalDocs || 0), 0);

  return (
    <div className="w-full max-w-full px-6 py-8 space-y-6 overflow-x-hidden">
      <div className="pb-5 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight whitespace-nowrap">
            관리자 대시보드
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            계좌이체 입금 확인·발급 승인, 홈택스 증빙 발행 및 규격 배포 상태를 관리합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>로그아웃</span>
        </button>
      </div>

      {/* 핵심 지표 3단 분할 행 */}
      <div className="border-t border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="py-4 px-5">
          <div className="text-xs font-medium text-slate-500 whitespace-nowrap">총 접수 건수</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1 font-mono whitespace-nowrap">
            {totalOrders} <span className="text-xs font-normal text-slate-400">건</span>
          </div>
        </div>
        <div className="py-4 px-5">
          <div className="text-xs font-medium text-slate-500 whitespace-nowrap">입금 확인 대기</div>
          <div className="text-2xl font-semibold text-amber-700 mt-1 font-mono whitespace-nowrap">
            {pendingOrders} <span className="text-xs font-normal text-slate-400">건</span>
          </div>
        </div>
        <div className="py-4 px-5">
          <div className="text-xs font-medium text-slate-500 whitespace-nowrap">누적 신청 문서</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1 font-mono whitespace-nowrap">
            {totalIssuedDocs} <span className="text-xs font-normal text-slate-400">종</span>
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 flex gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 ${
            activeTab === 'orders'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          신청 · 입금승인 목록 ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('standards')}
          className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 ${
            activeTab === 'standards'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          규격 배포 통제
        </button>
      </div>

      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="신청번호, 회사명, 담당자, 이메일 검색..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-[2px] border border-slate-300 text-xs focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              조회 결과: {filteredOrders.length}건
            </div>
          </div>

          <div className="overflow-x-auto border-t border-b border-slate-200">
            <table className="w-full text-left text-xs text-slate-700 min-w-[980px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-3.5 py-3 whitespace-nowrap">신청번호 / 일시</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">회사명 (이니셜)</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">담당자 / 연락처</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">선택 규격</th>
                  <th className="px-3.5 py-3 text-center whitespace-nowrap">결제/승인</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">증빙서류</th>
                  <th className="px-3.5 py-3 text-center whitespace-nowrap">홈택스 발행</th>
                  <th className="px-3.5 py-3 text-right whitespace-nowrap">처리 / 상세</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="text-center py-12 text-slate-400">
                      데이터를 불러오는 중입니다...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-12 text-slate-400">
                      접수된 신청 내역이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const dateStr = order.createdAt?.toDate
                      ? order.createdAt.toDate().toLocaleString('ko-KR')
                      : '방금 전';
                    const isPending = order.status === 'PENDING_PAYMENT';
                    const isApproved = order.status === 'APPROVED' || order.status === 'COMPLETED';
                    const receiptLabel = RECEIPT_LABEL[order.receiptType] || '미발행';

                    return (
                      <tr key={order.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="font-mono font-medium text-slate-900">
                            {order.orderId || order.id.slice(0, 8)}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{dateStr}</div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{order.companyName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            [{order.docPrefix || 'KM'}] · {order.totalDocs || 0}종
                          </div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="text-slate-900">
                            {order.managerName} <span className="text-slate-400">({order.phone})</span>
                          </div>
                          <div className="text-[11px] text-slate-400">{order.email}</div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {order.selectedStandards?.map((std) => (
                              <span
                                key={std}
                                className="px-1.5 py-0.5 border border-slate-200 bg-slate-50 text-slate-700 rounded-[2px] text-[11px] whitespace-nowrap shrink-0"
                              >
                                {std}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-[2px] border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                              isApproved
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            {isApproved ? '승인완료' : '입금대기'}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="text-slate-800">{receiptLabel}</div>
                          {order.receiptNumber && (
                            <div className="text-[11px] font-mono text-slate-500">
                              {order.receiptNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-center whitespace-nowrap">
                          {order.receiptType && order.receiptType !== 'NONE' ? (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={Boolean(order.receiptIssued)}
                                onChange={() => handleToggleReceiptIssued(order)}
                                className="w-3.5 h-3.5 accent-slate-900 cursor-pointer"
                              />
                              <span className="text-[11px] text-slate-600">
                                {order.receiptIssued ? '발행완료' : '미발행'}
                              </span>
                            </label>
                          ) : (
                            <span className="text-[11px] text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isPending && (
                              <button
                                type="button"
                                disabled={approvingId === order.id}
                                onClick={() => handleApproveOrder(order)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 text-white hover:bg-slate-800 rounded-[2px] text-[11px] font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                {approvingId === order.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Check className="w-3 h-3" />
                                )}
                                <span>입금확인(승인)</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              className="p-1.5 rounded-[2px] border border-slate-200 hover:bg-slate-100 text-slate-600 shrink-0"
                              title="상세보기"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'standards' && (
        <div className="overflow-x-auto border-t border-b border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-medium">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">규격명</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">공통 템플릿 수</th>
                <th className="py-3 px-4 text-center w-32 whitespace-nowrap">공개 상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {Object.keys(standardsStatus).map((std) => {
                const isActive = standardsStatus[std];
                const docCount = manifestData.standards[std]?.length || 0;
                return (
                  <tr key={std}>
                    <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">{std}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 whitespace-nowrap">{docCount}종</td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleStandardStatus(std)}
                        className={`px-3 py-1 rounded-[2px] text-xs font-medium border whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-300 bg-white text-slate-500'
                        }`}
                      >
                        {isActive ? '공개 중' : '비공개'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 주문 상세 보기 모달 */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2px] max-w-lg w-full border border-slate-300 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 whitespace-nowrap">신청 세부 정보</h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 divide-y divide-slate-200 text-xs">
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">신청번호 / 상태</span>
                <span className="col-span-2 font-mono text-slate-900">
                  {selectedOrder.orderId} ({selectedOrder.status === 'PENDING_PAYMENT' ? '입금대기' : '승인완료'})
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">회사명</span>
                <span className="col-span-2 text-slate-900">
                  {selectedOrder.companyName} ({selectedOrder.docPrefix})
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">업종 / 규격</span>
                <span className="col-span-2 text-slate-900">
                  {selectedOrder.industry || '-'} · {(selectedOrder.selectedStandards || []).join(', ')} ({selectedOrder.totalDocs}종)
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">담당자</span>
                <span className="col-span-2 text-slate-900">
                  {selectedOrder.managerName} ({selectedOrder.department || '-'}) · {selectedOrder.phone} · {selectedOrder.email}
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">증빙서류</span>
                <span className="col-span-2 text-slate-900">
                  {RECEIPT_LABEL[selectedOrder.receiptType] || '미발행'}
                  {selectedOrder.receiptNumber ? ` (${selectedOrder.receiptNumber})` : ''}
                  {selectedOrder.receiptIssued ? ' · 홈택스 발행완료' : ''}
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">사업장 주소</span>
                <span className="col-span-2 text-slate-900">{selectedOrder.companyAddress || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium whitespace-nowrap">인증 범위</span>
                <span className="col-span-2 text-slate-900">{selectedOrder.scopeProducts || '-'}</span>
              </div>
            </div>

            {adminDownloading && (
              <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ZIP 패키지 생성 중...
                </span>
                <span className="font-mono">
                  {adminProgress.current}/{adminProgress.total} ({adminProgress.percent}%)
                </span>
              </div>
            )}

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                {selectedOrder.status === 'PENDING_PAYMENT' && (
                  <button
                    type="button"
                    disabled={approvingId === selectedOrder.id}
                    onClick={() => handleApproveOrder(selectedOrder)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-[2px] hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>입금확인(승인)</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={adminDownloading}
                  onClick={() => handleAdminDirectDownload(selectedOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-900 bg-white text-slate-900 hover:bg-slate-100 text-xs font-medium rounded-[2px] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>관리자 직접 ZIP 생성 다운로드</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-1.5 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-[2px] hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
