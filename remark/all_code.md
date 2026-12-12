# ISO/IATF 문서 자동생성 웹 플랫폼 — 최신 소스코드 및 아키텍처 스냅샷 (`all_code.md`)

- 생성 시각: 2026-12-06 22:06 (KST)
- 목적: 웹 UI 전면 개편 설계를 위한 최신 프로젝트 구조·프론트엔드 전체 코드·설정·동기화 스크립트·산업군 마스터 및 매니페스트 스키마 요약
- 제외 항목: `original_doc/` 실제 문서(`.docx`/`.xlsx`)·이미지, `node_modules/`, `.git/`, `dist/`, `build/`, `package-lock.json`, `serviceAccountKey.json`(보안키)

---

## 1. 프로젝트 디렉터리 트리 구조

```text
iso-document/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── industries_master.json          # 3개 그룹(A/B/C)·11개 업종 Single Source of Truth
├── template_manifest.json          # 전체 449종 템플릿 메타데이터 매니페스트 (자동생성)
├── upload_templates.py             # Firebase Storage/Firestore 동기화 및 매니페스트 생성기
├── firebase_config.py              # Firebase Admin SDK 초기화 모듈
├── excel_style_helper.py           # 업종별 Excel 양식 표준 스타일링 헬퍼
├── app.py                          # 데스크톱/로컬 Word·Excel 치환 엔진
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── index.css
│   ├── firebase.js                 # Firebase Client SDK (Firestore / Storage / Auth)
│   ├── components/
│   │   ├── Navbar.jsx
│   │   ├── Footer.jsx
│   │   └── DocumentCatalogModal.jsx
│   ├── pages/
│   │   ├── DocumentGenerator.jsx   # 메인 2단계 업종 선택·변수 입력·문서 일괄 생성 UI
│   │   ├── AdminLogin.jsx
│   │   └── AdminDashboard.jsx
│   └── services/
│       └── docProcessor.js         # 매니페스트 로드·업종 오버라이드 병합·DOCX/XLSX 치환·ZIP 생성
├── diagrams/                       # 업종별 프로세스 맵 HTML/PNG (9종)
├── original_doc/                   # 템플릿 원본 저장소 (실제 문서 제외, 폴더 요약만 표기)
│   ├── auto_casting/  # 총 18종: IATF 16949(14), ISO 14001(2), ISO 45001(2)
│   ├── auto_injection/  # 총 16종: IATF 16949(12), ISO 14001(2), ISO 45001(2)
│   ├── auto_press_welding/  # 총 16종: IATF 16949(12), ISO 14001(2), ISO 45001(2)
│   ├── chem_material/  # 총 19종: IATF 16949(3), ISO 14001(2), ISO 45001(2), ISO 9001(12)
│   ├── common/  # 총 263종: IATF 16949(87), ISO 14001(18), ISO 27001(26), ISO 37001(8), ISO 45001(19), ISO 50001(23), ISO 9001(82)
│   ├── construction/  # 총 43종: ISO 14001(8), ISO 45001(8), ISO 9001(27)
│   ├── elec_battery/  # 총 19종: IATF 16949(3), ISO 14001(2), ISO 45001(2), ISO 9001(12)
│   ├── food_bio/  # 총 18종: ISO 14001(2), ISO 45001(2), ISO 9001(14)
│   ├── it_software/  # 총 22종: IATF 16949(3), ISO 27001(5), ISO 9001(14)
│   ├── logistics_service/  # 총 15종: ISO 14001(2), ISO 45001(2), ISO 9001(11)
└── remark/                         # 참조/보관 자료 및 all_code.md
```

---

## 2. 프론트엔드 전체 소스코드 (`index.html` 및 `src/`)

### `index.html`

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%230284c7'><path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/><line x1='16' y1='13' x2='8' y2='13'/><line x1='16' y1='17' x2='8' y2='17'/><polyline points='10 9 9 9 8 9'/></svg>" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ISO 표준문서 자동 발급 시스템 - iso-document</title>
    <link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css" />
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased font-sans">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

### `src/main.jsx`

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

### `src/App.jsx`

```jsx
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import DocumentGenerator from './pages/DocumentGenerator';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<DocumentGenerator />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/login" element={<AdminLogin />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
```

### `src/index.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    @apply bg-slate-50 text-slate-900 min-h-screen antialiased;
    font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;
  }
}

.glass-panel {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(226, 232, 240, 0.8);
}
```

### `src/firebase.js`

```javascript
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

// Firebase 클라이언트 설정
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDummyKeyForIsoDocumentProject2026",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "iso-document-b3142.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "iso-document-b3142",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "iso-document-b3142.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1053205248947",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1053205248947:web:c672b14643b171bf9e2026"
};

// Firebase 앱 초기화
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

export default app;
```

### `src/components/Navbar.jsx`

```jsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileText, LayoutDashboard, Sparkles } from 'lucide-react';

export default function Navbar() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white shadow-sm group-hover:bg-sky-700 transition-colors">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 font-bold text-lg text-slate-900 leading-tight">
              <span>ISO 표준문서 자동 발급 시스템</span>
              <span className="text-[10px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">
                Enterprise Cloud
              </span>
            </div>
            <p className="text-xs text-slate-500">IATF 16949 & ISO 품질·환경·안전 규정집·엑셀 서식 259종 자동화</p>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          <Link
            to="/"
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
              !isAdmin ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            문서 발급 신청
          </Link>
          <Link
            to="/admin"
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isAdmin ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>관리자 대시보드</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
```

### `src/components/Footer.jsx`

```jsx
import React from 'react';
import { Shield } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white py-6 text-slate-500 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-sky-600" />
          <span className="font-semibold text-slate-700">ISO / IATF 16949 인증 표준문서 자동화 솔루션 • iso-document</span>
        </div>
        <p className="text-slate-400">© 2026 ISO Document Automation Platform. All rights reserved.</p>
      </div>
    </footer>
  );
}
```

### `src/components/DocumentCatalogModal.jsx`

```jsx
import React, { useState } from 'react';
import manifestData from '../../template_manifest.json';
import { 
  X, 
  Search, 
  FileText, 
  FileSpreadsheet, 
  Layers, 
  Folder, 
  CheckCircle2,
  Filter,
  ChevronDown,
  ChevronRight
} from 'lucide-react';

export default function DocumentCatalogModal({
  isOpen,
  onClose,
  initialStandard = 'ISO 9001',
  selectedStandards = [],
  onToggleStandard
}) {
  if (!isOpen) return null;

  const availableStandards = Object.keys(manifestData.standards || {});
  const [currentStandard, setCurrentStandard] = useState(
    availableStandards.includes(initialStandard) ? initialStandard : availableStandards[0] || 'ISO 9001'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'WORD' | 'EXCEL'
  const [collapsedCategories, setCollapsedCategories] = useState({});

  const currentFiles = manifestData.standards[currentStandard] || [];

  // 검색 및 형식 필터 적용
  const filteredFiles = currentFiles.filter((f) => {
    const isExcel = f.fileName.toLowerCase().endsWith('.xlsx') || f.fileName.toLowerCase().endsWith('.xls') || f.fileType === 'EXCEL';
    const isWord = !isExcel;

    if (typeFilter === 'WORD' && !isWord) return false;
    if (typeFilter === 'EXCEL' && !isExcel) return false;

    if (!searchQuery.trim()) return true;

    const q = searchQuery.toLowerCase();
    return (
      f.fileName.toLowerCase().includes(q) ||
      (f.category && f.category.toLowerCase().includes(q))
    );
  });

  // 카테고리별 그룹화
  const groupedFiles = filteredFiles.reduce((acc, file) => {
    const cat = file.category || '기본 절차서 및 서식';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(file);
    return acc;
  }, {});

  const isCurrentSelected = selectedStandards.includes(currentStandard);

  const wordCount = currentFiles.filter(f => !f.fileName.toLowerCase().endsWith('.xlsx') && !f.fileName.toLowerCase().endsWith('.xls')).length;
  const excelCount = currentFiles.filter(f => f.fileName.toLowerCase().endsWith('.xlsx') || f.fileName.toLowerCase().endsWith('.xls')).length;

  const toggleCategory = (cat) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [cat]: !prev[cat]
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-2xl max-w-4xl w-full h-[90vh] max-h-[800px] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* 모달 상단 헤더 */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white shadow-md shadow-sky-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  표준문서 및 엑셀 서식 전체 목차
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-700 font-extrabold">
                  총 {manifestData.total_count || 259}종 자산
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                워드 규정집과 실무 엑셀 서식이 100% 서식 보존되어 회사 정보로 자동 치환됩니다.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 규격 탭 네비게이션 */}
        <div className="px-6 py-2.5 border-b border-slate-100 bg-white overflow-x-auto flex gap-1.5 scrollbar-none">
          {availableStandards.map((std) => {
            const isTabActive = currentStandard === std;
            const count = manifestData.standards[std]?.length || 0;
            const isChecked = selectedStandards.includes(std);

            return (
              <button
                key={std}
                onClick={() => setCurrentStandard(std)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
                  isTabActive
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {isChecked && <CheckCircle2 className={`w-3.5 h-3.5 ${isTabActive ? 'text-sky-400' : 'text-sky-600'}`} />}
                <span>{std}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  isTabActive ? 'bg-slate-800 text-slate-200' : 'bg-white text-slate-600 shadow-sm'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 필터 및 검색 바 */}
        <div className="px-6 py-3 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* 검색창 */}
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={`${currentStandard} 문서/서식 검색...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-500 outline-none bg-white"
              />
            </div>

            {/* 파일 형식 필터 */}
            <div className="flex bg-slate-200/80 p-0.5 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setTypeFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  typeFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                전체 ({currentFiles.length})
              </button>
              <button
                onClick={() => setTypeFilter('WORD')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  typeFilter === 'WORD' ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                워드 ({wordCount})
              </button>
              <button
                onClick={() => setTypeFilter('EXCEL')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  typeFilter === 'EXCEL' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                엑셀 ({excelCount})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {onToggleStandard && (
              <button
                onClick={() => onToggleStandard(currentStandard)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                  isCurrentSelected
                    ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                    : 'bg-sky-600 text-white hover:bg-sky-700'
                }`}
              >
                {isCurrentSelected ? '✓ 발급 선택 해제' : '+ 이 규격 발급에 추가'}
              </button>
            )}
          </div>
        </div>

        {/* 문서 목록 본문 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-white">
          {filteredFiles.length === 0 ? (
            <div className="text-center py-20 text-slate-400 text-xs">
              선택한 조건에 일치하는 문서 또는 서식이 없습니다.
            </div>
          ) : (
            Object.entries(groupedFiles).map(([categoryName, files]) => {
              const isCollapsed = collapsedCategories[categoryName];

              return (
                <div key={categoryName} className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  {/* 카테고리 아코디언 헤더 */}
                  <div
                    onClick={() => toggleCategory(categoryName)}
                    className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100/80 cursor-pointer flex items-center justify-between transition-colors select-none"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                      <Folder className="w-4 h-4 text-sky-600" />
                      <span>{categoryName}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      총 {files.length}개 항목
                    </span>
                  </div>

                  {/* 파일 리스트 */}
                  {!isCollapsed && (
                    <div className="p-3 grid grid-cols-1 gap-2 bg-white divide-y divide-slate-100">
                      {files.map((file, idx) => {
                        const isXlsx = file.fileName.toLowerCase().endsWith('.xlsx') || file.fileName.toLowerCase().endsWith('.xls') || file.fileType === 'EXCEL';
                        const sizeKb = Math.round((file.fileSize || 0) / 1024);

                        return (
                          <div
                            key={idx}
                            className="pt-2 first:pt-0 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/80 p-2 rounded-lg transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm ${
                                isXlsx 
                                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' 
                                  : 'bg-sky-50 text-sky-600 border border-sky-200'
                              }`}>
                                {isXlsx ? (
                                  <FileSpreadsheet className="w-4 h-4" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                              </div>
                              <div className="truncate">
                                <div className="font-semibold text-slate-900 truncate">
                                  {file.fileName}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                  {file.storagePath}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                                isXlsx
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}>
                                {isXlsx ? 'XLSX' : 'DOCX'}
                              </span>
                              <span className="text-[11px] text-slate-400 w-14 text-right">{sizeKb} KB</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* 모달 하단 푸터 */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <div className="text-slate-600">
            <strong>{currentStandard}</strong>: 워드 규정집 <strong>{wordCount}종</strong> + 엑셀 서식 <strong>{excelCount}종</strong> (총 {currentFiles.length}종)
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
```

### `src/pages/DocumentGenerator.jsx`

```jsx
import React, { useState, useMemo } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { generateAndDownloadDocuments, resolveTargetFiles, deriveDeptHead } from '../services/docProcessor';
import manifestData from '../../template_manifest.json';
import industriesMaster from '../../industries_master.json';
import DocumentCatalogModal from '../components/DocumentCatalogModal';
import { 
  Building2, 
  UserCheck, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Layers, 
  Sparkles,
  ListTree,
  Eye,
  Car,
  Briefcase,
  Factory,
  Cpu,
  HardHat,
  MonitorCheck,
  FlaskConical,
  Check,
  ShieldCheck,
  ArrowRight,
  HelpCircle,
  Users,
  Lock,
  Clock,
  Info
} from 'lucide-react';

// 표준 부서 역할 정의 (? 안내 팝오버 + 규격별 동적 노출)
const DEPARTMENT_ROLES = [
  {
    key: '{{DEPT_QA}}',
    stateKey: 'qa',
    label: '품질 총괄 부서',
    defaultName: '품질보증팀',
    smallPreset: '품질관리팀',
    alwaysShow: true,
    summary: '품질경영시스템 총괄, 문서·기록 관리, 수입·공정·출하 검사, 계측기 교정, 부적합품 처리, 내부심사 및 경영검토 주관',
    procedures: ['QM-203 문서 및 기록관리', 'QM-241 검사 및 시험', 'QM-242 계측기·시험실', 'QM-243 부적합품 관리', 'QM-302 내부심사', 'QM-303 경영검토', 'QM-401~402 시정조치·개선']
  },
  {
    key: '{{DEPT_PROD}}',
    stateKey: 'prod',
    label: '생산 · 설비 부서',
    defaultName: '생산팀',
    smallPreset: '생산팀',
    alwaysShow: true,
    summary: '양산 생산계획 실행, 작업준비·초중종물·자주검사, 제품 식별·추적성 및 생산설비·금형 예방보전',
    procedures: ['QM-214 식별 및 추적성', 'QM-231 생산관리', 'QM-232 설비·금형 관리']
  },
  {
    key: '{{DEPT_RND}}',
    stateKey: 'rnd',
    label: '설계 · 개발 부서',
    defaultName: '개발팀',
    smallPreset: '생산팀',
    alwaysShow: true,
    summary: '제품·제조 타당성 검토, APQP·FMEA·특별특성 설계개발, 초도품(ISIR)/PPAP 및 4M 변경관리 주관',
    procedures: ['QM-211 타당성 검토', 'QM-212 설계 및 개발', 'QM-213 초도품/PPAP', 'QM-215 4M 변경관리']
  },
  {
    key: '{{DEPT_SALES}}',
    stateKey: 'sales',
    label: '영업 · 고객대응 부서',
    defaultName: '영업팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '고객 요구사항 접수, 제품 포장·출하 인도, 고객만족도·스코어카드 관리 및 필드 클레임 접수',
    procedures: ['QM-223 제품 인도', 'QM-301 고객 만족도 관리', 'QM-243 클레임 접수·통보']
  },
  {
    key: '{{DEPT_PURCHASE}}',
    stateKey: 'purchase',
    label: '구매 · 자재 부서',
    defaultName: '구매자재팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '원부자재 발주·입고·창고 보관, 외부공급자 선정·등록·정기 평가 및 공급자 육성 관리',
    procedures: ['QM-221 구매 및 자재 관리', 'QM-222 외부공급자 관리']
  },
  {
    key: '{{DEPT_ADMIN}}',
    stateKey: 'admin',
    label: '경영지원 · 인사교육 부서',
    defaultName: '경영지원팀',
    smallPreset: '경영관리팀',
    alwaysShow: true,
    summary: '경영방침 수립 지원, 전 사원 교육훈련·인식 교육, 직무자격·적격성 관리 및 비상대응 행정 지원',
    procedures: ['QM-102 경영방침관리', 'QM-104 비상상황 대응', 'QM-201 교육 훈련', 'QM-202 직무 자격 관리']
  },
  {
    key: '{{DEPT_ENV}}',
    stateKey: 'env',
    label: '환경관리 전담 부서',
    defaultName: '환경관리팀',
    smallPreset: '품질관리팀',
    requiredStd: 'ISO 14001',
    summary: '환경방침·목표, 환경영향평가·기후변화 리스크, 폐기물·대기·수질·유해화학물질 관리 및 환경 법규 준수 평가',
    procedures: ['EM-101~103 환경방침·리스크·영향평가', 'EM-201~206 폐기물·대기·수질·화학물질', 'EM-301~302 준수평가·모니터링']
  },
  {
    key: '{{DEPT_OHS}}',
    stateKey: 'ohs',
    label: '안전보건 전담 부서',
    defaultName: '안전보건팀',
    smallPreset: '품질관리팀',
    requiredStd: 'ISO 45001',
    summary: '위험성평가, 안전작업허가(PTW)·도급업체 안전관리, 비상대응 훈련, 사건조사 및 근로자 협의·참여 운영',
    procedures: ['OH-101 위험성평가', 'OH-201 안전보건 운영관리', 'OH-301 사건조사·근로자 협의참여']
  },
  {
    key: '{{DEPT_IT}}',
    stateKey: 'it',
    label: '정보보호 · 전산 부서',
    defaultName: '정보보호팀',
    smallPreset: '경영관리팀',
    requiredStd: 'ISO 27001',
    summary: '정보보호 위험평가·정보자산 관리, 접근통제·암호화·백업 운영 및 보안 침해사고 대응',
    procedures: ['IS-101~103 위험관리·자산·PIA', 'IS-201~203 인적보안·운영·사고대응']
  },
  {
    key: '{{DEPT_EG}}',
    stateKey: 'eg',
    label: '에너지관리 전담 부서',
    defaultName: '에너지관리팀',
    smallPreset: '생산팀',
    requiredStd: 'ISO 50001',
    summary: '에너지 검토·SEU 식별, 에너지베이스라인(EnB)·EnPI 관리, 고효율 설비 조달 및 에너지 모니터링',
    procedures: ['EG-101~103 에너지기획·EnB·목표', 'EG-201~202 SEU운영·설비조달', 'EG-301 에너지 모니터링']
  },
];

// 업종 마스터 데이터 (industries_master.json 단일 진실 공급원)
const INDUSTRY_GROUPS = industriesMaster.groups || [];
const INDUSTRY_LIST = industriesMaster.industries || [];

// 규격별 메타 정보 (표시명·설명)
const STANDARD_META = {
  'IATF 16949': {
    name: 'IATF 16949:2016',
    label: '자동차 품질경영시스템',
    desc: '완성차·협력사 핵심 품질매뉴얼, APQP/FMEA/PPAP 및 60종 실무 서식'
  },
  'ISO 9001': {
    name: 'ISO 9001:2026',
    label: '품질경영시스템',
    desc: '표준 품질매뉴얼, PDCA 프로세스 절차서 및 현장 운영 엑셀 서식'
  },
  'ISO 14001': {
    name: 'ISO 14001:2026',
    label: '환경경영시스템',
    desc: '환경영향평가, 기후변화·유해물질·폐기물 및 현장 환경관리 서식'
  },
  'ISO 45001': {
    name: 'ISO 45001:2018',
    label: '안전보건경영시스템',
    desc: '중대재해예방, 위험성평가, PTW 작업허가, 사건조사 및 근로자 협의참여'
  },
  'ISO 27001': {
    name: 'ISO 27001:2022',
    label: '정보보호경영시스템',
    desc: '정보보안 통제, 개인정보영향평가 및 보안서약서'
  },
  'ISO 37001': {
    name: 'ISO 37001:2025',
    label: '부패방지경영시스템',
    desc: '부패 리스크 실사, 청렴서약 및 컴플라이언스'
  },
  'ISO 50001': {
    name: 'ISO 50001:2018',
    label: '에너지경영시스템',
    desc: '에너지 기획, 베이스라인(EnB) 및 성과관리'
  }
};

const getIndustryIcon = (id) => {
  if (id === 'construction') return HardHat;
  if (id === 'it_software') return MonitorCheck;
  if (id === 'elec_battery') return Cpu;
  if (id === 'chem_material' || id === 'food_bio') return FlaskConical;
  if (id === 'logistics_service') return Briefcase;
  return Factory;
};

export default function DocumentGenerator() {
  const initialIndustry = INDUSTRY_LIST[0];

  // 1단계: 사업군(대분류: A | B | C) 및 세부 업종(중분류: 11개)
  const [selectedGroup, setSelectedGroup] = useState(initialIndustry.group);
  const [selectedIndustryId, setSelectedIndustryId] = useState(initialIndustry.id);

  const selectedIndustryObj = useMemo(
    () => INDUSTRY_LIST.find((i) => i.id === selectedIndustryId) || initialIndustry,
    [selectedIndustryId]
  );
  const selectedTrack = selectedIndustryObj.iatfMode === 'required' ? 'IATF' : 'ISO';
  const isIndustryActive = Boolean(selectedIndustryObj.isActive);

  // 2단계: 선택된 규격 목록 (업종별 defaultStandards로 초기화)
  const [selectedStandards, setSelectedStandards] = useState(initialIndustry.defaultStandards || ['IATF 16949']);

  // 회사 정보 및 변수
  const [variables, setVariables] = useState({
    docPrefix: initialIndustry.defaultDocPrefix || 'KM',
    companyName: '',
    revDate: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
    ceoName: '',
    companyAddress: '',
    scopeProducts: initialIndustry.defaultScope || '',
  });

  // 맞춤형 부서명 상태 (업종별 defaultDeptPreset 자동 채움 + 중복/겸직 지원)
  const [departments, setDepartments] = useState(() => ({
    ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
    ...(initialIndustry.defaultDeptPreset || {}),
  }));
  const [openTooltipKey, setOpenTooltipKey] = useState(null);

  const applyDepartmentPreset = (mode) => {
    if (mode === 'small') {
      setDepartments(
        DEPARTMENT_ROLES.reduce((acc, r) => ({
          ...acc,
          [r.stateKey]: r.smallPreset,
        }), {})
      );
    } else {
      setDepartments({
        ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
        ...(selectedIndustryObj.defaultDeptPreset || {}),
      });
    }
  };

  // 현재 선택한 규격에 필요한 부서 역할만 동적 필터링
  const visibleDepartmentRoles = DEPARTMENT_ROLES.filter(
    (r) => r.alwaysShow || selectedStandards.includes(r.requiredStd)
  );

  // 고객 리드 정보
  const [lead, setLead] = useState({
    managerName: '',
    department: '',
    email: '',
    phone: '',
    agreePrivacy: false,
  });

  // 목차 뷰어 모달 상태
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [catalogInitialStd, setCatalogInitialStd] = useState('IATF 16949');

  // 처리 상태
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, currentFile: '', fileType: 'WORD', percent: 0 });
  const [completedOrder, setCompletedOrder] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // 업종 적용 공통 핸들러 (규격, 접두사, 인증범위, 부서 프리셋 자동 동기화)
  const applyIndustrySelection = (ind) => {
    setSelectedGroup(ind.group);
    setSelectedIndustryId(ind.id);
    setSelectedStandards(ind.defaultStandards || (ind.iatfMode === 'required' ? ['IATF 16949'] : ['ISO 9001']));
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

    // 업종별 최적 기본 부서명 자동 채움 (Auto-fill)
    setDepartments({
      ...DEPARTMENT_ROLES.reduce((acc, r) => ({ ...acc, [r.stateKey]: r.defaultName }), {}),
      ...(ind.defaultDeptPreset || {}),
    });
  };

  // 대분류(사업군) 탭 변경 핸들러
  const handleGroupChange = (groupCode) => {
    setSelectedGroup(groupCode);
    const groupIndustries = INDUSTRY_LIST.filter((i) => i.group === groupCode);
    if (groupIndustries.length > 0 && selectedIndustryObj.group !== groupCode) {
      // 그룹 내 활성(isActive) 업종을 우선 선택
      const preferred = groupIndustries.find((i) => i.isActive) || groupIndustries[0];
      applyIndustrySelection(preferred);
    }
  };

  // 개별 규격 토글 (iatfMode: disabled 시 IATF 선택 원천 차단)
  const toggleStandard = (stdId) => {
    if (stdId === 'IATF 16949' && selectedIndustryObj.iatfMode === 'disabled') {
      return;
    }
    if (!selectedIndustryObj.availableStandards.includes(stdId)) {
      return;
    }
    setSelectedStandards((prev) => {
      if (prev.includes(stdId)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== stdId);
      }
      return [...prev, stdId];
    });
  };

  // 실제 발급 대상 문서 수 계산 (업종 오버라이드 및 신규 추가 양식까지 정확 반영)
  const effectiveIndustryCode = selectedIndustryObj.baseFolder === 'common' ? null : selectedIndustryObj.id;
  const effectiveTargetFiles = useMemo(
    () => resolveTargetFiles(selectedStandards, effectiveIndustryCode),
    [selectedStandards, effectiveIndustryCode]
  );
  const totalSelectedDocCount = effectiveTargetFiles.length;

  // 제출 및 문서 생성 핸들러
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isIndustryActive) {
      setErrorMessage(`'${selectedIndustryObj.displayName}' 업종은 현재 출시 준비중입니다. 발급 가능한 업종(${INDUSTRY_LIST.filter((i) => i.isActive).map((i) => i.displayName).join(', ')})을 선택해 주세요.`);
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
    if (!lead.agreePrivacy) {
      setErrorMessage('개인정보 수집 및 이용에 동의해 주세요.');
      return;
    }
    if (selectedStandards.length === 0) {
      setErrorMessage('최소 1개 이상의 발급 규격을 선택해 주세요.');
      return;
    }

    setIsProcessing(true);
    setProgress({ current: 0, total: totalSelectedDocCount, currentFile: '문서 준비 중...', fileType: 'WORD', percent: 0 });

    try {
      const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const orderData = {
        orderId,
        track: selectedTrack,
        industryGroup: selectedIndustryObj.group,
        industry: selectedIndustryObj.displayName,
        industryCode: selectedIndustryObj.id,
        companyName: variables.companyName,
        docPrefix: variables.docPrefix,
        revDate: variables.revDate,
        ceoName: variables.ceoName,
        companyAddress: variables.companyAddress,
        scopeProducts: variables.scopeProducts,
        managerName: lead.managerName,
        department: lead.department,
        email: lead.email,
        phone: lead.phone,
        selectedStandards,
        totalDocs: totalSelectedDocCount,
        status: 'COMPLETED',
        createdAt: serverTimestamp(),
      };

      try {
        await addDoc(collection(db, 'orders'), orderData);
      } catch (dbErr) {
        console.warn('Firestore 기록 경고 (로컬/오프라인 모드로 계속 진행):', dbErr);
      }

      const deptReplacements = DEPARTMENT_ROLES.reduce((acc, role) => {
        const val = (departments[role.stateKey] || '').trim() || role.defaultName;
        acc[role.key] = val;
        acc[role.key.replace('}}', '_HEAD}}')] = deriveDeptHead(val);
        return acc;
      }, {});

      const replacements = {
        '{{DOC_PREFIX}}': variables.docPrefix,
        '{{COMPANY_NAME}}': variables.companyName,
        '{{REV_DATE}}': variables.revDate,
        '{{CEO_NAME}}': variables.ceoName,
        '{{COMPANY_ADDRESS}}': variables.companyAddress,
        '{{SCOPE_PRODUCTS}}': variables.scopeProducts,
        ...deptReplacements,
      };

      const result = await generateAndDownloadDocuments({
        selectedStandards,
        replacements,
        companyName: variables.companyName,
        industryCode: effectiveIndustryCode,
        onProgress: (p) => setProgress(p),
      });

      setCompletedOrder({
        orderId,
        zipFileName: result.zipFileName,
        count: result.total
      });

    } catch (err) {
      console.error('발급 처리 실패:', err);
      setErrorMessage(`문서 생성 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const currentGroupIndustries = INDUSTRY_LIST.filter((i) => i.group === selectedGroup);
  const currentGroupMeta = INDUSTRY_GROUPS.find((g) => g.code === selectedGroup) || INDUSTRY_GROUPS[0];

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* 헤더 배너 */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-lg shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 text-sky-300 text-xs font-bold border border-sky-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>2026 개정 규격 반영 • 워드 규정집 & 엑셀 실무 서식 {manifestData.total_count}종 일괄 치환</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            ISO / IATF 인증 표준문서 <span className="text-sky-400">기업 맞춤형 무료 자동 발급</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            비즈니스 트랙과 업종을 선택하시면, 심사 대응용 매뉴얼·절차서(DOCX)와 현장 운영 엑셀 양식(XLSX)의 폰트·표·수식 서식을 100% 보존한 상태로 회사 맞춤형 ZIP 파일을 즉시 생성합니다.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              setCatalogInitialStd(selectedTrack === 'IATF' ? 'IATF 16949' : 'ISO 9001');
              setIsCatalogOpen(true);
            }}
            className="px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <ListTree className="w-4 h-4" />
            <span>{manifestData.total_count}종 전체 목차 열람</span>
          </button>
          <div className="text-[11px] text-slate-400 text-center">
            총 자산: 워드 {manifestData.word_count}종 + 엑셀 {manifestData.excel_count}종
          </div>
        </div>
      </div>

      {/* 완료 모달 안내 */}
      {completedOrder && (
        <div className="p-6 bg-emerald-50 border border-emerald-300 rounded-lg shadow-sm text-emerald-950 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold">문서 일괄 발급이 성공적으로 완료되었습니다!</h3>
            <p className="text-xs text-emerald-800 mt-1">
              신청 번호: <strong className="font-mono">{completedOrder.orderId}</strong> (총 <strong>{completedOrder.count}개</strong> 워드 규정집 및 엑셀 서식 패키징 완료)
            </p>
            <p className="text-xs text-emerald-700 mt-1">
              다운로드 파일: <strong>{completedOrder.zipFileName}</strong> (브라우저 다운로드 폴더를 확인해 주세요)
            </p>
            <div className="mt-3">
              <button
                onClick={() => setCompletedOrder(null)}
                className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-bold transition-colors"
              >
                다른 규격 추가 발급하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 에러 알림 */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2.5 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ============================================================ */}
        {/* 1단계: 대분류(사업군) → 중분류(세부 업종) 2단계 선택 */}
        {/* ============================================================ */}
        <div className="bg-white rounded-lg p-6 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-md bg-sky-600 text-white text-xs font-bold flex items-center justify-center">1</span>
              <div>
                <h2 className="text-base font-bold text-slate-900">사업군(대분류) 및 세부 업종(중분류) 선택</h2>
                <p className="text-xs text-slate-500">업종을 선택하면 허용 규격(IATF/ISO), 인증범위 및 권장 부서명이 자동으로 최적화됩니다.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                isIndustryActive
                  ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                  : 'text-amber-800 bg-amber-50 border-amber-200'
              }`}>
                {selectedIndustryObj.displayName} · {isIndustryActive ? '즉시 발급 가능' : '출시 예정'}
              </span>
            </div>
          </div>

          {/* 1-1. 대분류(사업군) 3개 그룹 탭 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {INDUSTRY_GROUPS.map((grp) => {
              const isGrpSelected = selectedGroup === grp.code;
              const grpCount = INDUSTRY_LIST.filter((i) => i.group === grp.code).length;
              const activeCount = INDUSTRY_LIST.filter((i) => i.group === grp.code && i.isActive).length;

              return (
                <button
                  key={grp.code}
                  type="button"
                  onClick={() => handleGroupChange(grp.code)}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    isGrpSelected
                      ? 'border-sky-600 bg-sky-50/50 shadow-sm ring-1 ring-sky-600/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">{grp.name}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      grp.iatfMode === 'required'
                        ? 'bg-sky-100 text-sky-800'
                        : grp.iatfMode === 'optional'
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {grp.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{grp.description}</p>
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                    <span>세부 업종 {grpCount}개</span>
                    <span className={activeCount > 0 ? 'text-emerald-700 font-bold' : 'text-amber-600 font-semibold'}>
                      {activeCount > 0 ? `발급 가능 ${activeCount}개` : '순차 출시 예정'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 1-2. 선택된 대분류 내 중분류(세부 업종) 카드 */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700">
                {currentGroupMeta?.name} — 세부 업종 선택
              </label>
              <span className="text-[11px] text-slate-400">
                '출시 예정' 업종도 클릭하여 권장 규격·부서 프리셋을 미리 확인하실 수 있습니다.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {currentGroupIndustries.map((ind) => {
                const isSelected = selectedIndustryId === ind.id;
                const IconComponent = getIndustryIcon(ind.id);
                const ovMap = manifestData.industryOverrides?.[ind.id] || {};
                const overrideCount = Object.values(ovMap).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);

                return (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => applyIndustrySelection(ind)}
                    className={`p-3.5 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 ${
                      isSelected
                        ? ind.isActive
                          ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600 shadow-sm'
                          : 'border-amber-500 bg-amber-50/60 ring-1 ring-amber-400 shadow-sm'
                        : ind.isActive
                        ? 'border-slate-200 hover:border-sky-300 bg-white'
                        : 'border-slate-200/80 hover:border-slate-300 bg-slate-50/60 opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <IconComponent className={`w-4 h-4 flex-shrink-0 ${
                          isSelected ? (ind.isActive ? 'text-sky-600' : 'text-amber-600') : 'text-slate-400'
                        }`} />
                        <div>
                          <div className="text-xs font-bold text-slate-900">{ind.displayName}</div>
                          <div className="text-[10px] text-slate-500">{ind.categoryMedium}</div>
                        </div>
                      </div>
                      {ind.isActive ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold flex-shrink-0">
                          발급 가능
                        </span>
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold flex items-center gap-0.5 flex-shrink-0">
                          <Clock className="w-2.5 h-2.5" />
                          출시 예정
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {(ind.cqiTags || []).map((tag) => (
                        <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                          {tag}
                        </span>
                      ))}
                      {ind.isActive && overrideCount > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-bold">
                          전용 {overrideCount}종 적용
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 미구축(출시 예정) 업종 선택 시 미리보기 안내 배너 */}
          {!isIndustryActive && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900 text-xs">
              <Clock className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <strong>{selectedIndustryObj.displayName}</strong> 전용 문서 패키지는 현재 순차 제작 중(출시 예정)입니다.
                아래에서 해당 업종의 권장 규격과 자동 채움 부서 프리셋을 미리 확인하실 수 있으며, 실제 ZIP 발급은 현재 구축 완료된{' '}
                <button
                  type="button"
                  onClick={() => applyIndustrySelection(INDUSTRY_LIST.find((i) => i.id === 'auto_machining'))}
                  className="underline font-bold text-sky-700 hover:text-sky-900"
                >
                  자동차·정밀기계가공
                </button>
                {' '}또는{' '}
                <button
                  type="button"
                  onClick={() => applyIndustrySelection(INDUSTRY_LIST.find((i) => i.id === 'construction'))}
                  className="underline font-bold text-sky-700 hover:text-sky-900"
                >
                  건설·시공
                </button>
                {' '}업종에서 이용하실 수 있습니다.
              </div>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* 2단계: 업종 연동 발급 규격 선택 (iatfMode 자동 제어) */}
        {/* ============================================================ */}
        <div className="bg-white rounded-lg p-6 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-md bg-sky-600 text-white text-xs font-bold flex items-center justify-center">2</span>
              <div>
                <h2 className="text-base font-bold text-slate-900">발급 규격 패키지 구성</h2>
                <p className="text-xs text-slate-500">선택한 업종의 특성에 따라 IATF 16949 및 ISO 통합 규격 선택 범위가 자동 적용됩니다.</p>
              </div>
            </div>

            <div className="text-xs font-bold text-slate-700 flex items-center gap-2">
              <span>발급 대상 문서:</span>
              <span className="text-sky-700 font-mono text-sm">{totalSelectedDocCount}개</span>
              <span className="text-slate-400 font-normal">({selectedStandards.length}개 규격)</span>
            </div>
          </div>

          {/* Group B (optional) 안내 배지 */}
          {selectedIndustryObj.iatfMode === 'optional' && (
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center gap-2 text-xs text-indigo-900">
              <Info className="w-4 h-4 text-indigo-600 flex-shrink-0" />
              <span>
                <strong>하이브리드·연계 산업군 안내:</strong> 기본은 <strong>ISO 9001</strong>이며,{' '}
                <strong className="text-indigo-700">차량용 전장/소재 납품 시 IATF 16949 추가 선택 가능</strong>합니다.
              </span>
            </div>
          )}

          {/* 규격 카드 그리드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Group C (disabled)일 때 IATF 16949 비활성화 카드 명시적 표시 */}
            {selectedIndustryObj.iatfMode === 'disabled' && (
              <div
                title="비자동차 독립 산업군은 IATF 16949 인증 대상이 아니므로 비활성화됩니다."
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-100/80 text-slate-400 flex items-start gap-2.5 cursor-not-allowed select-none"
              >
                <Lock className="mt-0.5 w-4 h-4 text-slate-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold line-through">IATF 16949:2016</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-500 font-bold">비활성화</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    비자동차 독립 산업군(건설·식품·물류)은 ISO 9001 기반으로 제공됩니다.
                  </p>
                </div>
              </div>
            )}

            {selectedIndustryObj.availableStandards.map((stdId) => {
              const meta = STANDARD_META[stdId] || { name: stdId, label: stdId, desc: '' };
              const isChecked = selectedStandards.includes(stdId);
              const stdFiles = resolveTargetFiles([stdId], effectiveIndustryCode);
              const isPrimaryRequired =
                (selectedIndustryObj.iatfMode === 'required' && stdId === 'IATF 16949') ||
                (selectedIndustryObj.iatfMode !== 'required' && stdId === 'ISO 9001');

              return (
                <div
                  key={stdId}
                  onClick={() => toggleStandard(stdId)}
                  className={`p-3.5 rounded-lg border cursor-pointer flex items-start gap-2.5 transition-all ${
                    isChecked
                      ? stdId === 'IATF 16949'
                        ? 'border-sky-600 bg-sky-50/50 text-slate-900 shadow-sm'
                        : 'border-indigo-600 bg-indigo-50/40 text-slate-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="mt-0.5 w-4 h-4 text-sky-600 rounded border-slate-300"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{meta.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold flex-shrink-0">
                        {stdFiles.length}종
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[11px] font-semibold text-slate-700">{meta.label}</span>
                      {isPrimaryRequired && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 font-bold">
                          기본 권장
                        </span>
                      )}
                      {selectedIndustryObj.iatfMode === 'optional' && stdId === 'IATF 16949' && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                          전장/소재 선택
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{meta.desc}</p>
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCatalogInitialStd(stdId);
                          setIsCatalogOpen(true);
                        }}
                        className="text-[10px] text-sky-700 hover:underline font-bold inline-flex items-center gap-0.5"
                      >
                        <Eye className="w-3 h-3" />
                        <span>목차 보기</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ============================================================ */}
        {/* 3단계: 회사 정보 및 치환 변수 입력 */}
        {/* ============================================================ */}
        <div className="bg-white rounded-lg p-6 sm:p-7 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-md bg-sky-600 text-white text-xs font-bold flex items-center justify-center">3</span>
            <div>
              <h2 className="text-base font-bold text-slate-900">회사 기본 정보 및 문서 치환 변수 입력</h2>
              <p className="text-xs text-slate-500">입력된 정보는 259종 워드/엑셀 문서 전체에 100% 서식을 유지하며 정밀 치환됩니다.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                회사명 (&#123;&#123;COMPANY_NAME&#125;&#125;) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="예: 주식회사 케이원메탈"
                value={variables.companyName}
                onChange={(e) => setVariables({ ...variables, companyName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                문서 식별 이니셜 (&#123;&#123;DOC_PREFIX&#125;&#125;) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="예: KM, KS, QM"
                value={variables.docPrefix}
                onChange={(e) => setVariables({ ...variables, docPrefix: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
              <p className="text-[11px] text-slate-400 mt-1">문서 번호 접두사로 사용됩니다 (예: {variables.docPrefix || 'KS'}-QM-001).</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                최근 개정일자 (&#123;&#123;REV_DATE&#125;&#125;)
              </label>
              <input
                type="text"
                placeholder="예: 2026.10.01"
                value={variables.revDate}
                onChange={(e) => setVariables({ ...variables, revDate: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                대표이사 성명 (&#123;&#123;CEO_NAME&#125;&#125;)
              </label>
              <input
                type="text"
                placeholder="예: 홍길동"
                value={variables.ceoName}
                onChange={(e) => setVariables({ ...variables, ceoName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                사업장 주소 (&#123;&#123;COMPANY_ADDRESS&#125;&#125;)
              </label>
              <input
                type="text"
                placeholder="예: 경기도 화성시 남양읍 현대기아로 123"
                value={variables.companyAddress}
                onChange={(e) => setVariables({ ...variables, companyAddress: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                적용 제품군 및 인증 범위 (&#123;&#123;SCOPE_PRODUCTS&#125;&#125;)
              </label>
              <input
                type="text"
                placeholder="예: 자동차용 정밀 금속 부품의 가공 및 조립"
                value={variables.scopeProducts}
                onChange={(e) => setVariables({ ...variables, scopeProducts: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs sm:text-sm outline-none transition-all"
              />
            </div>
          </div>

          {/* 조직 부서명 맞춤 설정 (소기업 중복 입력 가능 + ? 아이콘 안내) */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">조직 부서명 맞춤 설정 (중복 입력 가능)</h3>
                  <p className="text-[11px] text-slate-500">
                    각 항목 옆 <strong className="text-sky-700">? 아이콘</strong>에 마우스를 올리거나 클릭하면 담당 절차서를 확인할 수 있습니다. 소기업은 여러 역할에 같은 부서명을 중복 입력하셔도 됩니다.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => applyDepartmentPreset('small')}
                  className="px-2.5 py-1.5 rounded-md border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-bold transition-colors"
                >
                  소기업형 (3부서 통합)
                </button>
                <button
                  type="button"
                  onClick={() => applyDepartmentPreset('standard')}
                  className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold transition-colors"
                >
                  표준형 초기화
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleDepartmentRoles.map((role) => {
                const currentVal = departments[role.stateKey] || '';
                const headPreview = deriveDeptHead(currentVal || role.defaultName);
                const isTooltipOpen = openTooltipKey === role.stateKey;

                return (
                  <div key={role.stateKey} className="relative p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span>{role.label}</span>
                        {role.requiredStd && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold">
                            {role.requiredStd}
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        aria-label={`${role.label} 담당 업무 안내`}
                        onMouseEnter={() => setOpenTooltipKey(role.stateKey)}
                        onMouseLeave={() => setOpenTooltipKey(null)}
                        onClick={() => setOpenTooltipKey(isTooltipOpen ? null : role.stateKey)}
                        className="text-slate-400 hover:text-sky-600 focus:outline-none p-0.5 transition-colors"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder={`예: ${role.defaultName}`}
                      value={currentVal}
                      onChange={(e) => setDepartments({ ...departments, [role.stateKey]: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-md border border-slate-300 bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-xs outline-none transition-all"
                    />

                    <div className="text-[10px] text-slate-400 flex items-center justify-between">
                      <span>부서장 자동 치환: <strong className="text-slate-600">{headPreview}</strong></span>
                      <span className="font-mono text-[9px] text-slate-300">{role.key}</span>
                    </div>

                    {isTooltipOpen && (
                      <div
                        onMouseEnter={() => setOpenTooltipKey(role.stateKey)}
                        onMouseLeave={() => setOpenTooltipKey(null)}
                        className="absolute z-30 left-0 right-0 top-full mt-1.5 p-3 rounded-lg bg-slate-900 text-white shadow-xl border border-slate-700 text-[11px] space-y-1.5"
                      >
                        <div className="font-bold text-sky-300">{role.label} 담당 업무</div>
                        <p className="text-slate-200 leading-relaxed">{role.summary}</p>
                        <div className="pt-1 border-t border-slate-700">
                          <div className="text-[10px] font-bold text-slate-400 mb-1">연결 절차서:</div>
                          <ul className="space-y-0.5 text-[10px] text-slate-300">
                            {role.procedures.map((proc) => (
                              <li key={proc}>• {proc}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* 4단계: 담당자 리드 정보 및 동의 */}
        {/* ============================================================ */}
        <div className="bg-white rounded-lg p-6 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <span className="w-6 h-6 rounded-md bg-sky-600 text-white text-xs font-bold flex items-center justify-center">4</span>
            <div>
              <h2 className="text-base font-bold text-slate-900">신청 담당자 연락처</h2>
              <p className="text-xs text-slate-500">문서 발급 내역 보존 및 사후 인증 지원을 위한 정보입니다.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                담당자 성명 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="예: 김담당"
                value={lead.managerName}
                onChange={(e) => setLead({ ...lead, managerName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 text-xs sm:text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">부서 / 직함</label>
              <input
                type="text"
                placeholder="예: 품질경영팀 / 팀장"
                value={lead.department}
                onChange={(e) => setLead({ ...lead, department: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 text-xs sm:text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                이메일 주소 <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                placeholder="manager@company.com"
                value={lead.email}
                onChange={(e) => setLead({ ...lead, email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 text-xs sm:text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                휴대폰 / 직통번호 <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                placeholder="010-1234-5678"
                value={lead.phone}
                onChange={(e) => setLead({ ...lead, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-md border border-slate-300 focus:ring-2 focus:ring-sky-500 text-xs sm:text-sm outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                required
                checked={lead.agreePrivacy}
                onChange={(e) => setLead({ ...lead, agreePrivacy: e.target.checked })}
                className="mt-0.5 w-4 h-4 text-sky-600 rounded border-slate-300"
              />
              <span className="text-xs text-slate-600 leading-relaxed">
                <strong>[필수] 개인정보 수집 및 이용 동의</strong>: 입력하신 정보는 ISO/IATF 표준문서 생성 및 심사 대응 가이드 제공을 위해서만 안전하게 관리됩니다.
              </span>
            </label>
          </div>
        </div>

        {/* 제출 버튼 */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isProcessing || !isIndustryActive}
            className={`w-full py-4 px-6 rounded-lg font-bold text-base shadow-md flex items-center justify-center gap-3 transition-all transform active:scale-[0.99] ${
              !isIndustryActive
                ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                : 'bg-gradient-to-r from-sky-600 via-indigo-600 to-slate-900 hover:from-sky-700 hover:to-slate-800 text-white disabled:opacity-50'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>표준문서 및 엑셀 서식 일괄 치환 생성 중 ({progress.percent}%)</span>
              </>
            ) : !isIndustryActive ? (
              <>
                <Clock className="w-5 h-5" />
                <span>'{selectedIndustryObj.displayName}' 업종은 출시 예정입니다 ({INDUSTRY_LIST.filter((i) => i.isActive).map((i) => i.displayName).join(' · ')} 즉시 발급 가능)</span>
              </>
            ) : (
              <>
                <Download className="w-5 h-5" />
                <span>[{selectedIndustryObj.displayName}] 맞춤형 표준문서 {totalSelectedDocCount}종 즉시 일괄 발급</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* 실시간 프로그레스 모달 */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-200 text-center">
            <div className="w-14 h-14 rounded-lg bg-sky-50 text-sky-600 mx-auto flex items-center justify-center mb-3 shadow-sm border border-sky-100">
              <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">클라우드 서식 보존 치환 처리 중</h3>
            
            <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-slate-600 truncate">
              {progress.fileType === 'EXCEL' ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">XLSX</span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">DOCX</span>
              )}
              <span className="truncate max-w-[280px] font-medium">{progress.currentFile || '문서 템플릿 로딩 중...'}</span>
            </div>

            <div className="mt-5">
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-sky-500 to-indigo-600 h-full rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-xs text-slate-400 mt-2 font-medium">
                <span>진행: {progress.current} / {progress.total} 파일</span>
                <span>{progress.percent}%</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 mt-4">
              잠시만 기다려 주시면 자동으로 ZIP 압축 파일이 다운로드됩니다.
            </p>
          </div>
        </div>
      )}

      {/* 발급 대상 규격별 문서 목록(목차) 뷰어 모달 */}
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
```

### `src/pages/AdminLogin.jsx`

```jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { Lock, Mail, ArrowRight, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';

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

  // 관리자 둘러보기(데모 모드) 지원
  const handleDemoAccess = () => {
    sessionStorage.setItem('admin_demo_auth', 'true');
    navigate('/admin');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-slate-200 shadow-xl">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">관리자 전용 로그인</h2>
          <p className="text-xs text-slate-500 mt-1">ISO 표준문서 발급 신청 및 리드 관리</p>
        </div>

        {error && (
          <div className="mb-6 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">관리자 이메일</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                placeholder="admin@iso-document.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">비밀번호</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 mt-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : '로그인'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-100 text-center">
          <button
            onClick={handleDemoAccess}
            className="text-xs text-sky-600 hover:text-sky-800 font-medium inline-flex items-center gap-1"
          >
            <span>관리자 모드로 즉시 접속 (Demo)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
```

### `src/pages/AdminDashboard.jsx`

```jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import manifestData from '../../template_manifest.json';
import {
  Users,
  FileText,
  Clock,
  Search,
  Filter,
  Download,
  LogOut,
  ChevronRight,
  Eye,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  Layers,
  Settings
} from 'lucide-react';

export default function AdminDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'standards'
  
  // 규격 활성/비활성 상태 (기본 전체 활성)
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

  // 인증 체크
  useEffect(() => {
    const isDemo = sessionStorage.getItem('admin_demo_auth') === 'true';
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user && !isDemo) {
        navigate('/admin/login');
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Firestore orders 실시간 구독
  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orderList = [];
      snapshot.forEach((doc) => {
        orderList.push({ id: doc.id, ...doc.data() });
      });
      setOrders(orderList);
      setLoading(false);
    }, (error) => {
      console.warn('Firestore 구독 경고 (로컬 모드):', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    sessionStorage.removeItem('admin_demo_auth');
    try {
      await signOut(auth);
    } catch (e) {}
    navigate('/');
  };

  const toggleStandardStatus = (stdName) => {
    setStandardsStatus(prev => ({
      ...prev,
      [stdName]: !prev[stdName]
    }));
  };

  // 필터링된 주문 목록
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

  // 통계 계산
  const totalOrders = orders.length;
  const totalIssuedDocs = orders.reduce((sum, o) => sum + (o.totalDocs || 0), 0);
  const uniqueCompanies = new Set(orders.map(o => o.companyName)).size;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 대시보드 상단 헤더 */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-xl font-extrabold text-slate-900">관리자 전용 대시보드</h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">접수된 잠재 고객 리드 및 규격별 배포 상태를 관리합니다.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'orders' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                신청 리드 목록 ({orders.length})
              </button>
              <button
                onClick={() => setActiveTab('standards')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'standards' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                규격 배포 통제
              </button>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
              title="로그아웃"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 통계 요약 카드 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>총 접수 건수</span>
              <Users className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">{totalOrders} <span className="text-xs font-normal text-slate-400">건</span></div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>누적 발급 문서</span>
              <FileText className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">{totalIssuedDocs} <span className="text-xs font-normal text-slate-400">종</span></div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>참여 기업 수</span>
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">{uniqueCompanies} <span className="text-xs font-normal text-slate-400">개사</span></div>
          </div>
        </div>

        {/* 탭 1: 신청 리드 목록 */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* 검색 바 */}
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="회사명, 담당자명, 연락처 검색..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-sky-500 outline-none"
                />
              </div>
              <div className="text-xs text-slate-500">
                조회 결과: <strong>{filteredOrders.length}</strong>건
              </div>
            </div>

            {/* 테이블 */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3">신청번호 / 일시</th>
                    <th className="px-5 py-3">회사명 (접두사)</th>
                    <th className="px-5 py-3">담당자 (직함)</th>
                    <th className="px-5 py-3">연락처 / 이메일</th>
                    <th className="px-5 py-3">선택 규격</th>
                    <th className="px-5 py-3 text-right">상세</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        데이터를 불러오는 중입니다...
                      </td>
                    </tr>
                  ) : filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        접수된 신청 내역이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => {
                      const dateStr = order.createdAt?.toDate
                        ? order.createdAt.toDate().toLocaleString('ko-KR')
                        : '방금 전';

                      return (
                        <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="font-mono font-bold text-slate-900">{order.orderId || order.id.slice(0, 8)}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{dateStr}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-bold text-slate-900">{order.companyName}</div>
                            <div className="text-[10px] text-sky-600 font-mono">[{order.docPrefix || 'KS'}]</div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-slate-800">{order.managerName}</div>
                            <div className="text-[10px] text-slate-400">{order.department || '-'}</div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-slate-800">{order.phone}</div>
                            <div className="text-[10px] text-slate-400">{order.email}</div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {order.selectedStandards?.map((std) => (
                                <span key={std} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                  {std}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => setSelectedOrder(order)}
                              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition-colors"
                              title="상세보기"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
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

        {/* 탭 2: 규격 배포 상태 관리 */}
        {activeTab === 'standards' && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">규격별 공개 및 무료 발급 상태 통제</h2>
              <p className="text-xs text-slate-500 mt-0.5">비활성화된 규격은 사용자 신청 화면에서 일시적으로 발급이 제한됩니다.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {Object.keys(standardsStatus).map((std) => {
                const isActive = standardsStatus[std];
                const docCount = manifestData.standards[std]?.length || 0;

                return (
                  <div
                    key={std}
                    className="p-4 rounded-xl border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{std}</div>
                      <div className="text-xs text-slate-500 mt-0.5">포함 문서: {docCount}종</div>
                    </div>
                    <button
                      onClick={() => toggleStandardStatus(std)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {isActive ? '공개 중' : '비공개'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 주문 상세 보기 모달 */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">신청 세부 정보</h3>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                닫기
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl">
                <div>
                  <span className="text-slate-400 block">신청번호</span>
                  <strong className="font-mono text-slate-800">{selectedOrder.orderId}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">회사명</span>
                  <strong className="text-slate-800">{selectedOrder.companyName} ({selectedOrder.docPrefix})</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">대표이사</span>
                  <strong className="text-slate-800">{selectedOrder.ceoName || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">개정일자</span>
                  <strong className="text-slate-800">{selectedOrder.revDate || '-'}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block">사업장 주소</span>
                  <span className="text-slate-800">{selectedOrder.companyAddress || '-'}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block">적용 제품군</span>
                  <span className="text-slate-800">{selectedOrder.scopeProducts || '-'}</span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1.5">
                <div className="font-bold text-slate-700 mb-1">담당자 리드 정보</div>
                <div>담당자명: <strong>{selectedOrder.managerName}</strong> ({selectedOrder.department || '-'})</div>
                <div>이메일: <a href={`mailto:${selectedOrder.email}`} className="text-sky-600 underline">{selectedOrder.email}</a></div>
                <div>연락처: <a href={`tel:${selectedOrder.phone}`} className="text-sky-600 underline">{selectedOrder.phone}</a></div>
              </div>

              <div>
                <div className="font-bold text-slate-700 mb-1">발급된 규격 (총 {selectedOrder.totalDocs}개)</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedOrder.selectedStandards?.map(s => (
                    <span key={s} className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold text-[11px]">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### `src/services/docProcessor.js`

```javascript
import PizZip from 'pizzip';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { ref, getBytes } from 'firebase/storage';
import { storage } from '../firebase';
import manifestData from '../../template_manifest.json';

// 기본 표준 부서명 (사용자가 빈칸으로 두었을 때 자동 fallback)
export const DEFAULT_DEPARTMENT_VALUES = {
  '{{DEPT_QA}}': '품질보증팀',
  '{{DEPT_PROD}}': '생산팀',
  '{{DEPT_RND}}': '개발팀',
  '{{DEPT_SALES}}': '영업팀',
  '{{DEPT_PURCHASE}}': '구매자재팀',
  '{{DEPT_ADMIN}}': '경영지원팀',
  '{{DEPT_ENV}}': '환경관리팀',
  '{{DEPT_OHS}}': '안전보건팀',
  '{{DEPT_IT}}': '정보보호팀',
  '{{DEPT_EG}}': '에너지관리팀',
};

/**
 * 부서명으로부터 부서장 명칭 자동 파생 (예: 품질보증팀 -> 품질보증팀장, 경영지원부 -> 경영지원부장)
 */
export function deriveDeptHead(deptName) {
  const clean = String(deptName || '').trim();
  if (!clean) return '';
  if (clean.endsWith('장')) return clean;
  return `${clean}장`;
}

/**
 * replacements 객체에 부서 기본값 및 _HEAD 파생 변수를 자동 확장
 */
export function expandDepartmentReplacements(rawReplacements = {}) {
  const expanded = { ...rawReplacements };
  for (const [deptKey, defaultVal] of Object.entries(DEFAULT_DEPARTMENT_VALUES)) {
    const val = (expanded[deptKey] && String(expanded[deptKey]).trim()) || defaultVal;
    expanded[deptKey] = val;
    const headKey = deptKey.replace('}}', '_HEAD}}');
    if (!expanded[headKey] || !String(expanded[headKey]).trim()) {
      expanded[headKey] = deriveDeptHead(val);
    }
  }
  return expanded;
}

/**
 * 문자열 마지막 한글 글자의 받침(종성) 유무 판별
 * 반환: true(받침 있음), false(받침 없음), null(한글 아님)
 */
function hasKoreanBatchim(str) {
  const trimmed = String(str || '').trim();
  if (!trimmed) return null;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code >= 0xAC00 && code <= 0xD7A3) {
    return (code - 0xAC00) % 28 !== 0;
  }
  return null;
}

/**
 * 치환 직후 뒤따르는 한국어 조사(은/는, 이/가, 을/를, 과/와)를 앞 단어 받침에 맞게 자동 보정
 */
function adjustFollowingParticle(replacedValue, afterText) {
  if (!afterText) return afterText;
  const batchim = hasKoreanBatchim(replacedValue);
  if (batchim === null) return afterText;

  // 1글자 조사 뒤에 공백, 문장 끝, 구두점(, . ) 등)이 오는 경우에만 안전하게 보정
  const m = afterText.match(/^([은는이가을를과와])($|[\s,.)\]'"])/);
  if (!m) return afterText;

  const particle = m[1];
  const mapWithBatchim = { '는': '은', '가': '이', '를': '을', '와': '과' };
  const mapWithoutBatchim = { '은': '는', '이': '가', '을': '를', '과': '와' };
  const fixed = batchim ? (mapWithBatchim[particle] || particle) : (mapWithoutBatchim[particle] || particle);
  if (fixed === particle) return afterText;
  return fixed + afterText.slice(1);
}

function unescapeXml(escaped) {
  return String(escaped)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * DOCX 내부 XML 텍스트 치환 함수 (서식·탭·페이지 번호 필드 100% 보존)
 * <w:p> 전체 텍스트를 첫 번째 <w:t>에 덮어쓰지 않고,
 * {{변수}}가 걸쳐 있는 <w:t> 요소들만 정밀하게 병합·치환합니다.
 */
function replaceXmlText(xmlString, replacements) {
  const entries = Object.entries(replacements).filter(([k, v]) => k && v);
  if (entries.length === 0) return xmlString;

  // 단락 <w:p> 단위로 run 분할 치환 처리
  return xmlString.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, (pBlock) => {
    const tRegex = /<w:t((?:\s[^>]*)?)>([\s\S]*?)<\/w:t>/g;
    const tokens = [];
    let match;

    while ((match = tRegex.exec(pBlock)) !== null) {
      tokens.push({
        attrs: match[1],
        text: unescapeXml(match[2]),
        modified: false
      });
    }

    if (tokens.length === 0) return pBlock;

    const initialFullText = tokens.map(t => t.text).join('');
    const hasTarget = entries.some(([k]) => initialFullText.includes(k));
    if (!hasTarget) return pBlock;

    let anyChanged = false;

    for (const [k, v] of entries) {
      let searchFrom = 0;
      while (true) {
        const fullText = tokens.map(t => t.text).join('');
        const pos = fullText.indexOf(k, searchFrom);
        if (pos === -1) break;

        const matchStart = pos;
        const matchEnd = pos + k.length;

        let cursor = 0;
        let replaced = false;
        let lastAffectedIdx = -1;
        for (let ti = 0; ti < tokens.length; ti++) {
          const tok = tokens[ti];
          const tStart = cursor;
          const tEnd = cursor + tok.text.length;
          cursor = tEnd;

          // 변수 범위에 포함되지 않는 <w:t>(예: 페이지 번호 등)는 건드리지 않음
          if (tEnd <= matchStart || tStart >= matchEnd) {
            continue;
          }

          const localStart = Math.max(0, matchStart - tStart);
          const localEnd = Math.min(tok.text.length, matchEnd - tStart);

          if (!replaced) {
            const afterPart = adjustFollowingParticle(v, tok.text.slice(localEnd));
            tok.text = tok.text.slice(0, localStart) + v + afterPart;
            replaced = true;
          } else {
            const afterPart = (tEnd >= matchEnd) ? adjustFollowingParticle(v, tok.text.slice(localEnd)) : tok.text.slice(localEnd);
            tok.text = tok.text.slice(0, localStart) + afterPart;
          }
          tok.modified = true;
          anyChanged = true;
          lastAffectedIdx = ti;
        }

        // 치환 직후 문자가 다음 <w:t>에 있는 경우에도 한국어 조사 자동 보정
        if (lastAffectedIdx !== -1) {
          const lastTok = tokens[lastAffectedIdx];
          if (lastTok.text.endsWith(v) || lastTok.text === '') {
            for (let nj = lastAffectedIdx + 1; nj < tokens.length; nj++) {
              if (tokens[nj].text.length > 0) {
                const fixedNext = adjustFollowingParticle(v, tokens[nj].text);
                if (fixedNext !== tokens[nj].text) {
                  tokens[nj].text = fixedNext;
                  tokens[nj].modified = true;
                }
                break;
              }
            }
          }
        }

        searchFrom = pos + v.length;
      }
    }

    if (!anyChanged) return pBlock;

    let idx = 0;
    return pBlock.replace(/<w:t((?:\s[^>]*)?)>([\s\S]*?)<\/w:t>/g, (fullMatch) => {
      const tok = tokens[idx++];
      if (!tok.modified) {
        return fullMatch;
      }
      const needsPreserve = tok.text.length > 0 && (/^\s|\s$/.test(tok.text));
      const safeAttrs = needsPreserve && !tok.attrs.includes('xml:space')
        ? `${tok.attrs} xml:space="preserve"`
        : tok.attrs;
      return `<w:t${safeAttrs}>${escapeXml(tok.text)}</w:t>`;
    });
  });
}

function escapeXml(unsafe) {
  return String(unsafe).replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

/**
 * Excel sharedStrings.xml 및 Sheet XML 텍스트 치환 함수 (서식 100% 보존)
 */
function replaceExcelXmlText(xmlString, replacements) {
  let modifiedXml = xmlString;

  // 1. <si> (shared string item) 요소 단위 치환
  modifiedXml = modifiedXml.replace(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g, (siBlock) => {
    const hasTarget = Object.keys(replacements).some(k => siBlock.includes(k));
    if (!hasTarget) return siBlock;

    let tValues = [];
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let match;
    while ((match = tRegex.exec(siBlock)) !== null) {
      tValues.push(match[1]);
    }

    let combinedText = tValues.join('');
    let changed = false;

    for (const [k, v] of Object.entries(replacements)) {
      if (k && v && combinedText.includes(k)) {
        combinedText = combinedText.replaceAll(k, v);
        changed = true;
      }
    }

    if (!changed) return siBlock;

    return `<si><t xml:space="preserve">${escapeXml(combinedText)}</t></si>`;
  });

  // 2. 단독 <t> 태그 fallback 치환
  for (const [k, v] of Object.entries(replacements)) {
    if (k && v && modifiedXml.includes(k)) {
      modifiedXml = modifiedXml.replaceAll(k, escapeXml(v));
    }
  }

  return modifiedXml;
}

/**
 * 선택된 규격과 업종(industryCode)에 대해 실제 발급될 문서 목록을 계산 (오버라이드 + 신규 추가 반영, 미구축 업종 방어)
 */
export function resolveTargetFiles(selectedStandards = [], industryCode = null) {
  const targetFiles = [];
  const industryBucket = (industryCode && manifestData.industryOverrides?.[industryCode]) || {};

  for (const std of selectedStandards) {
    const stdOverrides = Array.isArray(industryBucket[std]) ? industryBucket[std] : [];
    const overrideMap = {};
    for (const ov of stdOverrides) {
      if (ov.docCode) {
        overrideMap[ov.docCode] = ov;
      }
    }

    const files = manifestData.standards?.[std] || [];
    const usedOverrideCodes = new Set();
    for (const f of files) {
      if (f.docCode && overrideMap[f.docCode]) {
        usedOverrideCodes.add(f.docCode);
        targetFiles.push({
          standard: std,
          ...overrideMap[f.docCode]
        });
      } else {
        targetFiles.push({
          standard: std,
          ...f
        });
      }
    }

    // 업종 폴더에만 새로 추가된 전용 문서/양식도 자동 포함 (업종별 하드코딩 없음)
    for (const ov of stdOverrides) {
      if (!ov.docCode || !usedOverrideCodes.has(ov.docCode)) {
        targetFiles.push({
          standard: std,
          ...ov
        });
      }
    }
  }

  return targetFiles;
}

/**
 * 선택된 규격의 문서들을 Firebase Storage에서 받아와 메모리에서 일괄 치환 후 단일 ZIP으로 다운로드
 */
export async function generateAndDownloadDocuments({
  selectedStandards,
  replacements,
  companyName = "기업",
  industryCode = null,
  onProgress = () => {}
}) {
  // 부서 변수 기본값 및 _HEAD 부서장 명칭 자동 확장
  const finalReplacements = expandDepartmentReplacements(replacements);
  const zip = new JSZip();

  // 1. 매니페스트에서 선택된 규격 및 업종 오버라이드를 반영한 최종 파일 목록 구성
  const targetFiles = resolveTargetFiles(selectedStandards, industryCode);

  const total = targetFiles.length;
  if (total === 0) {
    throw new Error("선택된 규격에 해당하는 템플릿 문서가 없습니다.");
  }

  // 2. 파일별 순차 다운로드 & 치환
  for (let i = 0; i < total; i++) {
    const item = targetFiles[i];
    const isExcel = item.fileName.toLowerCase().endsWith('.xlsx') || item.fileName.toLowerCase().endsWith('.xls') || item.fileType === 'EXCEL';
    const isWord = !isExcel;

    onProgress({
      current: i + 1,
      total,
      currentFile: item.fileName,
      standard: item.standard,
      fileType: isExcel ? 'EXCEL' : 'WORD',
      percent: Math.round(((i + 1) / total) * 90)
    });

    try {
      // Firebase Storage에서 원본 파일 다운로드 (ArrayBuffer)
      const storageFileRef = ref(storage, item.storagePath);
      const arrayBuffer = await getBytes(storageFileRef);

      let outputBuffer = arrayBuffer;

      // Word(.docx) 또는 Excel(.xlsx) OpenXML 치환 처리
      if (isWord || isExcel) {
        const pizZip = new PizZip(arrayBuffer);
        const fileNames = Object.keys(pizZip.files);

        for (const fname of fileNames) {
          if (isWord && fname.startsWith('word/') && (fname.endsWith('.xml') || fname.endsWith('.rels'))) {
            const content = pizZip.file(fname).asText();
            const replaced = replaceXmlText(content, finalReplacements);
            pizZip.file(fname, replaced);
          } else if (isExcel && fname.startsWith('xl/') && (fname.endsWith('.xml') || fname.endsWith('.rels'))) {
            const content = pizZip.file(fname).asText();
            const replaced = replaceExcelXmlText(content, finalReplacements);
            pizZip.file(fname, replaced);
          }
        }

        outputBuffer = pizZip.generate({
          type: 'uint8array',
          compression: 'DEFLATE'
        });
      }

      // 치환된 파일명 결정
      let outputFileName = item.fileName;
      for (const [k, v] of Object.entries(replacements)) {
        if (k && v) {
          outputFileName = outputFileName.replaceAll(k, v);
        }
      }
      if (replacements['{{DOC_PREFIX}}'] && outputFileName.includes('KW1')) {
        outputFileName = outputFileName.replaceAll('KW1', replacements['{{DOC_PREFIX}}']);
      }

      // JSZip에 규격별 디렉터리 경로로 추가
      const zipFolderPath = item.category ? `${item.standard}/${item.category}` : item.standard;
      zip.folder(zipFolderPath).file(outputFileName, outputBuffer);

    } catch (err) {
      console.error(`[오류] ${item.fileName} 처리 중 실패:`, err);
    }
  }

  onProgress({
    current: total,
    total,
    currentFile: "ZIP 압축 생성 중...",
    percent: 95
  });

  // 3. 최종 ZIP 생성 및 자동 다운로드
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const cleanCompanyName = companyName.replace(/[\/\\:*?"<>|]/g, '_').trim() || "회사";
  const zipFileName = `${cleanCompanyName}_ISO표준문서_일괄발급_${new Date().toISOString().slice(0, 10)}.zip`;

  saveAs(zipBlob, zipFileName);

  onProgress({
    current: total,
    total,
    currentFile: "완료",
    percent: 100
  });

  return { total, zipFileName };
}
```

---

## 3. 설정 및 백엔드/동기화 스크립트 코드

### `package.json`

```json
{
  "name": "iso-document-web",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "docxtemplater": "^3.57.0",
    "file-saver": "^2.0.5",
    "firebase": "^11.3.1",
    "jszip": "^3.10.1",
    "lucide-react": "^0.475.0",
    "pizzip": "^3.1.8",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^7.1.5"
  },
  "devDependencies": {
    "@types/file-saver": "^2.0.7",
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.5.1",
    "tailwindcss": "^3.4.17",
    "vite": "^6.1.0"
  }
}
```

### `vite.config.js`

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  }
})
```

### `tailwind.config.js`

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#e0effe',
          500: '#0284c7',
          600: '#0369a1',
          700: '#075985',
          900: '#0c4a6e',
        }
      }
    },
  },
  plugins: [],
}
```

### `postcss.config.js`

```javascript
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

### `firebase_config.py`

```python
import os
import json
import firebase_admin
from firebase_admin import credentials, firestore, storage, auth

# 기본 서비스 계정 키 파일 경로 (프로젝트 루트의 serviceAccountKey.json)
DEFAULT_CRED_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "serviceAccountKey.json")

class FirebaseManager:
    """
    Firebase Admin SDK 연동 및 관리를 위한 클래스
    """
    _instance = None
    _initialized = False

    def __new__(cls, *args, **kwargs):
        if not cls._instance:
            cls._instance = super(FirebaseManager, cls).__new__(cls)
        return cls._instance

    def __init__(self, cred_path: str = DEFAULT_CRED_PATH, storage_bucket: str = None):
        if not self._initialized:
            self.cred_path = cred_path
            
            # project_id 읽기
            self.project_id = None
            if os.path.exists(self.cred_path):
                try:
                    with open(self.cred_path, 'r', encoding='utf-8') as f:
                        key_data = json.load(f)
                        self.project_id = key_data.get('project_id')
                except Exception:
                    pass

            # storage_bucket 미지정 시 기본값 자동 설정 (우선순위: 인자 > 환경변수 > <project_id>.firebasestorage.app)
            if storage_bucket:
                self.storage_bucket = storage_bucket
            elif os.environ.get('FIREBASE_STORAGE_BUCKET'):
                self.storage_bucket = os.environ.get('FIREBASE_STORAGE_BUCKET')
            elif self.project_id:
                self.storage_bucket = f"{self.project_id}.firebasestorage.app"
            else:
                self.storage_bucket = None

            self.app = None
            self.db = None
            self.bucket = None
            self._init_firebase()
            FirebaseManager._initialized = True

    def _init_firebase(self):
        try:
            if not firebase_admin._apps:
                if not os.path.exists(self.cred_path):
                    print(f"[경고] Firebase 인증 키 파일이 존재하지 않습니다: {self.cred_path}")
                    print("Firebase Console에서 다운로드한 'serviceAccountKey.json' 파일을 해당 경로에 배치해 주세요.")
                    return

                cred = credentials.Certificate(self.cred_path)
                options = {}
                if self.storage_bucket:
                    options['storageBucket'] = self.storage_bucket

                self.app = firebase_admin.initialize_app(cred, options)
                print(f"[성공] Firebase Admin SDK가 성공적으로 초기화되었습니다. (Project: {self.project_id}, Bucket: {self.storage_bucket})")

            # Firestore 및 Storage 클라이언트 초기화
            self.db = firestore.client()
            if self.storage_bucket:
                self.bucket = storage.bucket()

        except Exception as e:
            print(f"[오류] Firebase 초기화 중 오류 발생: {e}")

    def get_db(self):
        """Firestore DB 클라이언트 반환"""
        if not self.db and firebase_admin._apps:
            self.db = firestore.client()
        return self.db

    def get_storage_bucket(self):
        """Cloud Storage Bucket 반환"""
        if not self.bucket and firebase_admin._apps:
            self.bucket = storage.bucket()
        return self.bucket

# 싱글톤 인스턴스 편의 함수
def get_firebase():
    return FirebaseManager()
```

### `upload_templates.py`

```python
import os
import re
import sys
import json
import argparse
from datetime import datetime
from google.cloud import firestore as g_firestore
from firebase_config import FirebaseManager

# Windows 콘솔 한글 인코딩 처리
if sys.platform.startswith('win'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

# 업로드 제외 파일 패턴
IGNORE_PREFIXES = ('~$', '.')

# 업종 마스터 로드 (Single Source of Truth: industries_master.json)
MASTER_JSON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "industries_master.json")
with open(MASTER_JSON_PATH, "r", encoding="utf-8") as _mf:
    _MASTER_CONFIG = json.load(_mf)

INDUSTRY_GROUPS = _MASTER_CONFIG.get("groups", [])
INDUSTRY_MASTER = _MASTER_CONFIG.get("industries", [])
INDUSTRY_BY_ID = {item["id"]: item for item in INDUSTRY_MASTER}


def classify_document_meta(file_name: str, file_type: str):
    """파일명으로부터 문서번호(docCode), 문서분류(docCategory), 프로세스 그룹(processGroup) 자동 추출"""
    m = re.search(r'((?:QM|EM|OH|IS|AB|EG)-(\d+)(?:-(W?\d+))?)', file_name)
    doc_code = m.group(1) if m else ""
    num_part = (m.group(2) or "") if m else ""
    sub_part = (m.group(3) or "") if m else ""

    if file_type == "EXCEL":
        doc_category = "실무양식"
    elif "매뉴얼" in file_name or num_part == "001":
        doc_category = "매뉴얼"
    elif "프로세스" in file_name and num_part in ("100", "200", "300", "400"):
        doc_category = "프로세스"
    elif sub_part.startswith("W") or "지침" in file_name or "시나리오" in file_name:
        doc_category = "지침서"
    elif "서약서" in file_name or "동의서" in file_name:
        doc_category = "실무양식"
    else:
        doc_category = "절차서"

    if not num_part or num_part.startswith("0"):
        process_group = "공통(000)"
    elif num_part.startswith("1"):
        process_group = "기획(100)"
    elif num_part.startswith("2"):
        process_group = "실행(200)"
    elif num_part.startswith("3"):
        process_group = "점검(300)"
    elif num_part.startswith("4"):
        process_group = "개선(400)"
    else:
        process_group = "기타"

    return doc_code, doc_category, process_group


def determine_track_and_industry(industry_folder: str, standard: str, file_name: str):
    """업종 폴더명 및 규격명을 기반으로 트랙, 업종ID, 업종명, 업종범위(COMMON/INDUSTRY_SPECIFIC) 동적 매핑"""
    # original_doc/<industry_id>/<standard>/... 구조의 업종 특화 문서 자동 분류 (11개 업종 하드코딩 없이 인식)
    if industry_folder != "common":
        ind_meta = INDUSTRY_BY_ID.get(industry_folder)
        ind_name = ind_meta["displayName"] if ind_meta else industry_folder
        track = "IATF" if standard == "IATF 16949" else "ISO"
        return track, [industry_folder], [ind_name], "INDUSTRY_SPECIFIC"

    # common/<standard>/ 문서는 industries_master.json의 availableStandards를 기준으로 동적 연결
    track = "IATF" if standard == "IATF 16949" else "ISO"
    matched = [item for item in INDUSTRY_MASTER if standard in item.get("availableStandards", [])]
    if not matched:
        matched = INDUSTRY_MASTER
    industry_codes = [item["id"] for item in matched]
    industries = [item["displayName"] for item in matched]
    industry_scope = "INDUSTRY_SPECIFIC" if standard == "IATF 16949" else "COMMON"
    return track, industry_codes, industries, industry_scope


def find_documents(base_dir: str):
    """
    base_dir 내의 모든 문서 파일(.docx, .doc, .xlsx, .xls)을 탐색합니다.
    임시 파일 (~$로 시작) 및 숨김 파일은 제외합니다.
    """
    doc_files = []
    if not os.path.exists(base_dir):
        print(f"[오류] 지정된 디렉터리가 존재하지 않습니다: {base_dir}")
        return doc_files

    for root, _, files in os.walk(base_dir):
        for file in files:
            if file.startswith(IGNORE_PREFIXES):
                continue
            lower_file = file.lower()
            if not lower_file.endswith(('.docx', '.doc', '.xlsx', '.xls')):
                continue

            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, base_dir)
            storage_rel_path = rel_path.replace("\\", "/")
            
            path_parts = rel_path.split(os.sep)
            if len(path_parts) >= 3:
                industry_folder = path_parts[0]
                standard = path_parts[1]
                category = "/".join(path_parts[2:-1]) if len(path_parts) > 3 else ""
            else:
                industry_folder = "common"
                standard = path_parts[0] if len(path_parts) > 1 else "General"
                category = ""

            file_type = "EXCEL" if lower_file.endswith(('.xlsx', '.xls')) else "WORD"
            track, industry_codes, industries, industry_scope = determine_track_and_industry(industry_folder, standard, file)
            doc_code, doc_category, process_group = classify_document_meta(file, file_type)

            doc_files.append({
                "local_path": full_path,
                "rel_path": storage_rel_path,
                "industry_folder": industry_folder,
                "standard": standard,
                "track": track,
                "industry_codes": industry_codes,
                "industries": industries,
                "industry_scope": industry_scope,
                "category": category,
                "doc_code": doc_code,
                "doc_category": doc_category,
                "process_group": process_group,
                "file_name": file,
                "file_type": file_type,
                "size_bytes": os.path.getsize(full_path)
            })

    return doc_files

def get_content_type(file_name: str) -> str:
    lower = file_name.lower()
    if lower.endswith('.docx'):
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif lower.endswith('.xlsx'):
        return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    elif lower.endswith('.doc'):
        return "application/msword"
    elif lower.endswith('.xls'):
        return "application/vnd.ms-excel"
    return "application/octet-stream"

def upload_templates(
    base_dir: str = "original_doc",
    storage_bucket: str = None,
    sync_firestore: bool = True,
    dry_run: bool = False
):
    print("=" * 60)
    print("      ISO/IATF 2단계 트랙·업종 통합 업로드 도구")
    print("=" * 60)
    
    # 1. 파일 목록 탐색
    print(f"[*] 문서 탐색 디렉터리: {os.path.abspath(base_dir)}")
    documents = find_documents(base_dir)
    total_count = len(documents)

    if total_count == 0:
        print("[!] 업로드할 대상 문서가 없습니다.")
        return

    print(f"[+] 총 {total_count}개의 유효한 템플릿 문서(Word + Excel)를 발견했습니다.")
    
    # 규격별 및 파일타입별 통계 집계
    standards_summary = {}
    word_count = 0
    excel_count = 0

    for doc in documents:
        std_key = f"{doc['industry_folder']}/{doc['standard']}"
        ftype = doc["file_type"]
        if ftype == "WORD":
            word_count += 1
        else:
            excel_count += 1

        if std_key not in standards_summary:
            standards_summary[std_key] = {"WORD": 0, "EXCEL": 0, "TOTAL": 0, "TRACK": doc["track"]}
        standards_summary[std_key][ftype] += 1
        standards_summary[std_key]["TOTAL"] += 1
    
    print("\n[트랙 및 규격별 문서 현황]")
    print(f" - 전체 자산: {total_count}개 (워드 DOCX: {word_count}개 / 엑셀 XLSX: {excel_count}개)")
    print("-" * 60)
    for std, counts in sorted(standards_summary.items()):
        print(f" - [{counts['TRACK']:<4}] {std:<15}: 총 {counts['TOTAL']:>3}개 (워드: {counts['WORD']:>2}개, 엑셀: {counts['EXCEL']:>2}개)")
    print("-" * 60)

    if dry_run:
        print("\n[알림] --dry-run 모드이므로 실제 업로드 및 DB 저장을 수행하지 않습니다.")
        return

    # 2. Firebase 초기화
    fb = FirebaseManager(storage_bucket=storage_bucket)
    bucket = fb.get_storage_bucket()
    db = fb.get_db() if sync_firestore else None

    if not bucket:
        print(f"[오류] Firebase Storage 버킷을 연결할 수 없습니다. (Bucket: {fb.storage_bucket})")
        return

    print(f"\n[*] 대상 Storage 버킷: {bucket.name}")
    print("[*] 업로드를 시작합니다...\n")

    success_count = 0
    fail_count = 0
    manifest_data = {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "schema_version": _MASTER_CONFIG.get("schemaVersion", "2026.3-master-groups"),
        "total_count": total_count,
        "word_count": word_count,
        "excel_count": excel_count,
        "tracks": {
            "IATF": ["IATF 16949"],
            "ISO": ["ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 37001", "ISO 50001"]
        },
        "groups": INDUSTRY_GROUPS,
        "industries": INDUSTRY_MASTER,
        "standards": {},
        "industryOverrides": {}
    }

    # 2-1. Firestore `industries` 업종 마스터 컬렉션 동기화 (11개 업종 + common 베이스)
    if db:
        print("[*] Firestore `industries` 업종 마스터 컬렉션 동기화 중...")
        for idx, ind in enumerate(INDUSTRY_MASTER, 1):
            ind_id = ind["id"]
            ind_doc_count = sum(1 for d in documents if ind_id in d["industry_codes"])
            ind_override_count = sum(1 for d in documents if d["industry_folder"] == ind_id)
            db.collection("industries").document(ind_id).set({
                **ind,
                "industryCode": ind_id,
                "displayOrder": idx,
                "docCount": ind_doc_count,
                "overrideCount": ind_override_count,
                "categories": ["매뉴얼", "프로세스", "절차서", "지침서", "실무양식"],
                "updatedAt": g_firestore.SERVER_TIMESTAMP,
            }, merge=True)

        # 공통 베이스 메타 문서 동기화
        common_doc_count = sum(1 for d in documents if d["industry_folder"] == "common")
        db.collection("industries").document("common").set({
            "id": "common",
            "group": "BASE",
            "categoryLarge": "공통 마스터 베이스",
            "categoryMedium": "제조·공통 표준 템플릿",
            "displayName": "공통 마스터(Base)",
            "iatfMode": "optional",
            "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 37001", "ISO 50001"],
            "isActive": True,
            "docCount": common_doc_count,
            "overrideCount": 0,
            "updatedAt": g_firestore.SERVER_TIMESTAMP,
        }, merge=True)
        print(f"[+] `industries` 컬렉션 {len(INDUSTRY_MASTER)}개 업종 + common 마스터 동기화 완료.\n")

    # 3. 파일 업로드 및 메타데이터 기록
    for i, doc in enumerate(documents, 1):
        storage_dest_path = f"templates/{doc['rel_path']}"
        print(f"[{i:03d}/{total_count:03d}] [{doc['file_type']}] 업로드 중: {doc['rel_path']} ... ", end="", flush=True)

        try:
            # 3-1. Firebase Storage 업로드
            blob = bucket.blob(storage_dest_path)
            content_type = get_content_type(doc["file_name"])
            blob.upload_from_filename(doc["local_path"], content_type=content_type)

            # 3-2. Firestore DB 저장 (업종/규격 계층 확장 스키마)
            if db:
                safe_doc_id = f"{doc['industry_folder']}__{doc['standard']}__{doc['file_name']}".replace("/", "_").replace(" ", "_")
                doc_ref = db.collection("templates").document(safe_doc_id)
                doc_ref.set({
                    "industryFolder": doc["industry_folder"],
                    "standard": doc["standard"],
                    "track": doc["track"],
                    "industryCodes": doc["industry_codes"],
                    "industries": doc["industries"],
                    "industryScope": doc["industry_scope"],
                    "category": doc["category"],
                    "docCode": doc["doc_code"],
                    "docCategory": doc["doc_category"],
                    "processGroup": doc["process_group"],
                    "fileName": doc["file_name"],
                    "storagePath": storage_dest_path,
                    "fileSize": doc["size_bytes"],
                    "fileType": doc["file_type"],
                    "contentType": content_type,
                    "supportsDeptVariables": True,
                    "version": "2026.2",
                    "updatedAt": g_firestore.SERVER_TIMESTAMP
                }, merge=True)

            # 3-3. 매니페스트 구조화 (기존 하위호환 유지 + 업종 전용 오버라이드 분리)
            manifest_item = {
                "fileName": doc["file_name"],
                "track": doc["track"],
                "industryCodes": doc["industry_codes"],
                "industries": doc["industries"],
                "industryScope": doc["industry_scope"],
                "category": doc["category"],
                "docCode": doc["doc_code"],
                "docCategory": doc["doc_category"],
                "processGroup": doc["process_group"],
                "storagePath": storage_dest_path,
                "fileSize": doc["size_bytes"],
                "fileType": doc["file_type"]
            }

            std = doc["standard"]
            ind_folder = doc["industry_folder"]
            if ind_folder != "common":
                if ind_folder not in manifest_data["industryOverrides"]:
                    manifest_data["industryOverrides"][ind_folder] = {}
                if std not in manifest_data["industryOverrides"][ind_folder]:
                    manifest_data["industryOverrides"][ind_folder][std] = []
                manifest_data["industryOverrides"][ind_folder][std].append(manifest_item)
            else:
                if std not in manifest_data["standards"]:
                    manifest_data["standards"][std] = []
                manifest_data["standards"][std].append(manifest_item)

            print("[성공]")
            success_count += 1

        except Exception as e:
            print(f"[실패] ({e})")
            fail_count += 1

    # 4. JSON 매니페스트 로컬 저장 및 Storage 업로드
    manifest_path = "template_manifest.json"
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest_data, f, ensure_ascii=False, indent=2)
    print(f"\n[+] 로컬 매니페스트 생성 완료: {manifest_path}")

    try:
        manifest_blob = bucket.blob("templates/manifest.json")
        manifest_blob.upload_from_filename(manifest_path, content_type="application/json")
        print("[+] Storage 매니페스트 업로드 완료: templates/manifest.json")
    except Exception as e:
        print(f"[경고] Storage 매니페스트 업로드 실패: {e}")

    # 5. 최종 결과 출력
    print("\n" + "=" * 60)
    print(f" 업로드 완료 요약: 총 {total_count}개 중 성공 {success_count}개 / 실패 {fail_count}개")
    print("=" * 60)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="ISO/IATF 문서 템플릿 Firebase Storage 및 Firestore 일괄 업로드")
    parser.add_argument("--dir", default="original_doc", help="업로드할 로컬 문서 디렉터리 (기본값: original_doc)")
    parser.add_argument("--bucket", default=None, help="Firebase Storage 버킷명")
    parser.add_argument("--no-firestore", action="store_true", help="Firestore 메타데이터 동기화 비활성화")
    parser.add_argument("--dry-run", action="store_true", help="실제 업로드 없이 탐색된 파일 목록만 출력")

    args = parser.parse_args()

    upload_templates(
        base_dir=args.dir,
        storage_bucket=args.bucket,
        sync_firestore=not args.no_firestore,
        dry_run=args.dry_run
    )
```

---

## 4. 산업군(`industries`) 데이터 및 매니페스트 스키마

### 4.1 산업군 마스터 설정 (`industries_master.json` 전체)

```json
{
  "schemaVersion": "2026.3-master-groups",
  "groups": [
    {
      "code": "A",
      "name": "Group A. 자동차 직접 연관 제조군",
      "shortName": "자동차 제조군",
      "iatfMode": "required",
      "badge": "IATF 16949 필수·권장",
      "description": "완성차 및 1·2차 협력사 제조 공법별 IATF 16949 코어 + AIAG CQI 연계"
    },
    {
      "code": "B",
      "name": "Group B. 하이브리드·연계 산업군",
      "shortName": "하이브리드·연계",
      "iatfMode": "optional",
      "badge": "ISO 9001 기본 / IATF 선택",
      "description": "ISO 9001 기본 제공 + 차량용 전장·배터리·소재 납품 시 IATF 16949 선택 개방"
    },
    {
      "code": "C",
      "name": "Group C. 비자동차 독립 산업군",
      "shortName": "비자동차 독립",
      "iatfMode": "disabled",
      "badge": "ISO 9001 단독 (IATF 제외)",
      "description": "비자동차 산업 특화 ISO 9001 기반 + 환경·안전·보안·부패방지 통합"
    }
  ],
  "industries": [
    {
      "id": "auto_machining",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "정밀기계가공 (선반/밀링/CNC)",
      "displayName": "자동차·정밀기계가공",
      "iatfMode": "required",
      "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 50001", "ISO 27001"],
      "defaultStandards": ["IATF 16949"],
      "defaultDocPrefix": "KM",
      "defaultScope": "자동차 및 산업기계용 정밀 금속 절삭·CNC 가공 부품의 제조",
      "cqiTags": ["CNC/절삭", "SPC/MSA", "PPAP"],
      "baseFolder": "common",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "생산팀",
        "rnd": "개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_casting",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "주조 / 다이캐스팅",
      "displayName": "자동차·주조/다이캐스팅",
      "iatfMode": "required",
      "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 50001", "ISO 27001"],
      "defaultStandards": ["IATF 16949"],
      "defaultDocPrefix": "KC",
      "defaultScope": "자동차용 알루미늄·주철 주조 및 다이캐스팅 부품의 제조",
      "cqiTags": ["CQI-9 열처리", "CQI-27 주조"],
      "baseFolder": "auto_casting",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "주조생산팀",
        "rnd": "금형·보전기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_injection",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "플라스틱 사출·고무성형",
      "displayName": "자동차·플라스틱 사출·고무성형",
      "iatfMode": "required",
      "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 50001", "ISO 27001"],
      "defaultStandards": ["IATF 16949"],
      "defaultDocPrefix": "KP",
      "defaultScope": "자동차 내외장용 플라스틱 사출 성형 및 고무(엘라스토머) 성형 부품의 제조",
      "cqiTags": ["CQI-23 몰딩", "제습건조·분쇄재"],
      "baseFolder": "auto_injection",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "사출·성형생산팀",
        "rnd": "금형개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_press_welding",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "프레스 / 판금 / 용접",
      "displayName": "자동차·프레스/판금/용접",
      "iatfMode": "required",
      "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 50001", "ISO 27001"],
      "defaultStandards": ["IATF 16949"],
      "defaultDocPrefix": "KW",
      "defaultScope": "자동차 차체·샤시용 프레스 성형, 판금 및 용접 조립 부품의 제조",
      "cqiTags": ["CQI-15 용접"],
      "baseFolder": "auto_press_welding",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "프레스·용접팀",
        "rnd": "생산기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_plating_coating",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "표면처리 / 도금 / 도장",
      "displayName": "자동차·표면처리/도금/도장",
      "iatfMode": "required",
      "availableStandards": ["IATF 16949", "ISO 9001", "ISO 14001", "ISO 45001", "ISO 50001", "ISO 27001"],
      "defaultStandards": ["IATF 16949"],
      "defaultDocPrefix": "KS",
      "defaultScope": "자동차 부품용 금속 표면처리, 전기도금 및 분체·액체 도장 가공",
      "cqiTags": ["CQI-11 도금", "CQI-12 도장"],
      "baseFolder": "auto_plating_coating",
      "isActive": false,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "표면처리생산팀",
        "rnd": "공정기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "it_software",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "IT / 소프트웨어 (SI·SaaS·임베디드)",
      "displayName": "IT·소프트웨어",
      "iatfMode": "optional",
      "availableStandards": ["ISO 9001", "IATF 16949", "ISO 27001", "ISO 14001", "ISO 45001", "ISO 50001"],
      "defaultStandards": ["ISO 9001", "ISO 27001"],
      "defaultDocPrefix": "KI",
      "defaultScope": "클라우드 기반 소프트웨어 개발, SI 구축, 임베디드 SW 및 IT 플랫폼 운영 서비스",
      "cqiTags": ["SI/SaaS", "ASPICE 연계 가능"],
      "baseFolder": "it_software",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "QA·품질보증팀",
        "prod": "개발·운영팀",
        "rnd": "R&D·아키텍처팀",
        "sales": "사업·고객지원팀",
        "purchase": "구매·외주관리팀",
        "admin": "경영지원팀",
        "env": "환경·ESG팀",
        "ohs": "안전보건팀",
        "it": "정보보호·인프라팀",
        "eg": "데이터센터·에너지팀"
      }
    },
    {
      "id": "elec_battery",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "전기·전자·이차전지 부품",
      "displayName": "전기·전자·이차전지 부품",
      "iatfMode": "optional",
      "availableStandards": ["ISO 9001", "IATF 16949", "ISO 27001", "ISO 14001", "ISO 45001", "ISO 50001"],
      "defaultStandards": ["ISO 9001"],
      "defaultDocPrefix": "KE",
      "defaultScope": "전장 부품, PCB 제어 모듈 및 이차전지용 정밀 전자 부품의 설계 및 제조",
      "cqiTags": ["ESD/MSL 관리", "CQI-17 솔더링", "이차전지·고전압"],
      "baseFolder": "elec_battery",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "SMT·제조운영팀",
        "rnd": "회로·전장개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "chem_material",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "화학 / 정밀소재",
      "displayName": "화학·정밀소재",
      "iatfMode": "optional",
      "availableStandards": ["ISO 9001", "IATF 16949", "ISO 27001", "ISO 14001", "ISO 45001", "ISO 50001"],
      "defaultStandards": ["ISO 9001", "ISO 14001", "ISO 45001"],
      "defaultDocPrefix": "KH",
      "defaultScope": "정밀 화학 제품, 기능성 고분자 소재 및 배터리·산업용 원재료의 제조",
      "cqiTags": ["화학물질/MSDS", "배치(Batch)·COA", "Bulk PPAP"],
      "baseFolder": "chem_material",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질분석팀",
        "prod": "생산·배합팀",
        "rnd": "소재연구소",
        "sales": "영업팀",
        "purchase": "원료구매팀",
        "admin": "경영지원팀",
        "env": "환경안전팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "construction",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "건설 / 전문건설 시공",
      "displayName": "건설·시공",
      "iatfMode": "disabled",
      "availableStandards": ["ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 37001", "ISO 50001"],
      "defaultStandards": ["ISO 9001", "ISO 14001", "ISO 45001"],
      "defaultDocPrefix": "KC",
      "defaultScope": "건축·토목 구조물의 시공, 전문건설 공사 및 부대시설 설치 엔지니어링",
      "cqiTags": ["시공검측(ITP)", "중대재해·PTW", "건설환경"],
      "baseFolder": "construction",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질안전팀",
        "prod": "공사팀(현장시공)",
        "rnd": "공무·기술팀",
        "sales": "영업·견적팀",
        "purchase": "자재·외주팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "food_bio",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "식품 / 화장품 / 바이오",
      "displayName": "식품·화장품·바이오",
      "iatfMode": "disabled",
      "availableStandards": ["ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 37001", "ISO 50001"],
      "defaultStandards": ["ISO 9001"],
      "defaultDocPrefix": "KB",
      "defaultScope": "식품·건강기능식품·화장품 및 바이오 소재의 연구개발, 제조 및 위생 품질관리",
      "cqiTags": ["위생/HACCP 연계", "GMP·이물(CCP)", "모의회수(Recall)"],
      "baseFolder": "food_bio",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질·위생관리팀",
        "prod": "생산·조제팀",
        "rnd": "연구개발팀",
        "sales": "영업·마케팅팀",
        "purchase": "원부자재구매팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "logistics_service",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "물류 / 유통 / 전문서비스",
      "displayName": "물류·유통·전문서비스",
      "iatfMode": "disabled",
      "availableStandards": ["ISO 9001", "ISO 14001", "ISO 45001", "ISO 27001", "ISO 37001", "ISO 50001"],
      "defaultStandards": ["ISO 9001"],
      "defaultDocPrefix": "KL",
      "defaultScope": "물류 창고 운영, 운송·유통 관리 및 B2B 전문 서비스 제공",
      "cqiTags": ["물류SLA", "콜드체인/창고"],
      "baseFolder": "logistics_service",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질·CS팀",
        "prod": "물류·운영팀",
        "rnd": "프로세스기획팀",
        "sales": "영업·고객관리팀",
        "purchase": "협력사·조달팀",
        "admin": "경영지원팀",
        "env": "친환경물류팀",
        "ohs": "안전보건팀",
        "it": "정보보호·WMS팀",
        "eg": "에너지관리팀"
      }
    }
  ]
}
```

### 4.2 문서 매니페스트 JSON 스키마 샘플 (`template_manifest.json` 발췌 — 전체 목록 생략)

```json
{
  "generated_at": "2026-12-06T12:43:23.556355Z",
  "schema_version": "2026.3-master-groups",
  "total_count": 449,
  "word_count": 180,
  "excel_count": 269,
  "tracks": {
    "IATF": [
      "IATF 16949"
    ],
    "ISO": [
      "ISO 9001",
      "ISO 14001",
      "ISO 45001",
      "ISO 27001",
      "ISO 37001",
      "ISO 50001"
    ]
  },
  "groups": [
    {
      "code": "A",
      "name": "Group A. 자동차 직접 연관 제조군",
      "shortName": "자동차 제조군",
      "iatfMode": "required",
      "badge": "IATF 16949 필수·권장",
      "description": "완성차 및 1·2차 협력사 제조 공법별 IATF 16949 코어 + AIAG CQI 연계"
    },
    {
      "code": "B",
      "name": "Group B. 하이브리드·연계 산업군",
      "shortName": "하이브리드·연계",
      "iatfMode": "optional",
      "badge": "ISO 9001 기본 / IATF 선택",
      "description": "ISO 9001 기본 제공 + 차량용 전장·배터리·소재 납품 시 IATF 16949 선택 개방"
    },
    {
      "code": "C",
      "name": "Group C. 비자동차 독립 산업군",
      "shortName": "비자동차 독립",
      "iatfMode": "disabled",
      "badge": "ISO 9001 단독 (IATF 제외)",
      "description": "비자동차 산업 특화 ISO 9001 기반 + 환경·안전·보안·부패방지 통합"
    }
  ],
  "industries": [
    {
      "id": "auto_machining",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "정밀기계가공 (선반/밀링/CNC)",
      "displayName": "자동차·정밀기계가공",
      "iatfMode": "required",
      "availableStandards": [
        "IATF 16949",
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001",
        "ISO 27001"
      ],
      "defaultStandards": [
        "IATF 16949"
      ],
      "defaultDocPrefix": "KM",
      "defaultScope": "자동차 및 산업기계용 정밀 금속 절삭·CNC 가공 부품의 제조",
      "cqiTags": [
        "CNC/절삭",
        "SPC/MSA",
        "PPAP"
      ],
      "baseFolder": "common",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "생산팀",
        "rnd": "개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_casting",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "주조 / 다이캐스팅",
      "displayName": "자동차·주조/다이캐스팅",
      "iatfMode": "required",
      "availableStandards": [
        "IATF 16949",
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001",
        "ISO 27001"
      ],
      "defaultStandards": [
        "IATF 16949"
      ],
      "defaultDocPrefix": "KC",
      "defaultScope": "자동차용 알루미늄·주철 주조 및 다이캐스팅 부품의 제조",
      "cqiTags": [
        "CQI-9 열처리",
        "CQI-27 주조"
      ],
      "baseFolder": "auto_casting",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "주조생산팀",
        "rnd": "금형·보전기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_injection",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "플라스틱 사출·고무성형",
      "displayName": "자동차·플라스틱 사출·고무성형",
      "iatfMode": "required",
      "availableStandards": [
        "IATF 16949",
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001",
        "ISO 27001"
      ],
      "defaultStandards": [
        "IATF 16949"
      ],
      "defaultDocPrefix": "KP",
      "defaultScope": "자동차 내외장용 플라스틱 사출 성형 및 고무(엘라스토머) 성형 부품의 제조",
      "cqiTags": [
        "CQI-23 몰딩",
        "제습건조·분쇄재"
      ],
      "baseFolder": "auto_injection",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "사출·성형생산팀",
        "rnd": "금형개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_press_welding",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "프레스 / 판금 / 용접",
      "displayName": "자동차·프레스/판금/용접",
      "iatfMode": "required",
      "availableStandards": [
        "IATF 16949",
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001",
        "ISO 27001"
      ],
      "defaultStandards": [
        "IATF 16949"
      ],
      "defaultDocPrefix": "KW",
      "defaultScope": "자동차 차체·샤시용 프레스 성형, 판금 및 용접 조립 부품의 제조",
      "cqiTags": [
        "CQI-15 용접"
      ],
      "baseFolder": "auto_press_welding",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "프레스·용접팀",
        "rnd": "생산기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "auto_plating_coating",
      "group": "A",
      "categoryLarge": "자동차 직접 연관 제조군",
      "categoryMedium": "표면처리 / 도금 / 도장",
      "displayName": "자동차·표면처리/도금/도장",
      "iatfMode": "required",
      "availableStandards": [
        "IATF 16949",
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001",
        "ISO 27001"
      ],
      "defaultStandards": [
        "IATF 16949"
      ],
      "defaultDocPrefix": "KS",
      "defaultScope": "자동차 부품용 금속 표면처리, 전기도금 및 분체·액체 도장 가공",
      "cqiTags": [
        "CQI-11 도금",
        "CQI-12 도장"
      ],
      "baseFolder": "auto_plating_coating",
      "isActive": false,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "표면처리생산팀",
        "rnd": "공정기술팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "it_software",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "IT / 소프트웨어 (SI·SaaS·임베디드)",
      "displayName": "IT·소프트웨어",
      "iatfMode": "optional",
      "availableStandards": [
        "ISO 9001",
        "IATF 16949",
        "ISO 27001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001",
        "ISO 27001"
      ],
      "defaultDocPrefix": "KI",
      "defaultScope": "클라우드 기반 소프트웨어 개발, SI 구축, 임베디드 SW 및 IT 플랫폼 운영 서비스",
      "cqiTags": [
        "SI/SaaS",
        "ASPICE 연계 가능"
      ],
      "baseFolder": "it_software",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "QA·품질보증팀",
        "prod": "개발·운영팀",
        "rnd": "R&D·아키텍처팀",
        "sales": "사업·고객지원팀",
        "purchase": "구매·외주관리팀",
        "admin": "경영지원팀",
        "env": "환경·ESG팀",
        "ohs": "안전보건팀",
        "it": "정보보호·인프라팀",
        "eg": "데이터센터·에너지팀"
      }
    },
    {
      "id": "elec_battery",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "전기·전자·이차전지 부품",
      "displayName": "전기·전자·이차전지 부품",
      "iatfMode": "optional",
      "availableStandards": [
        "ISO 9001",
        "IATF 16949",
        "ISO 27001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001"
      ],
      "defaultDocPrefix": "KE",
      "defaultScope": "전장 부품, PCB 제어 모듈 및 이차전지용 정밀 전자 부품의 설계 및 제조",
      "cqiTags": [
        "ESD/MSL 관리",
        "CQI-17 솔더링",
        "이차전지·고전압"
      ],
      "baseFolder": "elec_battery",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질보증팀",
        "prod": "SMT·제조운영팀",
        "rnd": "회로·전장개발팀",
        "sales": "영업팀",
        "purchase": "구매자재팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "chem_material",
      "group": "B",
      "categoryLarge": "하이브리드·연계 산업군",
      "categoryMedium": "화학 / 정밀소재",
      "displayName": "화학·정밀소재",
      "iatfMode": "optional",
      "availableStandards": [
        "ISO 9001",
        "IATF 16949",
        "ISO 27001",
        "ISO 14001",
        "ISO 45001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001",
        "ISO 14001",
        "ISO 45001"
      ],
      "defaultDocPrefix": "KH",
      "defaultScope": "정밀 화학 제품, 기능성 고분자 소재 및 배터리·산업용 원재료의 제조",
      "cqiTags": [
        "화학물질/MSDS",
        "배치(Batch)·COA",
        "Bulk PPAP"
      ],
      "baseFolder": "chem_material",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질분석팀",
        "prod": "생산·배합팀",
        "rnd": "소재연구소",
        "sales": "영업팀",
        "purchase": "원료구매팀",
        "admin": "경영지원팀",
        "env": "환경안전팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "construction",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "건설 / 전문건설 시공",
      "displayName": "건설·시공",
      "iatfMode": "disabled",
      "availableStandards": [
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 27001",
        "ISO 37001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001",
        "ISO 14001",
        "ISO 45001"
      ],
      "defaultDocPrefix": "KC",
      "defaultScope": "건축·토목 구조물의 시공, 전문건설 공사 및 부대시설 설치 엔지니어링",
      "cqiTags": [
        "시공검측(ITP)",
        "중대재해·PTW",
        "건설환경"
      ],
      "baseFolder": "construction",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질안전팀",
        "prod": "공사팀(현장시공)",
        "rnd": "공무·기술팀",
        "sales": "영업·견적팀",
        "purchase": "자재·외주팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "food_bio",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "식품 / 화장품 / 바이오",
      "displayName": "식품·화장품·바이오",
      "iatfMode": "disabled",
      "availableStandards": [
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 27001",
        "ISO 37001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001"
      ],
      "defaultDocPrefix": "KB",
      "defaultScope": "식품·건강기능식품·화장품 및 바이오 소재의 연구개발, 제조 및 위생 품질관리",
      "cqiTags": [
        "위생/HACCP 연계",
        "GMP·이물(CCP)",
        "모의회수(Recall)"
      ],
      "baseFolder": "food_bio",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질·위생관리팀",
        "prod": "생산·조제팀",
        "rnd": "연구개발팀",
        "sales": "영업·마케팅팀",
        "purchase": "원부자재구매팀",
        "admin": "경영지원팀",
        "env": "환경관리팀",
        "ohs": "안전보건팀",
        "it": "정보보호팀",
        "eg": "에너지관리팀"
      }
    },
    {
      "id": "logistics_service",
      "group": "C",
      "categoryLarge": "비자동차 독립 산업군",
      "categoryMedium": "물류 / 유통 / 전문서비스",
      "displayName": "물류·유통·전문서비스",
      "iatfMode": "disabled",
      "availableStandards": [
        "ISO 9001",
        "ISO 14001",
        "ISO 45001",
        "ISO 27001",
        "ISO 37001",
        "ISO 50001"
      ],
      "defaultStandards": [
        "ISO 9001"
      ],
      "defaultDocPrefix": "KL",
      "defaultScope": "물류 창고 운영, 운송·유통 관리 및 B2B 전문 서비스 제공",
      "cqiTags": [
        "물류SLA",
        "콜드체인/창고"
      ],
      "baseFolder": "logistics_service",
      "isActive": true,
      "defaultDeptPreset": {
        "qa": "품질·CS팀",
        "prod": "물류·운영팀",
        "rnd": "프로세스기획팀",
        "sales": "영업·고객관리팀",
        "purchase": "협력사·조달팀",
        "admin": "경영지원팀",
        "env": "친환경물류팀",
        "ohs": "안전보건팀",
        "it": "정보보호·WMS팀",
        "eg": "에너지관리팀"
      }
    }
  ],
  "standards": {
    "IATF 16949": [
      {
        "fileName": "(16949) KS-QM-001 품질경영시스템매뉴얼.docx",
        "track": "IATF",
        "industryCodes": [
          "auto_machining",
          "auto_casting",
          "auto_injection",
          "auto_press_welding",
          "auto_plating_coating",
          "it_software",
          "elec_battery",
          "chem_material"
        ],
        "industries": [
          "자동차·정밀기계가공",
          "자동차·주조/다이캐스팅",
          "자동차·플라스틱 사출·고무성형",
          "자동차·프레스/판금/용접",
          "자동차·표면처리/도금/도장",
          "IT·소프트웨어",
          "전기·전자·이차전지 부품",
          "화학·정밀소재"
        ],
        "industryScope": "INDUSTRY_SPECIFIC",
        "category": "",
        "docCode": "QM-001",
        "docCategory": "매뉴얼",
        "processGroup": "공통(000)",
        "storagePath": "templates/common/IATF 16949/(16949) KS-QM-001 품질경영시스템매뉴얼.docx",
        "fileSize": 549934,
        "fileType": "WORD"
      },
      {
        "fileName": "(16949) KS-QM-100 기획 프로세스.docx",
        "track": "IATF",
        "industryCodes": [
          "auto_machining",
          "auto_casting",
          "auto_injection",
          "auto_press_welding",
          "auto_plating_coating",
          "it_software",
          "elec_battery",
          "chem_material"
        ],
        "industries": [
          "자동차·정밀기계가공",
          "자동차·주조/다이캐스팅",
          "자동차·플라스틱 사출·고무성형",
          "자동차·프레스/판금/용접",
          "자동차·표면처리/도금/도장",
          "IT·소프트웨어",
          "전기·전자·이차전지 부품",
          "화학·정밀소재"
        ],
        "industryScope": "INDUSTRY_SPECIFIC",
        "category": "",
        "docCode": "QM-100",
        "docCategory": "프로세스",
        "processGroup": "기획(100)",
        "storagePath": "templates/common/IATF 16949/(16949) KS-QM-100 기획 프로세스.docx",
        "fileSize": 272358,
        "fileType": "WORD"
      }
    ],
    "ISO 14001": [
      {
        "fileName": "ISO 14001 적용 요건표.xlsx",
        "track": "ISO",
        "industryCodes": [
          "auto_machining",
          "auto_casting",
          "auto_injection",
          "auto_press_welding",
          "auto_plating_coating",
          "it_software",
          "elec_battery",
          "chem_material",
          "construction",
          "food_bio",
          "logistics_service"
        ],
        "industries": [
          "자동차·정밀기계가공",
          "자동차·주조/다이캐스팅",
          "자동차·플라스틱 사출·고무성형",
          "자동차·프레스/판금/용접",
          "자동차·표면처리/도금/도장",
          "IT·소프트웨어",
          "전기·전자·이차전지 부품",
          "화학·정밀소재",
          "건설·시공",
          "식품·화장품·바이오",
          "물류·유통·전문서비스"
        ],
        "industryScope": "COMMON",
        "category": "",
        "docCode": "",
        "docCategory": "실무양식",
        "processGroup": "공통(000)",
        "storagePath": "templates/common/ISO 14001/ISO 14001 적용 요건표.xlsx",
        "fileSize": 11808,
        "fileType": "EXCEL"
      },
      {
        "fileName": "KS-EM-001 환경경영매뉴얼(2026).docx",
        "track": "ISO",
        "industryCodes": [
          "auto_machining",
          "auto_casting",
          "auto_injection",
          "auto_press_welding",
          "auto_plating_coating",
          "it_software",
          "elec_battery",
          "chem_material",
          "construction",
          "food_bio",
          "logistics_service"
        ],
        "industries": [
          "자동차·정밀기계가공",
          "자동차·주조/다이캐스팅",
          "자동차·플라스틱 사출·고무성형",
          "자동차·프레스/판금/용접",
          "자동차·표면처리/도금/도장",
          "IT·소프트웨어",
          "전기·전자·이차전지 부품",
          "화학·정밀소재",
          "건설·시공",
          "식품·화장품·바이오",
          "물류·유통·전문서비스"
        ],
        "industryScope": "COMMON",
        "category": "",
        "docCode": "EM-001",
        "docCategory": "매뉴얼",
        "processGroup": "공통(000)",
        "storagePath": "templates/common/ISO 14001/KS-EM-001 환경경영매뉴얼(2026).docx",
        "fileSize": 93490,
        "fileType": "WORD"
      }
    ]
  },
  "_standards_summary": {
    "IATF 16949": 87,
    "ISO 14001": 18,
    "ISO 27001": 26,
    "ISO 37001": 8,
    "ISO 45001": 19,
    "ISO 50001": 23,
    "ISO 9001": 82
  },
  "industryOverrides": {
    "auto_press_welding": {
      "IATF 16949": [
        {
          "fileName": "(16949) KS-QM-001 품질경영시스템매뉴얼.docx",
          "track": "IATF",
          "industryCodes": [
            "auto_press_welding"
          ],
          "industries": [
            "자동차·프레스/판금/용접"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "QM-001",
          "docCategory": "매뉴얼",
          "processGroup": "공통(000)",
          "storagePath": "templates/auto_press_welding/IATF 16949/(16949) KS-QM-001 품질경영시스템매뉴얼.docx",
          "fileSize": 531804,
          "fileType": "WORD"
        },
        {
          "fileName": "(16949) KS-QM-214-01 강판 코일(Coil) LOT 및 제품 추적성 관리대장.xlsx",
          "track": "IATF",
          "industryCodes": [
            "auto_press_welding"
          ],
          "industries": [
            "자동차·프레스/판금/용접"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "QM-214-01",
          "docCategory": "실무양식",
          "processGroup": "실행(200)",
          "storagePath": "templates/auto_press_welding/IATF 16949/(16949) KS-QM-214-01 강판 코일(Coil) LOT 및 제품 추적성 관리대장.xlsx",
          "fileSize": 7069,
          "fileType": "EXCEL"
        }
      ],
      "ISO 14001": [
        {
          "fileName": "(14001) KS-EM-201 프레스 절삭·방청유, 철스크랩 및 용접 흄·배기가스 관리기준서.docx",
          "track": "ISO",
          "industryCodes": [
            "auto_press_welding"
          ],
          "industries": [
            "자동차·프레스/판금/용접"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "EM-201",
          "docCategory": "절차서",
          "processGroup": "실행(200)",
          "storagePath": "templates/auto_press_welding/ISO 14001/(14001) KS-EM-201 프레스 절삭·방청유, 철스크랩 및 용접 흄·배기가스 관리기준서.docx",
          "fileSize": 71857,
          "fileType": "WORD"
        },
        {
          "fileName": "(14001) KS-EM-201-01 철스크랩·폐유 위탁처리 및 용접집진기 가동 관리대장.xlsx",
          "track": "ISO",
          "industryCodes": [
            "auto_press_welding"
          ],
          "industries": [
            "자동차·프레스/판금/용접"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "EM-201-01",
          "docCategory": "실무양식",
          "processGroup": "실행(200)",
          "storagePath": "templates/auto_press_welding/ISO 14001/(14001) KS-EM-201-01 철스크랩·폐유 위탁처리 및 용접집진기 가동 관리대장.xlsx",
          "fileSize": 6979,
          "fileType": "EXCEL"
        }
      ]
    },
    "logistics_service": {
      "ISO 14001": [
        {
          "fileName": "(14001) KS-EM-201 물류 포장폐기물(폐파렛트·비닐·골판지) 및 차량 공회전·배출가스 관리기준서.docx",
          "track": "ISO",
          "industryCodes": [
            "logistics_service"
          ],
          "industries": [
            "물류·유통·전문서비스"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "EM-201",
          "docCategory": "절차서",
          "processGroup": "실행(200)",
          "storagePath": "templates/logistics_service/ISO 14001/(14001) KS-EM-201 물류 포장폐기물(폐파렛트·비닐·골판지) 및 차량 공회전·배출가스 관리기준서.docx",
          "fileSize": 72185,
          "fileType": "WORD"
        },
        {
          "fileName": "(14001) KS-EM-201-01 포장폐기물 분리배출 및 재활용 위탁처리 관리대장.xlsx",
          "track": "ISO",
          "industryCodes": [
            "logistics_service"
          ],
          "industries": [
            "물류·유통·전문서비스"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "EM-201-01",
          "docCategory": "실무양식",
          "processGroup": "실행(200)",
          "storagePath": "templates/logistics_service/ISO 14001/(14001) KS-EM-201-01 포장폐기물 분리배출 및 재활용 위탁처리 관리대장.xlsx",
          "fileSize": 7007,
          "fileType": "EXCEL"
        }
      ],
      "ISO 45001": [
        {
          "fileName": "(45001) KS-OH-201 지게차·상하차 도크(Dock) 충돌방지 및 중량물 취급 안전절차서.docx",
          "track": "ISO",
          "industryCodes": [
            "logistics_service"
          ],
          "industries": [
            "물류·유통·전문서비스"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "OH-201",
          "docCategory": "절차서",
          "processGroup": "실행(200)",
          "storagePath": "templates/logistics_service/ISO 45001/(45001) KS-OH-201 지게차·상하차 도크(Dock) 충돌방지 및 중량물 취급 안전절차서.docx",
          "fileSize": 66742,
          "fileType": "WORD"
        },
        {
          "fileName": "(45001) KS-OH-201-01 지게차·적재랙(Rack)·도크 설비 및 안전보호구 일일점검표.xlsx",
          "track": "ISO",
          "industryCodes": [
            "logistics_service"
          ],
          "industries": [
            "물류·유통·전문서비스"
          ],
          "industryScope": "INDUSTRY_SPECIFIC",
          "category": "",
          "docCode": "OH-201-01",
          "docCategory": "실무양식",
          "processGroup": "실행(200)",
          "storagePath": "templates/logistics_service/ISO 45001/(45001) KS-OH-201-01 지게차·적재랙(Rack)·도크 설비 및 안전보호구 일일점검표.xlsx",
          "fileSize": 14447,
          "fileType": "EXCEL"
        }
      ]
    }
  },
  "_industryOverrides_summary": {
    "auto_casting": {
      "IATF 16949": 14,
      "ISO 14001": 2,
      "ISO 45001": 2
    },
    "auto_injection": {
      "IATF 16949": 12,
      "ISO 14001": 2,
      "ISO 45001": 2
    },
    "auto_press_welding": {
      "IATF 16949": 12,
      "ISO 14001": 2,
      "ISO 45001": 2
    },
    "chem_material": {
      "IATF 16949": 3,
      "ISO 14001": 2,
      "ISO 45001": 2,
      "ISO 9001": 12
    },
    "construction": {
      "ISO 14001": 8,
      "ISO 45001": 8,
      "ISO 9001": 27
    },
    "elec_battery": {
      "IATF 16949": 3,
      "ISO 14001": 2,
      "ISO 45001": 2,
      "ISO 9001": 12
    },
    "food_bio": {
      "ISO 14001": 2,
      "ISO 45001": 2,
      "ISO 9001": 14
    },
    "it_software": {
      "IATF 16949": 3,
      "ISO 27001": 5,
      "ISO 9001": 14
    },
    "logistics_service": {
      "ISO 14001": 2,
      "ISO 45001": 2,
      "ISO 9001": 11
    }
  }
}
```
