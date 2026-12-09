/**
 * F-08 백업·복원. 기록 탭 목록 아래에 "백업 | 내보내기 | 불러오기 | 엑셀 저장" 한 상자로 둔다.
 * 파일 형식 이름(JSON·CSV)은 화면에서 빼고 하는 일로 부른다.
 * 목표 미설정 상태(새 기기 등)에서도 불러오기만은 할 수 있게 첫 화면에 한 줄 링크(variant="link")로 둔다.
 *
 * - [내보내기]  다시 불러올 수 있는 백업 파일(JSON, 저장 형식 그대로 + 내보낸 시각)
 * - [불러오기]  형식 검사 → 지금 데이터가 있으면 덮어쓰기 확인 창 → 통째로 교체
 * - [엑셀 저장] 엑셀에서 여는 사본(CSV, 불러오기 불가). 기록이 없으면 누를 수 없다.
 *
 * 결과·오류 안내는 화면 높이를 늘리지 않도록 App의 토스트로 보낸다.
 *
 * 변환·검사 함수는 storage/backup.ts (단위 테스트), 파일 저장·읽기는 storage/fileIO.ts.
 */
import { useId, useState } from 'react';
import type { ChangeEvent } from 'react';
import { describeData, formatDateTime } from '../domain/format';
import type { AppData } from '../domain/types';
import type { Notice } from './Toast';
import {
  CSV_MIME,
  JSON_MIME,
  backupFileName,
  parseBackupJson,
  toBackupJson,
  toCsv,
} from '../storage/backup';
import { downloadText, readBackupFile } from '../storage/fileIO';
import ConfirmDialog from './ConfirmDialog';

interface BackupBarProps {
  data: AppData;
  /** box: 기록 탭의 한 줄 상자 / link: 첫 화면의 "백업 불러오기" 링크 */
  variant?: 'box' | 'link';
  /** 불러오기 확정 (덮어쓰기 확인은 이 컴포넌트에서 먼저 받는다) */
  onImport: (data: AppData) => void;
  /** 내보내기 결과·오류 안내 (토스트) */
  onNotice: (notice: Notice) => void;
}

interface PendingImport {
  data: AppData;
  exportedAt: string | null;
}

export default function BackupBar({ data, variant = 'box', onImport, onNotice }: BackupBarProps) {
  const id = useId();
  const [pending, setPending] = useState<PendingImport | null>(null);

  const canExport = data.goal !== null;
  const hasCurrent = data.goal !== null || data.records.length > 0;

  function exportFile(kind: 'json' | 'csv') {
    const now = new Date();
    const fileName = backupFileName(kind, now);
    const ok =
      kind === 'json'
        ? downloadText(toBackupJson(data, now), fileName, JSON_MIME)
        : downloadText(toCsv(data), fileName, CSV_MIME);
    onNotice(
      ok
        ? { text: `${fileName} 파일로 저장했습니다.`, tone: 'ok' }
        : { text: '이 브라우저에서는 파일로 내보낼 수 없습니다.', tone: 'warn' },
    );
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = ''; // 같은 파일을 다시 골라도 change가 일어나도록 비운다
    if (!file) return;

    const read = await readBackupFile(file);
    if (!read.ok) {
      onNotice({ text: read.error, tone: 'warn' });
      return;
    }
    const parsed = parseBackupJson(read.text);
    if (!parsed.ok) {
      onNotice({ text: `불러올 수 없는 파일입니다. ${parsed.error}`, tone: 'warn' });
      return;
    }
    if (hasCurrent) {
      setPending({ data: parsed.data, exportedAt: parsed.exportedAt });
    } else {
      onImport(parsed.data);
    }
  }

  const exportedAtText = pending?.exportedAt ? formatDateTime(pending.exportedAt) : null;

  const confirm = (
    <ConfirmDialog
      open={pending !== null}
      title="지금 기록을 덮어쓸까요?"
      confirmLabel="덮어쓰기"
      destructive
      onCancel={() => setPending(null)}
      onConfirm={() => {
        if (pending !== null) onImport(pending.data);
        setPending(null);
      }}
    >
      {pending && (
        <>
          <p className="confirm-dialog__detail">
            불러올 파일: {describeData(pending.data)}
            {exportedAtText && ` (${exportedAtText} 내보냄)`}
          </p>
          <p>
            지금 기록({describeData(data)})은 사라지고 되돌릴 수 없습니다. 필요하면 먼저 [내보내기]로
            지금 기록을 백업해 두세요.
          </p>
        </>
      )}
    </ConfirmDialog>
  );

  // label 안에 파일 입력을 넣으면 눌러도 기기 파일 선택 창이 열린다 (자바스크립트 click 불필요)
  const fileInput = (
    <input
      type="file"
      accept=".json,application/json"
      className="visually-hidden"
      aria-label="불러오기 (내보낸 백업 파일)"
      onChange={handleFileChange}
    />
  );

  // 목표가 없는 첫 화면: [시작하기] 위 한 줄 링크
  if (variant === 'link') {
    return (
      <div className="backup-link">
        다른 기기에서 쓰던 기록이 있나요?
        <label className="backup-link__action file-button">
          {fileInput}
          백업 불러오기
        </label>
        {confirm}
      </div>
    );
  }

  // 기록 탭: "백업 | 내보내기 | 불러오기 | 엑셀 저장" 한 상자
  return (
    <section className="glass backup-box" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="backup-box__title">
        백업
      </h2>
      <div className="backup-box__actions">
        <button
          type="button"
          className="backup-box__action"
          aria-label="내보내기 (다시 불러올 수 있는 백업 파일)"
          disabled={!canExport}
          onClick={() => exportFile('json')}
        >
          내보내기
        </button>
        <label className="backup-box__action file-button">
          {fileInput}
          불러오기
        </label>
        <button
          type="button"
          className="backup-box__action"
          aria-label="엑셀 저장 (엑셀에서 여는 사본, 불러오기 불가)"
          disabled={data.records.length === 0}
          onClick={() => exportFile('csv')}
        >
          엑셀 저장
        </button>
      </div>
      {confirm}
    </section>
  );
}
