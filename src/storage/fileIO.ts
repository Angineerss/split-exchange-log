/**
 * F-08 브라우저 파일 저장·읽기. DOM API를 쓰므로 단위 테스트 대신 화면에서 확인한다.
 * 파일은 서버로 보내지 않는다: 내보내기는 blob: 주소로 기기에 바로 저장하고,
 * 불러오기는 사용자가 고른 파일을 브라우저 안에서만 읽는다 (NFR-01 외부 전송 없음).
 */
import { MAX_BACKUP_BYTES } from './backup';

/** 문자열을 파일로 저장한다. 실패하면 false */
export function downloadText(text: string, fileName: string, mimeType: string): boolean {
  try {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Safari는 클릭 직후 URL을 해제하면 저장이 실패할 수 있어 잠시 뒤에 해제한다.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return true;
  } catch {
    return false;
  }
}

export type ReadResult = { ok: true; text: string } | { ok: false; error: string };

/** 사용자가 고른 백업 파일을 문자열로 읽는다 (크기 검사 포함). */
export async function readBackupFile(file: File): Promise<ReadResult> {
  if (file.size > MAX_BACKUP_BYTES) {
    return { ok: false, error: '파일이 너무 큽니다. 이 서비스에서 내보낸 JSON 백업 파일을 골라 주세요.' };
  }
  try {
    return { ok: true, text: await file.text() };
  } catch {
    return { ok: false, error: '파일을 읽지 못했습니다. 다시 골라 주세요.' };
  }
}
