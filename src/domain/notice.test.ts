import { describe, expect, it } from 'vitest';
import { noticeToFill, parseNotice } from './notice';

const TODAY = '2026-12-09';

describe('parseNotice: 알림 모양별', () => {
  it('충전형 카드 알림 (원화·외화·적용환율·월/일)', () => {
    const p = parseNotice(
      '[트래블카드] 엔화 충전 완료\n충전 50,000엔\n결제 459,800원 (적용환율 919.60)\n12/02 14:23 잔액 50,000엔',
      'JPY',
      TODAY,
    );
    expect(p).toMatchObject({ date: '2026-12-02', krw: 459_800, foreign: 50_000, rate: 919.6, method: 'travel_card' });
  });

  it('"원/100엔" 환율 단위의 100엔을 받은 외화로 읽지 않는다', () => {
    const p = parseNotice('외화 매입 30,000엔\n환율 905.10원/100엔\n출금 271,530원', 'JPY', TODAY);
    expect(p.foreign).toBe(30_000);
    expect(p.rate).toBe(905.1);
    expect(p.krw).toBe(271_530);
  });

  it('"적용환율 919.60원"의 숫자를 낸 원화로 읽지 않는다', () => {
    const p = parseNotice('적용환율 919.60원 결제 459,800원 충전 50,000엔', 'JPY', TODAY);
    expect(p.krw).toBe(459_800);
    expect(p.rate).toBe(919.6);
  });

  it('엔화 환율을 1엔당으로 적으면 100엔당으로 바꾼다', () => {
    expect(parseNotice('환율 9.196 / 결제 91,960원 / 10,000엔', 'JPY', TODAY).rate).toBe(919.6);
  });

  it('잔액·한도 줄의 금액은 쓰지 않는다', () => {
    const p = parseNotice('보유 잔액 120,000엔\n충전 20,000엔\n잔고 1,000,000원\n결제 183,000원', 'JPY', TODAY);
    expect(p.foreign).toBe(20_000);
    expect(p.krw).toBe(183_000);
  });

  it('유로, 연도 있는 날짜, 계좌', () => {
    const p = parseNotice('2026.11.28 외화통장 입금\nEUR 300.00\n원화 출금 KRW 457,500 (환율 1,525.00)', 'EUR', TODAY);
    expect(p).toMatchObject({ date: '2026-11-28', foreign: 300, krw: 457_500, rate: 1525, method: 'account' });
  });

  it('"12.50유로"를 날짜로 읽지 않고, "12월 1일"은 날짜로 읽는다', () => {
    const p = parseNotice('12월 1일 현찰 수령 12.50유로', 'EUR', TODAY);
    expect(p.date).toBe('2026-12-01');
    expect(p.foreign).toBe(12.5);
    expect(p.method).toBe('bank_cash');
  });

  it('연도 없는 날짜가 오늘 이후면 작년', () => {
    expect(parseNotice('12/30 충전 10,000엔', 'JPY', TODAY).date).toBe('2025-12-30');
  });

  it('한 줄 푸시 알림: " / "로 나누고 잔액 금액만 뺀다', () => {
    const p = parseNotice(
      '[트래블카드] 엔화 충전 완료 / 충전 30,000엔 / 결제 276,450원 / 12/05 10:12 잔액 80,000엔',
      'JPY',
      TODAY,
    );
    expect(p).toMatchObject({ date: '2026-12-05', foreign: 30_000, krw: 276_450, method: 'travel_card' });
  });

  it('구분자 없이 한 줄에 잔액이 먼저 나와도 잔액은 쓰지 않는다', () => {
    expect(parseNotice('잔액 100,000엔 충전 20,000엔 결제 183,000원', 'JPY', TODAY).foreign).toBe(20_000);
  });

  it('목표 통화가 아닌 알림이면 표시한다', () => {
    const p = parseNotice('충전 100유로 결제 152,000원', 'JPY', TODAY);
    expect(p.otherCurrency).toBe(true);
    expect(p.foreign).toBeUndefined();
  });

  it('관계없는 글이면 아무것도 읽지 않는다', () => {
    const p = parseNotice('안녕하세요 오늘 날씨가 좋네요', 'JPY', TODAY);
    expect(noticeToFill(p, 'JPY')).toEqual({});
  });
});

describe('noticeToFill', () => {
  it('원화 + 외화만 있으면 환율을 계산하고 외화를 그대로 둔다', () => {
    const fill = noticeToFill({ krw: 459_800, foreign: 50_000, otherCurrency: false }, 'JPY');
    expect(fill).toEqual({ krw: 459_800, rate: 919.6, foreign: 50_000 });
  });

  it('환율 + 외화만 있으면 원화를 계산한다', () => {
    expect(noticeToFill({ rate: 1525, foreign: 300, otherCurrency: false }, 'EUR')).toEqual({
      krw: 457_500,
      rate: 1525,
      foreign: 300,
    });
  });

  it('원화 + 환율만 있으면 받은 외화를 계산한다 (받은 외화 칸을 채우려고)', () => {
    expect(noticeToFill({ krw: 450_000, rate: 900, otherCurrency: false }, 'JPY')).toEqual({
      krw: 450_000,
      rate: 900,
      foreign: 50_000,
    });
  });

  it('하나만 있으면 그 칸만 채운다', () => {
    expect(noticeToFill({ krw: 100_000, otherCurrency: false }, 'JPY')).toEqual({ krw: 100_000 });
  });
});

describe('날짜 뒤 통화 이름 (엔화·유로화)', () => {
  it('"11/02 엔화 50,000엔"에서 02를 금액으로 읽지 않고 날짜로 읽는다', () => {
    const p = parseNotice('[트래블월렛] 11/02 엔화 50,000엔 충전 완료 결제 459,800원', 'JPY', '2026-12-10');
    expect(p.foreign).toBe(50_000);
    expect(p.krw).toBe(459_800);
    expect(p.date).toBe('2026-11-02');
    expect(noticeToFill(p, 'JPY').rate).toBe(919.6);
  });
  it('유로화도 같은 규칙', () => {
    const p = parseNotice('12/03 유로화 300유로 환전 결제 456,000원', 'EUR', '2026-12-10');
    expect(p.foreign).toBe(300);
    expect(p.date).toBe('2026-12-03');
  });
});
