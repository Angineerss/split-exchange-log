import { describe, expect, it } from 'vitest';
import {
  MESSAGES,
  isRateSuspicious,
  isValidDateString,
  parseAmountText,
  foreignFromRate,
  isRateOutOfRange,
  previewForeign,
  previewRate,
  validateGoalInput,
  validateRecordInput,
} from './validate';
import type { RecordFormInput } from './validate';

function input(partial: Partial<RecordFormInput>): RecordFormInput {
  return { date: '2026-11-20', krw: '450000', foreign: '50000', method: 'travel_card', ...partial };
}

describe('FR-01 기본 입력: 낸 원화 + 받은 외화', () => {
  it('원화 100,000 / 엔화 0 → 저장 거부, 받은 외화 칸에만 오류 (요구사항정의서 FR-01 검증 기준)', () => {
    const result = validateRecordInput(input({ krw: '100000', foreign: '0' }), 'JPY');
    if (result.ok) throw new Error('should fail');
    expect(result.errors).toEqual({ foreign: MESSAGES.notPositive });
  });

  it('올바른 값은 그대로 통과 (환율은 저장하지 않음)', () => {
    expect(validateRecordInput(input({ krw: '450,000', foreign: '50,000' }), 'JPY')).toEqual({
      ok: true,
      value: { date: '2026-11-20', krw: 450_000, foreign: 50_000, method: 'travel_card' },
    });
  });

  it('빈칸·소수 자릿수 안내 (엔은 정수, 유로는 소수 둘째 자리)', () => {
    const empty = validateRecordInput(input({ foreign: '' }), 'JPY');
    expect(!empty.ok && empty.errors.foreign).toBe(MESSAGES.foreignEmpty);
    const yen = validateRecordInput(input({ foreign: '50000.5' }), 'JPY');
    expect(!yen.ok && yen.errors.foreign).toBe('엔화는 1엔 단위 정수로 입력해 주세요.');
    const eur = validateRecordInput(input({ krw: '457500', foreign: '300.25' }), 'EUR');
    expect(eur.ok && eur.value.foreign).toBe(300.25);
  });

  it('이번 환율 미리 보기 = 원화 ÷ 외화 × 기준 단위', () => {
    expect(previewRate('450000', '50,000', 'JPY')).toEqual({ rate: 900, suspicious: false });
    expect(previewRate('457500', '300', 'EUR')).toEqual({ rate: 1525, suspicious: false });
    expect(previewRate('100000', '108,696', 'JPY')?.suspicious).toBe(true);
    expect(previewRate('450000', '', 'JPY')).toBeNull();
    expect(previewRate('450000', '0', 'JPY')).toBeNull();
  });
});

describe('FR-01 예외 ("환율로 입력하기"): 잘못된 값은 저장하지 않고 해당 칸을 안내한다', () => {
  it('원화 100,000 / 환율 0 → 저장 거부, 환율 칸에만 오류', () => {
    const result = validateRecordInput(input({ krw: '100000', rate: '0' }), 'JPY');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual({ rate: MESSAGES.notPositive });
  });

  it('올바른 값은 받은 외화를 계산해 통과시킨다 (천 단위 쉼표 허용)', () => {
    const result = validateRecordInput(input({ krw: '450,000', rate: '900' }), 'JPY');
    expect(result).toEqual({
      ok: true,
      value: { date: '2026-11-20', krw: 450_000, foreign: 50_000, rate: 900, method: 'travel_card' },
    });
  });

  it('F-10 환전 수단은 카드·현금·계좌 중 하나를 꼭 골라야 한다', () => {
    const tagged = validateRecordInput(input({ method: 'account' }), 'JPY');
    expect(tagged.ok && tagged.value.method).toBe('account');
    const untagged = validateRecordInput(input({ method: null }), 'JPY');
    if (untagged.ok) throw new Error('should fail');
    expect(untagged.errors).toEqual({ method: MESSAGES.methodMissing });
  });

  it('받은 외화는 최소 단위(1엔·1센트)로 반올림한다', () => {
    expect(foreignFromRate(100_000, 915.37, 'JPY')).toBe(10_925);
    expect(foreignFromRate(16_000, 1_600, 'EUR')).toBe(10);
    expect(foreignFromRate(100_000, 1_523.45, 'EUR')).toBe(65.64);
  });

  it('받을 외화가 0이 되면 환율 칸에 안내', () => {
    const result = validateRecordInput(input({ krw: '1', rate: '1999' }), 'JPY');
    if (result.ok) throw new Error('should fail');
    expect(result.errors.rate).toBe(MESSAGES.rateTooSmall);
  });

  it('빈칸은 칸마다 따로 안내한다', () => {
    const result = validateRecordInput({ date: '', krw: '', foreign: '', rate: ' ', method: null }, 'JPY');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual({
      date: MESSAGES.dateEmpty,
      krw: MESSAGES.krwEmpty,
      rate: MESSAGES.rateEmpty,
      method: MESSAGES.methodMissing,
    });
  });

  it.each(['abc', '12a', '1e5', '₩1000', '1.2.3'])('숫자가 아닌 값 "%s" 거부', (text) => {
    const result = validateRecordInput(input({ krw: text }), 'JPY');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.krw).toBe(MESSAGES.notNumber);
  });

  it.each(['0', '-5000', '0.00'])('0 이하 "%s" 거부', (text) => {
    const result = validateRecordInput(input({ krw: text }), 'JPY');
    if (result.ok) throw new Error('should fail');
    expect(result.errors.krw).toBe(MESSAGES.notPositive);
  });

  it('원화는 정수만, 환율은 소수 둘째 자리까지', () => {
    const krw = validateRecordInput(input({ krw: '1000.5' }), 'JPY');
    if (krw.ok) throw new Error('should fail');
    expect(krw.errors.krw).toBe(MESSAGES.krwDecimals);

    const rate = validateRecordInput(input({ rate: '915.375' }), 'JPY');
    if (rate.ok) throw new Error('should fail');
    expect(rate.errors.rate).toBe(MESSAGES.rateDecimals);

    expect(validateRecordInput(input({ rate: '1,523.40' }), 'EUR').ok).toBe(true);
  });

  it('실제로 없는 날짜·형식이 다른 날짜 거부', () => {
    for (const date of ['2026-02-30', '2026/11/01', '26-11-01', '2026-13-01']) {
      const result = validateRecordInput(input({ date }), 'JPY');
      if (result.ok) throw new Error(`should fail: ${date}`);
      expect(result.errors.date).toBe(MESSAGES.dateInvalid);
    }
    expect(isValidDateString('2028-02-29')).toBe(true);
  });

  it('지나치게 큰 금액 거부', () => {
    const result = validateRecordInput(input({ krw: '100000000000' }), 'JPY');
    if (result.ok) throw new Error('should fail');
    expect(result.errors.krw).toBe(MESSAGES.tooLarge);
  });
});

describe('parseAmountText', () => {
  it('쉼표·공백을 무시하고 소수 자릿수를 센다 (끝의 0은 제외)', () => {
    expect(parseAmountText(' 1,234.50 ')).toEqual({ kind: 'number', value: 1234.5, decimals: 1 });
    expect(parseAmountText('')).toEqual({ kind: 'empty' });
    expect(parseAmountText('x')).toEqual({ kind: 'not_number' });
  });
});

describe('F-01 목표 검증과 통화 잠금', () => {
  it('통화와 목표 금액을 받는다', () => {
    expect(validateGoalInput({ currency: 'JPY', targetAmount: '100,000' })).toEqual({
      ok: true,
      value: { currency: 'JPY', targetAmount: 100_000 },
    });
  });

  it('통화를 고르지 않았거나 목표 금액이 잘못되면 거부', () => {
    const result = validateGoalInput({ currency: '', targetAmount: '0' });
    if (result.ok) throw new Error('should fail');
    expect(result.errors).toEqual({
      currency: MESSAGES.currencyMissing,
      targetAmount: MESSAGES.notPositive,
    });
  });

  it('기록이 있어 통화가 잠기면 다른 통화로 바꿀 수 없고, 금액만 바꿀 수 있다', () => {
    const changed = validateGoalInput({ currency: 'EUR', targetAmount: '1000' }, 'JPY');
    if (changed.ok) throw new Error('should fail');
    expect(changed.errors.currency).toBe(MESSAGES.currencyLocked);

    expect(validateGoalInput({ currency: 'JPY', targetAmount: '150000' }, 'JPY').ok).toBe(true);
  });
});

describe('F-12·F-13 입력 중 받을 외화 미리 보기', () => {
  it('두 칸이 모두 숫자면 받을 외화를 계산한다 (쉼표 허용)', () => {
    expect(previewForeign('450,000', '900', 'JPY')).toEqual({ foreign: 50_000, suspicious: false });
    expect(previewForeign('16000', '1,600', 'EUR')).toEqual({ foreign: 10, suspicious: false });
  });

  it('덜 입력했거나 0 이하·숫자 아님이면 미리 보기 없음', () => {
    expect(previewForeign('450000', '', 'JPY')).toBeNull();
    expect(previewForeign('abc', '900', 'JPY')).toBeNull();
    expect(previewForeign('100000', '0', 'JPY')).toBeNull();
  });

  it('JPY 환율을 100엔당이 아니라 1엔당(9.2)으로 넣으면 경고 표시 대상', () => {
    const p = previewForeign('100000', '9.2', 'JPY');
    expect(p?.suspicious).toBe(true);
    expect(isRateOutOfRange(920, 'JPY')).toBe(false);
  });
});

describe('F-13 건별 환율 상식 범위', () => {
  it('정상 범위는 경고하지 않는다', () => {
    expect(isRateSuspicious({ krw: 450_000, foreign: 50_000 }, 'JPY')).toBe(false);
    expect(isRateSuspicious({ krw: 16_000, foreign: 10 }, 'EUR')).toBe(false);
  });

  it('JPY에 환율(920)을 받은 엔화 칸에 잘못 넣으면 경고', () => {
    expect(isRateSuspicious({ krw: 100_000, foreign: 920 }, 'JPY')).toBe(true);
  });

  it('원화와 외화를 바꿔 넣어도 경고', () => {
    expect(isRateSuspicious({ krw: 50_000, foreign: 450_000 }, 'JPY')).toBe(true);
    expect(isRateSuspicious({ krw: 160_000, foreign: 10 }, 'EUR')).toBe(true);
  });
});
