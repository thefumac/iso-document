import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAs } from 'file-saver';
import { exportSimpleXlsx } from '../utils/xlsxExporter';
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  Sparkles,
  Plus,
  Trash2,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';

const TOOL_CATEGORIES = [
  { key: 'ALL', label: '전체 분야' },
  { key: 'QUALITY', label: '품질·MSA (IATF/9001)' },
  { key: 'AUDIT', label: '심사·경영검토 (공통)' },
  { key: 'EHS', label: '환경·안전 (14001/45001)' },
];

const TOOLS_CATALOG = [
  {
    id: 'gage_rr',
    no: 1,
    category: 'QUALITY',
    name: 'Gage R&R 측정시스템 분석기',
    standard: 'IATF 16949',
    formNo: 'KS-QM-242-01',
    summary: '계측기 반복성·재현성(%GRR) 자동 계산 및 판정',
  },
  {
    id: 'control_plan',
    no: 2,
    category: 'QUALITY',
    name: '관리계획서(Control Plan) 작성기',
    standard: 'IATF 16949',
    formNo: 'KS-QM-212-03',
    summary: '공정별 특별특성·관리방법·대응계획 표 작성',
  },
  {
    id: 'internal_audit',
    no: 3,
    category: 'AUDIT',
    name: '내부심사 체크리스트 및 부적합 보고서',
    standard: '전 규격 공통',
    formNo: 'KS-QM-302-01',
    summary: '조항별 심사 결과 기록 및 시정조치 추적',
  },
  {
    id: 'management_review',
    no: 4,
    category: 'AUDIT',
    name: '경영검토 입력·출력 보고서 생성기',
    standard: '전 규격 공통',
    formNo: 'KS-QM-303-01',
    summary: '품질·환경·안전 KPI 실적 요약 및 회의록 작성',
  },
  {
    id: 'env_impact',
    no: 5,
    category: 'EHS',
    name: '환경영향평가 및 리스크 등록부',
    standard: 'ISO 14001',
    formNo: 'KS-EM-103-01',
    summary: '공정별 환경측면 도출 및 중요 환경측면 자동 점수 산출',
  },
];

const EMPTY_STATES = {
  gage_rr: {
    meta: { gageName: '', partName: '', tolerance: '0.20', date: new Date().toISOString().slice(0, 10) },
    trials: [
      { op: '측정자 A', parts: [['', ''], ['', ''], ['', ''], ['', ''], ['', '']] },
      { op: '측정자 B', parts: [['', ''], ['', ''], ['', ''], ['', ''], ['', '']] },
      { op: '측정자 C', parts: [['', ''], ['', ''], ['', ''], ['', ''], ['', '']] },
    ],
  },
  control_plan: {
    meta: { partNo: '', partName: '', stage: '양산(Production)', revDate: new Date().toISOString().slice(0, 10) },
    rows: [
      { stepNo: '10', process: '', machine: '', char: '', special: '', spec: '', evalMethod: '', sample: '', control: '', reaction: '' },
    ],
  },
  internal_audit: {
    meta: { auditDate: new Date().toISOString().slice(0, 10), targetDept: '', auditor: '', standard: 'ISO 9001 / IATF 16949' },
    rows: [
      { clause: '4.1', question: '', evidence: '', result: '적합', dueDate: '', owner: '', status: '완료' },
    ],
  },
  management_review: {
    meta: { reviewDate: new Date().toISOString().slice(0, 10), chair: '대표이사', attendees: '', period: '2026년 상반기' },
    kpis: [
      { domain: '품질', metric: '', target: '', actual: '', status: '달성' },
    ],
    outputs: { decision: '', resource: '', improvement: '' },
  },
  env_impact: {
    meta: { evalDate: new Date().toISOString().slice(0, 10), site: '', evaluator: '', threshold: 10 },
    rows: [
      { process: '', aspect: '', impact: '', freq: 2, sev: 2, legal: 2, control: '' },
    ],
  },
};

const SAMPLE_STATES = {
  gage_rr: {
    meta: { gageName: '디지털 마이크로미터 (0~25mm, #M-04)', partName: 'SHAFT-A102 외경', tolerance: '0.10', date: '2026-04-10' },
    trials: [
      { op: '측정자 A', parts: [['12.012', '12.014'], ['12.035', '12.034'], ['11.988', '11.990'], ['12.021', '12.020'], ['11.995', '11.996']] },
      { op: '측정자 B', parts: [['12.013', '12.015'], ['12.036', '12.035'], ['11.989', '11.991'], ['12.022', '12.021'], ['11.996', '11.997']] },
      { op: '측정자 C', parts: [['12.011', '12.013'], ['12.034', '12.036'], ['11.990', '11.989'], ['12.020', '12.022'], ['11.995', '11.994']] },
    ],
  },
  control_plan: {
    meta: { partNo: 'BRKT-4410', partName: '차체 사이드 브래킷', stage: '양산(Production)', revDate: '2026-04-10' },
    rows: [
      { stepNo: '10', process: '블랭킹·프레스 성형', machine: '250T 프레스 #2', char: '기준홀 직경', special: 'SC', spec: 'Ø10.0 ±0.10', evalMethod: '핀게이지/CMM', sample: '5EA / 초·중·종', control: 'Xbar-R 관리도', reaction: '라인정지·금형점검·전수선별' },
      { stepNo: '20', process: '저항 스폿 용접', machine: '스폿용접기 #4', char: '너겟 직경', special: 'CC', spec: '≥ 4.5 mm', evalMethod: '치즐·박리시험', sample: '1EA / 교대초물', control: '작업조건표(전류/가압력)', reaction: '직전합격이후 격리·전극교체' },
      { stepNo: '30', process: '최종 치수·외관검사', machine: '검사구(CF-04)', char: '평탄도·버(Burr)', special: '-', spec: '≤0.3 / 버 ≤0.08', evalMethod: '검사구·한도견본', sample: '100% 전수', control: '출하검사 성적서', reaction: '부적합 격리·8D 발행' },
    ],
  },
  internal_audit: {
    meta: { auditDate: '2026-04-10', targetDept: '생산팀 / 품질보증팀', auditor: '내부심사원 김심사', standard: 'IATF 16949:2016' },
    rows: [
      { clause: '7.1.5', question: '계측기 교정 유효기간 및 식별 라벨이 현장에 부착되어 있는가?', evidence: '교정대장 및 마이크로미터 #M-01~08 확인', result: '적합', dueDate: '-', owner: '품질보증팀', status: '완료' },
      { clause: '8.5.1', question: '초·중·종물 검사 기록이 작업일보에 누락 없이 작성되고 있는가?', evidence: '2라인 야간조 중물 기록 1건 누락 발견', result: '경부적합', dueDate: '2026-04-24', owner: '생산팀', status: '조치중' },
      { clause: '8.5.6', question: '4M 변경 발생 시 변경 승인 및 초도품 검증을 실시하는가?', evidence: '금형 수리 후 초물 검증 성적서 확인', result: '적합', dueDate: '-', owner: '생산기술팀', status: '완료' },
    ],
  },
  management_review: {
    meta: { reviewDate: '2026-04-10', chair: '대표이사 홍길동', attendees: '전 부서장 (6명)', period: '2026년 1분기' },
    kpis: [
      { domain: '품질', metric: '고객 클레임 건수', target: '0건', actual: '0건', status: '달성' },
      { domain: '품질', metric: '공정 불량률 (PPM)', target: '≤ 300 PPM', actual: '245 PPM', status: '달성' },
      { domain: '환경', metric: '폐기물 재활용률', target: '≥ 85%', actual: '88.2%', status: '달성' },
      { domain: '안전', metric: '중대·휴업재해 건수', target: '0건', actual: '0건', status: '달성' },
    ],
    outputs: {
      decision: '2분기 AIAG CQI-15 용접 자체평가 일정 확정 및 야간조 초중종물 전산 체크 도입 승인',
      resource: '3차원 측정기(CMM) 프로브 교체 예산 800만원 및 안전보호구 추가 지급 승인',
      improvement: '2라인 공정불량(버 발생) 저감을 위한 금형 연마 주기 40,000타 → 30,000타 단축',
    },
  },
  env_impact: {
    meta: { evalDate: '2026-04-10', site: '본사 제1공장', evaluator: '환경관리팀 이환경', threshold: 10 },
    rows: [
      { process: '프레스 성형', aspect: '가공유·방청유 폐유 발생 및 누유', impact: '토양·수질 오염', freq: 4, sev: 4, legal: 4, control: '방유제(110%) 설치, 지정폐기물 위탁처리' },
      { process: '아크 용접', aspect: '용접 흄·분진 대기 배출', impact: '대기 오염·호흡기 유해', freq: 5, sev: 4, legal: 4, control: '여과집진기 연동 가동, 차압 일일점검' },
      { process: '자재 포장', aspect: '폐비닐·골판지 포장재 발생', impact: '자원 고갈·폐기물 증가', freq: 4, sev: 2, legal: 2, control: '성상별 분리수거 및 재활용 업체 매각' },
    ],
  },
};

const STORAGE_PREFIX = 'iso_free_tool_v1_';

function loadToolState(toolId) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + toolId);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return structuredClone(EMPTY_STATES[toolId]);
}

function computeGageRR(state) {
  const K1 = 0.8862;
  const K2 = 0.5231;
  const K3 = 0.4030;
  const tol = parseFloat(state.meta.tolerance) || 0;

  const opMeans = [];
  const allRanges = [];
  const partBuckets = [[], [], [], [], []];

  for (const row of state.trials) {
    const opVals = [];
    row.parts.forEach((pair, pIdx) => {
      const v1 = parseFloat(pair[0]);
      const v2 = parseFloat(pair[1]);
      if (!Number.isNaN(v1) && !Number.isNaN(v2)) {
        opVals.push(v1, v2);
        allRanges.push(Math.abs(v1 - v2));
        partBuckets[pIdx].push(v1, v2);
      }
    });
    if (opVals.length > 0) {
      opMeans.push(opVals.reduce((a, b) => a + b, 0) / opVals.length);
    }
  }

  if (allRanges.length < 5 || opMeans.length < 2) return { ready: false };

  const rDoubleBar = allRanges.reduce((a, b) => a + b, 0) / allRanges.length;
  const xDiff = Math.max(...opMeans) - Math.min(...opMeans);
  const partMeans = partBuckets
    .filter((b) => b.length > 0)
    .map((b) => b.reduce((a, c) => a + c, 0) / b.length);
  const rp = partMeans.length >= 2 ? Math.max(...partMeans) - Math.min(...partMeans) : 0;

  const ev = rDoubleBar * K1;
  const nParts = Math.max(1, partMeans.length);
  const avSq = Math.pow(xDiff * K2, 2) - Math.pow(ev, 2) / (nParts * 2);
  const av = avSq > 0 ? Math.sqrt(avSq) : 0;
  const grr = Math.sqrt(ev * ev + av * av);
  const pv = rp * K3;
  const tv = Math.sqrt(grr * grr + pv * pv);
  const pctGRR_TV = tv > 0 ? (grr / tv) * 100 : 0;
  const pctGRR_Tol = tol > 0 ? ((6 * grr) / tol) * 100 : 0;
  const ndc = grr > 0 ? Math.floor(1.41 * (pv / grr)) : 0;

  let verdict = '합격 (10% 미만)';
  if (pctGRR_TV >= 30) verdict = '부적합 (30% 이상 — 개선 필수)';
  else if (pctGRR_TV >= 10) verdict = '조건부 적합 (10~30%)';

  return {
    ready: true,
    ev: ev.toFixed(5),
    av: av.toFixed(5),
    grr: grr.toFixed(5),
    pv: pv.toFixed(5),
    tv: tv.toFixed(5),
    pctGRR_TV: pctGRR_TV.toFixed(1),
    pctGRR_Tol: pctGRR_Tol.toFixed(1),
    ndc,
    verdict,
  };
}

export default function FreeToolsPage({ embedded = false, onFocusGenerator }) {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeToolId, setActiveToolId] = useState(null);
  const [toolData, setToolData] = useState(null);
  const [lastSavedAt, setLastSavedAt] = useState('');
  const fileInputRef = useRef(null);

  const filteredTools = useMemo(
    () =>
      selectedCategory === 'ALL'
        ? TOOLS_CATALOG
        : TOOLS_CATALOG.filter((t) => t.category === selectedCategory),
    [selectedCategory]
  );

  const activeTool = useMemo(
    () => TOOLS_CATALOG.find((t) => t.id === activeToolId) || null,
    [activeToolId]
  );

  const openTool = (toolId) => {
    setActiveToolId(toolId);
    setToolData(loadToolState(toolId));
    setLastSavedAt(new Date().toLocaleTimeString('ko-KR'));
  };

  const closeModal = () => {
    setActiveToolId(null);
    setToolData(null);
  };

  // ESC 키로 모달 닫기
  useEffect(() => {
    if (!activeToolId) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeToolId]);

  // 브라우저 localStorage 자동 임시저장
  useEffect(() => {
    if (!activeToolId || !toolData) return;
    try {
      localStorage.setItem(STORAGE_PREFIX + activeToolId, JSON.stringify(toolData));
      setLastSavedAt(new Date().toLocaleTimeString('ko-KR'));
    } catch {
      // ignore
    }
  }, [activeToolId, toolData]);

  const handleLoadSample = () => {
    if (!activeToolId) return;
    setToolData(structuredClone(SAMPLE_STATES[activeToolId]));
  };

  const handleReset = () => {
    if (!activeToolId) return;
    setToolData(structuredClone(EMPTY_STATES[activeToolId]));
  };

  const handleSaveJson = () => {
    if (!activeTool || !toolData) return;
    const blob = new Blob(
      [JSON.stringify({ toolId: activeTool.id, formNo: activeTool.formNo, data: toolData }, null, 2)],
      { type: 'application/json;charset=utf-8' }
    );
    saveAs(blob, `${activeTool.formNo}_${activeTool.id}.json`);
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.data) {
          setToolData(parsed.data);
          setLastSavedAt(`${new Date().toLocaleTimeString('ko-KR')} (불러오기 완료)`);
        }
      } catch {
        alert('올바른 JSON 작업파일이 아닙니다.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleExportXlsx = async () => {
    if (!activeTool || !toolData) return;

    if (activeTool.id === 'gage_rr') {
      const calc = computeGageRR(toolData);
      const headers = ['측정자', '시료1-1', '시료1-2', '시료2-1', '시료2-2', '시료3-1', '시료3-2', '시료4-1', '시료4-2', '시료5-1', '시료5-2'];
      const rows = toolData.trials.map((t) => [t.op, ...t.parts.flat()]);
      if (calc.ready) {
        rows.push(['[분석결과]', `EV=${calc.ev}`, `AV=${calc.av}`, `GRR=${calc.grr}`, `PV=${calc.pv}`, `TV=${calc.tv}`, `%GRR(TV)=${calc.pctGRR_TV}%`, `%GRR(Tol)=${calc.pctGRR_Tol}%`, `ndc=${calc.ndc}`, calc.verdict, '']);
      }
      await exportSimpleXlsx({
        fileName: `${activeTool.formNo}_Gage_RR_분석표.xlsx`,
        formNo: activeTool.formNo,
        title: activeTool.name,
        metaLine: `계측기: ${toolData.meta.gageName || '-'} | 대상품목: ${toolData.meta.partName || '-'} | 공차: ${toolData.meta.tolerance} | 일자: ${toolData.meta.date}`,
        headers,
        rows,
      });
    } else if (activeTool.id === 'control_plan') {
      await exportSimpleXlsx({
        fileName: `${activeTool.formNo}_관리계획서.xlsx`,
        formNo: activeTool.formNo,
        title: activeTool.name,
        metaLine: `품번: ${toolData.meta.partNo || '-'} | 품명: ${toolData.meta.partName || '-'} | 단계: ${toolData.meta.stage} | 개정일: ${toolData.meta.revDate}`,
        headers: ['공정번호', '공정명', '설비/지그', '관리특성', '특별특성', '규격/공차', '측정방법', '샘플/주기', '관리방법', '대응계획'],
        rows: toolData.rows.map((r) => [r.stepNo, r.process, r.machine, r.char, r.special, r.spec, r.evalMethod, r.sample, r.control, r.reaction]),
      });
    } else if (activeTool.id === 'internal_audit') {
      await exportSimpleXlsx({
        fileName: `${activeTool.formNo}_내부심사_체크리스트.xlsx`,
        formNo: activeTool.formNo,
        title: activeTool.name,
        metaLine: `심사일자: ${toolData.meta.auditDate} | 대상부서: ${toolData.meta.targetDept || '-'} | 심사원: ${toolData.meta.auditor || '-'} | 규격: ${toolData.meta.standard}`,
        headers: ['조항', '심사 체크 항목', '객관적 증빙', '판정', '시정조치 기한', '담당부서', '상태'],
        rows: toolData.rows.map((r) => [r.clause, r.question, r.evidence, r.result, r.dueDate, r.owner, r.status]),
        colWidths: [10, 32, 30, 12, 14, 14, 10],
      });
    } else if (activeTool.id === 'management_review') {
      const rows = toolData.kpis.map((k) => [k.domain, k.metric, k.target, k.actual, k.status]);
      rows.push(['[출력-결정사항]', toolData.outputs.decision || '-', '', '', '']);
      rows.push(['[출력-자원필요]', toolData.outputs.resource || '-', '', '', '']);
      rows.push(['[출력-개선기회]', toolData.outputs.improvement || '-', '', '', '']);
      await exportSimpleXlsx({
        fileName: `${activeTool.formNo}_경영검토_보고서.xlsx`,
        formNo: activeTool.formNo,
        title: activeTool.name,
        metaLine: `검토일자: ${toolData.meta.reviewDate} | 주관: ${toolData.meta.chair} | 참석자: ${toolData.meta.attendees || '-'} | 대상기간: ${toolData.meta.period}`,
        headers: ['구분', 'KPI 지표 / 검토 항목', '목표', '실적', '달성여부'],
        rows,
        colWidths: [16, 36, 18, 18, 14],
      });
    } else if (activeTool.id === 'env_impact') {
      const th = Number(toolData.meta.threshold) || 10;
      await exportSimpleXlsx({
        fileName: `${activeTool.formNo}_환경영향평가_등록부.xlsx`,
        formNo: activeTool.formNo,
        title: activeTool.name,
        metaLine: `평가일자: ${toolData.meta.evalDate} | 사업장: ${toolData.meta.site || '-'} | 평가자: ${toolData.meta.evaluator || '-'} | 중요기준: ${th}점 이상`,
        headers: ['공정/활동', '환경측면', '환경영향', '발생빈도(1~5)', '심각도(1~5)', '법규(1~5)', '합계점수', '중요여부', '관리대책'],
        rows: toolData.rows.map((r) => {
          const score = Number(r.freq) + Number(r.sev) + Number(r.legal);
          return [r.process, r.aspect, r.impact, Number(r.freq), Number(r.sev), Number(r.legal), score, score >= th ? '중요' : '일반', r.control];
        }),
        colWidths: [16, 24, 22, 12, 12, 12, 10, 10, 28],
      });
    }
  };

  const handleGoToGenerator = () => {
    closeModal();
    if (embedded && onFocusGenerator) {
      onFocusGenerator();
    } else if (!embedded) {
      navigate('/');
    }
  };

  const cellInput =
    'w-full px-2 py-1.5 bg-white border border-slate-300 rounded-[2px] text-xs font-normal text-slate-900 focus:outline-none focus:border-slate-900';

  const metaInput =
    'w-full px-3 py-1.5 bg-white border border-slate-300 rounded-[2px] text-xs font-normal text-slate-900 focus:outline-none focus:border-slate-900';

  const wrapperClass = embedded
    ? 'h-full w-full min-w-0 overflow-hidden flex flex-col'
    : 'w-full max-w-full px-6 py-8 overflow-x-hidden space-y-6';

  const gageCalc = activeTool?.id === 'gage_rr' && toolData ? computeGageRR(toolData) : null;

  return (
    <>
      {/* ================= 우측 패널: 목록 전용 뷰 (항상 유지) ================= */}
      <div className={wrapperClass}>
        <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 whitespace-nowrap">
              무료 실무 기록 앱
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              로컬 자동저장 · JSON 백업 · 표준 엑셀(.xlsx) 출력
            </p>
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="분야 필터"
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-[2px] text-xs font-medium text-slate-800 focus:outline-none focus:border-slate-900 whitespace-nowrap shrink-0"
          >
            {TOOL_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 w-full min-w-0 overflow-hidden border-t border-b border-slate-200">
          <table className="w-full table-fixed text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="py-2.5 px-2 w-10 text-center whitespace-nowrap">No.</th>
                <th className="py-2.5 px-2 whitespace-nowrap">앱 명칭 / 양식번호</th>
                <th className="py-2.5 px-2 w-24 whitespace-nowrap">연계 규격</th>
                <th className="py-2.5 px-2 w-16 shrink-0 text-right whitespace-nowrap">실행</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredTools.map((tool) => (
                <tr
                  key={tool.id}
                  onClick={() => openTool(tool.id)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-2 text-center font-mono text-slate-500 whitespace-nowrap">
                    {tool.no}
                  </td>
                  <td className="py-3 px-2 overflow-hidden">
                    <div className="font-medium text-slate-900 truncate">{tool.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      <span className="font-mono text-slate-400 mr-1.5">{tool.formNo}</span>
                      {tool.summary}
                    </div>
                  </td>
                  <td className="py-3 px-2 whitespace-nowrap">
                    <span className="inline-block px-1.5 py-0.5 border border-slate-200 bg-slate-50 text-slate-700 rounded-[2px] text-[11px] whitespace-nowrap shrink-0">
                      {tool.standard}
                    </span>
                  </td>
                  <td className="py-3 px-2 w-16 shrink-0 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTool(tool.id);
                      }}
                      className="px-2.5 py-1 border border-slate-900 bg-white text-slate-900 hover:bg-slate-900 hover:text-white rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                    >
                      열기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================= 넓은 전용 작업 팝업 모달 (Modal) ================= */}
      {activeTool && toolData && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            className="w-[94vw] max-w-[1360px] h-[88vh] max-h-[900px] rounded-[2px] border border-slate-300 bg-white flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 모달 상단 헤더 */}
            <div className="border-b border-slate-200 px-6 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                <h3 className="text-base font-semibold text-slate-900 whitespace-nowrap">
                  {activeTool.name}
                </h3>
                <span className="px-2 py-0.5 border border-slate-300 bg-white text-slate-700 rounded-[2px] text-[11px] font-medium whitespace-nowrap shrink-0">
                  {activeTool.standard} · {activeTool.formNo}
                </span>
                <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                  브라우저 로컬 자동저장 (서버 미전송)
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>예시 데이터 채우기</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>초기화</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>작업파일 저장(.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>불러오기</span>
                </button>
                <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                <button
                  type="button"
                  onClick={handleExportXlsx}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded-[2px] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>엑셀(.xlsx) 다운로드</span>
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[2px] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>닫기 (ESC)</span>
                </button>
              </div>
            </div>

            {/* 모달 본문 영역 */}
            <div className="flex-1 overflow-auto p-6">
              {/* ---------------- 앱 1: Gage R&R ---------------- */}
              {activeTool.id === 'gage_rr' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">계측기명 / 관리번호</label>
                      <input className={metaInput} value={toolData.meta.gageName} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, gageName: e.target.value } })} placeholder="예: 디지털 마이크로미터 (#M-04)" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">대상 품목 / 특성</label>
                      <input className={metaInput} value={toolData.meta.partName} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, partName: e.target.value } })} placeholder="예: SHAFT-A102 외경" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">규격 공차폭 (USL - LSL)</label>
                      <input type="number" step="0.001" className={metaInput} value={toolData.meta.tolerance} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, tolerance: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">분석 일자</label>
                      <input type="date" className={metaInput} value={toolData.meta.date} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, date: e.target.value } })} />
                    </div>
                  </div>

                  <div className="overflow-x-auto border-t border-b border-slate-200">
                    <table className="w-full text-left text-xs min-w-[960px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <tr>
                          <th className="py-2.5 px-3 w-28 whitespace-nowrap">측정자</th>
                          {[1, 2, 3, 4, 5].map((p) => (
                            <th key={p} colSpan={2} className="py-2.5 px-2 text-center border-l border-slate-200 whitespace-nowrap">
                              시료 #{p} (1차 / 2차)
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {toolData.trials.map((row, opIdx) => (
                          <tr key={opIdx}>
                            <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">{row.op}</td>
                            {row.parts.map((pair, pIdx) =>
                              pair.map((val, tIdx) => (
                                <td key={`${pIdx}-${tIdx}`} className="py-1.5 px-1.5 border-l border-slate-200">
                                  <input
                                    type="number"
                                    step="0.001"
                                    value={val}
                                    onChange={(e) => {
                                      const next = structuredClone(toolData);
                                      next.trials[opIdx].parts[pIdx][tIdx] = e.target.value;
                                      setToolData(next);
                                    }}
                                    className={`${cellInput} text-right font-mono`}
                                  />
                                </td>
                              ))
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="border-t border-b border-slate-200">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-700 whitespace-nowrap">
                      자동 계산 결과 (MSA 4판 평균-범위법)
                    </div>
                    {gageCalc?.ready ? (
                      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 text-sm">
                        <div className="p-4">
                          <div className="text-xs text-slate-500 whitespace-nowrap">반복성(EV) / 재현성(AV)</div>
                          <div className="mt-1 font-mono text-slate-900">{gageCalc.ev} / {gageCalc.av}</div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500 whitespace-nowrap">%GRR (총변동 TV 기준)</div>
                          <div className="mt-1 font-mono font-semibold text-slate-900">{gageCalc.pctGRR_TV}%</div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500 whitespace-nowrap">%GRR (공차 기준) / ndc</div>
                          <div className="mt-1 font-mono text-slate-900">{gageCalc.pctGRR_Tol}% / {gageCalc.ndc}</div>
                        </div>
                        <div className="p-4">
                          <div className="text-xs text-slate-500 whitespace-nowrap">최종 판정</div>
                          <div className="mt-1 font-medium text-slate-900 whitespace-nowrap">{gageCalc.verdict}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 text-xs text-slate-500">
                        측정 데이터를 입력하거나 상단 [예시 데이터 채우기] 버튼을 누르면 %GRR과 판정 결과가 자동 계산됩니다.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ---------------- 앱 2: 관리계획서 (Control Plan) ---------------- */}
              {activeTool.id === 'control_plan' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">품번</label>
                      <input className={metaInput} value={toolData.meta.partNo} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, partNo: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">품명</label>
                      <input className={metaInput} value={toolData.meta.partName} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, partName: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">적용 단계</label>
                      <select className={metaInput} value={toolData.meta.stage} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, stage: e.target.value } })}>
                        <option>시작(Prototype)</option>
                        <option>선행양산(Pre-launch)</option>
                        <option>양산(Production)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">개정일자</label>
                      <input type="date" className={metaInput} value={toolData.meta.revDate} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, revDate: e.target.value } })} />
                    </div>
                  </div>

                  <div className="overflow-x-auto border-t border-b border-slate-200">
                    <table className="w-full text-left text-xs min-w-[1120px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <tr>
                          <th className="py-2.5 px-2 w-16 whitespace-nowrap">공정번호</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">공정명</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">설비/지그</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">관리특성</th>
                          <th className="py-2.5 px-2 w-16 whitespace-nowrap">특별특성</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">규격/공차</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">측정방법</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">샘플/주기</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">관리방법</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">대응계획</th>
                          <th className="py-2.5 px-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {toolData.rows.map((row, idx) => (
                          <tr key={idx}>
                            {['stepNo', 'process', 'machine', 'char', 'special', 'spec', 'evalMethod', 'sample', 'control', 'reaction'].map((field) => (
                              <td key={field} className="py-1.5 px-1.5">
                                <input
                                  value={row[field]}
                                  onChange={(e) => {
                                    const next = structuredClone(toolData);
                                    next.rows[idx][field] = e.target.value;
                                    setToolData(next);
                                  }}
                                  className={cellInput}
                                />
                              </td>
                            ))}
                            <td className="py-1.5 px-1 text-center">
                              <button type="button" onClick={() => { const n = structuredClone(toolData); n.rows.splice(idx, 1); setToolData(n); }} className="p-1 text-slate-400 hover:text-rose-600 shrink-0">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const n = structuredClone(toolData);
                      n.rows.push({ stepNo: String((n.rows.length + 1) * 10), process: '', machine: '', char: '', special: '', spec: '', evalMethod: '', sample: '', control: '', reaction: '' });
                      setToolData(n);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>공정 행 추가</span>
                  </button>
                </div>
              )}

              {/* ---------------- 앱 3: 내부심사 체크리스트 ---------------- */}
              {activeTool.id === 'internal_audit' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">심사일자</label>
                      <input type="date" className={metaInput} value={toolData.meta.auditDate} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, auditDate: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">대상 부서</label>
                      <input className={metaInput} value={toolData.meta.targetDept} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, targetDept: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">심사원</label>
                      <input className={metaInput} value={toolData.meta.auditor} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, auditor: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">적용 규격</label>
                      <input className={metaInput} value={toolData.meta.standard} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, standard: e.target.value } })} />
                    </div>
                  </div>

                  <div className="flex gap-6 py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-[2px] text-xs text-slate-700">
                    <span className="whitespace-nowrap">총 항목: <strong className="font-medium text-slate-900">{toolData.rows.length}</strong></span>
                    <span className="whitespace-nowrap">적합: <strong className="font-medium text-slate-900">{toolData.rows.filter((r) => r.result === '적합').length}</strong></span>
                    <span className="whitespace-nowrap text-rose-700">부적합: <strong className="font-medium">{toolData.rows.filter((r) => r.result.includes('부적합')).length}</strong></span>
                  </div>

                  <div className="overflow-x-auto border-t border-b border-slate-200">
                    <table className="w-full text-left text-xs min-w-[960px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <tr>
                          <th className="py-2.5 px-2 w-20 whitespace-nowrap">조항</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">심사 체크 항목</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">객관적 증빙 / 발견사항</th>
                          <th className="py-2.5 px-2 w-28 whitespace-nowrap">판정</th>
                          <th className="py-2.5 px-2 w-32 whitespace-nowrap">시정조치 기한</th>
                          <th className="py-2.5 px-2 w-28 whitespace-nowrap">담당부서</th>
                          <th className="py-2.5 px-2 w-24 whitespace-nowrap">상태</th>
                          <th className="py-2.5 px-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {toolData.rows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5 px-1.5"><input value={row.clause} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].clause = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5"><input value={row.question} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].question = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5"><input value={row.evidence} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].evidence = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5">
                              <select value={row.result} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].result = e.target.value; setToolData(n); }} className={cellInput}>
                                <option>적합</option>
                                <option>경부적합</option>
                                <option>중부적합</option>
                                <option>관찰사항</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1.5"><input value={row.dueDate} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].dueDate = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5"><input value={row.owner} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].owner = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5">
                              <select value={row.status} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].status = e.target.value; setToolData(n); }} className={cellInput}>
                                <option>완료</option>
                                <option>조치중</option>
                                <option>지연</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <button type="button" onClick={() => { const n = structuredClone(toolData); n.rows.splice(idx, 1); setToolData(n); }} className="p-1 text-slate-400 hover:text-rose-600 shrink-0">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const n = structuredClone(toolData);
                      n.rows.push({ clause: '', question: '', evidence: '', result: '적합', dueDate: '', owner: '', status: '완료' });
                      setToolData(n);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>심사 항목 추가</span>
                  </button>
                </div>
              )}

              {/* ---------------- 앱 4: 경영검토 보고서 ---------------- */}
              {activeTool.id === 'management_review' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">검토 일자</label>
                      <input type="date" className={metaInput} value={toolData.meta.reviewDate} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, reviewDate: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">주관자</label>
                      <input className={metaInput} value={toolData.meta.chair} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, chair: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">참석자</label>
                      <input className={metaInput} value={toolData.meta.attendees} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, attendees: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">대상 기간</label>
                      <input className={metaInput} value={toolData.meta.period} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, period: e.target.value } })} />
                    </div>
                  </div>

                  <div className="overflow-x-auto border-t border-b border-slate-200">
                    <table className="w-full text-left text-xs min-w-[780px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <tr>
                          <th className="py-2.5 px-2 w-28 whitespace-nowrap">영역</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">KPI 성과 지표</th>
                          <th className="py-2.5 px-2 w-40 whitespace-nowrap">목표</th>
                          <th className="py-2.5 px-2 w-40 whitespace-nowrap">실적</th>
                          <th className="py-2.5 px-2 w-28 whitespace-nowrap">달성여부</th>
                          <th className="py-2.5 px-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {toolData.kpis.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5 px-1.5">
                              <select value={row.domain} onChange={(e) => { const n = structuredClone(toolData); n.kpis[idx].domain = e.target.value; setToolData(n); }} className={cellInput}>
                                <option>품질</option>
                                <option>환경</option>
                                <option>안전</option>
                                <option>보안/에너지</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1.5"><input value={row.metric} onChange={(e) => { const n = structuredClone(toolData); n.kpis[idx].metric = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5"><input value={row.target} onChange={(e) => { const n = structuredClone(toolData); n.kpis[idx].target = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5"><input value={row.actual} onChange={(e) => { const n = structuredClone(toolData); n.kpis[idx].actual = e.target.value; setToolData(n); }} className={cellInput} /></td>
                            <td className="py-1.5 px-1.5">
                              <select value={row.status} onChange={(e) => { const n = structuredClone(toolData); n.kpis[idx].status = e.target.value; setToolData(n); }} className={cellInput}>
                                <option>달성</option>
                                <option>미달</option>
                                <option>진행중</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <button type="button" onClick={() => { const n = structuredClone(toolData); n.kpis.splice(idx, 1); setToolData(n); }} className="p-1 text-slate-400 hover:text-rose-600 shrink-0">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const n = structuredClone(toolData);
                      n.kpis.push({ domain: '품질', metric: '', target: '', actual: '', status: '달성' });
                      setToolData(n);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>KPI 행 추가</span>
                  </button>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">경영검토 출력 — 주요 결정사항</label>
                      <textarea rows={3} className={metaInput} value={toolData.outputs.decision} onChange={(e) => setToolData({ ...toolData, outputs: { ...toolData.outputs, decision: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">경영검토 출력 — 자원 지원 사항</label>
                      <textarea rows={3} className={metaInput} value={toolData.outputs.resource} onChange={(e) => setToolData({ ...toolData, outputs: { ...toolData.outputs, resource: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 whitespace-nowrap">경영검토 출력 — 개선 기회 및 후속 조치</label>
                      <textarea rows={3} className={metaInput} value={toolData.outputs.improvement} onChange={(e) => setToolData({ ...toolData, outputs: { ...toolData.outputs, improvement: e.target.value } })} />
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- 앱 5: 환경영향평가 ---------------- */}
              {activeTool.id === 'env_impact' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">평가 일자</label>
                      <input type="date" className={metaInput} value={toolData.meta.evalDate} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, evalDate: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">사업장 / 구역</label>
                      <input className={metaInput} value={toolData.meta.site} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, site: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">평가자</label>
                      <input className={metaInput} value={toolData.meta.evaluator} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, evaluator: e.target.value } })} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1 whitespace-nowrap">중요 환경측면 기준점수</label>
                      <input type="number" min={3} max={15} className={metaInput} value={toolData.meta.threshold} onChange={(e) => setToolData({ ...toolData, meta: { ...toolData.meta, threshold: Number(e.target.value) } })} />
                    </div>
                  </div>

                  <div className="overflow-x-auto border-t border-b border-slate-200">
                    <table className="w-full text-left text-xs min-w-[1040px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <tr>
                          <th className="py-2.5 px-2 whitespace-nowrap">공정 / 활동</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">환경측면</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">환경영향</th>
                          <th className="py-2.5 px-2 w-20 text-center whitespace-nowrap">빈도(1~5)</th>
                          <th className="py-2.5 px-2 w-20 text-center whitespace-nowrap">심각(1~5)</th>
                          <th className="py-2.5 px-2 w-20 text-center whitespace-nowrap">법규(1~5)</th>
                          <th className="py-2.5 px-2 w-16 text-center whitespace-nowrap">총점</th>
                          <th className="py-2.5 px-2 w-20 text-center whitespace-nowrap">판정</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">관리 대책</th>
                          <th className="py-2.5 px-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {toolData.rows.map((row, idx) => {
                          const score = Number(row.freq) + Number(row.sev) + Number(row.legal);
                          const isSignificant = score >= (Number(toolData.meta.threshold) || 10);
                          return (
                            <tr key={idx}>
                              <td className="py-1.5 px-1.5"><input value={row.process} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].process = e.target.value; setToolData(n); }} className={cellInput} /></td>
                              <td className="py-1.5 px-1.5"><input value={row.aspect} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].aspect = e.target.value; setToolData(n); }} className={cellInput} /></td>
                              <td className="py-1.5 px-1.5"><input value={row.impact} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].impact = e.target.value; setToolData(n); }} className={cellInput} /></td>
                              {['freq', 'sev', 'legal'].map((f) => (
                                <td key={f} className="py-1.5 px-1.5">
                                  <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    value={row[f]}
                                    onChange={(e) => {
                                      const n = structuredClone(toolData);
                                      n.rows[idx][f] = Math.min(5, Math.max(1, Number(e.target.value) || 1));
                                      setToolData(n);
                                    }}
                                    className={`${cellInput} text-center font-mono`}
                                  />
                                </td>
                              ))}
                              <td className="py-1.5 px-2 text-center font-mono font-medium text-slate-900 whitespace-nowrap">{score}</td>
                              <td className="py-1.5 px-2 text-center whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-[2px] border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                    isSignificant
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {isSignificant ? '중요' : '일반'}
                                </span>
                              </td>
                              <td className="py-1.5 px-1.5"><input value={row.control} onChange={(e) => { const n = structuredClone(toolData); n.rows[idx].control = e.target.value; setToolData(n); }} className={cellInput} /></td>
                              <td className="py-1.5 px-1 text-center">
                                <button type="button" onClick={() => { const n = structuredClone(toolData); n.rows.splice(idx, 1); setToolData(n); }} className="p-1 text-slate-400 hover:text-rose-600 shrink-0">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const n = structuredClone(toolData);
                      n.rows.push({ process: '', aspect: '', impact: '', freq: 2, sev: 2, legal: 2, control: '' });
                      setToolData(n);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-[2px] text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>환경측면 행 추가</span>
                  </button>
                </div>
              )}
            </div>

            {/* 모달 하단 안내 바 */}
            <div className="border-t border-slate-200 px-6 py-2.5 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 whitespace-nowrap">
                localStorage 자동 임시저장 시각: <span className="font-mono text-slate-700">{lastSavedAt || '-'}</span>
              </span>
              <button
                type="button"
                onClick={handleGoToGenerator}
                className="inline-flex items-center gap-1 text-slate-800 hover:text-slate-900 font-medium underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>이 양식의 상위 매뉴얼·절차서 표준문서 패키지가 필요하신가요? → 문서 발급 신청하기</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
