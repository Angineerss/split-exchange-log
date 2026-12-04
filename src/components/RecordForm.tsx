/**
 * F-02 환전 기록 입력 (BR-02, FR-01) · F-07 기록 수정 (BR-04). 바텀 시트 안에서 쓴다.
 * 빈칸·0 이하·숫자 아님은 저장하지 않고 해당 칸 아래에 안내한다. 수정할 때도 같은 규칙을 쓴다.
 * 계좌·카드 번호 입력 칸은 두지 않는다 (NFR-01). 저장·취소 뒤 시트를 닫는 것은 부모가 한다.
 *
 * F-10: 환전 수단 [없음 / 카드 / 계좌 / 현금] — 바꾼 외화를 지금 어떤 형태로 들고 있는지(보유 형태).
 *       고르지 않아도 저장된다(null → 미분류). 고른 분류의 설명을 아래에 보여 준다.
 * F-12: 입력란 끝에 단위(원 / 엔 / 유로), 두 금액을 넣으면 "이번 환율"을 결과와 같은 단위로 미리 보기.
 * F-13: 미리 본 환율이 상식 범위를 크게 벗어나면 "금액을 다시 확인해 주세요" 경고. 저장은 막지 않는다.
 */
import { useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { CURRENCIES } from '../domain/currency';
import { rateParts } from '../domain/format';
import { todayString } from '../domain/records';
import { METHOD_DESCRIPTIONS, METHOD_LABELS } from '../domain/types';
import type { Currency, ExchangeMethod } from '../domain/types';
import { RATE_CHECK_MESSAGE, previewRate, validateRecordInput } from '../domain/validate';
import type { FieldErrors, RecordField, RecordFormInput, RecordValue } from '../domain/validate';

interface RecordFormProps {
  currency: Currency;
  heading: string;
  /** 시트의 aria-labelledby와 맞출 제목 id */
  headingId: string;
  onSubmit: (value: RecordValue) => void;
  onCancel: () => void;
  /** F-07 수정 모드: 기존 기록 값 */
  initial?: RecordFormInput;
  /** F-07 수정 모드: [이 기록 삭제] */
  onDelete?: () => void;
  submitLabel?: string;
}

const FIELD_ORDER: RecordField[] = ['date', 'krw', 'foreign'];

/** 시트의 수단 선택 순서 (Figma 기록 추가 시트 기준) */
const METHOD_OPTIONS: readonly (ExchangeMethod | null)[] = [null, 'travel_card', 'account', 'bank_cash'];

export default function RecordForm({
  currency,
  heading,
  headingId,
  onSubmit,
  onCancel,
  initial,
  onDelete,
  submitLabel = '기록 저장',
}: RecordFormProps) {
  const id = useId();
  const [date, setDate] = useState(() => initial?.date ?? todayString());
  const [krw, setKrw] = useState(initial?.krw ?? '');
  const [foreign, setForeign] = useState(initial?.foreign ?? '');
  const [method, setMethod] = useState<ExchangeMethod | null>(initial?.method ?? null);
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({});
  const refs = {
    date: useRef<HTMLInputElement>(null),
    krw: useRef<HTMLInputElement>(null),
    foreign: useRef<HTMLInputElement>(null),
  };

  function clearError(field: RecordField) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateRecordInput({ date, krw, foreign, method }, currency);
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
      if (first) refs[first].current?.focus();
      return;
    }
    onSubmit(result.value);
  }

  const preview = previewRate(krw, foreign, currency);
  const previewText = preview ? rateParts(preview.rate, currency) : null;
  const previewId = `${id}-preview`;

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
    <form className="record-form" onSubmit={handleSubmit} noValidate aria-labelledby={headingId}>
      <h2 id={headingId} className="record-form__heading" tabIndex={-1} data-autofocus>
        {heading}
      </h2>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-date`}>
          날짜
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
        <div className="input-affix">
          <input
            {...fieldProps('krw')}
            className="input input--affixed"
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
          <span className="input-affix__unit" aria-hidden="true">
            원
          </span>
        </div>
        {errorText('krw')}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-foreign`}>
          받은 외화
        </label>
        <div className="input-affix">
          <input
            {...fieldProps('foreign')}
            className="input input--affixed"
            type="text"
            inputMode={currency === 'EUR' ? 'decimal' : 'numeric'}
            autoComplete="off"
            placeholder={currency === 'EUR' ? '예: 300.50' : '예: 50,000'}
            value={foreign}
            onChange={(e) => {
              setForeign(e.target.value);
              clearError('foreign');
            }}
            aria-describedby={
              [errors.foreign ? `${id}-foreign-error` : null, previewId].filter(Boolean).join(' ') || undefined
            }
          />
          <span className="input-affix__unit" aria-hidden="true">
            {CURRENCIES[currency].amountUnit}
          </span>
        </div>
        {errorText('foreign')}
      </div>

      <div id={previewId}>
        <p className={preview?.suspicious ? 'rate-preview rate-preview--warn' : 'rate-preview'}>
          <span>이번 환율</span>
          {previewText ? (
            <strong>
              {previewText.value} {previewText.unit}
            </strong>
          ) : (
            <span>두 금액을 넣으면 계산돼요</span>
          )}
        </p>
        {preview?.suspicious && (
          <p className="rate-warn">
            ⚠ 평소 환율과 크게 다릅니다. {RATE_CHECK_MESSAGE}. (원화·외화 칸이 바뀌었거나 0이 빠졌는지)
          </p>
        )}
      </div>

      <fieldset className="field">
        <legend className="field__label">
          환전 수단 <span className="field__optional">(선택)</span>
        </legend>
        <div className="segmented" style={{ '--segments': METHOD_OPTIONS.length } as CSSProperties}>
          {METHOD_OPTIONS.map((m) => (
            <label key={m ?? 'none'} className="segmented__option">
              <input
                type="radio"
                name={`${id}-method`}
                value={m ?? ''}
                checked={method === m}
                onChange={() => setMethod(m)}
              />
              <span>{m === null ? '없음' : METHOD_LABELS[m]}</span>
            </label>
          ))}
        </div>
        <p className="field__hint">
          {method === null ? '고르지 않으면 "미분류"로 저장돼요' : METHOD_DESCRIPTIONS[method]}
        </p>
      </fieldset>

      <div className="actions">
        <button type="button" className="button button--secondary" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="button button--primary">
          {submitLabel}
        </button>
      </div>
      {onDelete && (
        <button type="button" className="button button--text-danger" onClick={onDelete}>
          이 기록 삭제
        </button>
      )}
    </form>
  );
}
