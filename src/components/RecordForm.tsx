/**
 * F-02 환전 기록 입력 (BR-02, FR-01) · F-07 기록 수정 (BR-04).
 * 빈칸·0 이하·숫자 아님은 저장하지 않고 해당 칸 아래에 안내한다. 수정할 때도 같은 규칙을 쓴다.
 * 계좌·카드 번호 입력 칸은 두지 않는다 (NFR-01).
 *
 * - 추가 모드(initial 없음): 저장하면 금액 칸을 비우고 "저장했습니다"를 보여 준다. 날짜는 남겨 둔다.
 * - 수정 모드(initial 있음): 기존 값으로 채우고 [취소] [수정 저장]. 닫는 것은 부모(RecordList)가 한다.
 *
 * F-10: 환전 수단 태그 [카드 / 현금 / 계좌 / 선택 안 함] — 바꾼 외화를 지금 어떤 형태로 들고 있는지(보유 형태).
 *       고르지 않아도 저장된다(null → 미분류). 선택지 아래에 각 분류의 설명을 보여 준다.
 *       추가 후에도 날짜처럼 마지막 선택을 남겨 둔다(같은 수단으로 연달아 입력하는 경우가 많아서).
 * F-12: 입력란 끝에 단위(원 / 엔 / 유로)를 보여 주고, 두 금액을 넣으면 건별 환율을
 *       결과 화면과 같은 단위(원/100엔, 원/유로)로 미리 보여 준다.
 * F-13: 미리 본 환율이 상식 범위를 크게 벗어나면 "금액을 다시 확인해 주세요" 경고.
 *       저장은 막지 않는다(드물지만 실제 값일 수 있으므로). 저장 후 안내와 기록 목록에도 경고가 남는다.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CURRENCIES } from '../domain/currency';
import { formatRate } from '../domain/format';
import { todayString } from '../domain/records';
import { EXCHANGE_METHODS, METHOD_DESCRIPTIONS, METHOD_LABELS } from '../domain/types';
import type { Currency, ExchangeMethod } from '../domain/types';
import { RATE_CHECK_MESSAGE, isRateSuspicious, previewRate, validateRecordInput } from '../domain/validate';
import type { FieldErrors, RecordField, RecordFormInput, RecordValue } from '../domain/validate';

interface RecordFormProps {
  currency: Currency;
  onSubmit: (value: RecordValue) => void;
  /** F-07 수정 모드: 기존 기록 값 */
  initial?: RecordFormInput;
  /** F-07 수정 모드: 폼 위 제목. 열릴 때 이 제목으로 포커스를 옮긴다 */
  heading?: string;
  submitLabel?: string;
  onCancel?: () => void;
  /**
   * 추가 폼 전용: 목록에서 기록을 수정·삭제할 때마다 값이 바뀐다.
   * 바뀌면 이 폼의 저장 안내("~ 기록을 저장했습니다", F-13 경고)를 지운다.
   * 이미 고친 기록에 대한 경고가 남아 헷갈리지 않게 하려는 것 (12/04 시험에서 발견).
   */
  noticeResetKey?: number;
}

const FIELD_ORDER: RecordField[] = ['date', 'krw', 'foreign'];

export default function RecordForm({
  currency,
  onSubmit,
  initial,
  heading,
  submitLabel = '기록 저장',
  onCancel,
  noticeResetKey = 0,
}: RecordFormProps) {
  const isEdit = initial !== undefined;
  const id = useId();
  const [date, setDate] = useState(() => initial?.date ?? todayString());
  const [krw, setKrw] = useState(initial?.krw ?? '');
  const [foreign, setForeign] = useState(initial?.foreign ?? '');
  const [method, setMethod] = useState<ExchangeMethod | null>(initial?.method ?? null);
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({});
  const [savedMessage, setSavedMessage] = useState('');
  /** 저장은 됐지만 F-13 경고가 붙은 경우 (안내 색을 바꾼다) */
  const [savedWarn, setSavedWarn] = useState(false);
  // 목록에서 수정·삭제가 일어나면(noticeResetKey 변경) 저장 안내를 지운다.
  // 이펙트 대신 렌더 중에 이전 값과 비교하는 React 권장 방식을 쓴다.
  const [seenResetKey, setSeenResetKey] = useState(noticeResetKey);
  if (seenResetKey !== noticeResetKey) {
    setSeenResetKey(noticeResetKey);
    setSavedMessage('');
    setSavedWarn(false);
  }
  const headingRef = useRef<HTMLParagraphElement>(null);
  const refs = {
    date: useRef<HTMLInputElement>(null),
    krw: useRef<HTMLInputElement>(null),
    foreign: useRef<HTMLInputElement>(null),
  };

  // 수정 폼이 열리면 제목으로 포커스를 옮긴다. 입력 칸에 바로 포커스를 주면
  // 휴대폰에서 키보드·날짜 선택기가 갑자기 열리므로 제목(tabIndex=-1)을 고른다.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  function clearError(field: RecordField) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSavedMessage('');
    setSavedWarn(false);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateRecordInput({ date, krw, foreign, method }, currency);
    if (!result.ok) {
      setErrors(result.errors);
      setSavedMessage('');
      const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
      if (first) refs[first].current?.focus();
      return;
    }
    onSubmit(result.value);
    if (isEdit) return; // 수정 폼은 부모가 닫는다
    setErrors({});
    setKrw('');
    setForeign('');
    const warn = isRateSuspicious(result.value, currency) ? ` 환율이 평소 범위를 크게 벗어납니다. ${RATE_CHECK_MESSAGE}.` : '';
    setSavedMessage(`${result.value.date} 기록을 저장했습니다.${warn}`);
    setSavedWarn(warn !== '');
  }

  const preview = previewRate(krw, foreign, currency);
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
    <form
      className={isEdit ? 'record-form record-form--edit' : 'record-form'}
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby={heading ? `${id}-heading` : undefined}
    >
      {heading && (
        <p id={`${id}-heading`} ref={headingRef} tabIndex={-1} className="record-form__heading">
          {heading}
        </p>
      )}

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
          받은 외화 ({currency})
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
              [errors.foreign ? `${id}-foreign-error` : null, preview ? previewId : null]
                .filter(Boolean)
                .join(' ') || undefined
            }
          />
          <span className="input-affix__unit" aria-hidden="true">
            {CURRENCIES[currency].amountUnit}
          </span>
        </div>
        {errorText('foreign')}
        {preview && (
          <p id={previewId} className={preview.suspicious ? 'rate-preview rate-preview--warn' : 'rate-preview'}>
            이번 환율 <strong>{formatRate(preview.rate, currency)}</strong>
            {preview.suspicious && (
              <span className="rate-preview__warn">
                ⚠ 평소 환율과 크게 다릅니다. {RATE_CHECK_MESSAGE}. (원화·외화 칸이 바뀌었거나 0이 빠졌는지)
              </span>
            )}
          </p>
        )}
      </div>

      <fieldset className="field">
        <legend className="field__label">
          환전 수단 <span className="field__optional">(선택)</span>
        </legend>
        <div className="segmented segmented--4">
          {([...EXCHANGE_METHODS, null] as const).map((m) => (
            <label key={m ?? 'none'} className="segmented__option">
              <input
                type="radio"
                name={`${id}-method`}
                value={m ?? ''}
                checked={method === m}
                onChange={() => setMethod(m)}
              />
              <span>{m === null ? '선택 안 함' : METHOD_LABELS[m]}</span>
            </label>
          ))}
        </div>
        <dl className="method-help">
          {EXCHANGE_METHODS.map((m) => (
            <div key={m}>
              <dt>{METHOD_LABELS[m]}</dt>
              <dd>{METHOD_DESCRIPTIONS[m]}</dd>
            </div>
          ))}
        </dl>
      </fieldset>

      <div className="actions">
        {onCancel && (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            취소
          </button>
        )}
        <button
          type="submit"
          className={isEdit ? 'button button--primary' : 'button button--primary button--block'}
        >
          {submitLabel}
        </button>
      </div>
      {!isEdit && (
        <p className={savedWarn ? 'form-status form-status--warn' : 'form-status'} role="status">
          {savedMessage}
        </p>
      )}
    </form>
  );
}
