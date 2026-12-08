/**
 * F-02 환전 기록 입력 (BR-02, FR-01) · F-07 기록 수정 (BR-04). 바텀 시트 안에서 쓴다.
 * 빈칸·0 이하·숫자 아님은 저장하지 않고 해당 칸 아래에 안내한다. 수정할 때도 같은 규칙을 쓴다.
 * 계좌·카드 번호 입력 칸은 두지 않는다 (NFR-01). 저장·취소 뒤 시트를 닫는 것은 부모가 한다.
 *
 * 입력은 [낸 원화 + 환전한 환율] 두 칸이다. 받은 외화는 환율로 계산해 "받을 외화"로 미리 보여 준다
 * (영수증·앱에 적힌 환율을 그대로 옮겨 적는 편이 받은 외화를 계산해 넣는 것보다 쉽기 때문).
 *
 * F-10: 환전 수단 [카드 / 계좌 / 현금] 중 하나를 꼭 고른다 — 바꾼 외화를 지금 어떤 형태로 들고 있는지(보유 형태).
 *       새 기록은 카드가 미리 골라져 있다. 고른 분류의 설명을 아래에 보여 준다.
 * F-12: 입력란 끝에 단위(원 / 원/100엔·원/유로), 두 칸을 넣으면 "받을 외화" 미리 보기.
 * F-13: 환율이 상식 범위를 크게 벗어나면 "금액을 다시 확인해 주세요" 경고. 저장은 막지 않는다.
 */
import { useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { CURRENCIES } from '../domain/currency';
import { formatForeign } from '../domain/format';
import { todayString } from '../domain/records';
import { METHOD_DESCRIPTIONS, METHOD_LABELS } from '../domain/types';
import type { Currency, ExchangeMethod } from '../domain/types';
import { RATE_CHECK_MESSAGE, previewForeign, validateRecordInput } from '../domain/validate';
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
  /** F-07 수정 모드: 원래 받은 외화. 원화·환율 칸을 그대로 두고 저장하면 이 값을 유지한다(환율 반올림으로 1엔씩 바뀌지 않게) */
  initialForeign?: number;
  /** F-07 수정 모드: [이 기록 삭제] */
  onDelete?: () => void;
  submitLabel?: string;
}

const FIELD_ORDER: RecordField[] = ['date', 'krw', 'rate'];

/** 시트의 수단 선택 순서 (Figma 기록 추가 시트 기준) */
const METHOD_OPTIONS: readonly ExchangeMethod[] = ['travel_card', 'account', 'bank_cash'];

export default function RecordForm({
  currency,
  heading,
  headingId,
  onSubmit,
  onCancel,
  initial,
  initialForeign,
  onDelete,
  submitLabel = '기록 저장',
}: RecordFormProps) {
  const id = useId();
  const [date, setDate] = useState(() => initial?.date ?? todayString());
  const [krw, setKrw] = useState(initial?.krw ?? '');
  const [rate, setRate] = useState(initial?.rate ?? '');
  // 새 기록은 카드를 미리 고른다. 예전 미분류 기록을 고칠 때는 비워 두고 고르게 한다.
  const [method, setMethod] = useState<ExchangeMethod | null>(initial ? initial.method : 'travel_card');
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({});
  const refs = {
    date: useRef<HTMLInputElement>(null),
    krw: useRef<HTMLInputElement>(null),
    rate: useRef<HTMLInputElement>(null),
  };

  function clearError(field: RecordField) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateRecordInput({ date, krw, rate, method }, currency);
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
      if (first === 'date' || first === 'krw' || first === 'rate') refs[first].current?.focus();
      return;
    }
    const unchanged = initial !== undefined && krw === initial.krw && rate === initial.rate;
    onSubmit(unchanged && initialForeign !== undefined ? { ...result.value, foreign: initialForeign } : result.value);
  }

  const preview = previewForeign(krw, rate, currency);
  const previewId = `${id}-preview`;
  const info = CURRENCIES[currency];

  const fieldProps = (field: 'date' | 'krw' | 'rate') => ({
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
        <label className="field__label" htmlFor={`${id}-rate`}>
          환전한 환율
        </label>
        <div className="input-affix">
          <input
            {...fieldProps('rate')}
            className="input input--affixed input--rate"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={currency === 'EUR' ? '예: 1,520.30' : '예: 915.40'}
            value={rate}
            onChange={(e) => {
              setRate(e.target.value);
              clearError('rate');
            }}
            aria-describedby={
              [errors.rate ? `${id}-rate-error` : null, previewId].filter(Boolean).join(' ') || undefined
            }
          />
          <span className="input-affix__unit" aria-hidden="true">
            {info.rateUnit}
          </span>
        </div>
        {errorText('rate')}
      </div>

      <div id={previewId}>
        <p className={preview?.suspicious ? 'rate-preview rate-preview--warn' : 'rate-preview'}>
          <span>받을 외화</span>
          {preview ? (
            <strong>{formatForeign(preview.foreign, currency)}</strong>
          ) : (
            <span>원화와 환율을 넣으면 계산돼요</span>
          )}
        </p>
        {preview?.suspicious && (
          <p className="rate-warn">
            ⚠ 평소 환율과 크게 다릅니다. {RATE_CHECK_MESSAGE}.
            {currency === 'JPY' && ' (엔화 환율은 100엔당 원화예요)'}
          </p>
        )}
      </div>

      <fieldset
        className="field"
        aria-describedby={errors.method ? `${id}-method-error` : undefined}
      >
        <legend className="field__label">환전 수단</legend>
        <div className="segmented" style={{ '--segments': METHOD_OPTIONS.length } as CSSProperties}>
          {METHOD_OPTIONS.map((m) => (
            <label key={m} className="segmented__option">
              <input
                type="radio"
                name={`${id}-method`}
                value={m}
                checked={method === m}
                onChange={() => {
                  setMethod(m);
                  clearError('method');
                }}
              />
              <span>{METHOD_LABELS[m]}</span>
            </label>
          ))}
        </div>
        {errors.method ? (
          <p id={`${id}-method-error`} className="field__error">
            {errors.method}
          </p>
        ) : (
          <p className="field__hint">{method === null ? '카드·계좌·현금 중 하나를 골라 주세요' : METHOD_DESCRIPTIONS[method]}</p>
        )}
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
