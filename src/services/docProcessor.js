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
