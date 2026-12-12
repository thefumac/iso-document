import React, { useState, useEffect } from 'react';
import manifestData from '../../template_manifest.json';
import {
  X,
  Search,
  FileText,
  FileSpreadsheet,
  Folder,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

export default function DocumentCatalogModal({
  isOpen,
  onClose,
  initialStandard = 'ISO 9001',
  selectedStandards = [],
  onToggleStandard,
}) {
  const availableStandards = Object.keys(manifestData.standards || {});
  const [currentStandard, setCurrentStandard] = useState(
    availableStandards.includes(initialStandard) ? initialStandard : availableStandards[0] || 'ISO 9001'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [collapsedCategories, setCollapsedCategories] = useState({});

  useEffect(() => {
    if (isOpen && availableStandards.includes(initialStandard)) {
      setCurrentStandard(initialStandard);
    }
  }, [isOpen, initialStandard]);

  if (!isOpen) return null;

  const currentFiles = manifestData.standards[currentStandard] || [];

  const filteredFiles = currentFiles.filter((f) => {
    const isExcel =
      f.fileName.toLowerCase().endsWith('.xlsx') ||
      f.fileName.toLowerCase().endsWith('.xls') ||
      f.fileType === 'EXCEL';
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

  const groupedFiles = filteredFiles.reduce((acc, file) => {
    const cat = file.category || '기본 절차서 및 서식';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(file);
    return acc;
  }, {});

  const isCurrentSelected = selectedStandards.includes(currentStandard);
  const wordCount = currentFiles.filter(
    (f) => !f.fileName.toLowerCase().endsWith('.xlsx') && !f.fileName.toLowerCase().endsWith('.xls')
  ).length;
  const excelCount = currentFiles.length - wordCount;

  const toggleCategory = (cat) => {
    setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[2px] max-w-4xl w-full h-[88vh] max-h-[780px] border border-slate-300 flex flex-col overflow-hidden">
        {/* 상단 헤더 */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              표준문서 및 엑셀 서식 목차
            </h2>
            <span className="text-xs px-2 py-0.5 border border-slate-200 bg-slate-50 text-slate-600 rounded-[2px] font-medium">
              총 {manifestData.total_count || 0}종
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[2px] text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 규격 언더라인 탭 */}
        <div className="px-6 border-b border-slate-200 bg-white overflow-x-auto flex gap-5">
          {availableStandards.map((std) => {
            const isTabActive = currentStandard === std;
            const count = manifestData.standards[std]?.length || 0;
            return (
              <button
                key={std}
                type="button"
                onClick={() => setCurrentStandard(std)}
                className={`py-3 text-xs font-medium whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 ${
                  isTabActive
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{std}</span>
                <span className="text-[11px] text-slate-400 font-mono">({count})</span>
              </button>
            );
          })}
        </div>

        {/* 검색 및 형식 필터 */}
        <div className="px-6 py-3 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={`${currentStandard} 문서 검색...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-[2px] border border-slate-300 text-xs bg-white focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex border border-slate-300 rounded-[2px] overflow-hidden text-xs font-medium bg-white">
              {[
                { key: 'ALL', label: `전체 (${currentFiles.length})` },
                { key: 'WORD', label: `워드 (${wordCount})` },
                { key: 'EXCEL', label: `엑셀 (${excelCount})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTypeFilter(t.key)}
                  className={`px-2.5 py-1.5 border-r last:border-r-0 border-slate-200 ${
                    typeFilter === t.key
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {onToggleStandard && (
            <button
              type="button"
              onClick={() => onToggleStandard(currentStandard)}
              className={`px-3 py-1.5 rounded-[2px] text-xs font-medium border ${
                isCurrentSelected
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {isCurrentSelected ? '발급 선택 해제' : '이 규격 선택 추가'}
            </button>
          )}
        </div>

        {/* 문서 목록 본문 */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 bg-white">
          {filteredFiles.length === 0 ? (
            <div className="text-center py-16 text-slate-400 text-xs">
              조건에 일치하는 문서가 없습니다.
            </div>
          ) : (
            Object.entries(groupedFiles).map(([categoryName, files]) => {
              const isCollapsed = collapsedCategories[categoryName];
              return (
                <div key={categoryName} className="border-t border-b border-slate-200">
                  <div
                    onClick={() => toggleCategory(categoryName)}
                    className="px-3 py-2.5 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center justify-between select-none"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <Folder className="w-3.5 h-3.5 text-slate-500" />
                      <span>{categoryName}</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">{files.length}종</span>
                  </div>

                  {!isCollapsed && (
                    <div className="divide-y divide-slate-200">
                      {files.map((file, idx) => {
                        const isXlsx =
                          file.fileName.toLowerCase().endsWith('.xlsx') ||
                          file.fileName.toLowerCase().endsWith('.xls') ||
                          file.fileType === 'EXCEL';
                        const sizeKb = Math.round((file.fileSize || 0) / 1024);

                        return (
                          <div
                            key={idx}
                            className="py-2.5 px-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isXlsx ? (
                                <FileSpreadsheet className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                              ) : (
                                <FileText className="w-4 h-4 text-slate-600 flex-shrink-0" />
                              )}
                              <span className="text-slate-900 truncate">{file.fileName}</span>
                            </div>

                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className="text-[11px] font-mono px-1.5 py-0.5 border border-slate-200 bg-slate-50 text-slate-600 rounded-[2px]">
                                {isXlsx ? 'XLSX' : 'DOCX'}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono w-12 text-right">
                                {sizeKb} KB
                              </span>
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

        {/* 하단 푸터 */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-600">
            {currentStandard}: 워드 {wordCount}종 · 엑셀 {excelCount}종 (총 {currentFiles.length}종)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-[2px] text-xs font-medium"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
