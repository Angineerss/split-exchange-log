/**
 * F-02 환전 기록 입력 (BR-02, FR-01).
 * 빈칸·0 이하·숫자 아님은 저장하지 않고 해당 칸 아래에 안내한다.
 * 계좌·카드 번호 입력 칸은 두지 않는다 (NFR-01).
 *
 * TODO(F-10): 환전 수단 태그 [은행 현찰 / 트래블카드] 선택(고르지 않아도 저장). 지금은 method: null로 저장.
 * TODO(F-12): 입력란 끝에 단위(원 / 엔 / 유로) 표시, 입력값으로 계산한 건별 환율을 결과와 같은 단위로 미리 보기.
 * TODO(F-13): isRateSuspicious()가 true면 저장은 하되 "금액을 다시 확인해 주세요" 경고 표시.
 */
import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { todayString } from '../domain/records';
import type { Currency } from '../domain/types';
import { validateRecordInput } from '../domain/validate';
import type { FieldErrors, RecordField, RecordValue } from '../domain/validate';

interface RecordFormProps {
  currency: Currency;
  onSubmit: (value: RecordValue) => void;
}

const FIELD_ORDER: RecordField[] = ['date', 'krw', 'foreign'];

export default function RecordForm({ currency, onSubmit }: RecordFormProps) {
  const id = useId();
  const [date, setDate] = useState(() => todayString());
  const [krw, setKrw] = useState('');
  const [foreign, setForeign] = useState('');
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({});
  const [savedMessage, setSavedMessage] = useState('');
  const refs = {
    date: useRef<HTMLInputElement>(null),
    krw: useRef<HTMLInputElement>(null),
    foreign: useRef<HTMLInputElement>(null),
  };

  function clearError(field: RecordField) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSavedMessage('');
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateRecordInput({ date, krw, foreign, method: null }, currency);
    if (!result.ok) {
      setErrors(result.errors);
      setSavedMessage('');
      const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
      if (first) refs[first].current?.focus();
      return;
    }
    onSubmit(result.value);
    setErrors({});
    setKrw('');
    setForeign('');
    setSavedMessage(`${result.value.date} 기록을 저장했습니다.`);
  }

  const fieldProps = (field: RecordField) => ({
    id: `${id}-${field}`,
    ref: refs[field],
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
  });

  const errorText = (field: RecordField) =>
    errors[field] ? (
      <p id={`${id}-${field}-error`} className="field__error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form className="record-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-date`}>
          환전한 날짜
        </label>
        <input
          {...fieldProps('date')}
          className="input"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            clearError('date');
          }}
        />
        {errorText('date')}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-krw`}>
          낸 원화
        </label>
        <input
          {...fieldProps('krw')}
          className="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="예: 450,000"
          value={krw}
          onChange={(e) => {
            setKrw(e.target.value);
            clearError('krw');
          }}
        />
        {errorText('krw')}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-foreign`}>
          받은 외화 ({currency})
        </label>
        <input
          {...fieldProps('foreign')}
          className="input"
          type="text"
          inputMode={currency === 'EUR' ? 'decimal' : 'numeric'}
          autoComplete="off"
          placeholder={currency === 'EUR' ? '예: 300.50' : '예: 50,000'}
          value={foreign}
          onChange={(e) => {
            setForeign(e.target.value);
            clearError('foreign');
          }}
        />
        {errorText('foreign')}
      </div>

      <div className="actions">
        <button type="submit" className="button button--primary button--block">
          기록 저장
        </button>
      </div>
      <p className="form-status" role="status">
        {savedMessage}
      </p>
    </form>
  );
}
