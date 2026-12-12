import os
import re
import shutil
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from docx import Document
from docx.oxml.ns import qn

W_P = qn("w:p")
W_T = qn("w:t")
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"

DEFAULT_DEPARTMENT_VALUES = {
    "{{DEPT_QA}}": "품질보증팀",
    "{{DEPT_PROD}}": "생산팀",
    "{{DEPT_RND}}": "개발팀",
    "{{DEPT_SALES}}": "영업팀",
    "{{DEPT_PURCHASE}}": "구매자재팀",
    "{{DEPT_ADMIN}}": "경영지원팀",
    "{{DEPT_ENV}}": "환경관리팀",
    "{{DEPT_OHS}}": "안전보건팀",
    "{{DEPT_IT}}": "정보보호팀",
    "{{DEPT_EG}}": "에너지관리팀",
}


def expand_department_replacements(raw_replacements):
    """부서 변수 기본값 및 _HEAD 부서장 명칭 자동 확장"""
    expanded = dict(raw_replacements or {})
    for dept_key, default_val in DEFAULT_DEPARTMENT_VALUES.items():
        val = str(expanded.get(dept_key, "") or "").strip() or default_val
        expanded[dept_key] = val
        head_key = dept_key.replace("}}", "_HEAD}}")
        if not str(expanded.get(head_key, "") or "").strip():
            expanded[head_key] = val if val.endswith("장") else f"{val}장"
    return expanded


def _has_korean_batchim(text):
    s = str(text or "").strip()
    if not s:
        return None
    code = ord(s[-1])
    if 0xAC00 <= code <= 0xD7A3:
        return (code - 0xAC00) % 28 != 0
    return None


def _adjust_following_particle(replaced_value, after_text):
    if not after_text:
        return after_text
    batchim = _has_korean_batchim(replaced_value)
    if batchim is None:
        return after_text
    m = re.match(r'^([은는이가을를과와])($|[\s,.)\]\'"])', after_text)
    if not m:
        return after_text
    p = m.group(1)
    with_b = {"는": "은", "가": "이", "를": "을", "와": "과"}
    without_b = {"은": "는", "이": "가", "을": "를", "과": "와"}
    fixed = with_b.get(p, p) if batchim else without_b.get(p, p)
    return (fixed + after_text[1:]) if fixed != p else after_text


def _collect_t_elements(p_elem):
    """
    단일 <w:p> 요소에 속한 모든 <w:t> 요소를 문서 순서대로 수집.
    중첩된 <w:p>(예: 텍스트 상자 내부 문단)는 제외하고 별도 문단으로 처리되도록 함.
    <w:tab/>, <w:ptab/>, <w:fldChar/>, <w:instrText> 등은 건드리지 않음.
    """
    t_elems = []

    def walk(node):
        for child in node:
            if child.tag == W_P:
                continue
            if child.tag == W_T:
                t_elems.append(child)
            else:
                walk(child)

    walk(p_elem)
    return t_elems


def _replace_in_p_element(p_elem, replacements):
    """
    paragraph.text나 run.text 전체를 덮어쓰지 않고,
    실제 치환 대상 {{변수}}가 걸쳐 있는 <w:t> 요소들만 정밀하게 병합·치환.
    탭(<w:tab/>, <w:ptab/>), 페이지 번호 필드(<w:fldChar>, <w:instrText>) 및
    변수와 무관한 다른 Run의 텍스트는 100% 보존됨.
    """
    t_elems = _collect_t_elements(p_elem)
    if not t_elems:
        return

    full_text = "".join(t.text or "" for t in t_elems)
    if not any(k in full_text for k in replacements):
        return

    for k, v in replacements.items():
        if not k:
            continue

        search_from = 0
        while True:
            full_text = "".join(t.text or "" for t in t_elems)
            pos = full_text.find(k, search_from)
            if pos == -1:
                break

            match_start = pos
            match_end = pos + len(k)

            cursor = 0
            replaced = False
            last_idx = -1
            for ti, t in enumerate(t_elems):
                text = t.text or ""
                t_start = cursor
                t_end = cursor + len(text)
                cursor = t_end

                # 변수 범위에 포함되지 않는 <w:t>(예: 페이지 번호 등)는 건드리지 않음
                if t_end <= match_start or t_start >= match_end:
                    continue

                local_start = max(0, match_start - t_start)
                local_end = min(len(text), match_end - t_start)

                if not replaced:
                    after_part = _adjust_following_particle(v, text[local_end:])
                    new_text = text[:local_start] + v + after_part
                    replaced = True
                else:
                    after_part = _adjust_following_particle(v, text[local_end:]) if t_end >= match_end else text[local_end:]
                    new_text = text[:local_start] + after_part

                t.text = new_text
                if new_text and (new_text[0].isspace() or new_text[-1].isspace()):
                    t.set(XML_SPACE, "preserve")
                last_idx = ti

            if last_idx != -1:
                last_text = t_elems[last_idx].text or ""
                if last_text.endswith(v) or last_text == "":
                    for nj in range(last_idx + 1, len(t_elems)):
                        nt = t_elems[nj].text or ""
                        if nt:
                            fixed_nt = _adjust_following_particle(v, nt)
                            if fixed_nt != nt:
                                t_elems[nj].text = fixed_nt
                            break

            search_from = pos + len(v)


def replace_in_runs(paragraphs, replacements, seen_p=None):
    """
    단락(Paragraph)의 탭, 페이지 번호 필드 XML 및 서식을 100% 보존하면서
    각 Run의 텍스트(<w:t>)만 정밀하게 병합·치환하는 함수
    """
    for p in paragraphs:
        p_elem = p._p
        if seen_p is not None:
            if p_elem in seen_p:
                continue
            seen_p.add(p_elem)
        _replace_in_p_element(p_elem, replacements)


def replace_in_tables(tables, replacements, seen_p=None, seen_cells=None):
    """표(Table) 내부 셀의 문단 및 중첩 표까지 재귀적으로 치환"""
    if seen_cells is None:
        seen_cells = set()
    for table in tables:
        for row in table.rows:
            for cell in row.cells:
                if cell._tc in seen_cells:
                    continue
                seen_cells.add(cell._tc)
                replace_in_runs(cell.paragraphs, replacements, seen_p=seen_p)
                if cell.tables:
                    replace_in_tables(cell.tables, replacements, seen_p=seen_p, seen_cells=seen_cells)


def replace_in_container(container, replacements, seen_p=None):
    """
    본문 또는 머리글/바닥글 컨테이너의 문단, 표,
    그리고 콘텐츠 컨트롤(<w:sdt>) 및 텍스트 상자 내부 <w:p>까지 모두 치환
    """
    if container is None:
        return
    if seen_p is None:
        seen_p = set()

    replace_in_runs(container.paragraphs, replacements, seen_p=seen_p)
    replace_in_tables(container.tables, replacements, seen_p=seen_p)

    # <w:sdt>(페이지 번호 블록 등) 및 텍스트 상자 내부의 <w:p>까지 누락 없이 처리
    for p_elem in container._element.iter(W_P):
        if p_elem in seen_p:
            continue
        seen_p.add(p_elem)
        _replace_in_p_element(p_elem, replacements)


def process_docx(file_path, replacements):
    try:
        final_replacements = expand_department_replacements(replacements)
        doc = Document(file_path)
        seen_p = set()

        # 1. 본문 문단, 표, 콘텐츠 컨트롤/텍스트 상자 치환
        replace_in_container(doc, final_replacements, seen_p=seen_p)

        # 2. 머리글 / 바닥글 (일반, 첫 페이지, 짝수 페이지 모두 포함) 치환
        for section in doc.sections:
            containers = (
                section.header,
                section.first_page_header,
                section.even_page_header,
                section.footer,
                section.first_page_footer,
                section.even_page_footer,
            )
            for container in containers:
                if container is not None and not container.is_linked_to_previous:
                    replace_in_container(container, final_replacements, seen_p=seen_p)

        doc.save(file_path)
    except Exception as e:
        print(f"오류 발생 ({os.path.basename(file_path)}): {e}")

class DocNameChangeApp:
    def __init__(self, root):
        self.root = root
        self.root.title("ISO/IATF 표준문서 변수 일괄 치환기")
        self.root.geometry("640x560")
        self.root.resizable(False, False)

        # 1. 폴더 설정 프레임
        f_frame = tk.LabelFrame(root, text="작업 폴더 설정", padx=10, pady=10)
        f_frame.pack(fill="x", padx=15, pady=8)

        tk.Label(f_frame, text="원본 폴더:").grid(row=0, column=0, sticky="w", pady=3)
        self.src_entry = tk.Entry(f_frame, width=50)
        self.src_entry.grid(row=0, column=1, padx=5, pady=3)
        tk.Button(f_frame, text="찾아보기", command=self.browse_src).grid(row=0, column=2, pady=3)

        tk.Label(f_frame, text="출력 폴더:").grid(row=1, column=0, sticky="w", pady=3)
        self.dst_entry = tk.Entry(f_frame, width=50)
        self.dst_entry.grid(row=1, column=1, padx=5, pady=3)
        tk.Button(f_frame, text="찾아보기", command=self.browse_dst).grid(row=1, column=2, pady=3)

        # 2. 변수 설정 프레임 (빈칸으로 두면 원본 태그 유지)
        v_frame = tk.LabelFrame(root, text="문서 변수 입력 (빈칸으로 둘 경우 해당 변수 태그 유지)", padx=10, pady=10)
        v_frame.pack(fill="x", padx=15, pady=5)

        self.entries = {}
        fields = [
            ("문서 이니셜 ({{DOC_PREFIX}}):", "KS"),
            ("회사명 ({{COMPANY_NAME}}):", "주식회사 케이에스"),
            ("최근 개정일자 ({{REV_DATE}}):", "2026.10.01"),
            ("대표이사 성명 ({{CEO_NAME}}):", "홍길동"),
            ("사업장 주소 ({{COMPANY_ADDRESS}}):", ""),
            ("적용 제품군 ({{SCOPE_PRODUCTS}}):", "")
        ]

        for i, (label_text, default_val) in enumerate(fields):
            tk.Label(v_frame, text=label_text).grid(row=i, column=0, sticky="w", pady=4)
            entry = tk.Entry(v_frame, width=42)
            entry.insert(0, default_val)
            entry.grid(row=i, column=1, padx=5, pady=4, sticky="w")
            self.entries[label_text] = entry

        # 3. 진행 상황 및 실행부
        self.status_lbl = tk.Label(root, text="대기 중...")
        self.status_lbl.pack(pady=6)

        self.progress = ttk.Progressbar(root, length=600, mode='determinate')
        self.progress.pack(pady=4)

        self.run_btn = tk.Button(root, text="문서 일괄 생성 실행", height=2, command=self.execute_conversion)
        self.run_btn.pack(fill="x", padx=15, pady=12)

    def browse_src(self):
        folder = filedialog.askdirectory()
        if folder:
            self.src_entry.delete(0, tk.END)
            self.src_entry.insert(0, folder)

    def browse_dst(self):
        folder = filedialog.askdirectory()
        if folder:
            self.dst_entry.delete(0, tk.END)
            self.dst_entry.insert(0, folder)

    def execute_conversion(self):
        src = self.src_entry.get().strip()
        dst = self.dst_entry.get().strip()

        if not src or not os.path.exists(src):
            messagebox.showwarning("경고", "원본 폴더를 올바르게 선택해 주세요.")
            return
        if not dst:
            messagebox.showwarning("경고", "출력 폴더를 지정해 주세요.")
            return

        os.makedirs(dst, exist_ok=True)

        raw_inputs = {
            "{{DOC_PREFIX}}": self.entries["문서 이니셜 ({{DOC_PREFIX}}):"].get().strip(),
            "{{COMPANY_NAME}}": self.entries["회사명 ({{COMPANY_NAME}}):"].get().strip(),
            "{{REV_DATE}}": self.entries["최근 개정일자 ({{REV_DATE}}):"].get().strip(),
            "{{CEO_NAME}}": self.entries["대표이사 성명 ({{CEO_NAME}}):"].get().strip(),
            "{{COMPANY_ADDRESS}}": self.entries["사업장 주소 ({{COMPANY_ADDRESS}}):"].get().strip(),
            "{{SCOPE_PRODUCTS}}": self.entries["적용 제품군 ({{SCOPE_PRODUCTS}}):"].get().strip(),
        }

        # 값이 실제로 입력된 변수만 치환 목록에 포함 (빈칸인 변수는 원본 태그 그대로 보존)
        replacements = {k: v for k, v in raw_inputs.items() if v}

        files = [f for f in os.listdir(src) if f.endswith(".docx") and not f.startswith("~$")]
        if not files:
            messagebox.showwarning("경고", "원본 폴더 내에 워드(.docx) 파일이 없습니다.")
            return

        self.run_btn.config(state="disabled")
        self.progress["maximum"] = len(files)
        self.progress["value"] = 0

        for i, filename in enumerate(files, 1):
            # 파일명 치환
            new_filename = filename
            for k, v in replacements.items():
                new_filename = new_filename.replace(k, v)

            # 문서 접두사가 입력되었고 기존 KW1이 남아있는 경우 호환 치환
            if "{{DOC_PREFIX}}" in replacements and "KW1" in new_filename:
                new_filename = new_filename.replace("KW1", replacements["{{DOC_PREFIX}}"])

            src_file = os.path.join(src, filename)
            dst_file = os.path.join(dst, new_filename)

            shutil.copyfile(src_file, dst_file)
            
            # 입력된 변수가 1개라도 있을 때만 문서 내부 치환 실행
            if replacements:
                process_docx(dst_file, replacements)

            self.progress["value"] = i
            self.status_lbl.config(text=f"처리 중 ({i}/{len(files)}): {new_filename}")
            self.root.update()

        self.status_lbl.config(text="모든 문서 작업이 완료되었습니다.")
        self.run_btn.config(state="normal")
        messagebox.showinfo("완료", f"총 {len(files)}개 문서가 성공적으로 생성되었습니다.")

if __name__ == "__main__":
    root = tk.Tk()
    app = DocNameChangeApp(root)
    root.mainloop()