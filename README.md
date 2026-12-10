# 🎓 픽셀 졸업 방명록

QR로 들어와서 → 사진으로 나를 닮은 도트 미니미를 고르고 → 이름과 축하 한마디를 남기면 →
학교 앞 꽃길에서 모두의 미니미가 돌아다니는 졸업식 방명록입니다.

## 파일 구성

| 파일 | 하는 일 |
|---|---|
| `index.html` | 화면 |
| `config.js` | ✏️ 제목·학교 이름·현수막 글씨·글자 수·Firebase 설정 (여기만 고치면 됨) |
| `minimi.js` | 싸이월드풍 도트 미니미 그리기 |
| `analyze.js` | 사진에서 피부·머리·옷 색과 머리 길이·안경을 읽어 후보 4개 만들기 |
| `world.js` | 학교·꽃길·놀이터 맵 |
| `store.js` | 방명록 저장 (Firebase / 데모) |
| `app.js` | 돌아다니기·말풍선·환영 연출·만들기 화면 |
| `firestore.rules` | Firestore 보안 규칙 |

## 0. 먼저 데모로 보기

`index.html` 을 더블클릭하면 **데모 모드** 로 열립니다. 가짜 친구 46명이 돌아다니고, 내가 만든 캐릭터는 이 기기에만 저장돼요.

- 주소 뒤에 `?screen` → 행사장 스크린용 큰 화면 모드 (오른쪽 아래 QR 자동 표시)
- 주소 뒤에 `?admin` → 관리자 메뉴 (목록에서 지우기)

## 1. Firebase 만들기 (무료 Spark 요금제로 충분)

> Firebase 콘솔의 메뉴 이름은 시기에 따라 조금 다를 수 있어요.

1. <https://console.firebase.google.com> → **프로젝트 추가** → 이름 예) `ilsin-guestbook` → Google 애널리틱스는 꺼도 됨
2. 프로젝트 첫 화면에서 **웹 앱 추가( `</>` )** → 앱 이름 아무거나 → 나오는 `firebaseConfig = { ... }` 의 중괄호 안 내용을 복사
3. `config.js` 의 `firebase: null` 을 아래처럼 바꾸기

   ```js
   firebase: {
     apiKey: "....",
     authDomain: "....firebaseapp.com",
     projectId: "....",
     storageBucket: "....",
     messagingSenderId: "....",
     appId: "...."
   }
   ```

   같은 파일의 `adminEmails` 에 선생님 구글 메일을 적기
4. 왼쪽 메뉴 **Authentication** → 시작하기 → 로그인 방법
   - **익명** 사용 설정 (학생·학부모용 — 로그인 화면 없이 바로 써짐)
   - **Google** 사용 설정 (관리자 로그인용)
   - **설정 → 승인된 도메인** 에 GitHub 주소 도메인 추가 예) `okchun-teacher.github.io`
5. 왼쪽 메뉴 **Firestore Database** → 데이터베이스 만들기 → 위치 `asia-northeast3 (서울)` → 프로덕션 모드
6. Firestore 의 **규칙** 탭 → `firestore.rules` 내용을 통째로 붙여 넣고, 메일 주소를 선생님 메일로 바꾼 뒤 **게시** 하기

> `apiKey` 는 비밀번호가 아니라 '어느 프로젝트인지' 알려 주는 값이라 공개 저장소에 올라가도 괜찮아요. 실제 보호는 6번 보안 규칙이 합니다.

## 2. GitHub Pages 로 올리기

1. GitHub 에서 새 저장소 만들기 (Public)
2. 이 폴더의 파일을 모두 업로드
3. 저장소 **Settings → Pages** → Branch `main` / `(root)` → Save
4. 1∼2분 뒤 `https://아이디.github.io/저장소이름/` 으로 접속

## 3. 졸업식 당일

- 안내문·현수막용 QR: 큰 화면 모드(`?screen`) 오른쪽 아래 QR을 캡처하거나, 위 주소로 QR을 만들어 인쇄
- 행사장 스크린: `주소?screen` 을 전체 화면(F11)으로 띄우기 → 새 손님이 들어오면 모두 모여 환영하고, 말풍선이 계속 돌아가며 떠요
- 관리자: `주소?admin` → ☰ 메뉴 → 관리자 로그인 → 방명록 목록에서 **지우기** 버튼

## 개인정보 메모

- 사진은 휴대폰 브라우저 안에서 색만 읽고 버립니다. 서버로 전송·저장하지 않아요.
- 저장되는 것: 캐릭터 모양 코드 · 이름(8자) · 한마디(30자) · 저장 시각
- 행사가 끝나면 Firestore Database 에서 `guestbook` 컬렉션을 삭제하면 깨끗이 지워집니다.

## 무료 한도 관련

Firestore 무료 한도는 하루 문서 읽기 5만 회·쓰기 2만 회입니다. 이 방명록은 모든 글을 문서 8개에 나눠 담아서, 한 사람이 접속할 때 읽기가 8회 정도만 쓰이도록 만들었어요.
