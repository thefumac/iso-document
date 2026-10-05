import os
import shutil
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from docx import Document

def replace_in_runs(paragraphs, replacements):
    """
    단락(Paragraph)의 폰트, 크기, 색상 등 서식을 100% 보존하면서
    내부 텍스트의 변수만 정밀하게 치환하는 함수
    """
    for p in paragraphs:
        p_text = p.text
        if not any(k in p_text for k in replacements):
            continue

        # 1. 단일 Run 안에 변수가 온전히 포함된 경우
        for run in p.runs:
            for k, v in replacements.items():
                if k in run.text:
                    run.text = run.text.replace(k, v)

        # 2. 워드 내부 XML 분할로 변수가 쪼개진 경우
        if any(k in p.text for k in replacements):
            combined_text = p.text
            for k, v in replacements.items():
                combined_text = combined_text.replace(k, v)
            if p.runs:
                first_run = p.runs[0]
                first_run.text = combined_text
                for r in p.runs[1:]:
                    r.text = ""

def process_docx(file_path, replacements):
    try:
        doc = Document(file_path)

        # 1. 본문 문단 치환
        replace_in_runs(doc.paragraphs, replacements)

        # 2. 표(테이블) 내부 셀 치환
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    replace_in_runs(cell.paragraphs, replacements)

        # 3. 머리글 / 바닥글 치환
        for section in doc.sections:
            if section.header:
                replace_in_runs(section.header.paragraphs, replacements)
                for table in section.header.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            replace_in_runs(cell.paragraphs, replacements)
            if section.footer:
                replace_in_runs(section.footer.paragraphs, replacements)
                for table in section.footer.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            replace_in_runs(cell.paragraphs, replacements)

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