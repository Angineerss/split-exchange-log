# 분할 환전 기록 서비스 (시제품)

파견 전 생활비를 여러 번 나눠 환전하는 교환학생이 환전할 때마다 **날짜·낸 원화·받은 외화**를 기록하면
**가중평균 환율, 누적 외화, 목표 달성률, 남은 외화**를 자동으로 계산해 보여 주는 웹앱입니다.

- 과목: 비즈니스 시스템 분석 및 설계 (2026-2) 개인 프로젝트 · 최종 제출 2026-12-17
- 현재 단계: **필수 + 1순위 완료** — 필수 기능(F-01~06)과 1순위(F-07 수정·삭제, F-08 백업·복원, F-09 계산식 펼침), 2순위(F-10 수단 태그, F-11 보유 형태별 외화, F-12 입력란 단위·환율 미리 보기, F-13 환율 범위 경고)까지 모두 동작
- 서버·로그인·외부 요청 없음. 기록은 이 기기의 브라우저(`localStorage`)에만 저장됩니다.

## 실행 방법

Node.js `^20.19.0 || >=22.12.0` 이 필요합니다 (개발 환경: Node v26.14.0 LTS).

```bash
npm install        # 처음 한 번
npm run dev        # 개발 서버 → http://localhost:5173
npm test           # 단위 테스트 (Vitest)
npm run build      # 타입 검사 + 배포용 빌드 → dist/
npm run preview    # 빌드 결과 미리 보기
npm run lint       # oxlint
```

휴대폰에서 확인하려면 `npm run dev -- --host` 로 실행하고 같은 Wi-Fi의 휴대폰에서 표시된 `http://192.168.x.x:5173` 주소로 접속합니다.

### 개발·시연용 도구

화면 맨 아래 접힌 **"개발·시연용"** 을 펼치면 두 버튼이 있습니다.

- **예시 데이터 넣기**: 요구사항정의서 FR-02 예시(목표 100,000엔, 450,000원/50,000엔, 470,000원/50,000엔)를 넣습니다.
  → 누적 100,000엔 · 가중평균 920.00원/100엔 · 달성률 100% · 남은 0엔
- **전체 초기화**: 상태 머신을 "목표 미설정"부터 다시 시연할 때 씁니다. (확인 창을 거침)

## 폴더 구조

```
src/
├─ domain/              # 업무 규칙. React·브라우저에 의존하지 않는 순수 함수 → 단위 테스트 대상
│  ├─ types.ts          # Goal, ExchangeRecord, AppData (저장 형식 version: 1)
│  ├─ currency.ts       # 통화별 규칙 표: 환율 기준 단위(JPY 100/EUR 1), 소수 자릿수, 상식 범위(F-13)
│  ├─ calc.ts           # 건별 환율·가중평균·달성률·남은 외화·수단별 보유
│  ├─ format.ts         # 화면 표시 형식 (ko-KR 천 단위, 환율 소수 둘째 자리 + 단위)
│  ├─ validate.ts       # 입력 검증 (빈칸·0 이하·숫자 아님·소수 자릿수·날짜) + F-13 환율 범위 검사
│  ├─ appState.ts       # 상태 머신(4개 상태) + 데이터 변경 리듀서(액션)
│  ├─ explain.ts        # F-09 계산식 설명용 예시(단순평균 vs 가중평균)를 실제 계산 함수로 계산
│  └─ records.ts        # 기록 생성(id·생성 시각)·수정(id·생성 시각 유지), 수정 폼 값 변환, 날짜순 정렬
├─ storage/
│  ├─ schema.ts         # 저장 형식 검사 (localStorage 읽기와 JSON 불러오기가 같이 씀)
│  ├─ localStore.ts     # localStorage 읽기·쓰기 (모두 try/catch, 손상 데이터 처리)
│  ├─ backup.ts         # F-08 JSON/CSV 변환·JSON 불러오기 검사 (순수 함수)
│  └─ fileIO.ts         # F-08 기기에 파일 저장(blob:)·고른 파일 읽기 (브라우저 API)
├─ components/          # 화면 조각 (아래 추적표 참고)
├─ dev/sampleData.ts    # FR-02 예시 데이터
├─ App.tsx              # 상태 머신에 따라 컴포넌트 배치, 모든 데이터 변경·저장의 단일 통로
└─ index.css            # 모바일 우선 스타일 (기준 폭 402px, 시스템 폰트만)
```

제안받은 구조에서 바꾸거나 더한 점과 이유:

| 추가·변경 | 이유 |
|---|---|
| `domain/currency.ts` | JPY/EUR별 규칙(기준 단위, 소수 자릿수, 상식 범위)이 계산·검증·표시에 흩어지지 않게 한곳에 모음 |
| `domain/format.ts` | 계산과 표시를 분리. 계산 테스트는 숫자로, 표시 테스트는 문자열("920.00원/100엔")로 따로 검증 |
| `domain/records.ts` | id 생성(https가 아닌 휴대폰 접속에서도 동작하는 대체값), 날짜순 정렬을 화면에서 분리 |
| `storage/schema.ts` | localStorage 손상 검사와 F-08 불러오기 형식 검사가 **같은 규칙**을 쓰도록 공용화 |
| `components/StorageNotice.tsx`, `DevTools.tsx` | 저장 불가·손상 안내(제약 6)와 예시 데이터 버튼(작업 5)을 각각 분리 |
| `components/ConfirmDialog.tsx` | F-07 삭제·F-08 덮어쓰기 확인 창. 브라우저 기본 `confirm()`은 일부 앱 내 브라우저에서 막히거나 모양이 달라 `<dialog>`로 직접 만듦 |
| `storage/fileIO.ts` | 파일 저장·읽기(브라우저 API)를 변환·검사(순수 함수, 단위 테스트)와 분리 |
| `App.tsx`의 `revision` | 데이터를 통째로 바꾸면(불러오기·예시 데이터·초기화) 열려 있던 수정 폼 등 화면 상태도 함께 초기화 |
| `App.tsx`의 `dispatch` | 모든 변경이 리듀서 → 화면 갱신 → 저장 순서로 한 곳을 거쳐, 저장 누락이 생기지 않음 |

## 앱 상태 머신 (수업 6장 상태 다이어그램과 1:1)

상태는 저장하지 않고 목표·기록 데이터에서 계산합니다 (`deriveAppState`). 상태가 바뀌는 사건은 `appReducer`의 액션뿐입니다.

| 현재 상태 | 사건(액션) [조건] | 다음 상태 |
|---|---|---|
| (시작) | — | 목표 미설정 |
| 목표 미설정 | 목표 설정 `goal/set` | 기록 없음 |
| 기록 없음 | 기록 추가 `record/add` [누적 < 목표] | 진행 중 |
| 기록 없음 | 기록 추가 `record/add` [누적 ≥ 목표] | 목표 달성 |
| 진행 중 | 기록 추가·수정, 목표 수정 [누적 ≥ 목표] | 목표 달성 |
| 진행 중 | 마지막 기록 삭제 `record/delete` | 기록 없음 |
| 목표 달성 | 기록 수정·삭제, 목표 수정 [누적 < 목표] | 진행 중 |
| 목표 달성 | 마지막 기록 삭제 | 기록 없음 |
| (모든 상태) | 전체 초기화 `data/replace` | 목표 미설정 |

상태별 화면: 목표 미설정 → 목표 설정 폼만 / 기록 없음 → 목표 + "아직 기록이 없습니다" + 입력 폼 / 진행 중 → 요약 카드 4개 + 입력 폼 + 기록 목록 / 목표 달성 → 진행 중 화면 + "목표 금액을 모두 모았습니다". 현재 상태는 화면 오른쪽 위 배지로 항상 보입니다.

## 계산 규칙

| 항목 | 식 | 비고 |
|---|---|---|
| 건별 환율 | krw ÷ foreign × 기준 단위 | 저장하지 않고 매번 계산 |
| 가중평균 환율 | Σkrw ÷ Σforeign × 기준 단위 | 단순평균 아님 |
| 달성률 | Σforeign ÷ 목표 × 100 | 100% 초과 시 실제 % + "목표 초과". 표시는 소수 첫째 자리 **내림**(99.96%를 100%로 보이지 않게) |
| 남은 외화 | max(0, 목표 − Σforeign) | |
| 수단별 보유 | method별 Σforeign | null → 미분류. 가중평균은 항상 전체 기록 |

기준 단위: JPY = 100 (원/100엔), EUR = 1 (원/유로). 기록 0건이면 계산하지 않고 `{ kind: 'empty' }`를 돌려줍니다.
EUR 합계는 센트 단위 정수로 더해 `0.1 + 0.2` 같은 부동소수 오차를 없앴습니다.

## 저장 형식

- `localStorage` 키 `split-exchange-log` 하나에 `{ "version": 1, "goal": {...} | null, "records": [...] }`
- 읽기·쓰기는 모두 try/catch. 쓸 수 없는 환경이면 "이 브라우저에서는 저장되지 않습니다" 안내
- 저장값이 손상되었으면(JSON 아님, 형식·버전 불일치) 빈 상태로 시작하고 안내를 띄우며,
  원본 문자열은 `split-exchange-log.corrupted` 키에 한 번 보존합니다(다음 저장 때 덮어써져 사라지지 않도록).
- 형식이 바뀌면 `version`을 올리고 `storage/schema.ts`에 변환을 추가합니다.

### 백업 파일 (F-08)

| 파일 | 내용 | 불러오기 |
|---|---|---|
| `split-exchange-log_YYYY-MM-DD.json` | 저장 형식 그대로 + `app`, `exportedAt`(내보낸 시각) | 가능. localStorage와 같은 형식 검사를 거치고, 지금 데이터가 있으면 덮어쓰기 확인 창을 띄운 뒤 **통째로 교체** |
| `split-exchange-log_YYYY-MM-DD.csv` | 날짜·낸 원화·받은 외화·통화·건별 환율·환율 단위·환전 수단 (UTF-8 BOM, 엑셀용) | 불가 (보기용 사본) |

- 불러오기는 목표 미설정 상태(새 기기)에서도 할 수 있고, 이때는 덮어쓸 것이 없어 확인 창 없이 바로 불러옵니다.
- 파일은 서버로 보내지 않습니다. 내보내기는 `blob:` 주소로 기기에 바로 저장하고, 불러오기는 고른 파일을 브라우저 안에서만 읽습니다.
- 1MB를 넘는 파일, JSON이 아닌 파일, 다른 앱의 파일, 형식이 틀린 파일은 이유와 함께 거부합니다.

## 기능 추적표 (기능 ID ↔ BR / FR / NFR)

상태: ✅ 동작 · 🟡 로직·테스트 완료, 화면은 TODO · ⬜ 자리만 (컴포넌트·주석)

| ID | 기능 | 근거 | 우선순위 | 상태 | 구현 위치 · 테스트 |
|---|---|---|---|---|---|
| F-01 | 목표 설정 (JPY/EUR + 목표 금액), 기록 있으면 통화 잠금 | BR-01 | 필수 | ✅ | `validateGoalInput`, `isCurrencyLocked`, `GoalSetup.tsx` · validate/appState 테스트 |
| F-02 | 환전 기록 입력·검증 (빈칸·0 이하·숫자 아님 → 칸별 안내) | BR-02, FR-01 | 필수 | ✅ | `validateRecordInput`, `RecordForm.tsx` · validate 테스트 |
| F-03 | 요약 카드 4개, 0건이면 "아직 기록이 없습니다" | BR-03, FR-02 | 필수 | ✅ | `summarize`, `SummaryCards.tsx` · calc 테스트 |
| F-04 | 기록 목록 (날짜순, 건별 환율) | BR-03 | 필수 | ✅ | `sortByDate`, `recordRate`, `RecordList.tsx` · records/calc 테스트 |
| F-05 | 경고 문구 상시 표시 (+ 백업 안내 한 줄) | NFR-01 | 필수 | ✅ | `WarningBanner.tsx`, `StorageNotice.tsx` |
| F-06 | 402px 가로 스크롤 없음, 환율 단위 원/100엔·원/유로 | NFR-02 | 필수 | ✅ | `index.css`, `currency.ts`, `format.ts` · format 테스트 |
| F-07 | 기록 수정·삭제 (삭제 확인 창) | BR-04 | 1순위 | ✅ | 리듀서 `record/update`·`record/delete`, `updateRecord`·`toFormInput`, `RecordList.tsx`(그 자리 수정 폼), `ConfirmDialog.tsx` · records/appState 테스트 |
| F-08 | JSON/CSV 내보내기, JSON 불러오기(형식 검사·덮어쓰기 확인) | 피드백 | 1순위 | ✅ | `storage/backup.ts`, `storage/fileIO.ts`, `BackupBar.tsx`(기록 저장 버튼 바로 아래 + 목표 미설정 화면) · backup/format 테스트 |
| F-09 | "은행 앱과 왜 다른가요?" 펼침: 계산식(+내 기록 대입) · 단순평균 vs 가중평균 예시 · 수수료·우대율 안내 | 피드백 | 1순위 | ✅ | `explain.ts`, `FormulaDetails.tsx` (요약 카드 바로 아래, 기본 접힘) · explain 테스트 |
| F-10 | 환전 수단 태그 [카드 / 현금 / 계좌 / 선택 안 함] + 분류 설명 (선택 안 해도 저장) | 피드백 | 2순위 | ✅ | `types.ts`(분류·설명), `RecordForm.tsx`(추가·수정 폼), `RecordList.tsx`(날짜 옆 태그, 없으면 "미분류"), CSV 내보내기 포함 · validate·localStore 테스트 |
| F-11 | 보유 형태별 외화 (카드·현금·계좌·미분류, 금액과 비중) | 피드백 | 2순위 | ✅ | `holdingRows`·`holdingsByMethod`, `MethodBreakdown.tsx`(요약 카드 아래) · calc 테스트 |

**F-10 분류 기준 (판단 근거):** 피드백으로 받은 수단 구분을 "바꾼 외화를 지금 어떤 형태로 들고 있나(보유 형태)" 기준으로 정리해 F-11 보유 표와 맞췄다. 카드를 맨 앞에 둔 것은 현금을 들고 가는 학생이 적을 것이라는 판단이며, 실제 사용 비중은 **확인 필요**다.
처음 [은행 현찰 / 트래블카드]로 저장된 데이터·백업과 호환되도록 저장값은 그대로 두고 표시만 바꿨다(`travel_card`→카드, `bank_cash`→현금, `account`→계좌 추가).
| F-12 | 입력란 끝 단위(원 / 엔 / 유로) + 입력 중 건별 환율 미리 보기(결과와 같은 단위) | 피드백 | 2순위 | ✅ | `previewRate`, `RecordForm.tsx`(추가·수정 폼), `GoalSetup.tsx`(목표 금액) · validate 테스트 |
| F-13 | 건별 환율 상식 범위 경고 (저장은 허용): 입력 중 미리 보기·저장 안내·기록 목록에 "금액을 다시 확인해 주세요" | 예외 처리 | 2순위 | ✅ | `isRateSuspicious`·`previewRate`, `RecordForm.tsx`, `RecordList.tsx` · validate 테스트 (범위: JPY 500~2,000원/100엔, EUR 800~3,000원/유로 — 실습용 가정) |

NFR-01의 "외부 전송 없음": 코드에 네트워크 호출이 없고, 외부 폰트·CDN·분석 스크립트를 쓰지 않습니다(시스템 폰트).
계좌·카드 번호 입력 칸은 없습니다.

## 검증 기준 대응

| 검증 기준 | 확인 방법 |
|---|---|
| FR-01: 원화 100,000 / 엔화 0 → 저장 거부, 받은 외화 칸 안내 | `validate.test.ts` + 화면에서 직접 입력 |
| FR-02: 목표 100,000엔, 2건 → 100,000엔 / 920.00원/100엔 / 100% / 0엔 | `calc.test.ts` + 화면에서 직접 입력 또는 "예시 데이터 넣기" |
| FR-02 예외: 0건 → 안내만 | `calc.test.ts` + 화면 |
| BR-04: 수정·삭제 후에도 평균 환율·달성률이 정확 | `records.test.ts`, `appState.test.ts` + 화면에서 수정·삭제 |
| 정의서 3. 확인 필요(기기 변경·삭제 시 유실) → F-08 백업 | `backup.test.ts` + 화면에서 내보내기 → 빈 상태에서 불러오기 |
| 요청서 5. 위험·미결(은행 앱과 숫자가 다를 때 계산 근거를 보여 줄지) → F-09 | `explain.test.ts` + 화면에서 펼쳐 "내 기록" 식이 요약 카드와 같은지 |
| NFR-01: 새로고침 후 유지, 외부 요청 0건, 경고 문구 | `localStore.test.ts` + 개발자도구 네트워크 탭 |
| NFR-02: 402px에서 4개 값 가로 스크롤 없이, 원/100엔 | 개발자도구 기기 모드 402px |

## 배포 (Vercel)

GitHub 저장소를 Vercel에 연결해 두면 `main`에 push할 때마다 자동 배포됩니다. Vite 정적 사이트라 별도 설정 파일이 필요 없습니다.

1. GitHub에 이 저장소를 올린다.
2. [Vercel 대시보드](https://vercel.com/dashboard) → **Add New… → Project**
3. **Import Git Repository**에서 이 저장소를 고르고 **Import** (처음이면 GitHub 계정 연결·저장소 접근 허용)
4. **Framework Preset: Vite** 가 자동으로 잡히는지 확인 (Build Command `npm run build`, Output Directory `dist`)
5. **Deploy** → 발급된 `https://<프로젝트>.vercel.app` 주소로 접속

주의 (NFR-01 외부 요청 0건):

- Vercel **Web Analytics / Speed Insights** 는 켜지도 말고 패키지도 설치하지 않습니다.
- 프리뷰 배포(브랜치·PR별 주소)에는 Vercel Toolbar(`vercel.live` 스크립트)가 붙을 수 있습니다.
  외부 요청 0건 검증은 **프로덕션 주소**에서 하거나, 프로젝트 Settings에서 Vercel Toolbar를 끄고 확인합니다.

## AI 활용 표기

이 시제품의 뼈대 코드(구조, 도메인·저장 로직, 테스트, 화면)는 Claude Code(Anthropic)를 활용해 작성했습니다.
요구사항(BR·FR·NFR)과 범위·우선순위는 시스템요청서·요구사항정의서와 피드백 반영안을 따릅니다.
