import React, { useState } from 'react';
import { X } from 'lucide-react';

// FUMAC 실제 사업자 정보 상수
const BUSINESS_INFO = {
  companyName: 'FUMAC(퓨맥)',
  ceoName: '김홍덕',
  businessNumber: '504-22-03234',
  ecommerceNumber: '제2020-대구 수성구-0966호',
  address: '대구 수성구 시지로 21',
  phone: '0505-252-5500',
  email: 'fumac@naver.com',
  blogUrl: 'https://blog.naver.com/fumac',
};

const POLICY_DOCS = {
  terms: {
    title: '이용약관',
    sections: [
      {
        heading: '제1조 (목적)',
        body: '본 약관은 FUMAC(퓨맥)(이하 "회사")이 제공하는 ISO/IATF 업종별 표준문서 자동 발급 플랫폼 및 무료 실무 기록 앱 서비스(이하 "서비스")의 이용 조건 및 절차, 회사와 이용자 간의 권리·의무 및 책임사항을 규정함을 목적으로 합니다.',
      },
      {
        heading: '제2조 (서비스 제공 및 계좌이체 결제)',
        body: '① 이용자가 선택한 업종·규격 및 회사 치환 변수를 반영한 DOCX·XLSX 맞춤형 문서 패키지는 계좌이체(무통장입금) 입금 확인 및 관리자 승인 완료 후 신청번호 조회를 통해 다운로드할 수 있습니다.\n② 세금계산서 또는 현금영수증 발행 요청 시 신청서에 기재된 정보 및 사업자등록증(fumac@naver.com 송부)을 기준으로 국세청 홈택스를 통해 발행합니다.',
      },
      {
        heading: '제3조 (지식재산권 및 사용 범위)',
        body: '발급된 문서 패키지는 신청 기업 내부의 ISO/IATF 인증 취득·유지 및 사내 운영 목적에 한하여 사용할 수 있으며, 회사의 사전 서면 동의 없이 제3자 재판매, 무단 배포, 유상 컨설팅 재가공 배포를 금지합니다.',
      },
    ],
  },
  privacy: {
    title: '개인정보처리방침',
    sections: [
      {
        heading: '1. 수집하는 개인정보 항목',
        body: '회사는 표준문서 발급 신청, 입금 확인, 증빙서류 발행 및 고객 문의를 위해 다음 정보를 수집합니다: 회사명, 대표자명, 사업장 주소, 담당자 성명, 소속 부서·직함, 이메일, 연락처, 증빙 발행번호(사업자등록번호 또는 현금영수증 번호).',
      },
      {
        heading: '2. 수집 및 이용 목적',
        body: '① 회사 맞춤형 문서 패키지 생성 및 승인 완료 건 다운로드 본인 확인\n② 계좌이체 입금 확인, 전자세금계산서·현금영수증 발행 및 고객 기술 지원',
      },
      {
        heading: '3. 보유 및 이용 기간',
        body: '전자상거래 등에서의 소비자보호에 관한 법률 및 국세기본법 등 관계 법령에 따라 계약·대금결제 및 재화 공급 기록은 5년간 보관 후 지체 없이 파기합니다. 무료 실무 기록 앱 입력 데이터는 서버에 전송되지 않고 이용자 브라우저(localStorage)에만 저장됩니다.',
      },
      {
        heading: '4. 개인정보 보호 문의처',
        body: `상호: ${BUSINESS_INFO.companyName} | 이메일: ${BUSINESS_INFO.email} | 주소: ${BUSINESS_INFO.address}`,
      },
    ],
  },
  refund: {
    title: '디지털 콘텐츠 환불 규정',
    sections: [
      {
        heading: '1. 디지털 콘텐츠 청약철회 제한 기준',
        body: '본 서비스에서 발급되는 ISO/IATF 맞춤형 표준문서 패키지(DOCX·XLSX ZIP 파일)는 「전자상거래 등에서의 소비자보호에 관한 법률」 제17조 제2항 제5호에 따른 복제 가능한 디지털 콘텐츠 및 주문 제작 맞춤형 디지털 파일에 해당합니다.',
      },
      {
        heading: '2. 환불 가능 및 불가 기준',
        body: '① 다운로드 개시 전 (입금 확인 전 또는 승인 완료 후 ZIP 다운로드 실행 이전): 신청 취소 및 전액 환불이 가능합니다.\n② 다운로드 개시 후: 디지털 파일 특성상 복제·열람이 완료된 것으로 간주되어 단순 변심에 의한 청약철회 및 환불이 불가합니다.\n③ 예외적 환불·재발급: 시스템 오류로 인해 파일이 손상되었거나 신청한 규격과 다른 파일이 제공된 경우, 수령일로부터 7일 이내 fumac@naver.com으로 문의해 주시면 즉시 무상 재발급 또는 환불 처리해 드립니다.',
      },
    ],
  },
};

export default function Footer() {
  const [openPolicyKey, setOpenPolicyKey] = useState(null);
  const activePolicy = openPolicyKey ? POLICY_DOCS[openPolicyKey] : null;

  return (
    <>
      <footer className="mt-auto w-full max-w-full overflow-x-hidden border-t border-slate-200 bg-white text-slate-600 font-normal">
        <div className="w-full px-6 py-4 space-y-2.5">
          {/* 1행: 약관 모달 링크 & 공식 블로그·이메일 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setOpenPolicyKey('terms')}
                className="font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                이용약관
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setOpenPolicyKey('privacy')}
                className="font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                개인정보처리방침
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setOpenPolicyKey('refund')}
                className="font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                디지털 콘텐츠 환불 규정
              </button>
            </div>

            <div className="flex items-center gap-3 flex-wrap text-slate-500">
              <a
                href={BUSINESS_INFO.blogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                공식 블로그 (blog.naver.com/fumac)
              </a>
              <span className="text-slate-300">|</span>
              <a
                href={`mailto:${BUSINESS_INFO.email}`}
                className="hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                이메일: {BUSINESS_INFO.email}
              </a>
            </div>
          </div>

          {/* 2행: 법정 사업자 정보 */}
          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
            상호: {BUSINESS_INFO.companyName} | 대표: {BUSINESS_INFO.ceoName} | 사업자등록번호: {BUSINESS_INFO.businessNumber} | 통신판매업신고: {BUSINESS_INFO.ecommerceNumber} | 사업장 소재지: {BUSINESS_INFO.address} | 고객문의: {BUSINESS_INFO.phone} | © 2026 FUMAC. All rights reserved.
          </div>
        </div>
      </footer>

      {/* 약관 · 개인정보처리방침 · 환불규정 모달 */}
      {activePolicy && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2px] max-w-2xl w-full max-h-[82vh] border border-slate-300 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                {activePolicy.title}
              </h3>
              <button
                type="button"
                onClick={() => setOpenPolicyKey(null)}
                className="p-1 text-slate-400 hover:text-slate-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
              {activePolicy.sections.map((sec, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="font-medium text-slate-900">{sec.heading}</div>
                  <p className="whitespace-pre-line text-slate-600">{sec.body}</p>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-right">
              <button
                type="button"
                onClick={() => setOpenPolicyKey(null)}
                className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-[2px] hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
