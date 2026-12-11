# 세린이 공유 노트

사무소 업무 매뉴얼 웹앱입니다. 문서 사이트처럼 **왼쪽 업무 분류 · 가운데 본문 · 오른쪽 목차**로 읽고, 같은 화면에서 편집합니다.

- 주소: https://our-minso-tax-project.web.app
- Firebase 프로젝트: `our-minso-tax-project` (Google 로그인 + Firestore)
- 기존 앱과 **같은 데이터**(users / categories / pages / pageContents / images)를 그대로 씁니다.

## 기능

| 기능 | 설명 |
|---|---|
| 읽기 | 왼쪽 업무 분류, 오른쪽 "이 페이지 목차"(스크롤 위치 표시), 단계 번호, 강조 상자, 표 |
| 편집 | 큰/작은 제목, 굵게, **여러 색 형광펜**(노랑·초록·파랑·분홍·주황·보라), 취소선, 목록, 강조 상자, 링크, 이미지(붙여넣기·끌어놓기), 안내 문구(복사 버튼), 표, 구분선 |
| 검토 | 작성중 → 검토요청 → 검토완료. 사무원이 검토완료 페이지를 고치면 자동으로 검토요청 |
| 이력 | 저장할 때마다 이전 내용이 쌓이고, 원하는 버전으로 되돌리기 |
| 검색 | 제목·본문 전체 검색 |
| 관리자 | 사용자 승인·권한(사무원/세무사/관리자), 분류 관리, 엑셀 가져오기(import.json) |

## PC에서 실행하기

[Node.js](https://nodejs.org) 18 이상이 필요합니다.

```bash
npm install
npm run dev      # http://localhost:5173 에서 미리보기
```

> 로컬 주소로 Google 로그인하려면 Firebase 콘솔 → Authentication → 설정 → 승인된 도메인에 `localhost`가 있어야 합니다(기본으로 들어 있음).

## 사이트에 올리기 (배포)

처음 한 번만:

```bash
npm install -g firebase-tools
firebase login          # minminmin7360@gmail.com 으로 로그인
```

### 1) 먼저 미리보기 주소로 확인 (권장)

지금 사이트는 그대로 두고, 7일 동안 열리는 임시 주소에 올려 확인합니다.

```bash
npm run build
firebase hosting:channel:deploy preview --expires 7d
```

나온 주소(`https://our-minso-tax-project--preview-xxxx.web.app`)에서 로그인하려면,
Firebase 콘솔 → Authentication → 설정 → **승인된 도메인**에 그 주소를 추가해 주세요.

### 2) 확인이 끝나면 실제 사이트에 반영

```bash
npm run build
firebase deploy --only hosting
```

문제가 생기면 Firebase 콘솔 → Hosting → 출시 기록에서 이전 버전을 **롤백**할 수 있습니다.

> `firebase.json`에는 hosting 설정만 들어 있어서, 배포해도 Firestore 보안 규칙은 바뀌지 않습니다.

## 폴더 구조

```
src/
  firebase.js        Firebase 연결 설정
  api.js             Firestore 읽기·쓰기 (기존 앱과 같은 형식)
  content.js         본문 정리·검색용 글자·목차, 형광펜 색 목록
  state.jsx          로그인·목차 상태, 공통 라벨
  editor/            편집기(툴바·형광펜 색 고르기), 이미지·캡처 자리·안내 문구 블록
  components/        머리말·왼쪽 목차·오른쪽 목차
  pages/             홈, 페이지 보기·편집, 이력, 검색, 로그인, 관리자 화면
  styles.css         화면 디자인
```

형광펜 색을 바꾸거나 더하려면 `src/content.js` 의 `HIGHLIGHT_COLORS` 를 고치면 됩니다.
