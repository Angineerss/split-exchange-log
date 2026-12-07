/**
 * F-01 목표 설정 (BR-01).
 * - 목표가 없으면 설정 폼을 바로 보여 준다(상태: 목표 미설정, 탭 바 없음).
 * - 목표가 있으면(설정 탭) 통화·목표 금액 한 줄 요약 + [수정]. 누르면 바텀 시트에서 수정 폼이 열린다
 *   (설정 탭이 한 화면에 들어가도록 카드 안에서 펼치지 않는다).
 * - 기록이 1건이라도 있으면 통화를 잠그고 목표 금액만 바꿀 수 있다.
 */
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { CURRENCIES, CURRENCY_CODES, isCurrency } from '../domain/currency';
import { formatForeign } from '../domain/format';
import type { Goal } from '../domain/types';
import { validateGoalInput } from '../domain/validate';
import type { FieldErrors, GoalField } from '../domain/validate';
import BottomSheet from './BottomSheet';

interface GoalSetupProps {
  goal: Goal | null;
  /** 기록이 있어 통화를 바꿀 수 없음 */
  currencyLocked: boolean;
  onSave: (goal: Goal) => void;
}

const LOCK_HINT = '기록이 있어 통화는 바꿀 수 없고 금액만 수정할 수 있어요';

export default function GoalSetup({ goal, currencyLocked, onSave }: GoalSetupProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const sheetHeadingId = `${id}-sheet-heading`;
  const [editing, setEditing] = useState(false);

  // 목표 미설정: 카드 안에 설정 폼을 바로 펼친다 (탭 바 없는 첫 화면)
  if (goal === null) {
    return (
      <section className="glass panel" aria-labelledby={titleId}>
        <h2 id={titleId} className="panel__title">
          목표 설정
        </h2>
        <GoalForm goal={null} currencyLocked={false} onSave={onSave} onCancel={null} />
      </section>
    );
  }

  // 설정 탭: 한 줄 요약 + [수정]. 수정 폼은 바텀 시트로 연다(기록 추가·수정과 같은 방식).
  return (
    <section className="glass panel goal-row" aria-labelledby={titleId}>
      <div className="goal-row__text">
        <h2 id={titleId} className="goal-row__title">
          목표 · {CURRENCIES[goal.currency].name} ({goal.currency})
        </h2>
        <p className="goal-row__amount">{formatForeign(goal.targetAmount, goal.currency)}</p>
      </div>
      <button type="button" className="button button--small" onClick={() => setEditing(true)}>
        수정
      </button>

      <BottomSheet open={editing} labelledBy={sheetHeadingId} onClose={() => setEditing(false)}>
        <div className="sheet__stack">
          <h2 id={sheetHeadingId} className="record-form__heading" tabIndex={-1} data-autofocus>
            목표 수정
          </h2>
          <GoalForm
            goal={goal}
            currencyLocked={currencyLocked}
            onSave={(next) => {
              onSave(next);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      </BottomSheet>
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
