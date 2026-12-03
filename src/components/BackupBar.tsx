/**
 * F-08 백업·복원 (1순위) — 자리만 잡아 둔 컴포넌트. 입력 화면(기록 저장 버튼 바로 아래)에 배치되어 있다.
 *
 * TODO(F-08):
 *  - props: { data: AppData; onImport: (data: AppData) => void }
 *  - [JSON 내보내기] toBackupJson(data) → Blob → <a download={backupFileName('json')}> 클릭
 *  - [CSV 내보내기]  toCsv(data) → Blob(text/csv) → backupFileName('csv')
 *  - [JSON 불러오기] <input type="file" accept="application/json,.json"> → file.text()
 *      → parseBackupJson(text) 실패 시 error 문구 표시
 *      → 성공 시 confirm("지금 기록을 지우고 불러온 기록으로 바꿀까요?") 후 onImport
 *  - 변환·검사 함수는 src/storage/backup.ts에 구현·테스트되어 있다.
 *  - 완성되면 WarningBanner에 "내보내기로 백업해 두세요." 한 줄을 덧붙인다.
 */
export default function BackupBar() {
  return null;
}
