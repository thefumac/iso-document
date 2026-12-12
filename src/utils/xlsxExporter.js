import JSZip from 'jszip';
import { saveAs } from 'file-saver';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIdx) {
  let s = '';
  let n = colIdx + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * 순수 JSZip 기반 표준 Excel(.xlsx) 파일 생성 및 다운로드
 * - 1행: 양식번호, 2행: 제목, 3행: 메타 요약, 5행: 테이블 헤더(회색 배경 + 테두리), 6행~: 데이터 행
 */
export async function exportSimpleXlsx({ fileName, formNo, title, metaLine, headers, rows, colWidths }) {
  const zip = new JSZip();
  const ncols = headers.length;
  const widths = colWidths && colWidths.length === ncols ? colWidths : headers.map(() => 18);

  const colsXml = widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const sheetRows = [];
  // Row 1: 양식번호
  sheetRows.push(
    `<row r="1" ht="20" customHeight="1"><c r="A1" t="inlineStr" s="1"><is><t>${escapeXml(
      `양식번호 : ${formNo}`
    )}</t></is></c></row>`
  );
  // Row 2: 제목
  sheetRows.push(
    `<row r="2" ht="26" customHeight="1"><c r="A2" t="inlineStr" s="2"><is><t>${escapeXml(
      title
    )}</t></is></c></row>`
  );
  // Row 3: 메타
  sheetRows.push(
    `<row r="3" ht="20" customHeight="1"><c r="A3" t="inlineStr" s="1"><is><t>${escapeXml(
      metaLine || ''
    )}</t></is></c></row>`
  );
  // Row 5: 헤더
  const hdrCells = headers
    .map(
      (h, ci) =>
        `<c r="${colLetter(ci)}5" t="inlineStr" s="3"><is><t>${escapeXml(h)}</t></is></c>`
    )
    .join('');
  sheetRows.push(`<row r="5" ht="24" customHeight="1">${hdrCells}</row>`);

  // Row 6+: 데이터
  rows.forEach((r, ri) => {
    const rowNum = 6 + ri;
    const cells = headers
      .map((_, ci) => {
        const val = r[ci] ?? '';
        const isNum = typeof val === 'number' && !Number.isNaN(val);
        const ref = `${colLetter(ci)}${rowNum}`;
        if (isNum) {
          return `<c r="${ref}" s="4"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr" s="4"><is><t>${escapeXml(val)}</t></is></c>`;
      })
      .join('');
    sheetRows.push(`<row r="${rowNum}" ht="20" customHeight="1">${cells}</row>`);
  });

  const lastCol = colLetter(Math.max(0, ncols - 1));
  const mergeXml = `<mergeCells count="3"><mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:${lastCol}2"/><mergeCell ref="A3:${lastCol}3"/></mergeCells>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  ${mergeXml}
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><name val="Malgun Gothic"/></font>
    <font><sz val="9"/><color rgb="FF555555"/><name val="Malgun Gothic"/></font>
    <font><b/><sz val="14"/><color rgb="FF000000"/><name val="Malgun Gothic"/></font>
    <font><b/><sz val="10"/><color rgb="FF000000"/><name val="Malgun Gothic"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment vertical="center" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="표준양식" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );
  zip.file('xl/styles.xml', stylesXml);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);

  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
