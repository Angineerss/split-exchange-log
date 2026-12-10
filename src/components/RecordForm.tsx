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
 *       낸 원화는 만 원 단위로 입력한다 (50 → 500,000원, 46.39 → 463,900원). 칸 아래에 원 단위 금액을 보여 준다.
 *       저장 형식·검증은 그대로 원 단위라, 칸 문자열을 manToWonText로 바꿔 넘긴다.
 *       "만 원" 뒤 작은 ? 를 누르면 소액(만 원 미만)은 소수점으로 적는다는 안내가 펼쳐진다 (Esc로 닫힘).
 * F-13: 환율이 상식 범위를 크게 벗어나면 "금액을 다시 확인해 주세요" 경고. 저장은 막지 않는다.
 *
 * 알림 붙여넣기(새 기록만): 맨 위 [은행 알림 붙여넣기]를 누르면 같은 시트 안에서 붙여넣기 화면으로 바뀐다.
 * [읽어 오기]를 누르면 읽은 값으로 칸을 채우고(연한 파랑 + "알림에서"), 사용자가 확인한 뒤 저장한다.
 * 붙여 넣은 글은 이 기기에서만 읽는다(domain/notice.ts).
 *
 * 그날 기준환율 참고(교수 피드백 "환율 추천"): 환율 칸 아래 "11월 2일 기준환율 918.60원/100엔 [넣기]".
 * 고른 날짜의 한국수출입은행 매매기준율(고시가 없으면 이전 영업일 값과 그 날짜)이고, [넣기]는 환율 칸을 채운다.
 * 실제 환전 환율은 보통 수수료만큼 더 높으므로, 넣은 뒤에는 영수증 환율과 다르면 고쳐 달라고 안내한다.
 * 요청에는 날짜만 담고, 받아 오지 못하면 줄을 숨긴다(직접 입력은 그대로).
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { CURRENCIES } from '../domain/currency';
import { formatForeign, formatKrw, formatMonthDay, formatRate } from '../domain/format';
import { noticeToFill, parseNotice } from '../domain/notice';
import { manToWonText, rateText, todayString, wonToManText } from '../domain/records';
import { METHOD_DESCRIPTIONS, METHOD_LABELS } from '../domain/types';
import type { Currency, ExchangeMethod } from '../domain/types';
import { RATE_CHECK_MESSAGE, parseAmountText, previewForeign, validateRecordInput } from '../domain/validate';
import type { FieldErrors, RecordField, RecordFormInput, RecordValue } from '../domain/validate';
import { useReferenceRate } from '../rates/useBenchmark';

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
  /** 새 기록: 맨 위에 [은행 알림 붙여넣기]를 둔다 */
  allowPaste?: boolean;
}

type FillField = 'date' | 'krw' | 'rate' | 'method';

const FILL_LABELS: Record<FillField, string> = { date: '날짜', krw: '낸 원화', rate: '환율', method: '환전 수단' };

/** 이 원화·환율 칸 그대로 저장하면 쓸 받은 외화 (수정 전 원래 값, 또는 알림에 적힌 값) */
interface Pinned {
  krw: string;
  rate: string;
  foreign: number;
}

interface Snapshot {
  date: string;
  krw: string;
  rate: string;
  method: ExchangeMethod | null;
  pinned: Pinned | null;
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
  allowPaste = false,
}: RecordFormProps) {
  const id = useId();
  const [date, setDate] = useState(() => initial?.date ?? todayString());
  // 만 원 단위 칸 문자열. initial.krw는 원 단위 문자열이다.
  const [krw, setKrw] = useState(() => {
    const won = initial ? parseAmountText(initial.krw) : null;
    return won?.kind === 'number' ? wonToManText(won.value) : '';
  });
  const [rate, setRate] = useState(initial?.rate ?? '');
  // 새 기록은 카드를 미리 고른다. 예전 미분류 기록을 고칠 때는 비워 두고 고르게 한다.
  const [method, setMethod] = useState<ExchangeMethod | null>(initial ? initial.method : 'travel_card');
  const [errors, setErrors] = useState<FieldErrors<RecordField>>({});
  const [pinned, setPinned] = useState<Pinned | null>(() =>
    initial && initialForeign !== undefined ? { krw: krw, rate: initial.rate, foreign: initialForeign } : null,
  );
  const [view, setView] = useState<'form' | 'paste'>('form');
  const [krwHelpOpen, setKrwHelpOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [filled, setFilled] = useState<ReadonlySet<FillField>>(new Set());
  const [undo, setUndo] = useState<Snapshot | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const viewChanged = useRef(false);

  // 붙여넣기 화면으로 가거나 돌아오면 제목으로 초점을 옮겨 화면이 바뀐 것을 알린다 (첫 표시는 시트가 맡는다)
  useEffect(() => {
    if (!viewChanged.current) {
      viewChanged.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [view]);
  const refs = {
    date: useRef<HTMLInputElement>(null),
    krw: useRef<HTMLInputElement>(null),
    rate: useRef<HTMLInputElement>(null),
  };

  function clearError(field: RecordField) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (filled.has(field)) {
      const next = new Set(filled);
      next.delete(field);
      setFilled(next);
    }
  }

  const reference = useReferenceRate(date, currency);
  const krwWon = manToWonText(krw);
  const krwWonParsed = parseAmountText(krwWon);
  const krwReading =
    krwWonParsed.kind === 'number' && krwWonParsed.value > 0 && Number.isInteger(krwWonParsed.value)
      ? formatKrw(krwWonParsed.value)
      : null;
  const referenceText = reference ? rateText(reference.rate) : null;

  function applyReference() {
    if (referenceText === null) return;
    setRate(referenceText);
    clearError('rate');
    refs.rate.current?.focus();
  }

  function applyNotice() {
    const parsed = parseNotice(pasteText, currency, todayString());
    const fill = noticeToFill(parsed, currency);
    if (fill.krw === undefined && fill.rate === undefined) {
      setPasteError(
        parsed.otherCurrency
          ? `${info.name}가 아닌 다른 외화 알림 같아요. ${info.name} 환전 알림을 붙여 넣어 주세요.`
          : '알림에서 금액을 찾지 못했어요. 원화·외화 금액이 들어 있는 환전 완료 알림인지 확인해 주세요.',
      );
      return;
    }
    setUndo({ date, krw, rate, method, pinned });
    const nextKrw = fill.krw !== undefined ? wonToManText(fill.krw) : krw;
    const nextRate = fill.rate !== undefined ? rateText(fill.rate) : rate;
    if (fill.date !== undefined) setDate(fill.date);
    setKrw(nextKrw);
    setRate(nextRate);
    if (fill.method !== undefined) setMethod(fill.method);
    setPinned(fill.foreign !== undefined ? { krw: nextKrw, rate: nextRate, foreign: fill.foreign } : null);
    setFilled(new Set((['date', 'krw', 'rate', 'method'] as const).filter((k) => fill[k] !== undefined)));
    setErrors({});
    setPasteError(null);
    setView('form');
  }

  function undoNotice() {
    if (undo === null) return;
    setDate(undo.date);
    setKrw(undo.krw);
    setRate(undo.rate);
    setMethod(undo.method);
    setPinned(undo.pinned);
    setFilled(new Set());
    setUndo(null);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateRecordInput({ date, krw: krwWon, rate, method }, currency);
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
      if (first === 'date' || first === 'krw' || first === 'rate') refs[first].current?.focus();
      return;
    }
    onSubmit(pinnedApplies ? { ...result.value, foreign: pinned.foreign } : result.value);
  }

  const pinnedApplies = pinned !== null && krw === pinned.krw && rate === pinned.rate;
  const computed = previewForeign(krwWon, rate, currency);
  const preview = computed && pinnedApplies ? { ...computed, foreign: pinned.foreign } : computed;
  const previewId = `${id}-preview`;
  const info = CURRENCIES[currency];
  const fillClass = (field: FillField) => (filled.has(field) ? ' input--filled' : '');
  const fillTag = (field: FillField) =>
    filled.has(field) ? (
      <span className="fill-tag">
        <span aria-hidden="true">알림</span>
        <span className="visually-hidden">(알림에서 채움)</span>
      </span>
    ) : null;
  const missing = (['date', 'krw', 'rate'] as const).filter((f) => !filled.has(f));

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

  if (view === 'paste') {
    return (
      <div className="record-form paste-view">
        <div className="paste-view__head">
          <button
            type="button"
            className="paste-view__back"
            aria-label="기록 입력으로 돌아가기"
            onClick={() => {
              setPasteError(null);
              setView('form');
            }}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2 id={headingId} ref={headingRef} className="record-form__heading" tabIndex={-1}>
            은행 알림 붙여넣기
          </h2>
        </div>
        <label className="paste-view__lead" htmlFor={`${id}-paste`}>
          은행·카드 앱의 환전 완료 알림(문자·푸시)을 길게 눌러 복사한 뒤 아래에 붙여 넣으세요.
        </label>
        <textarea
          id={`${id}-paste`}
          className="input paste-view__text"
          rows={5}
          placeholder={
            currency === 'EUR'
              ? '예: 유로 충전 완료\n충전 300.00유로\n결제 457,500원 (환율 1,525.00)'
              : '예: 엔화 충전 완료\n충전 50,000엔\n결제 459,800원 (적용환율 919.60)'
          }
          value={pasteText}
          onChange={(e) => {
            setPasteText(e.target.value);
            setPasteError(null);
          }}
          aria-invalid={pasteError ? true : undefined}
          aria-describedby={pasteError ? `${id}-paste-error` : undefined}
        />
        {pasteError && (
          <p id={`${id}-paste-error`} className="field__error">
            {pasteError}
          </p>
        )}
        <p className="paste-view__privacy">붙여 넣은 글은 이 기기에서만 읽고 어디에도 보내지 않아요</p>
        <div className="paste-view__guide">
          <p className="paste-view__guide-title">이렇게 읽어요</p>
          <ul>
            <li>"원"이 붙은 금액 → 낸 원화</li>
            <li>"{info.amountUnit}"가 붙은 금액 → 받은 외화</li>
            <li>날짜(12/02) → 날짜, "카드·현찰·계좌" → 환전 수단</li>
          </ul>
        </div>
        <button
          type="button"
          className="button button--primary button--block"
          disabled={pasteText.trim() === ''}
          onClick={applyNotice}
        >
          읽어 오기
        </button>
      </div>
    );
  }

  return (
    <form className="record-form" onSubmit={handleSubmit} noValidate aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} className="record-form__heading" tabIndex={-1} data-autofocus>
        {heading}
      </h2>

      {allowPaste && filled.size === 0 && (
        <button type="button" className="paste-entry" onClick={() => setView('paste')}>
          <span className="paste-entry__icon" aria-hidden="true">
            <svg viewBox="0 0 20 23" width="20" height="23">
              <path d="M7 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M7 3h6v3H7zM6.5 11h7M6.5 15H11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="paste-entry__text">
            <span className="paste-entry__title">은행 알림 붙여넣기</span>
            <span className="paste-entry__sub">환전 완료 알림을 복사해 오면 아래 칸을 채워요</span>
          </span>
          <span className="paste-entry__chevron" aria-hidden="true">
            ›
          </span>
        </button>
      )}

      {filled.size > 0 && (
        <div className="fill-banner" role="status">
          <span className="fill-banner__check" aria-hidden="true">
            ✓
          </span>
          <span className="fill-banner__text">
            <span className="fill-banner__title">알림에서 {filled.size}칸을 채웠어요</span>
            <span className="fill-banner__sub">
              {missing.length > 0
                ? `${missing.map((f) => FILL_LABELS[f]).join('·')}은 못 읽었어요. 직접 넣어 주세요`
                : '파란 칸이 맞는지 확인하고 저장하세요'}
            </span>
          </span>
          {undo && (
            <button type="button" className="fill-banner__undo" onClick={undoNotice}>
              되돌리기
            </button>
          )}
        </div>
      )}

      <div className="field">
        <label className="field__label" htmlFor={`${id}-date`}>
          날짜{fillTag('date')}
        </label>
        <input
          {...fieldProps('date')}
          className={`input${fillClass('date')}`}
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
          낸 원화{fillTag('krw')}
        </label>
        <div className="input-affix">
          <input
            {...fieldProps('krw')}
            className={`input input--affixed input--krw${fillClass('krw')}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="예: 45"
            value={krw}
            onChange={(e) => {
              setKrw(e.target.value);
              clearError('krw');
            }}
            aria-describedby={[errors.krw ? `${id}-krw-error` : null, krwReading ? `${id}-krw-reading` : null].filter(Boolean).join(' ') || undefined}
          />
          <span className="input-affix__unit input-affix__unit--help">
            <span aria-hidden="true">만 원</span>
            <button
              type="button"
              className="info-dot info-dot--inline"
              aria-label="소액 환전은 어떻게 적나요?"
              title="소액 환전은 어떻게 적나요?"
              aria-expanded={krwHelpOpen}
              aria-controls={`${id}-krw-help`}
              onClick={() => setKrwHelpOpen((v) => !v)}
              onKeyDown={(e) => {
                // 시트(<dialog>)까지 닫히지 않게 안내만 닫는다
                if (e.key === 'Escape' && krwHelpOpen) {
                  e.preventDefault();
                  e.stopPropagation();
                  setKrwHelpOpen(false);
                }
              }}
            >
              <span className="info-dot__circle" aria-hidden="true">
                ?
              </span>
            </button>
          </span>
        </div>
        {krwReading && (
          <p className="krw-reading" id={`${id}-krw-reading`}>
            = {krwReading}
          </p>
        )}
        <p id={`${id}-krw-help`} className="krw-help" hidden={!krwHelpOpen}>
          <strong>소액 환전이라면?</strong>
          <br />
          만 원보다 적으면 소수점으로 적어 주세요. 9,800원은 <b>0.98</b>, 980원은{' '}
          <b>0.098</b>
        </p>
        {errorText('krw')}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-rate`}>
          환전한 환율{fillTag('rate')}
        </label>
        <div className="input-affix">
          <input
            {...fieldProps('rate')}
            className={`input input--affixed input--rate${fillClass('rate')}`}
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
        {reference && (
          <div className="ref-rate">
            <p className="ref-rate__text">
              {formatMonthDay(reference.date, reference.date !== date)} 기준환율{' '}
              <strong>{formatRate(reference.rate, currency)}</strong>
              {reference.mock && <span className="ref-rate__mock">시연용 가상값</span>}
            </p>
            {rate === referenceText ? (
              <span className="ref-rate__done">넣었어요</span>
            ) : (
              <button
                type="button"
                className="ref-rate__fill"
                onClick={applyReference}
                aria-label={`환율 칸에 기준환율 ${formatRate(reference.rate, currency)} 넣기`}
              >
                넣기
              </button>
            )}
          </div>
        )}
        {reference && rate === referenceText && (
          <p className="ref-rate__note">영수증·앱에 적힌 실제 환율과 다르면 고쳐 주세요</p>
        )}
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
        <legend className="field__label">환전 수단{fillTag('method')}</legend>
        <div className={`segmented${filled.has('method') ? ' segmented--filled' : ''}`} style={{ '--segments': METHOD_OPTIONS.length } as CSSProperties}>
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
