/**
 * F-09 "은행 앱과 왜 다른가요?" (요청서 BR-03 위험·미결: 계산 근거를 보여 줄지 / 피드백 반영).
 * 설정 탭에는 한 줄짜리 행(제목 + 계산식 한 줄)만 두고, 누르면 바텀 시트로 본문을 연다.
 * (그 자리에서 펼치면 설정 탭이 한 화면을 넘기 때문에 시트로 옮겼다.)
 *
 * 1. 이 서비스의 계산식 (기록이 있으면 내 숫자를 넣은 식도)
 * 2. 간단한 예시: 단순평균과 가중평균이 왜 다른가
 * 3. 은행 앱 숫자와 다를 수 있는 이유: 수수료·우대율 등, 그리고 대조·정정 방법
 */
import { useId, useState } from 'react';
import type { Summary } from '../domain/calc';
import { CURRENCIES } from '../domain/currency';
import { formulaExample, rateBaseSuffix } from '../domain/explain';
import { formatForeign, formatKrw, formatRate } from '../domain/format';
import type { Currency } from '../domain/types';
import BottomSheet from './BottomSheet';

interface FormulaDetailsProps {
  currency: Currency;
  summary: Summary;
}

export default function FormulaDetails({ currency, summary }: FormulaDetailsProps) {
  const times = rateBaseSuffix(currency);
  const perUnit = CURRENCIES[currency].rateBase === 1 ? '1유로당' : '100엔당';
  const ex = formulaExample(currency);
  const headingId = useId();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="glass formula-row" onClick={() => setOpen(true)}>
        <span className="formula-row__head">
          <span className="panel__title">은행 앱과 왜 다른가요?</span>
          <span className="hint">평균 환율 = 투입 원화 ÷ 누적 외화</span>
        </span>
        <span className="formula-row__chevron" aria-hidden="true">
          ›
        </span>
      </button>

      <BottomSheet open={open} labelledBy={headingId} onClose={() => setOpen(false)}>
        <div className="sheet__stack">
          <h2 id={headingId} className="record-form__heading" tabIndex={-1} data-autofocus>
            은행 앱과 왜 다른가요?
          </h2>
          <div className="formula-details__body">
            <section>
              <h3>이 서비스의 계산식</h3>
              <p className="formula">가중평균 환율 = 총 낸 원화 ÷ 총 받은 외화{times}</p>
              <p className="formula">건별 환율 = 낸 원화 ÷ 받은 외화{times}</p>
              {summary.kind === 'ok' && (
                <p className="formula formula--mine">
                  내 기록: {formatKrw(summary.totalKrw)} ÷ {formatForeign(summary.totalForeign, currency)}
                  {times} = <strong>{formatRate(summary.weightedRate, currency)}</strong>
                </p>
              )}
              <p>은행 고시와 비교하기 쉽도록 {perUnit} 원화로 보여 줍니다.</p>
            </section>

            <section>
              <h3>예시: 왜 단순평균이 아닌가요?</h3>
              <ul>
                {ex.records.map((r, i) => (
                  <li key={i}>
                    {i + 1}회차: {formatRate(r.rate, currency)}에 {formatForeign(r.foreign, currency)} (
                    {formatKrw(r.krw)})
                  </li>
                ))}
              </ul>
              <p>
                두 환율을 그냥 평균하면 {formatRate(ex.simpleAverage, currency)}이지만, 더 많이 바꾼 회차의
                환율이 더 크게 반영되어야 하므로 실제 평균은 {formatKrw(ex.totalKrw)} ÷{' '}
                {formatForeign(ex.totalForeign, currency)}
                {times} = <strong>{formatRate(ex.weightedAverage, currency)}</strong>입니다.
              </p>
            </section>

            <section>
              <h3>은행 앱 숫자와 다를 수 있는 이유</h3>
              <ul>
                <li>
                  은행 앱에 보이는 고시 환율(매매기준율)은 수수료가 붙기 전의 기준값입니다. 실제로 외화를 살 때는
                  수수료가 더해진 환율이 적용됩니다.
                </li>
                <li>환율 우대(예: 우대율 90%)는 그 수수료의 일부를 깎아 주는 것이라, 우대율에 따라 실제 환율이 달라집니다.</li>
                <li>트래블카드는 충전할 때 적용되는 환율과 수수료가 카드사마다 다릅니다.</li>
              </ul>
              <p>
                이 서비스는 <strong>실제로 낸 원화와 실제로 받은 외화</strong>만으로 계산하므로, 수수료·우대가 이미
                반영된 &lsquo;내가 실제로 바꾼 환율&rsquo;입니다. 차이가 크면 영수증이나 앱 거래 내역의 금액과 기록을
                비교해 보고, 틀린 기록은 기록 탭에서 그 기록을 눌러 고쳐 주세요.
              </p>
            </section>
          </div>
          <button type="button" className="button button--secondary button--block" onClick={() => setOpen(false)}>
            닫기
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
