# 공부결 | 정보보안기사 학습 다이어리

[GitHub Pages에서 공부결 열기](https://jisu0917.github.io/Skt-Aleph-6/)

계획 → 공부 시간과 막힘 기록 → 수치별 근거 확인 → 다음 주 계획으로 이어지는 T06 앱이다. 첫 주 목표는 5개 영역 정리, 연습문제 20개, 오답 복습이다. 공부 시작일에 맞게 각 마감일과 계획 기간을 수정할 수 있다.

## 실행

Node.js와 npm이 필요하다. 이 작업 환경은 Node 26과 Windows Edge로 검증한다.

1. 복제한 저장소에서 `npm ci`를 실행한다.
2. Supabase를 사용하려면 아래 두 SQL을 순서대로 적용하고 `.env.example`을 `.env.local`로 복사해 프로젝트 URL과 공개 키를 지정한다. 이미 연결된 작업 폴더에서는 다시 적용하지 않는다.
3. `npm run build` 후 `npm start -- -H 127.0.0.1 -p 3006`을 실행한다. [학습 보드](http://127.0.0.1:3006) 하단에서 데이터 출처를 확인한다.

두 설정이 모두 비어 있으면 개발 PC의 `.local/db`에 PGlite로 저장한다. 이 모드는 Supabase와 자동 동기화되지 않는다. GitHub Pages용 빌드는 설정이 빠지면 중단된다. 비밀키, 서비스 역할 키와 DB 비밀번호는 필요 없다.

## DB

- [001_study.sql](supabase/migrations/001_study.sql)에서 study6 테이블 6개와 전용 함수를 만든다.
- [002_first_week.sql](supabase/migrations/002_first_week.sql)에서 첫 실행일을 서울 날짜로 삼아 계획 1개, 할 일 7개를 만든다. 이미 있는 계획을 덮어쓰지 않는다.
- [record_session.sql](supabase/record_session.sql)은 실제 시작·종료 시각을 안 뒤에만 쓰는 선택 양식이다. 앱에서 저장한 기록은 재입력하지 않는다. 실제 내용을 채운 사본은 저장소 밖에 보관한다.
- [스키마와 날짜 규칙](contracts/pds-schema-v2.json)은 마이그레이션에서 생성한다. 변경 후 `node scripts/schema.mjs --write`로 갱신한다.
- 전용 스키마의 테이블은 RLS를 켜고 익명 직접 접근을 차단했다. 공개 키로 호출 가능한 `study6_diary` 함수가 필요한 조회·변경을 수행한다. 이 때문에 Supabase의 익명 SECURITY DEFINER 경고가 있다. T06에서는 연결 정보를 가진 이용자 또는 앱 방문자가 데이터를 읽고 변경할 수 있다. 민감한 내용은 입력하지 않는다. T07에서는 로그인과 소유자별 서버 검증을 추가하고 익명 호출 권한을 회수해야 한다.

## 사용 순서

- **공부 시작**에서 할 일을 선택하고 타이머를 시작한다. 종료할 때 시간 버튼을 누르고 내용과 막힌 이유를 확인해 저장한다. 타이머 시작 상태만 해당 브라우저에 임시 보관한다. 실행 기록은 저장 버튼을 누르면 DB에 들어간다.
- **직접 기록하기**에서도 실제 시각을 입력할 수 있다. 완료 표시는 할 일을 끝낸 뒤 체크한다. 기록 추가와 완료 상태는 독립적이다. 제목을 누르면 상세·수정·삭제가 나온다.
- **주간 회고**에서 마감일 기준 기간을 정하고 집계 숫자를 누른다. **다음 계획**에 개선점을 적어 저장하면 새 계획에 반영된다. 새 계획에는 필요한 할 일을 개별 추가한다.
- **내보내기**는 최초 계획 이력·삭제 표시된 항목·완료 이력까지 현재 불러온 모든 자료를 JSON 한 개에 저장한다. 공유 전에 내용을 검토한다.

## 검사

`npm test`는 별도 메모리 DB에서 동시 완료, 수정 이력, 중복 처리와 회고 산식을 검사한다. `npm run db:check`는 스키마 문서를 대조한다. 빌드 후 `npm run test:ui`로 독립 시험 DB에서 브라우저 검사를 수행한다. Windows는 Edge, 다른 환경은 Playwright Chromium이 필요하다.

## GitHub Pages 배포

저장소의 Pages 소스를 GitHub Actions로 설정한다. 저장소의 Actions 변수에 `SUPABASE_URL`과 `SUPABASE_PUBLISHABLE_KEY`를 저장한다. 두 값은 정적 빌드에서 공개되므로 브라우저용 `sb_publishable_` 키만 쓴다. 서비스 역할 키나 DB 비밀번호를 등록하지 않는다.

main에 푸시하면 [.github/workflows/pages.yml](.github/workflows/pages.yml)이 테스트와 스키마 대조를 거쳐 `npm run build:pages`로 정적 사이트를 생성한다. `out/`만 게시하며 저장소 이름을 바꾸면 `next.config.mjs`의 basePath도 수정해야 한다. 학습 기록은 브라우저에서 Supabase의 `study6_diary` 함수를 통해 실시간으로 읽고 저장한다. Pages 빌드 후 로컬 서버를 다시 실행하려면 `npm run build`로 서버용 빌드를 만든다.
