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
