/**
 * F-01 목표 설정 (BR-01).
 * - 목표가 없으면 설정 폼을 바로 보여 준다(상태: 목표 미설정).
 * - 목표가 있으면 한 줄 요약 + [목표 수정] 버튼.
 * - 기록이 1건이라도 있으면 통화를 잠그고 목표 금액만 바꿀 수 있다.
 */
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { CURRENCIES, CURRENCY_CODES, isCurrency } from '../domain/currency';
import { formatForeign } from '../domain/format';
import type { Goal } from '../domain/types';
import { validateGoalInput } from '../domain/validate';
import type { FieldErrors, GoalField } from '../domain/validate';

interface GoalSetupProps {
  goal: Goal | null;
  /** 기록이 있어 통화를 바꿀 수 없음 */
  currencyLocked: boolean;
  onSave: (goal: Goal) => void;
}

export default function GoalSetup({ goal, currencyLocked, onSave }: GoalSetupProps) {
  const [editing, setEditing] = useState(goal === null);

  if (goal !== null && !editing) {
    return (
      <section className="goal-bar" aria-label="목표">
        <p>
          <span className="goal-bar__label">목표</span>
          <strong>{formatForeign(goal.targetAmount, goal.currency)}</strong>
          <span className="goal-bar__code">({goal.currency})</span>
        </p>
        <button type="button" className="button button--ghost" onClick={() => setEditing(true)}>
          목표 수정
        </button>
      </section>
    );
  }

  return (
    <GoalForm
      goal={goal}
      currencyLocked={currencyLocked}
      onSave={(next) => {
        onSave(next);
        setEditing(false);
      }}
      onCancel={goal === null ? null : () => setEditing(false)}
    />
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
    <section className="panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{goal === null ? '목표 설정' : '목표 수정'}</h2>
      {goal === null && (
        <p className="panel__lead">환전할 통화와 모으려는 외화 금액을 정해 주세요.</p>
      )}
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
          {lockedCurrency !== null && (
            <p className="field__hint">기록이 있어 통화는 바꿀 수 없고 목표 금액만 수정할 수 있습니다.</p>
          )}
          {errors.currency && (
            <p id={currencyErrorId} className="field__error">
              {errors.currency}
            </p>
          )}
        </fieldset>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-target`}>
            목표 금액{currency === 'JPY' || currency === 'EUR' ? ` (${currency})` : ''}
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
            <button type="button" className="button button--ghost" onClick={onCancel}>
              취소
            </button>
          )}
          <button type="submit" className="button button--primary">
            목표 저장
          </button>
        </div>
      </form>
    </section>
  );
}
