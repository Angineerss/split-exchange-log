/**
 * Vercel 서버 함수: GET /api/rates?date=YYYY-MM-DD → 그날의 매매기준율 (한국수출입은행 환율 API).
 *
 * 앱(브라우저)이 은행 API를 직접 부르지 않고 같은 주소의 이 함수를 거치는 이유:
 * - 인증키(KOREAEXIM_API_KEY, Vercel 환경 변수)가 브라우저·GitHub에 드러나지 않는다.
 * - 앱이 보내는 것은 날짜뿐이다. 금액 등 환전 기록은 보내지 않는다 (NFR-01).
 *
 * 응답: { date, JPY, EUR }  — JPY는 원/100엔, EUR는 원/유로. 고시가 없는 날(주말·공휴일, 당일 오전 11시 전)은 null.
 * 지난 날짜의 고시 환율은 바뀌지 않으므로 Vercel CDN에 길게 캐시해 은행 API 호출(하루 1,000회 제한)을 아낀다.
 */

const ENDPOINT = 'https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON';

/** 은행 API 응답 한 줄. result: 1 성공, 2 DATA 코드 오류, 3 인증키 오류, 4 일일 호출 제한 초과 */
interface UpstreamRow {
  result: number;
  cur_unit: string | null;
  deal_bas_r: string | null;
}

export interface RatesResponse {
  date: string;
  JPY: number | null;
  EUR: number | null;
  /** 개발 서버의 가상 환율이면 true (배포 환경에서는 없음) */
  mock?: boolean;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** 한국 시간 기준 오늘 YYYY-MM-DD */
export function todayKst(now: number = Date.now()): string {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function json(body: unknown, status: number, cache = 'no-store'): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': cache } });
}

function parseRate(rows: readonly UpstreamRow[], unit: string): number | null {
  const row = rows.find((r) => r.cur_unit === unit);
  if (!row?.deal_bas_r) return null;
  const value = Number(row.deal_bas_r.replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function GET(request: Request): Promise<Response> {
  const date = new URL(request.url).searchParams.get('date') ?? '';
  const today = todayKst();
  if (!DATE_PATTERN.test(date) || date > today) {
    return json({ error: 'date' }, 400);
  }

  const key = process.env.KOREAEXIM_API_KEY;
  if (!key) return json({ error: 'no-key' }, 500);

  const url = `${ENDPOINT}?authkey=${encodeURIComponent(key)}&searchdate=${date.replace(/-/g, '')}&data=AP01`;
  let rows: UpstreamRow[];
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return json({ error: `upstream-http-${res.status}` }, 502);
    const body: unknown = await res.json();
    if (!Array.isArray(body)) return json({ error: 'upstream-format' }, 502);
    rows = body as UpstreamRow[];
  } catch {
    return json({ error: 'upstream-unreachable' }, 502);
  }

  // 빈 배열 = 그날 고시 없음. 값이 있는데 result가 1이 아니면 키·호출 제한 문제
  if (rows.length > 0 && rows[0].result !== 1) {
    return json({ error: `upstream-result-${rows[0].result}` }, 502);
  }

  const body: RatesResponse = { date, JPY: parseRate(rows, 'JPY(100)'), EUR: parseRate(rows, 'EUR') };
  // 오늘 값은 오전 11시 전후로 바뀌므로 짧게, 지난 날짜는 1년
  const cache = date < today ? 'public, max-age=0, s-maxage=31536000' : 'public, max-age=0, s-maxage=600';
  return json(body, 200, cache);
}
