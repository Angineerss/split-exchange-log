/**
 * F-01 목표 설정 (BR-01).
 * - 첫 화면(목표 미설정, 탭 바 없음): 목표 설정 폼만 크게 보여 준다. 저장하면 바로 현황 탭으로 들어간다.
 * - 목표가 있으면 현황 탭 누적 외화 칸의 "목표 …"를 눌러 바텀 시트(GoalSheet)에서 고친다.
 *   설정 탭을 없애면서 시연용 도구(예시 데이터·초기화)도 이 시트 맨 아래로 옮겼다.
 * - 기록이 1건이라도 있으면 통화를 잠그고 목표 금액만 바꿀 수 있다.
 */
import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { CURRENCIES, CURRENCY_CODES, isCurrency } from '../domain/currency';
import type { Goal } from '../domain/types';
import { validateGoalInput } from '../domain/validate';
import type { FieldErrors, GoalField } from '../domain/validate';
import BottomSheet from './BottomSheet';

const LOCK_HINT = '기록이 있어 통화는 바꿀 수 없고 금액만 수정할 수 있어요';

/** 첫 화면의 목표 설정 카드 */
export default function GoalSetup({ onSave }: { onSave: (goal: Goal) => void }) {
  return (
    <section className="glass panel" aria-label="목표 설정">
      <GoalForm goal={null} currencyLocked={false} onSave={onSave} onCancel={null} />
    </section>
  );
}

interface GoalSheetProps {
  open: boolean;
  goal: Goal;
  /** 기록이 있어 통화를 바꿀 수 없음 */
  currencyLocked: boolean;
  onSave: (goal: Goal) => void;
  onClose: () => void;
  /** 시트 맨 아래에 덧붙일 것 (시연용 도구) */
  footer?: ReactNode;
}

/** 목표 수정 바텀 시트 */
export function GoalSheet({ open, goal, currencyLocked, onSave, onClose, footer }: GoalSheetProps) {
  const headingId = useId();
  return (
    <BottomSheet open={open} labelledBy={headingId} onClose={onClose}>
      <div className="sheet__stack">
        <h2 id={headingId} className="record-form__heading" tabIndex={-1} data-autofocus>
          목표 수정
        </h2>
        <GoalForm goal={goal} currencyLocked={currencyLocked} onSave={onSave} onCancel={onClose} />
        {footer}
      </div>
    </BottomSheet>
  );
}

interface GoalFormProps {
  goal: Goal | null;
  currencyLocked: boolean;
  onSave: (goal: Goal) => void;
  onCancel: (() => void) | null;
}

function GoalForm({ goal, currencyLocked, onSave, onCancel }: GoalFormProps) {
  const id = useId();
  const [currency, setCurrency] = useState<string>(goal?.currency ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : '');
  const [errors, setErrors] = useState<FieldErrors<GoalField>>({});

  const lockedCurrency = currencyLocked && goal !== null ? goal.currency : null;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateGoalInput({ currency, targetAmount: target }, lockedCurrency);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSave(result.value);
  }

  const currencyErrorId = `${id}-currency-error`;
  const targetErrorId = `${id}-target-error`;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset
        className="field"
        aria-describedby={errors.currency ? currencyErrorId : undefined}
        disabled={lockedCurrency !== null}
      >
        <legend className="field__label">통화</legend>
        <div className="segmented">
          {CURRENCY_CODES.map((code) => (
            <label key={code} className="segmented__option">
              <input
                type="radio"
                name={`${id}-currency`}
                value={code}
                checked={currency === code}
                onChange={() => {
                  setCurrency(code);
                  setErrors((prev) => ({ ...prev, currency: undefined }));
                }}
              />
              <span>
                {CURRENCIES[code].name} ({code})
              </span>
            </label>
          ))}
        </div>
        {lockedCurrency !== null && <p className="field__hint">{LOCK_HINT}</p>}
        {errors.currency && (
          <p id={currencyErrorId} className="field__error">
            {errors.currency}
          </p>
        )}
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-target`}>
          목표 금액
        </label>
        {/* F-12: 통화를 고르면 입력란 끝에 단위(엔/유로)를 보여 준다 */}
        <div className="input-affix">
          <input
            id={`${id}-target`}
            className={isCurrency(currency) ? 'input input--affixed' : 'input'}
            type="text"
            inputMode={currency === 'EUR' ? 'decimal' : 'numeric'}
            autoComplete="off"
            placeholder={currency === 'EUR' ? '예: 3,000' : '예: 300,000'}
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setErrors((prev) => ({ ...prev, targetAmount: undefined }));
            }}
            aria-invalid={errors.targetAmount ? true : undefined}
            aria-describedby={errors.targetAmount ? targetErrorId : undefined}
          />
          {isCurrency(currency) && (
            <span className="input-affix__unit" aria-hidden="true">
              {CURRENCIES[currency].amountUnit}
            </span>
          )}
        </div>
        {errors.targetAmount && (
          <p id={targetErrorId} className="field__error">
            {errors.targetAmount}
          </p>
        )}
      </div>

      <div className="actions">
        {onCancel && (
          <button type="button" className="button button--secondary" onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className="button button--primary">
          목표 저장
        </button>
      </div>
    </form>
  );
}
