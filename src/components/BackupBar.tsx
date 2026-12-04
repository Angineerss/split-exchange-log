/**
 * F-08 백업·복원. 입력 화면(기록 저장 버튼 바로 아래)에 두어 바로 보이게 한다.
 * 목표 미설정 상태(새 기기 등)에서도 불러오기만은 할 수 있게 목표 설정 폼 아래에도 둔다.
 *
 * - [JSON 내보내기] 다시 불러올 수 있는 백업 (저장 형식 그대로 + 내보낸 시각)
 * - [CSV 내보내기]  엑셀에서 보는 사본 (불러오기 불가). 기록이 없으면 누를 수 없다.
 * - [JSON 불러오기] 형식 검사 → 지금 데이터가 있으면 덮어쓰기 확인 창 → 통째로 교체
 *
 * 변환·검사 함수는 storage/backup.ts (단위 테스트), 파일 저장·읽기는 storage/fileIO.ts.
 */
import { useId, useState } from 'react';
import type { ChangeEvent } from 'react';
import { describeData, formatDateTime } from '../domain/format';
import type { AppData } from '../domain/types';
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
  /** 불러오기 확정 (덮어쓰기 확인은 이 컴포넌트에서 먼저 받는다) */
  onImport: (data: AppData) => void;
}

interface PendingImport {
  data: AppData;
  exportedAt: string | null;
}

export default function BackupBar({ data, onImport }: BackupBarProps) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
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
    setError(ok ? null : '이 브라우저에서는 파일로 내보낼 수 없습니다.');
    setStatus(ok ? `${fileName} 파일로 내보냈습니다.` : '');
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = ''; // 같은 파일을 다시 골라도 change가 일어나도록 비운다
    if (!file) return;
    setError(null);
    setStatus('');

    const read = await readBackupFile(file);
    if (!read.ok) {
      setError(read.error);
      return;
    }
    const parsed = parseBackupJson(read.text);
    if (!parsed.ok) {
      setError(`불러올 수 없는 파일입니다. ${parsed.error}`);
      return;
    }
    if (hasCurrent) {
      setPending({ data: parsed.data, exportedAt: parsed.exportedAt });
    } else {
      onImport(parsed.data);
    }
  }

  const exportedAtText = pending?.exportedAt ? formatDateTime(pending.exportedAt) : null;

  return (
    <section className="glass panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="panel__title">
        {canExport ? '백업' : '백업 불러오기'}
      </h2>
      <p className="panel__lead">
        {canExport
          ? '기록은 이 브라우저에만 있어요. 기기를 바꾸기 전에 파일로 저장하세요.'
          : '다른 기기에서 내보낸 JSON 백업 파일이 있으면 불러와서 이어 쓸 수 있어요.'}
      </p>

      <div className="backup-buttons">
        {canExport && (
          <button type="button" className="button button--secondary button--block" onClick={() => exportFile('json')}>
            JSON으로 내보내기
          </button>
        )}

        {/* label 안에 파일 입력을 넣으면 버튼처럼 눌러도 기기 파일 선택 창이 열린다 (자바스크립트 click 불필요) */}
        <label className="button button--secondary button--block file-button">
          <input
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={handleFileChange}
          />
          JSON 불러오기
        </label>

        {canExport && (
          <button
            type="button"
            className="button button--secondary button--block"
            disabled={data.records.length === 0}
            onClick={() => exportFile('csv')}
          >
            CSV 내려받기
          </button>
        )}
      </div>

      {canExport && (
        <p className="hint">JSON은 다시 불러올 수 있는 백업이고, CSV는 엑셀에서 보는 사본이에요(불러오기 불가).</p>
      )}

      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <p className="form-status" role="status">
        {status}
      </p>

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
              지금 기록({describeData(data)})은 사라지고 되돌릴 수 없습니다. 필요하면 먼저 [JSON으로 내보내기]로
              지금 기록을 백업해 두세요.
            </p>
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}
