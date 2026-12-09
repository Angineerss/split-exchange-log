/**
 * 개발 서버 전용 가상 환율 (이름이 _로 시작하는 파일은 Vercel이 서버 함수로 배포하지 않는다).
 * .env.local에 KOREAEXIM_API_KEY가 없을 때 vite.config.ts가 /api/rates 대신 이 값을 돌려준다.
 * 날짜마다 늘 같은 값이 나오도록 날짜로 만든 사인 곡선을 쓴다. 주말은 고시가 없으므로 null.
 */
import type { RatesResponse } from './rates.ts';

export function mockRates(date: string): RatesResponse {
  const t = Date.parse(`${date}T00:00:00Z`);
  const day = new Date(t).getUTCDay();
  if (day === 0 || day === 6) return { date, JPY: null, EUR: null, mock: true };
  const n = t / 86_400_000;
  const round2 = (v: number) => Math.round(v * 100) / 100;
  return {
    date,
    JPY: round2(905 + 18 * Math.sin(n / 9) + 4 * Math.sin(n / 2.3)),
    EUR: round2(1460 + 25 * Math.sin(n / 11) + 6 * Math.sin(n / 2.7)),
    mock: true,
  };
}
