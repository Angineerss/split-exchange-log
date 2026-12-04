/**
 * F-01 목표 설정 (BR-01).
 * - 목표가 없으면 설정 폼을 바로 보여 준다(상태: 목표 미설정, 탭 바 없음).
 * - 목표가 있으면(설정 탭) 통화·목표 금액 요약 + [목표 수정]. 누르면 같은 카드 안에서 수정 폼이 열린다.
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

const LOCK_HINT = '기록이 있어 통화는 바꿀 수 없고 금액만 수정할 수 있어요';

export default function GoalSetup({ goal, currencyLocked, onSave }: GoalSetupProps) {
  const id = useId();
  const [editing, setEditing] = useState(goal === null);
  const titleId = `${id}-title`;

  return (
    <section className="glass panel" aria-labelledby={titleId}>
      <h2 id={titleId} className="panel__title">
        {goal === null ? '목표 설정' : '목표'}
      </h2>

      {goal !== null && !editing ? (
        <>
          <div className="goal-summary">
            <span className="goal-summary__currency">
              {CURRENCIES[goal.currency].name} ({goal.currency})
            </span>
            <span className="goal-summary__amount">{formatForeign(goal.targetAmount, goal.currency)}</span>
          </div>
          <button type="button" className="button button--secondary button--block" onClick={() => setEditing(true)}>
            목표 수정
          </button>
          {currencyLocked && <p className="hint">{LOCK_HINT}</p>}
        </>
      ) : (
        <GoalForm
          goal={goal}
          currencyLocked={currencyLocked}
          onSave={(next) => {
            onSave(next);
            setEditing(false);
          }}
          onCancel={goal === null ? null : () => setEditing(false)}
        />
      )}
    </section>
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
      {goal === null && <p className="panel__lead">환전할 통화와 모으려는 외화 금액을 정해 주세요.</p>}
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
