/* =========================================================
   ✏️ 여기만 고치면 됩니다 — 픽셀 졸업 방명록 설정
   ========================================================= */
window.GUESTBOOK_CONFIG = {
  // 화면 위쪽 제목과 학교 건물 현수막 글씨
  title: '픽셀 졸업 방명록',
  school: '서울일신초등학교',
  banner: '졸업을 축하합니다!',

  // 글자 수 제한
  maxName: 8,
  maxMessage: 30,

  // 식전 노래: 유튜브 재생목록 ID (주소의 list= 뒤). 큰 화면에서는 오른쪽 초록 게시판에서 이어서 재생,
  // 휴대폰에서는 메뉴 '🎵 식전 노래'를 눌렀을 때만 재생. 끄려면 playlist 를 '' 로.
  music: { playlist: 'PLH4e3PdVjK3UmIoh9ugPzC9tsD45y9VCI' },

  // 더 막고 싶은 말 (기본 금지어 목록은 filter.js 에 있어요). 예: ['나쁜말', '유행어']
  bannedWords: [],

  // 관리자(삭제 권한) 구글 계정 — firestore.rules 에도 똑같이 적어 주세요
  adminEmails: ['0904hae@gmail.com'],

  // Firebase 웹 앱 설정을 붙여 넣으세요. (README.md 3단계)
  // null 로 두면 '데모 모드' — 이 기기 안에서만 저장되고 가짜 친구들이 돌아다닙니다.
  firebase: {
    apiKey: "AIzaSyCbuoAU_u14pLJYObzjbLCmRTzWSpDaDL8",
    authDomain: "okchunserver.firebaseapp.com",
    projectId: "okchunserver",
    storageBucket: "okchunserver.firebasestorage.app",
    messagingSenderId: "359685838312",
    appId: "1:359685838312:web:a0df838f3efb40821cc05d"
  }
  /* 예시)
  firebase: {
    apiKey: "AIza....",
    authDomain: "my-guestbook.firebaseapp.com",
    projectId: "my-guestbook",
    storageBucket: "my-guestbook.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef"
  }
  */
};
