"""
ISO/IATF 업종별 엑셀 양식 표준 디자인 헬퍼 모듈 (excel_style_helper.py)

수동 제작 원본(original_doc/common/)과 100% 동일한 표준 레이아웃·서식을 적용합니다.
- 1행: 양식번호 (나눔스퀘어 9pt, #555555, 테두리 없음, 행높이 20)
- 2행: 좌측 양식명 (나눔스퀘어 Bold 14pt) + 우측 끝 {{COMPANY_NAME}} (나눔스퀘어 10pt) + 하단 medium 실선 언더바
- 3~5행: 기본 기입란 (테두리 없음) + 우측 상단 결재란 이미지(remark/결제박스.png, 대장/일지류 생략 가능)
- 섹션 소제목 행: 하단 medium 실선
- 데이터 테이블: 외곽 thin 실선 + 내부 전체 hair 실선
- 인쇄 설정: A4 1페이지 폭 맞춤 (fitToWidth=1, fitToHeight=0)
"""

import os
import re
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.drawing.image import Image as XLImage
from openpyxl.drawing.spreadsheet_drawing import OneCellAnchor, AnchorMarker
from openpyxl.drawing.xdr import XDRPositiveSize2D
from openpyxl.utils.units import pixels_to_EMU

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
APPROVAL_BOX_PATH = os.path.join(PROJECT_ROOT, "remark", "결제박스.png")

FONT_NAME = "나눔스퀘어"
SIDE_NONE = Side(style=None)
SIDE_HAIR = Side(style="hair", color="000000")
SIDE_THIN = Side(style="thin", color="000000")
SIDE_MEDIUM = Side(style="medium", color="000000")

FONT_DOC_NO = Font(name=FONT_NAME, size=9, bold=False, color="555555")
FONT_TITLE = Font(name=FONT_NAME, size=14, bold=True, color="000000")
FONT_COMPANY = Font(name=FONT_NAME, size=10, bold=False, color="000000")
FONT_META_LBL = Font(name=FONT_NAME, size=9.5, bold=True, color="222222")
FONT_META_VAL = Font(name=FONT_NAME, size=9.5, bold=False, color="111111")
FONT_SEC_TITLE = Font(name=FONT_NAME, size=10, bold=True, color="000000")
FONT_TBL_HDR = Font(name=FONT_NAME, size=9.5, bold=True, color="000000")
FONT_TBL_BODY = Font(name=FONT_NAME, size=9, bold=False, color="111111")
FONT_NOTE = Font(name=FONT_NAME, size=8.5, italic=False, color="555555")

FILL_NONE = PatternFill(fill_type=None)
FILL_TBL_HDR = PatternFill("solid", fgColor="F2F2F2")

ALIGN_L = Alignment(horizontal="left", vertical="center", wrap_text=True)
ALIGN_R = Alignment(horizontal="right", vertical="center", wrap_text=True)
ALIGN_C = Alignment(horizontal="center", vertical="center", wrap_text=True)
BORDER_EMPTY = Border()
BORDER_BOTTOM_MED = Border(bottom=SIDE_MEDIUM)

# 단순 대장/일지/매트릭스(결재박스 생략 대상 키워드)
REGISTER_KEYWORDS = ("대장", "일지", "검수부", "매트릭스", "RTM")


def should_include_approval_box(filename: str) -> bool:
    """양식 성격상 결재란이 필요한 보고서·계획서·점검표는 True, 단순 대장/일지는 False 반환"""
    base = os.path.basename(filename)
    return not any(kw in base for kw in REGISTER_KEYWORDS)


def col_width_to_px(width: float) -> int:
    """Excel 열 너비(문자 단위)를 대략적인 픽셀 폭으로 환산"""
    w = width if (width and width > 0) else 12.0
    return int(round(w * 7.5 + 5))


def insert_approval_box_right_aligned(ws, total_cols: int, col_widths: list[float], img_path: str = APPROVAL_BOX_PATH) -> bool:
    """
    3~5행 우측 상단(2행 {{COMPANY_NAME}} 열의 우측 끝선 이내)에 결제박스.png를 정밀 배치합니다.
    """
    if not os.path.exists(img_path):
        return False

    # 3~5행 높이 합(20pt * 3 = 60pt ≈ 80px)에 깔끔하게 맞도록 비율 유지 축소 (원본 550x261)
    img_h_px = 70
    img_w_px = int(round(img_h_px * (550.0 / 261.0)))  # ~148px

    col_px = [col_width_to_px(w) for w in col_widths[:total_cols]]
    total_px = sum(col_px)
    target_left_px = max(0, total_px - img_w_px - 2)

    # 시작 열(0-indexed)과 열 내 오프셋(px) 계산
    acc = 0
    anchor_col = 0
    col_off_px = 0
    for idx, px in enumerate(col_px):
        if acc + px > target_left_px:
            anchor_col = idx
            col_off_px = max(0, target_left_px - acc)
            break
        acc += px

    xl_img = XLImage(img_path)
    marker = AnchorMarker(
        col=anchor_col,
        colOff=pixels_to_EMU(col_off_px),
        row=2,  # 0-indexed row 2 == Excel 3행
        rowOff=pixels_to_EMU(4),
    )
    size = XDRPositiveSize2D(cx=pixels_to_EMU(img_w_px), cy=pixels_to_EMU(img_h_px))
    xl_img.anchor = OneCellAnchor(_from=marker, ext=size)
    ws.add_image(xl_img)
    return True


def apply_table_borders(ws, min_row: int, max_row: int, min_col: int, max_col: int):
    """데이터 테이블 외곽선(thin) + 내부 전체 격자선(hair) 정밀 적용"""
    for r in range(min_row, max_row + 1):
        for c in range(min_col, max_col + 1):
            ws.cell(r, c).border = Border(
                top=SIDE_THIN if r == min_row else SIDE_HAIR,
                bottom=SIDE_THIN if r == max_row else SIDE_HAIR,
                left=SIDE_THIN if c == min_col else SIDE_HAIR,
                right=SIDE_THIN if c == max_col else SIDE_HAIR,
            )


def apply_page_setup(ws, landscape: bool = True):
    """A4 1페이지 폭 맞춤 인쇄 설정"""
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE if landscape else ws.ORIENTATION_PORTRAIT
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_margins.left = 0.4
    ws.page_margins.right = 0.4
    ws.page_margins.top = 0.5
    ws.page_margins.bottom = 0.5
    ws.views.sheetView[0].showGridLines = True


def build_standard_sheet(
    ws,
    doc_no_text: str,
    title: str,
    meta_pairs: list[tuple[str, str]],
    table_headers: list[str],
    table_rows: list[list],
    col_widths: list[float],
    section_title: str = "1. 세부 관리 및 점검 내역",
    notes: str = "",
    footer_text: str = "",
    include_approval_box: bool = True,
    landscape: bool = True,
):
    """단일 워크시트에 표준 디자인 규격을 일괄 적용"""
    ncols = len(table_headers)
    # 우측 {{COMPANY_NAME}} 열 너비 최소 14 보장
    adj_widths = list(col_widths[:ncols])
    while len(adj_widths) < ncols:
        adj_widths.append(14.0)
    if adj_widths[-1] < 14:
        adj_widths[-1] = 14

    for ci, w in enumerate(adj_widths, 1):
        ws.column_dimensions[get_column_letter(ci)].width = w

    # 1행: 양식번호 (높이 20, 나눔스퀘어 9pt, #555555, 테두리 없음)
    ws.row_dimensions[1].height = 20
    c_doc = ws.cell(1, 1, doc_no_text)
    c_doc.font = FONT_DOC_NO
    c_doc.alignment = ALIGN_L
    c_doc.border = BORDER_EMPTY

    # 2행: 좌측 양식명(Bold 14pt) + 우측 끝 {{COMPANY_NAME}}(10pt) + 하단 medium 언더바
    ws.row_dimensions[2].height = 26
    if ncols > 2:
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncols - 1)
    c_title = ws.cell(2, 1, title)
    c_title.font = FONT_TITLE
    c_title.alignment = ALIGN_L

    c_comp = ws.cell(2, ncols, "{{COMPANY_NAME}}")
    c_comp.font = FONT_COMPANY
    c_comp.alignment = ALIGN_R

    for cc in range(1, ncols + 1):
        ws.cell(2, cc).border = BORDER_BOTTOM_MED

    # 3~5행: 기본 기입란 (테두리 없음, 우측 결재란 공간 확보)
    for rr in (3, 4, 5):
        ws.row_dimensions[rr].height = 20
        for cc in range(1, ncols + 1):
            ws.cell(rr, cc).border = BORDER_EMPTY
            ws.cell(rr, cc).fill = FILL_NONE

    # 결재란이 있으면 좌측 영역에만 배치(우측 2열 비움), 없으면 2단 균등 배치
    if include_approval_box:
        # 최대 3행(3~5행)에 1쌍 또는 2쌍 배치 (우측 2열은 결제박스 공간으로 비움)
        safe_end = max(2, ncols - 2)
        if len(meta_pairs) <= 3:
            for idx, (k, v) in enumerate(meta_pairs[:3]):
                r = 3 + idx
                txt = f"{k} : {v}".rstrip() if v else f"{k} :"
                c = ws.cell(r, 1, txt)
                c.font = FONT_META_VAL
                c.alignment = ALIGN_L
        else:
            # 4~6개 항목이면 좌측/중앙 2열로 배치 (결제박스 영역 피함)
            mid_col = max(2, (safe_end // 2) + 1)
            for idx, (k, v) in enumerate(meta_pairs[:6]):
                r = 3 + (idx % 3)
                col = 1 if idx < 3 else mid_col
                txt = f"{k} : {v}".rstrip() if v else f"{k} :"
                c = ws.cell(r, col, txt)
                c.font = FONT_META_VAL
                c.alignment = ALIGN_L
    else:
        mid_col = max(2, (ncols // 2) + 1)
        for idx, (k, v) in enumerate(meta_pairs[:6]):
            r = 3 + (idx % 3)
            col = 1 if idx < 3 else mid_col
            txt = f"{k} : {v}".rstrip() if v else f"{k} :"
            c = ws.cell(r, col, txt)
            c.font = FONT_META_VAL
            c.alignment = ALIGN_L

    approval_inserted = False
    if include_approval_box:
        approval_inserted = insert_approval_box_right_aligned(ws, ncols, adj_widths)

    # 6행: 여백
    ws.row_dimensions[6].height = 8

    # 7행: 핵심 섹션 소제목 + 하단 medium 실선
    ws.row_dimensions[7].height = 22
    c_sec = ws.cell(7, 1, section_title)
    c_sec.font = FONT_SEC_TITLE
    c_sec.alignment = ALIGN_L
    for cc in range(1, ncols + 1):
        ws.cell(7, cc).border = BORDER_BOTTOM_MED

    # 8행~: 데이터 테이블 (외곽 thin + 내부 hair)
    tbl_start = 8
    ws.row_dimensions[tbl_start].height = 24
    for ci, h in enumerate(table_headers, 1):
        ch = ws.cell(tbl_start, ci, h)
        ch.font = FONT_TBL_HDR
        ch.fill = FILL_TBL_HDR
        ch.alignment = ALIGN_C

    cur_row = tbl_start + 1
    for rdata in table_rows:
        ws.row_dimensions[cur_row].height = 22
        for ci in range(1, ncols + 1):
            val = rdata[ci - 1] if ci - 1 < len(rdata) else ""
            cell = ws.cell(cur_row, ci, val)
            cell.font = FONT_TBL_BODY
            cell.fill = FILL_NONE
            cell.alignment = ALIGN_C if ci == 1 else ALIGN_L
        cur_row += 1

    tbl_end = cur_row - 1
    apply_table_borders(ws, tbl_start, tbl_end, 1, ncols)

    # 비고 행 (최하단 꼬리말 행은 생성하지 않음)
    if notes:
        cur_row += 1
        ws.row_dimensions[cur_row].height = 24
        ws.merge_cells(start_row=cur_row, start_column=1, end_row=cur_row, end_column=ncols)
        cn = ws.cell(cur_row, 1, notes)
        cn.font = FONT_NOTE
        cn.alignment = ALIGN_L
        cn.border = BORDER_EMPTY

    apply_page_setup(ws, landscape=landscape)
    return approval_inserted


def _extract_existing_sheet_data(ws, filename: str):
    """기존 업종 엑셀 시트에서 데이터·변수·수식·열너비를 무손실 추출"""
    max_col = ws.max_column
    max_row = ws.max_row

    # 열 너비 추출
    col_widths = []
    for ci in range(1, max_col + 1):
        w = ws.column_dimensions[get_column_letter(ci)].width
        col_widths.append(float(w) if w else 14.0)

    # 양식명 (1~2행 중 첫 비공백 텍스트)
    title = ""
    for r in (1, 2):
        v = ws.cell(r, 1).value
        if v and not str(v).strip().startswith("양식번호"):
            title = str(v).strip()
            break
    if not title:
        # 파일명에서 추출
        m = re.sub(r"^(?:\(\d+\)\s*)?KS-[A-Z]{2}-\d{3}(?:-[A-Z]?\d{2})?\s*", "", os.path.splitext(os.path.basename(filename))[0])
        title = m.strip()

    # 양식번호 추출 (기존 시트 또는 파일명)
    doc_no_text = ""
    for r in range(1, min(6, max_row + 1)):
        for c in range(1, max_col + 1):
            v = ws.cell(r, c).value
            if v and "양식번호" in str(v):
                doc_no_text = str(v).strip()
                break
        if doc_no_text:
            break
    if not doc_no_text:
        m = re.search(r"KS-([A-Z]{2}-\d{3}(?:-[A-Z]?\d{2})?)", os.path.basename(filename))
        code = m.group(1) if m else "QM-000-00"
        doc_no_text = f"양식번호 : {{{{DOC_PREFIX}}}}-{code}"

    # 담당부서 추출 (3행 우측 메타에서)
    dept_meta = ""
    for c in range(1, max_col + 1):
        v = ws.cell(3, c).value
        if v and "담당" in str(v):
            m = re.search(r"담당\s*:\s*(.+)$", str(v).strip())
            if m:
                dept_meta = m.group(1).strip()

    # 테이블 헤더 행 탐지 (배경색이 있거나 4개 이상 비공백 셀이 연속된 첫 행, row >= 6)
    tbl_hdr_row = None
    for r in range(6, max_row + 1):
        non_empty = [ws.cell(r, c).value for c in range(1, max_col + 1) if ws.cell(r, c).value not in (None, "")]
        if len(non_empty) >= 3:
            # 비고/꼬리말 행 제외
            first_str = str(non_empty[0]).strip()
            if not first_str.startswith("※") and "{{COMPANY_NAME}}" not in first_str:
                tbl_hdr_row = r
                break

    if tbl_hdr_row is None:
        raise ValueError(f"테이블 헤더 행을 찾을 수 없습니다: {filename}")

    # 메타 항목 추출 (4행 ~ tbl_hdr_row-1 사이의 라벨/값 쌍)
    meta_pairs = []
    half = max_col // 2
    for r in range(4, tbl_hdr_row):
        row_vals = [ws.cell(r, c).value for c in range(1, max_col + 1)]
        if all(v in (None, "") for v in row_vals):
            continue
        # 좌측 쌍 (col 1 = label, col 2 = val)
        l1 = ws.cell(r, 1).value
        v1 = ws.cell(r, 2).value
        if l1 not in (None, ""):
            l1_s = str(l1).strip().rstrip(":").strip()
            v1_s = "" if v1 is None else str(v1).strip()
            if l1_s and not l1_s.startswith("1."):
                meta_pairs.append((l1_s, v1_s))
        # 우측 쌍 (col half+1 = label, col half+2 = val)
        if half + 1 <= max_col:
            l2 = ws.cell(r, half + 1).value
            v2 = ws.cell(r, half + 2).value if half + 2 <= max_col else ""
            if l2 not in (None, ""):
                l2_s = str(l2).strip().rstrip(":").strip()
                v2_s = "" if v2 is None else str(v2).strip()
                if l2_s:
                    meta_pairs.append((l2_s, v2_s))

    if dept_meta and not any("부서" in k or "담당" in k for k, _ in meta_pairs):
        meta_pairs.append(("작성부서", dept_meta))

    # 테이블 헤더 & 본문 데이터, 비고, 꼬리말 추출
    table_headers = [str(ws.cell(tbl_hdr_row, c).value or "").strip() for c in range(1, max_col + 1)]
    table_rows = []
    notes = ""
    footer_text = ""

    for r in range(tbl_hdr_row + 1, max_row + 1):
        v1 = ws.cell(r, 1).value
        v1_s = str(v1).strip() if v1 is not None else ""
        if v1_s.startswith("※"):
            notes = v1_s
            continue
        if "{{COMPANY_NAME}}" in v1_s and "{{DOC_PREFIX}}" in v1_s:
            footer_text = v1_s
            continue
        # notes 이후의 빈 줄은 무시
        if notes or footer_text:
            continue
        row_data = [ws.cell(r, c).value if ws.cell(r, c).value is not None else "" for c in range(1, max_col + 1)]
        table_rows.append(row_data)

    # 테이블 끝의 불필요한 trailing empty spacer 1줄(notes 바로 위 빈 줄) 정리
    if len(table_rows) > 1 and all(x == "" for x in table_rows[-1]):
        # 마지막 빈 행이 notes 위 spacer였다면 1줄만 제거
        table_rows.pop()

    landscape = (ws.page_setup.orientation != ws.ORIENTATION_PORTRAIT)
    return {
        "doc_no_text": doc_no_text,
        "title": title,
        "meta_pairs": meta_pairs,
        "table_headers": table_headers,
        "table_rows": table_rows,
        "col_widths": col_widths,
        "notes": notes,
        "footer_text": footer_text,
        "landscape": landscape,
    }


def restyle_excel_file(xlsx_path: str, include_approval_box: bool | None = None) -> dict:
    """
    기존 업종 엑셀 파일(.xlsx)을 원본 데이터 손실 없이 표준 디자인으로 일괄 재정비합니다.
    주의: original_doc/common/ 경로는 안전장치로 절대 수정을 차단합니다.
    """
    norm_path = os.path.normpath(xlsx_path).lower()
    if f"{os.sep}original_doc{os.sep}common{os.sep}" in norm_path:
        raise PermissionError(f"[보호 차단] original_doc/common/ 파일은 수정할 수 없습니다: {xlsx_path}")

    wb_in = openpyxl.load_workbook(xlsx_path, data_only=False)
    ws_in = wb_in.active

    # 이미 표준 디자인이 적용된 시트인 경우 멱등성(Idempotency) 보장
    r1_v = str(ws_in.cell(1, 1).value or "").strip()
    r2_right = str(ws_in.cell(2, ws_in.max_column).value or "").strip()
    r7_b = ws_in.cell(7, 1).border.bottom.style if (ws_in.cell(7, 1).border and ws_in.cell(7, 1).border.bottom) else None
    if r1_v.startswith("양식번호") and r2_right == "{{COMPANY_NAME}}" and r7_b == "medium":
        return {
            "file": xlsx_path,
            "title": str(ws_in.cell(2, 1).value or "").strip(),
            "cols": ws_in.max_column,
            "rows": max(0, ws_in.max_row - 8),
            "approval_box": len(ws_in._images) > 0,
            "skipped_already_styled": True,
        }

    sheet_title = ws_in.title
    extracted = _extract_existing_sheet_data(ws_in, xlsx_path)

    if include_approval_box is None:
        include_approval_box = should_include_approval_box(xlsx_path)

    # 새 워크북에 표준 디자인으로 깔끔하게 재구성
    wb_out = openpyxl.Workbook()
    ws_out = wb_out.active
    ws_out.title = sheet_title

    approval_inserted = build_standard_sheet(
        ws=ws_out,
        doc_no_text=extracted["doc_no_text"],
        title=extracted["title"],
        meta_pairs=extracted["meta_pairs"],
        table_headers=extracted["table_headers"],
        table_rows=extracted["table_rows"],
        col_widths=extracted["col_widths"],
        section_title="1. 세부 관리 및 점검 내역",
        notes=extracted["notes"],
        footer_text=extracted["footer_text"],
        include_approval_box=include_approval_box,
        landscape=extracted["landscape"],
    )

    wb_out.save(xlsx_path)
    return {
        "file": xlsx_path,
        "title": extracted["title"],
        "cols": len(extracted["table_headers"]),
        "rows": len(extracted["table_rows"]),
        "approval_box": approval_inserted,
    }
