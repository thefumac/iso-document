import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  generateAndDownloadDocuments,
  resolveTargetFiles,
  deriveDeptHead,
} from '../services/docProcessor';
import industriesMaster from '../../industries_master.json';
import manifestData from '../../template_manifest.json';
import DocumentCatalogModal from '../components/DocumentCatalogModal';
import FreeToolsPage from './FreeToolsPage';
import {
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  HelpCircle,
  Lock,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Clock,
} from 'lucide-react';

const RECEIPT_OPTIONS = [
  {
    value: 'TAX_INVOICE',
    label: '세금계산서 발행 (기업용)',
  },
  {
    value: 'CASH_RECEIPT',
    label: '현금영수증 발행 (개인 소득공제 / 사업자 지출증빙)',
  },
  {
    value: 'NONE',
    label: '증빙 미발행 (10만 원 미만 개인)',
  },
];

const DEPARTMENT_ROLES = [
  {
    key: '{{DEPT_QA}}',
    stateKey: 'qa',
    label: '품질 총괄 부서',
    defaultName: '품질보증팀',
    smallPreset: '품질관리팀',
    alwaysShow: true,
    summary: '품질경영시스템 총괄, 문서·기록, 검사, 계측기, 부적합품, 내부심사 및 경영검토 주관',
    procedures: ['QM-203', 'QM-241~243', 'QM-302~303', 'QM-401~402'],
  },
  {
    key: '{{DEPT_PROD}}',
    stateKey: 'prod',
    label: '생산 · 운영 부서',
    defaultName: '생산팀',
    smallPreset: '생산팀',
    alwaysShow: true,
    summary: '생산·서비스 실행, 초중종물·자주검사, 식별·추적성 및 설비·금형 예방보전',
    procedures: ['QM-214', 'QM-231', 'QM-232'],
  },
  {
    key: '{{DEPT_RND}}',
    stateKey: 'rnd',
    label: '설계 · 개발 부서',
    defaultName: '개발팀',
    smallPreset: '생산팀',
    alwaysShow: true,
    summary: '타당성 검토, APQP·FMEA·특별특성 설계개발, 초도품(ISIR)/PPAP 및 4M 변경관리',
    procedures: ['QM-211~213', 'QM-215'],
  },
  {
    key: '{{DEPT_SALES}}',
    stateKey: 'sales',
    label: '영업 · 고객대응 부서',
    defaultName: '영업팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '고객 요구사항 접수, 포장·출하 인도, 고객만족도 관리 및 클레임 접수',
    procedures: ['QM-223', 'QM-301', 'QM-243'],
  },
  {
    key: '{{DEPT_PURCHASE}}',
    stateKey: 'purchase',
    label: '구매 · 자재 부서',
    defaultName: '구매자재팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '원부자재 발주·입고·보관, 외부공급자 선정·등록·정기 평가',
    procedures: ['QM-221', 'QM-222'],
  },
  {
    key: '{{DEPT_ADMIN}}',
    stateKey: 'admin',
    label: '경영지원 · 인사교육 부서',
    defaultName: '경영지원팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '경영방침 지원, 교육훈련·직무자격 관리 및 비상대응 행정 지원',
    procedures: ['QM-102', 'QM-104', 'QM-201~202'],
  },
  {
    key: '{{DEPT_ENV}}',
    stateKey: 'env',
    label: '환경관리 전담 부서',
    defaultName: '환경관리팀',
    smallPreset: '품질관리팀',
    requiredStd: 'ISO 14001',
    summary: '환경방침·영향평가, 폐기물·대기·수질·화학물질 관리 및 환경 법규 준수 평가',
    procedures: ['EM-101~103', 'EM-201~206', 'EM-301~302'],
  },
  {
    key: '{{DEPT_OHS}}',
    stateKey: 'ohs',
    label: '안전보건 전담 부서',
    defaultName: '안전보건팀',
    smallPreset: '품질관리팀',
    requiredStd: 'ISO 45001',
    summary: '위험성평가, 안전작업허가(PTW), 비상대응 훈련, 사건조사 및 근로자 협의·참여',
    procedures: ['OH-101', 'OH-201', 'OH-301'],
  },
  {
    key: '{{DEPT_IT}}',
    stateKey: 'it',
    label: '정보보호 · 전산 부서',
    defaultName: '정보보호팀',
    smallPreset: '경영관리팀',
    requiredStd: 'ISO 27001',
    summary: '정보보호 위험평가·정보자산 관리, 접근통제·암호화·백업 및 보안사고 대응',
    procedures: ['IS-101~103', 'IS-201~203'],
  },
  {
    key: '{{DEPT_EG}}',
    stateKey: 'eg',
    label: '에너지관리 전담 부서',
    defaultName: '에너지관리팀',
    smallPreset: '생산팀',
    requiredStd: 'ISO 50001',
    summary: '에너지 검토·SEU 식별, 베이스라인(EnB)·EnPI 및 에너지 모니터링',
    procedures: ['EG-101~103', 'EG-201~202', 'EG-301'],
  },
];

const INDUSTRY_GROUPS = industriesMaster.groups || [];
const INDUSTRY_LIST = industriesMaster.industries || [];

const ALL_STANDARD_ORDER = [
  'IATF 16949',
  'ISO 9001',
  'ISO 14001',
  'ISO 45001',
  'ISO 27001',
  'ISO 37001',
  'ISO 50001',
];

const STANDARD_META = {
  'IATF 16949': { name: 'IATF 16949:2016', category: '자동차 품질' },
  'ISO 9001': { name: 'ISO 9001:2026', category: '품질경영' },
  'ISO 14001': { name: 'ISO 14001:2026', category: '환경경영' },
  'ISO 45001': { name: 'ISO 45001:2018', category: '안전보건' },
  'ISO 27001': { name: 'ISO 27001:2022', category: '정보보호' },
  'ISO 37001': { name: 'ISO 37001:2025', category: '부패방지' },
  'ISO 50001': { name: 'ISO 50001:2018', category: '에너지경영' },
};

export default function DocumentGenerator() {
  const initialIndustry = INDUSTRY_LIST.find((i) => i.isActive) || INDUSTRY_LIST[0];

  // Split View 상태 (기본 65% : 35%, 드래그 45% ~ 85%)
  const splitRef = useRef(null);
  const [leftRatio, setLeftRatio] = useState(65);
  const [isDragging, setIsDragging] = useState(false);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const handleMouseMove = (e) => {
      if (!splitRef.current) return;
      const rect = splitRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(85, Math.max(45, pct));
      setLeftRatio(clamped);
    };
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isDragging]);

  // 위저드 상태
  const [currentStep, setCurrentStep] = useState(1);
  const [maxVisitedStep, setMaxVisitedStep] = useState(1);
  const [step4Tab, setStep4Tab] = useState('apply'); // 'apply' | 'lookup'
  const [selectedGroup, setSelectedGroup] = useState(initialIndustry.group);
  const [selectedIndustryId, setSelectedIndustryId] = useState(initialIndustry.id);

  const selectedIndustryObj = useMemo(
    () => INDUSTRY_LIST.find((i) => i.id === selectedIndustryId) || initialIndustry,
    [selectedIndustryId]
  );
  const selectedTrack = selectedIndustryObj.iatfMode === 'required' ? 'IATF' : 'ISO';
  const isIndustryActive = Boolean(selectedIndustryObj.isActive);

  const [selectedStandards, setSelectedStandards] = useState(
    initialIndustry.defaultStandards || ['IATF 16949']
  );

  const [variables, setVariables] = useState({
    docPrefix: initialIndustry.defaultDocPrefix || 'KM',
    companyName: '',
    revDate: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
    ceoName: '',
    companyAddress: '',
    scopeProducts: initialIndustry.defaultScope || '',
  });

  const [departments, setDepartments] = useState(() => ({
    ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
    ...(initialIndustry.defaultDeptPreset || {}),
  }));
  const [openTooltipKey, setOpenTooltipKey] = useState(null);

  const [lead, setLead] = useState({
    managerName: '',
    department: '',
    email: '',
    phone: '',
    agreePrivacy: false,
  });

  // Step 4 증빙서류 선택 상태
  const [receiptType, setReceiptType] = useState('TAX_INVOICE');
  const [receiptNumber, setReceiptNumber] = useState('');

  // Step 4 입금확인 완료 건 다운로드 조회 상태
  const [lookupOrderId, setLookupOrderId] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupOrder, setLookupOrder] = useState(null);

  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [catalogInitialStd, setCatalogInitialStd] = useState('IATF 16949');

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({
    current: 0,
    total: 0,
    currentFile: '',
    fileType: 'WORD',
    percent: 0,
  });
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const applyDepartmentPreset = (mode) => {
    if (mode === 'small') {
      setDepartments(
        DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.smallPreset }), {})
      );
    } else {
      setDepartments({
        ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
        ...(selectedIndustryObj.defaultDeptPreset || {}),
      });
    }
  };

  const visibleDepartmentRoles = DEPARTMENT_ROLES.filter(
    (r) => r.alwaysShow || selectedStandards.includes(r.requiredStd)
  );

  const applyIndustrySelection = (ind) => {
    setSelectedGroup(ind.group);
    setSelectedIndustryId(ind.id);
    setSelectedStandards(
      ind.defaultStandards || (ind.iatfMode === 'required' ? ['IATF 16949'] : ['ISO 9001'])
    );
    setErrorMessage('');

    setVariables((prev) => ({
      ...prev,
      docPrefix:
        INDUSTRY_LIST.some((p) => p.defaultDocPrefix === prev.docPrefix) || prev.docPrefix === 'KS'
          ? ind.defaultDocPrefix
          : prev.docPrefix,
      scopeProducts:
        prev.scopeProducts === '' || INDUSTRY_LIST.some((p) => p.defaultScope === prev.scopeProducts)
          ? ind.defaultScope
          : prev.scopeProducts,
    }));

    setDepartments({
      ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
      ...(ind.defaultDeptPreset || {}),
    });
  };

  const handleGroupChange = (groupCode) => {
    setSelectedGroup(groupCode);
    const groupIndustries = INDUSTRY_LIST.filter((i) => i.group === groupCode);
    if (groupIndustries.length > 0 && selectedIndustryObj.group !== groupCode) {
      const preferred = groupIndustries.find((i) => i.isActive) || groupIndustries[0];
      applyIndustrySelection(preferred);
    }
  };

  const toggleStandard = (stdId) => {
    if (stdId === 'IATF 16949' && selectedIndustryObj.iatfMode === 'disabled') return;
    if (!selectedIndustryObj.availableStandards.includes(stdId)) return;
    setSelectedStandards((prev) => {
      if (prev.includes(stdId)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== stdId);
      }
      return [...prev, stdId];
    });
  };

  const effectiveIndustryCode =
    selectedIndustryObj.baseFolder === 'common' ? null : selectedIndustryObj.id;

  const effectiveTargetFiles = useMemo(
    () => resolveTargetFiles(selectedStandards, effectiveIndustryCode),
    [selectedStandards, effectiveIndustryCode]
  );
  const totalSelectedDocCount = effectiveTargetFiles.length;

  const displayStandards = useMemo(() => {
    const set = new Set(selectedIndustryObj.availableStandards || []);
    if (selectedIndustryObj.iatfMode === 'disabled') {
      set.add('IATF 16949');
    }
    return ALL_STANDARD_ORDER.filter((s) => set.has(s));
  }, [selectedIndustryObj]);

  const validateAndGoStep = (targetStep) => {
    setErrorMessage('');
    if (targetStep > currentStep) {
      if (currentStep === 1 && !isIndustryActive) {
        setErrorMessage(`'${selectedIndustryObj.displayName}' 업종은 준비중입니다. 활성 업종을 선택해 주세요.`);
        return;
      }
      if (currentStep === 2 && selectedStandards.length === 0) {
        setErrorMessage('최소 1개 이상의 발급 규격을 선택해 주세요.');
        return;
      }
      if (currentStep === 3 && !variables.companyName.trim()) {
        setErrorMessage('회사명을 입력해 주세요.');
        return;
      }
    }
    setCurrentStep(targetStep);
    setMaxVisitedStep((prev) => Math.max(prev, targetStep));
  };

  // 계좌이체 발급 신청 접수 (PENDING_PAYMENT 상태로 Firestore 저장)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isIndustryActive) {
      setErrorMessage(`'${selectedIndustryObj.displayName}' 업종은 준비중입니다.`);
      return;
    }
    if (!variables.companyName.trim()) {
      setErrorMessage('회사명을 입력해 주세요.');
      return;
    }
    if (!lead.managerName.trim() || !lead.email.trim() || !lead.phone.trim()) {
      setErrorMessage('담당자명, 이메일, 연락처는 필수 입력 항목입니다.');
      return;
    }
    if (receiptType === 'CASH_RECEIPT' && !receiptNumber.trim()) {
      setErrorMessage('현금영수증 발급번호(휴대폰번호 또는 사업자등록번호)를 입력해 주세요.');
      return;
    }
    if (!lead.agreePrivacy) {
      setErrorMessage('개인정보 수집 및 이용에 동의해 주세요.');
      return;
    }
    if (selectedStandards.length === 0) {
      setErrorMessage('최소 1개 이상의 발급 규격을 선택해 주세요.');
      return;
    }

    setIsProcessing(true);

    try {
      const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .substring(2, 6)
        .toUpperCase()}`;

      const deptReplacements = DEPARTMENT_ROLES.reduce((acc, role) => {
        const val = (departments[role.stateKey] || '').trim() || role.defaultName;
        acc[role.key] = val;
        acc[role.key.replace('}}', '_HEAD}}')] = deriveDeptHead(val);
        return acc;
      }, {});

      const replacements = {
        '{{DOC_PREFIX}}': variables.docPrefix || 'KM',
        '{{COMPANY_NAME}}': variables.companyName.trim(),
        '{{REV_DATE}}': variables.revDate,
        '{{CEO_NAME}}': variables.ceoName,
        '{{COMPANY_ADDRESS}}': variables.companyAddress,
        '{{SCOPE_PRODUCTS}}': variables.scopeProducts,
        ...deptReplacements,
      };

      const orderData = {
        orderId,
        track: selectedTrack,
        industryGroup: selectedIndustryObj.group,
        industry: selectedIndustryObj.displayName,
        industryCode: selectedIndustryObj.id,
        effectiveIndustryCode: effectiveIndustryCode || null,
        companyName: variables.companyName.trim(),
        docPrefix: variables.docPrefix || 'KM',
        revDate: variables.revDate,
        ceoName: variables.ceoName,
        companyAddress: variables.companyAddress,
        scopeProducts: variables.scopeProducts,
        managerName: lead.managerName.trim(),
        department: lead.department.trim(),
        email: lead.email.trim(),
        phone: lead.phone.trim(),
        selectedStandards,
        totalDocs: totalSelectedDocCount,
        replacements,
        receiptType,
        receiptNumber: receiptType === 'NONE' ? '' : receiptNumber.trim(),
        receiptIssued: false,
        status: 'PENDING_PAYMENT',
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'orders'), orderData);

      setSubmittedOrder({
        orderId,
        companyName: orderData.companyName,
        email: orderData.email,
        totalDocs: totalSelectedDocCount,
        receiptType,
        receiptNumber: orderData.receiptNumber,
      });
    } catch (err) {
      console.error('발급 신청 저장 실패:', err);
      setErrorMessage(`신청 접수 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 입금확인 완료 건 조회
  const handleLookupOrder = async (e) => {
    e.preventDefault();
    setLookupError('');
    setLookupOrder(null);

    const trimmedId = lookupOrderId.trim().toUpperCase();
    const trimmedEmail = lookupEmail.trim().toLowerCase();
    if (!trimmedId || !trimmedEmail) {
      setLookupError('신청번호(ORD-...)와 신청 시 입력한 이메일을 모두 입력해 주세요.');
      return;
    }

    setLookupLoading(true);
    try {
      const q = query(collection(db, 'orders'), where('orderId', '==', trimmedId));
      const snap = await getDocs(q);
      if (snap.empty) {
        setLookupError('일치하는 신청번호를 찾을 수 없습니다.');
        return;
      }
      const matched = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .find((o) => (o.email || '').trim().toLowerCase() === trimmedEmail);

      if (!matched) {
        setLookupError('신청번호와 이메일 정보가 일치하지 않습니다.');
        return;
      }
      setLookupOrder(matched);
    } catch (err) {
      console.error('주문 조회 실패:', err);
      setLookupError(`조회 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setLookupLoading(false);
    }
  };

  // 승인 완료 주문 ZIP 즉시 다운로드
  const handleApprovedDownload = async () => {
    if (!lookupOrder) return;
    setLookupError('');
    setIsProcessing(true);
    setProgress({
      current: 0,
      total: lookupOrder.totalDocs || 0,
      currentFile: '문서 준비 중...',
      fileType: 'WORD',
      percent: 0,
    });

    try {
      const indCode =
        lookupOrder.effectiveIndustryCode !== undefined
          ? lookupOrder.effectiveIndustryCode
          : lookupOrder.industryCode === 'auto_machining'
          ? null
          : lookupOrder.industryCode || null;

      await generateAndDownloadDocuments({
        selectedStandards: lookupOrder.selectedStandards || ['ISO 9001'],
        replacements: lookupOrder.replacements || {
          '{{DOC_PREFIX}}': lookupOrder.docPrefix || 'KM',
          '{{COMPANY_NAME}}': lookupOrder.companyName || '',
          '{{REV_DATE}}': lookupOrder.revDate || '',
          '{{CEO_NAME}}': lookupOrder.ceoName || '',
          '{{COMPANY_ADDRESS}}': lookupOrder.companyAddress || '',
          '{{SCOPE_PRODUCTS}}': lookupOrder.scopeProducts || '',
        },
        companyName: lookupOrder.companyName || 'Company',
        industryCode: indCode,
        onProgress: (p) => setProgress(p),
      });
    } catch (err) {
      console.error('승인 문서 다운로드 실패:', err);
      setLookupError(`다운로드 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const currentGroupIndustries = INDUSTRY_LIST.filter((i) => i.group === selectedGroup);

  const stdSummaryText =
    selectedStandards.length <= 1
      ? selectedStandards[0] || '-'
      : `${selectedStandards[0]} 외 ${selectedStandards.length - 1}종`;

  const flowchartNodes = [
    {
      id: 1,
      code: 'STEP 01',
      title: '사업군 및 업종 선택',
      summary: selectedIndustryObj.displayName,
    },
    {
      id: 2,
      code: 'STEP 02',
      title: '발급 규격 패키지 구성',
      summary: `${stdSummaryText} (${totalSelectedDocCount}종)`,
    },
    {
      id: 3,
      code: 'STEP 03',
      title: '회사·부서 치환 변수 입력',
      summary: variables.companyName.trim()
        ? `${variables.companyName.trim()} (${variables.docPrefix})`
        : '회사명 미입력',
    },
    {
      id: 4,
      code: 'STEP 04',
      title: '최종 검토 및 입금 신청',
      summary: submittedOrder ? '접수 완료(입금대기)' : `총 ${totalSelectedDocCount}종 신청`,
    },
  ];

  const inputClass =
    'w-full px-3 py-2 bg-white border border-slate-300 rounded-[2px] text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900';

  const leftPanelStyle = isDesktop
    ? isRightCollapsed
      ? { width: '100%' }
      : { flexBasis: `${leftRatio}%`, maxWidth: `${leftRatio}%` }
    : undefined;

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      {/* 상단 슬림 1줄 타이틀 배너 */}
      <div className="w-full max-w-full overflow-x-hidden bg-slate-900 text-white border-b border-slate-800 px-6 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
          <span className="rounded-[2px] bg-sky-600 px-2 py-0.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0">
            2026 개정판 적용
          </span>
          <span className="text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            ISO / IATF 16949 업종별 표준문서 자동 발급 시스템
          </span>
          <span className="hidden xl:inline text-xs text-slate-300 font-normal whitespace-nowrap truncate">
            |&nbsp;&nbsp;매뉴얼·절차서(DOCX) 및 현장 실무 양식(XLSX) 회사 맞춤형 일괄 생성
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
            총 {manifestData.total_count}종 (워드 {manifestData.word_count} · 엑셀 {manifestData.excel_count})
          </span>
          <button
            type="button"
            onClick={() => {
              setCatalogInitialStd(selectedStandards[0] || 'ISO 9001');
              setIsCatalogOpen(true);
            }}
            className="rounded-[2px] border border-slate-600 hover:bg-slate-800 px-3 py-1 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors"
          >
            전체 문서 목차 보기
          </button>
        </div>
      </div>

      <div className="w-full max-w-full px-6 py-5 overflow-x-hidden">
        <div
          ref={splitRef}
          className="w-full max-w-full overflow-x-hidden flex flex-col lg:flex-row items-stretch min-h-[calc(100vh-12.5rem)]"
        >
          {/* ================= 좌측 영역: 표준문서 자동 발급 ================= */}
          <div
            style={leftPanelStyle}
            className="min-w-0 overflow-hidden lg:shrink-0 lg:pr-5 flex flex-col"
          >
            {/* 좌측 상단 타이틀 바 */}
            <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-slate-900 tracking-tight whitespace-nowrap">
                  표준문서 패키지 자동 발급
                </h1>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(4);
                    setStep4Tab('lookup');
                    setSubmittedOrder(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>승인 건 다운로드</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogInitialStd(selectedStandards[0] || 'ISO 9001');
                    setIsCatalogOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>전체 목차 미리보기</span>
                </button>
              </div>
            </div>

            {/* 좌측 내부 분할: 수직 플로우차트(185px) + 현재 단계 작업 영역 */}
            <div className="pt-6 flex-1 flex flex-col md:flex-row gap-5 min-w-0 overflow-hidden">
              {/* 수직 플로우차트 네비게이션 */}
              <aside className="w-full md:w-[185px] shrink-0">
                <div className="flex flex-col">
                  {flowchartNodes.map((node, idx) => {
                    const isCurrent = !submittedOrder && currentStep === node.id;
                    const isDone = submittedOrder ? true : currentStep > node.id;
                    const canJump = node.id <= maxVisitedStep || node.id <= currentStep;

                    const statusLabel = isDone ? '완료 ✓' : isCurrent ? '진행 중 ●' : '대기';
                    const statusClass = isDone
                      ? 'text-emerald-700'
                      : isCurrent
                      ? 'text-slate-900'
                      : 'text-slate-400';

                    return (
                      <React.Fragment key={node.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (submittedOrder) {
                              setSubmittedOrder(null);
                              setCurrentStep(node.id);
                              return;
                            }
                            if (canJump || node.id === currentStep + 1) {
                              validateAndGoStep(node.id);
                            }
                          }}
                          className={`w-full text-left p-3 border rounded-[2px] transition-colors ${
                            isCurrent
                              ? 'border-slate-900 bg-slate-50'
                              : isDone
                              ? 'border-slate-300 bg-white hover:bg-slate-50'
                              : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono font-medium text-slate-500 whitespace-nowrap shrink-0">
                              {node.code}
                            </span>
                            <span className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${statusClass}`}>
                              {statusLabel}
                            </span>
                          </div>
                          <div
                            className={`mt-1 text-xs font-medium whitespace-nowrap truncate ${
                              isCurrent || isDone ? 'text-slate-900' : 'text-slate-500'
                            }`}
                          >
                            {node.title}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500 truncate">
                            {node.summary}
                          </div>
                        </button>

                        {idx < flowchartNodes.length - 1 && (
                          <div className="flex flex-col items-center py-1 select-none" aria-hidden="true">
                            <div className="w-px h-3 bg-slate-300" />
                            <span className="text-[10px] leading-none text-slate-400">↓</span>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </aside>

              {/* 우측 현재 단계 작업 공간 */}
              <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
                {errorMessage && (
                  <div className="mb-4 px-3.5 py-2.5 border border-rose-300 bg-rose-50 rounded-[2px] flex items-center gap-2 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* ================= STEP 1 ~ 3 ================= */}
                {currentStep < 4 && (
                  <div className="flex-1 flex flex-col">
                    <div className="flex-1">
                      {/* STEP 1 */}
                      {currentStep === 1 && (
                        <section className="space-y-5">
                          <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
                            STEP 01. 사업군 및 세부 업종 선택
                          </h2>

                          <div className="border-b border-slate-200 flex gap-5 overflow-x-auto">
                            {INDUSTRY_GROUPS.map((grp) => {
                              const active = selectedGroup === grp.code;
                              return (
                                <button
                                  key={grp.code}
                                  type="button"
                                  onClick={() => handleGroupChange(grp.code)}
                                  className={`pb-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                                    active
                                      ? 'border-slate-900 text-slate-900'
                                      : 'border-transparent text-slate-500 hover:text-slate-800'
                                  }`}
                                >
                                  {grp.name}
                                </button>
                              );
                            })}
                          </div>

                          <div className="overflow-x-auto border-t border-b border-slate-200">
                            <table className="w-full text-left text-xs min-w-[540px]">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                                <tr>
                                  <th className="py-2.5 px-3 w-12 text-center whitespace-nowrap">선택</th>
                                  <th className="py-2.5 px-3 whitespace-nowrap">업종명</th>
                                  <th className="py-2.5 px-3 whitespace-nowrap">세부 공법·분야</th>
                                  <th className="py-2.5 px-3 whitespace-nowrap">핵심 기술태그</th>
                                  <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">상태</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {currentGroupIndustries.map((ind) => {
                                  const isSelected = selectedIndustryId === ind.id;
                                  const active = Boolean(ind.isActive);
                                  return (
                                    <tr
                                      key={ind.id}
                                      onClick={() => applyIndustrySelection(ind)}
                                      className={`cursor-pointer transition-colors ${
                                        isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                                      } ${!active ? 'opacity-60' : ''}`}
                                    >
                                      <td className="py-3 px-3 text-center whitespace-nowrap">
                                        <input
                                          type="radio"
                                          name="industry"
                                          checked={isSelected}
                                          onChange={() => applyIndustrySelection(ind)}
                                          className="w-3.5 h-3.5 accent-slate-900 cursor-pointer"
                                        />
                                      </td>
                                      <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                                        {ind.displayName}
                                      </td>
                                      <td className="py-3 px-3 text-slate-600 max-w-[180px] truncate">
                                        {ind.categoryMedium}
                                      </td>
                                      <td className="py-3 px-3 text-xs text-slate-600 font-normal whitespace-nowrap">
                                        {(ind.cqiTags || []).join(', ') || '-'}
                                      </td>
                                      <td className="py-3 px-3 text-center whitespace-nowrap">
                                        {active ? (
                                          <span className="inline-block px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 text-slate-800 rounded-[2px] whitespace-nowrap shrink-0">
                                            발급 가능
                                          </span>
                                        ) : (
                                          <span className="inline-block px-2 py-0.5 text-[11px] bg-slate-100 border border-slate-200 text-slate-500 rounded-[2px] whitespace-nowrap shrink-0">
                                            준비중
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      )}

                      {/* STEP 2 */}
                      {currentStep === 2 && (
                        <section className="space-y-5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
                              STEP 02. 발급 규격 패키지 구성
                            </h2>
                            <span className="text-xs text-slate-600 whitespace-nowrap shrink-0">
                              선택 합계: <span className="font-medium text-slate-900">{selectedStandards.length}개 규격 / 총 {totalSelectedDocCount}종</span>
                            </span>
                          </div>

                          <div className="overflow-x-auto border-t border-b border-slate-200">
                            <table className="w-full text-left text-xs min-w-[480px]">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                                <tr>
                                  <th className="py-2.5 px-3 w-12 text-center whitespace-nowrap">선택</th>
                                  <th className="py-2.5 px-3 whitespace-nowrap">규격명</th>
                                  <th className="py-2.5 px-3 whitespace-nowrap">구분</th>
                                  <th className="py-2.5 px-3 w-24 text-right whitespace-nowrap">문서 수</th>
                                  <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">목차</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {displayStandards.map((stdId) => {
                                  const meta = STANDARD_META[stdId] || { name: stdId, category: '-' };
                                  const isLocked =
                                    stdId === 'IATF 16949' && selectedIndustryObj.iatfMode === 'disabled';
                                  const isChecked = !isLocked && selectedStandards.includes(stdId);
                                  const stdDocCount = isLocked
                                    ? 0
                                    : resolveTargetFiles([stdId], effectiveIndustryCode).length;

                                  return (
                                    <tr
                                      key={stdId}
                                      onClick={() => !isLocked && toggleStandard(stdId)}
                                      className={`transition-colors ${
                                        isLocked
                                          ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                                          : isChecked
                                          ? 'bg-slate-50/80 cursor-pointer'
                                          : 'hover:bg-slate-50/50 cursor-pointer'
                                      }`}
                                    >
                                      <td className="py-3 px-3 text-center whitespace-nowrap">
                                        {isLocked ? (
                                          <Lock className="w-3.5 h-3.5 text-slate-400 mx-auto" />
                                        ) : (
                                          <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleStandard(stdId)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="w-3.5 h-3.5 accent-slate-900 cursor-pointer"
                                          />
                                        )}
                                      </td>
                                      <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                                        <span className={isLocked ? 'text-slate-400' : ''}>{meta.name}</span>
                                        {isLocked && (
                                          <span className="ml-2 text-[11px] font-normal text-slate-400 whitespace-nowrap">
                                            (비자동차 제외)
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                        {meta.category}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                                        {isLocked ? '-' : `${stdDocCount}종`}
                                      </td>
                                      <td className="py-3 px-3 text-center whitespace-nowrap">
                                        {!isLocked && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setCatalogInitialStd(stdId);
                                              setIsCatalogOpen(true);
                                            }}
                                            className="px-2.5 py-1 border border-slate-300 rounded-[2px] text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                                          >
                                            목차 보기
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      )}

                      {/* STEP 3 */}
                      {currentStep === 3 && (
                        <section className="space-y-8">
                          <div className="space-y-4">
                            <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-200 whitespace-nowrap">
                              STEP 03. 회사 기본 정보 및 치환 변수
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  회사명 <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="예: (주)한국정밀"
                                  value={variables.companyName}
                                  onChange={(e) => setVariables({ ...variables, companyName: e.target.value })}
                                  className={inputClass}
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  회사 영문 이니셜 (영문 2~3자)
                                </label>
                                <input
                                  type="text"
                                  maxLength={4}
                                  placeholder="예: KM, ABC (문서번호 앞자리 적용)"
                                  value={variables.docPrefix}
                                  onChange={(e) =>
                                    setVariables({ ...variables, docPrefix: e.target.value.toUpperCase() })
                                  }
                                  className={`${inputClass} font-mono`}
                                />
                                <p className="text-[11px] text-slate-500 mt-1">
                                  문서번호 접두사로 표기됩니다. (예: {variables.docPrefix || 'KM'}-QM-001)
                                </p>
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  제·개정일자
                                </label>
                                <input
                                  type="text"
                                  placeholder="2026.01.01"
                                  value={variables.revDate}
                                  onChange={(e) => setVariables({ ...variables, revDate: e.target.value })}
                                  className={inputClass}
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  대표이사 성명
                                </label>
                                <input
                                  type="text"
                                  placeholder="예: 홍길동"
                                  value={variables.ceoName}
                                  onChange={(e) => setVariables({ ...variables, ceoName: e.target.value })}
                                  className={inputClass}
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  사업장 주소
                                </label>
                                <input
                                  type="text"
                                  placeholder="예: 경기도 화성시 OO구 OO로 123"
                                  value={variables.companyAddress}
                                  onChange={(e) =>
                                    setVariables({ ...variables, companyAddress: e.target.value })
                                  }
                                  className={inputClass}
                                />
                              </div>

                              <div className="sm:col-span-2 lg:col-span-3">
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  인증 적용 범위
                                </label>
                                <input
                                  type="text"
                                  placeholder="예: 자동차용 정밀 가공 부품의 제조"
                                  value={variables.scopeProducts}
                                  onChange={(e) =>
                                    setVariables({ ...variables, scopeProducts: e.target.value })
                                  }
                                  className={inputClass}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="pb-2.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                              <h3 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                                부서명 매핑 설정
                              </h3>
                              <div className="flex items-center gap-3 text-xs font-medium shrink-0">
                                <button
                                  type="button"
                                  onClick={() => applyDepartmentPreset('small')}
                                  className="text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0"
                                >
                                  소기업형 3부서 통합
                                </button>
                                <button
                                  type="button"
                                  onClick={() => applyDepartmentPreset('standard')}
                                  className="text-slate-500 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0"
                                >
                                  표준형 초기화
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 border-t border-l border-slate-200">
                              {visibleDepartmentRoles.map((role) => {
                                const currentVal = departments[role.stateKey] || '';
                                const headPreview = deriveDeptHead(currentVal || role.defaultName);
                                const isTipOpen = openTooltipKey === role.stateKey;

                                return (
                                  <div
                                    key={role.stateKey}
                                    className="p-3 border-r border-b border-slate-200 bg-white"
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-xs font-medium text-slate-800 whitespace-nowrap">
                                          {role.label}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setOpenTooltipKey(isTipOpen ? null : role.stateKey)
                                          }
                                          className="text-slate-400 hover:text-slate-700 shrink-0"
                                          title="담당 업무 안내"
                                        >
                                          <HelpCircle className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                      <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                                        부서장: <span className="text-slate-800 font-medium">{headPreview}</span>
                                      </span>
                                    </div>

                                    <input
                                      type="text"
                                      value={currentVal}
                                      onChange={(e) =>
                                        setDepartments((prev) => ({
                                          ...prev,
                                          [role.stateKey]: e.target.value,
                                        }))
                                      }
                                      placeholder={role.defaultName}
                                      className={inputClass}
                                    />

                                    {isTipOpen && (
                                      <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-[2px] text-[11px] text-slate-600 space-y-0.5">
                                        <p>{role.summary}</p>
                                        <p className="text-slate-500">연계: {role.procedures.join(', ')}</p>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </section>
                      )}
                    </div>

                    {/* Step 1~3 하단 단계 전환 바 */}
                    <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        {currentStep > 1 && (
                          <button
                            type="button"
                            onClick={() => validateAndGoStep(currentStep - 1)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-[2px] text-xs font-medium hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                            <span>이전 단계</span>
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => validateAndGoStep(currentStep + 1)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 bg-slate-900 text-white rounded-[2px] text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <span>다음 단계</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ================= STEP 4: 신규 발급 신청 / 입금확인 완료 건 다운로드 ================= */}
                {currentStep === 4 && (
                  <div className="flex-1 flex flex-col space-y-5">
                    {/* Step 4 상단 2개 탭 */}
                    <div className="border-b border-slate-200 flex gap-6">
                      <button
                        type="button"
                        onClick={() => setStep4Tab('apply')}
                        className={`pb-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                          step4Tab === 'apply'
                            ? 'border-slate-900 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        신규 발급 신청
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep4Tab('lookup')}
                        className={`pb-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                          step4Tab === 'lookup'
                            ? 'border-slate-900 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        입금확인 완료 건 다운로드
                      </button>
                    </div>

                    {/* 탭 A: 신규 발급 신청 */}
                    {step4Tab === 'apply' &&
                      (submittedOrder ? (
                        <div className="py-4 space-y-6">
                          <div className="flex items-center gap-2 text-slate-900">
                            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                            <h2 className="text-base font-semibold">
                              표준문서 발급 신청이 접수되었습니다 (입금 확인 대기)
                            </h2>
                          </div>

                          <div className="border-t border-b border-slate-200 divide-y divide-slate-200 text-xs">
                            <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                              <span className="text-slate-500 font-medium whitespace-nowrap">신청번호</span>
                              <span className="col-span-2 font-mono font-semibold text-slate-900">
                                {submittedOrder.orderId}
                              </span>
                            </div>
                            <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                              <span className="text-slate-500 font-medium whitespace-nowrap">회사명 / 이메일</span>
                              <span className="col-span-2 text-slate-900">
                                {submittedOrder.companyName} ({submittedOrder.email})
                              </span>
                            </div>
                            <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                              <span className="text-slate-500 font-medium whitespace-nowrap">신청 문서 수</span>
                              <span className="col-span-2 text-slate-900">총 {submittedOrder.totalDocs}종</span>
                            </div>
                          </div>

                          <div className="p-4 bg-slate-50 border border-slate-300 rounded-[2px] text-xs text-slate-700 leading-relaxed space-y-1.5">
                            <p className="font-medium text-slate-900">
                              발급 신청번호(<span className="font-mono">{submittedOrder.orderId}</span>)가 접수되었습니다. 입력하신 이메일(<span className="font-mono">{submittedOrder.email}</span>)로 견적서 및 입금 계좌 안내서를 발송해 드립니다.
                            </p>
                            <p>
                              입금 확인 후 관리자 승인이 완료되면 상단{' '}
                              <button
                                type="button"
                                onClick={() => {
                                  setLookupOrderId(submittedOrder.orderId);
                                  setLookupEmail(submittedOrder.email);
                                  setStep4Tab('lookup');
                                }}
                                className="font-medium text-slate-900 underline underline-offset-4 whitespace-nowrap"
                              >
                                [입금확인 완료 건 다운로드]
                              </button>{' '}
                              탭에서 신청번호와 이메일을 입력해 즉시 맞춤형 ZIP 파일을 내려받으실 수 있습니다.
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setLookupOrderId(submittedOrder.orderId);
                                setLookupEmail(submittedOrder.email);
                                setStep4Tab('lookup');
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-[2px] text-xs font-medium hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                              <span>신청번호로 문서 다운로드 탭 열기</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSubmittedOrder(null);
                                setCurrentStep(1);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-700 rounded-[2px] text-xs font-medium hover:bg-slate-50 whitespace-nowrap shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                              <span>신규 신청</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={handleSubmit} className="space-y-6">
                          {/* 최종 신청 요약 2단 표 */}
                          <div className="border-t border-b border-slate-200 grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 text-xs">
                            <div className="divide-y divide-slate-200">
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">선택 업종</span>
                                <span className="col-span-2 text-slate-900 truncate">{selectedIndustryObj.displayName}</span>
                              </div>
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">발급 규격</span>
                                <span className="col-span-2 text-slate-900 truncate">{selectedStandards.join(', ')}</span>
                              </div>
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">총 문서 수</span>
                                <span className="col-span-2 font-medium text-slate-900 whitespace-nowrap">{totalSelectedDocCount}종 (DOCX + XLSX)</span>
                              </div>
                            </div>

                            <div className="divide-y divide-slate-200">
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">회사명 / 이니셜</span>
                                <span className="col-span-2 text-slate-900 truncate">{variables.companyName || '-'} ({variables.docPrefix})</span>
                              </div>
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">대표 / 개정일</span>
                                <span className="col-span-2 text-slate-900 truncate">{variables.ceoName || '-'} / {variables.revDate}</span>
                              </div>
                              <div className="py-2.5 px-3 grid grid-cols-3 gap-2">
                                <span className="text-slate-500 font-medium whitespace-nowrap">인증 범위</span>
                                <span className="col-span-2 text-slate-900 truncate">{variables.scopeProducts || '-'}</span>
                              </div>
                            </div>
                          </div>

                          {/* 3단계 발급 및 결제 절차 안내 */}
                          <div className="border border-slate-300 bg-slate-50 rounded-[2px] p-4 space-y-2.5 text-xs">
                            <h3 className="font-semibold text-slate-900 whitespace-nowrap">
                              발급 및 결제 진행 절차 (이메일 개별 계좌 안내)
                            </h3>
                            <div className="divide-y divide-slate-200">
                              <div className="py-2 first:pt-0">
                                <span className="font-medium text-slate-900">1단계 (발급 신청 접수):</span>{' '}
                                <span className="text-slate-600">아래 증빙서류 유형 및 담당자 이메일 입력 후 신청서를 제출합니다.</span>
                              </div>
                              <div className="py-2">
                                <span className="font-medium text-slate-900">2단계 (견적서 및 전용 계좌 이메일 안내):</span>{' '}
                                <span className="text-slate-600">신청 내역 확인 후 입력하신 담당자 이메일로 견적서와 입금 계좌번호를 개별 발송해 드립니다. (세금계산서 요청 시 사업자등록증 사본 회신 안내 포함)</span>
                              </div>
                              <div className="py-2 last:pb-0">
                                <span className="font-medium text-slate-900">3단계 (입금 확인 및 즉시 다운로드):</span>{' '}
                                <span className="text-slate-600">입금 확인 후 관리자 승인이 완료되면 상단 [입금확인 완료 건 다운로드] 탭에서 신청번호로 맞춤형 표준문서 ZIP을 내려받으실 수 있습니다.</span>
                              </div>
                            </div>
                          </div>

                          {/* 증빙서류 발행 선택 */}
                          <div className="space-y-2.5">
                            <h3 className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                              증빙서류 발행 선택
                            </h3>
                            <div className="border-t border-b border-slate-200 divide-y divide-slate-200 text-xs">
                              {RECEIPT_OPTIONS.map((opt) => (
                                <label
                                  key={opt.value}
                                  className="py-2.5 px-3 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50"
                                >
                                  <input
                                    type="radio"
                                    name="receiptType"
                                    value={opt.value}
                                    checked={receiptType === opt.value}
                                    onChange={() => {
                                      setReceiptType(opt.value);
                                      if (opt.value === 'NONE') setReceiptNumber('');
                                    }}
                                    className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                                  />
                                  <span className="text-slate-800">{opt.label}</span>
                                </label>
                              ))}
                            </div>

                            {receiptType === 'TAX_INVOICE' && (
                              <div className="p-3 bg-slate-50 border border-slate-200 rounded-[2px] space-y-2 text-xs">
                                <p className="text-slate-700">
                                  사업자등록증 사본을{' '}
                                  <span className="font-medium text-slate-900">fumac@naver.com</span> 으로 발송해 주시면 전자세금계산서를 발행해 드립니다.
                                </p>
                                <input
                                  type="text"
                                  placeholder="사업자등록번호 (선택 입력, 예: 000-00-00000)"
                                  value={receiptNumber}
                                  onChange={(e) => setReceiptNumber(e.target.value)}
                                  className={inputClass}
                                />
                              </div>
                            )}

                            {receiptType === 'CASH_RECEIPT' && (
                              <div className="p-3 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1.5 text-xs">
                                <label className="block font-medium text-slate-700 whitespace-nowrap">
                                  현금영수증 발급번호 (휴대폰번호 또는 사업자등록번호) <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="예: 010-0000-0000 또는 000-00-00000"
                                  value={receiptNumber}
                                  onChange={(e) => setReceiptNumber(e.target.value)}
                                  className={inputClass}
                                />
                              </div>
                            )}
                          </div>

                          {/* 신청 담당자 정보 */}
                          <div className="space-y-3">
                            <h3 className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200 whitespace-nowrap">
                              신청 담당자 정보
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  담당자 성명 <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="예: 김담당"
                                  value={lead.managerName}
                                  onChange={(e) => setLead({ ...lead, managerName: e.target.value })}
                                  className={inputClass}
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  소속 부서 / 직함
                                </label>
                                <input
                                  type="text"
                                  placeholder="예: 품질보증팀 과장"
                                  value={lead.department}
                                  onChange={(e) => setLead({ ...lead, department: e.target.value })}
                                  className={inputClass}
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  이메일 <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  type="email"
                                  required
                                  placeholder="name@company.co.kr"
                                  value={lead.email}
                                  onChange={(e) => setLead({ ...lead, email: e.target.value })}
                                  className={inputClass}
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                                  연락처 <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  type="tel"
                                  required
                                  placeholder="010-0000-0000"
                                  value={lead.phone}
                                  onChange={(e) => setLead({ ...lead, phone: e.target.value })}
                                  className={inputClass}
                                />
                              </div>
                            </div>

                            <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={lead.agreePrivacy}
                                onChange={(e) => setLead({ ...lead, agreePrivacy: e.target.checked })}
                                className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                              />
                              <span>문서 발급 이력 관리 및 입금·증빙 처리를 위한 개인정보 수집·이용에 동의합니다.</span>
                            </label>
                          </div>

                          {/* 하단 버튼 바 */}
                          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => validateAndGoStep(3)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-[2px] text-xs font-medium hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                              <span>이전 단계</span>
                            </button>
                            <button
                              type="submit"
                              disabled={isProcessing || !isIndustryActive}
                              className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 text-white rounded-[2px] text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                              <span>
                                {isProcessing
                                  ? '신청 접수 중...'
                                  : `표준문서 ${totalSelectedDocCount}종 발급 신청 및 입금 안내`}
                              </span>
                            </button>
                          </div>
                        </form>
                      ))}

                    {/* 탭 B: 입금확인 완료 건 다운로드 */}
                    {step4Tab === 'lookup' && (
                      <div className="space-y-5">
                        <p className="text-xs text-slate-600">
                          계좌이체 입금 확인 및 관리자 승인이 완료된 신청번호(ORD-...)와 신청 시 입력한 이메일을 입력하면 맞춤형 ZIP 패키지를 즉시 다운로드할 수 있습니다.
                        </p>

                        <form onSubmit={handleLookupOrder} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                              신청번호 (ORD-...)
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="예: ORD-M1A2B3-XXXX"
                              value={lookupOrderId}
                              onChange={(e) => setLookupOrderId(e.target.value.toUpperCase())}
                              className={`${inputClass} font-mono`}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">
                              신청 시 입력한 이메일
                            </label>
                            <input
                              type="email"
                              required
                              placeholder="name@company.co.kr"
                              value={lookupEmail}
                              onChange={(e) => setLookupEmail(e.target.value)}
                              className={inputClass}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={lookupLoading}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-[2px] text-xs font-medium hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 h-[38px]"
                          >
                            {lookupLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            ) : (
                              <Search className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>승인 상태 조회</span>
                          </button>
                        </form>

                        {lookupError && (
                          <div className="px-3.5 py-2.5 border border-rose-300 bg-rose-50 rounded-[2px] flex items-center gap-2 text-xs text-rose-800">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{lookupError}</span>
                          </div>
                        )}

                        {lookupOrder && (
                          <div className="border border-slate-200 rounded-[2px] divide-y divide-slate-200 text-xs">
                            <div className="px-4 py-3 bg-slate-50 flex items-center justify-between gap-2">
                              <span className="font-mono font-medium text-slate-900">
                                {lookupOrder.orderId} · {lookupOrder.companyName}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                  lookupOrder.status === 'APPROVED' || lookupOrder.status === 'COMPLETED'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}
                              >
                                {lookupOrder.status === 'APPROVED' || lookupOrder.status === 'COMPLETED'
                                  ? '승인완료'
                                  : '입금대기'}
                              </span>
                            </div>

                            <div className="p-4 space-y-3">
                              <div className="text-slate-600">
                                선택 규격: <span className="text-slate-900">{(lookupOrder.selectedStandards || []).join(', ')}</span> (총 {lookupOrder.totalDocs || 0}종)
                              </div>

                              {lookupOrder.status === 'APPROVED' || lookupOrder.status === 'COMPLETED' ? (
                                <div className="space-y-3">
                                  {isProcessing && (
                                    <div className="p-3 border border-slate-200 bg-slate-50 rounded-[2px] space-y-1.5">
                                      <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                                        <span className="flex items-center gap-1.5 truncate">
                                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                          <span className="truncate">{progress.currentFile}</span>
                                        </span>
                                        <span className="font-mono whitespace-nowrap shrink-0">
                                          {progress.current}/{progress.total} ({progress.percent}%)
                                        </span>
                                      </div>
                                      <div className="w-full h-1.5 bg-slate-200 rounded-[2px] overflow-hidden">
                                        <div className="h-full bg-slate-900" style={{ width: `${progress.percent}%` }} />
                                      </div>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={handleApprovedDownload}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-[2px] text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                                  >
                                    {isProcessing ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <Download className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>
                                      {isProcessing ? 'ZIP 패키지 생성 중...' : `맞춤형 표준문서 ${lookupOrder.totalDocs || ''}종 ZIP 다운로드`}
                                    </span>
                                  </button>
                                </div>
                              ) : (
                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-[2px] flex items-center gap-2 text-amber-900">
                                  <Clock className="w-4 h-4 shrink-0" />
                                  <span>
                                    입금 확인 대기 중입니다. 이메일로 개별 안내드린 계좌로 입금 완료 후 관리자 승인이 처리되면 즉시 다운로드하실 수 있습니다.
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ================= 중앙 드래그 리사이즈 바 (Splitter) ================= */}
          <div className="hidden lg:flex flex-col items-center shrink-0 relative">
            <button
              type="button"
              onClick={() => setIsRightCollapsed((prev) => !prev)}
              title={isRightCollapsed ? '우측 무료 실무 앱 펼치기' : '우측 무료 실무 앱 접기'}
              className="mb-2 p-1 border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-[2px] shrink-0"
            >
              {isRightCollapsed ? (
                <PanelRightOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelRightClose className="w-3.5 h-3.5" />
              )}
            </button>

            {!isRightCollapsed && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="좌우 패널 비율 조절"
                onMouseDown={() => setIsDragging(true)}
                className={`w-1 flex-1 cursor-col-resize transition-colors ${
                  isDragging ? 'bg-slate-900' : 'bg-slate-200 hover:bg-slate-500'
                }`}
              />
            )}
          </div>

          {/* ================= 우측 영역: 무료 실무 기록 앱 ================= */}
          {!isRightCollapsed && (
            <div className="flex-1 min-w-0 overflow-hidden mt-10 pt-8 border-t border-slate-200 lg:mt-0 lg:pt-0 lg:border-t-0 lg:pl-5 flex flex-col">
              <FreeToolsPage
                embedded
                onFocusGenerator={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              />
            </div>
          )}
        </div>
      </div>

      {/* 전체 목차 모달 */}
      <DocumentCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        initialStandard={catalogInitialStd}
        selectedStandards={selectedStandards}
        onToggleStandard={toggleStandard}
      />
    </div>
  );
}
