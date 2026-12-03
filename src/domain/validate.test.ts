import { describe, expect, it } from 'vitest';
import {
  MESSAGES,
  isRateSuspicious,
  isValidDateString,
  parseAmountText,
  previewRate,
  validateGoalInput,
  validateRecordInput,
} from './validate';
import type { RecordFormInput } from './validate';

function input(partial: Partial<RecordFormInput>): RecordFormInput {
  return { date: '2026-11-20', krw: '450000', foreign: '50000', method: null, ...partial };
}

describe('FR-01 예외: 잘못된 값은 저장하지 않고 해당 칸을 안내한다', () => {
  it('원화 100,000 / 엔화 0 → 저장 거부, 받은 외화 칸에만 오류', () => {
    const result = validateRecordInput(input({ krw: '100000', foreign: '0' }), 'JPY');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual({ foreign: MESSAGES.notPositive });
  });

  it('올바른 값은 숫자로 바꿔 통과시킨다 (천 단위 쉼표 허용)', () => {
    const result = validateRecordInput(input({ krw: '450,000', foreign: '50,000' }), 'JPY');
    expect(result).toEqual({
      ok: true,
      value: { date: '2026-11-20', krw: 450_000, foreign: 50_000, method: null },
    });
  });

  it('F-10 환전 수단 태그는 고른 값 그대로, 고르지 않으면 null로 저장한다', () => {
    const tagged = validateRecordInput(input({ method: 'travel_card' }), 'JPY');
    expect(tagged.ok && tagged.value.method).toBe('travel_card');
    const untagged = validateRecordInput(input({ method: null }), 'JPY');
    expect(untagged.ok && untagged.value.method).toBeNull();
  });

  it('빈칸은 칸마다 따로 안내한다', () => {
    const result = validateRecordInput({ date: '', krw: '', foreign: ' ', method: null }, 'JPY');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual({
      date: MESSAGES.dateEmpty,
      krw: MESSAGES.krwEmpty,
      foreign: MESSAGES.foreignEmpty,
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

  it('원화·엔화는 정수만, 유로는 소수 둘째 자리까지', () => {
    const krw = validateRecordInput(input({ krw: '1000.5' }), 'JPY');
    if (krw.ok) throw new Error('should fail');
    expect(krw.errors.krw).toBe(MESSAGES.krwDecimals);

    const jpy = validateRecordInput(input({ foreign: '100.5' }), 'JPY');
    if (jpy.ok) throw new Error('should fail');
    expect(jpy.errors.foreign).toContain('엔');

    expect(validateRecordInput(input({ foreign: '100.00' }), 'JPY').ok).toBe(true);

    const eur = validateRecordInput(input({ krw: '16000', foreign: '10.123' }), 'EUR');
    if (eur.ok) throw new Error('should fail');
    expect(eur.errors.foreign).toContain('소수 둘째 자리');

    const eurOk = validateRecordInput(input({ krw: '16000', foreign: '10.10' }), 'EUR');
    expect(eurOk.ok && eurOk.value.foreign).toBe(10.1);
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

describe('F-12·F-13 입력 중 환율 미리 보기', () => {
  it('두 칸이 모두 숫자면 결과와 같은 기준으로 환율을 계산한다 (쉼표 허용)', () => {
    expect(previewRate('450,000', '50,000', 'JPY')).toEqual({ rate: 900, suspicious: false });
    expect(previewRate('16000', '10', 'EUR')).toEqual({ rate: 1600, suspicious: false });
  });

  it('덜 입력했거나 0 이하·숫자 아님이면 미리 보기 없음', () => {
    expect(previewRate('450000', '', 'JPY')).toBeNull();
    expect(previewRate('abc', '50000', 'JPY')).toBeNull();
    expect(previewRate('100000', '0', 'JPY')).toBeNull();
  });

  it('JPY에 환율(920)을 받은 엔화 칸에 넣으면 경고 표시 대상', () => {
    const p = previewRate('100000', '920', 'JPY');
    expect(p?.suspicious).toBe(true);
    expect(p?.rate).toBeCloseTo(10_869.57, 2);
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
