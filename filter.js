/* 금지어 거르기 — 이름과 축하 한마디에 쓸 수 없는 말
 *
 *  - 띄어 쓰거나(시 발), 숫자·기호를 끼우거나(시1발, ㅅ.ㅂ), 영어 대문자를 섞어도 잡아요.
 *  - 단어 사이 띄어쓰기는 함부로 붙이지 않아서 "다시 발표" 같은 말은 걸리지 않아요.
 *    (한 글자씩 떨어진 것만 붙여서 봐요: "시 발" → "시발")
 *  - 새 금지어는 아래 목록에 넣거나 config.js 의 bannedWords 에 넣으면 돼요.
 */
(function () {
  // 1) 욕설
  const SWEAR = [
    '씨발', '시발', '씨빨', '시빨', '씨바', '씨팔', '시팔', '씌발', '쓰발', '쒸발', '씨이발', '시이발', '십발', '십팔놈', '십새', '씹',
    '썅', '쌍놈', '쌍년', 'ㅅㅂ', 'ㅆㅂ', 'ㅅㅃ', 'ㅆㅃ', 'ㅅ발', 'ㅆ발', '시ㅂ', '씨ㅂ',
    '병신', '븅신', '빙신', '병쉰', 'ㅂㅅ', 'ㅄ', '등신',
    '개새', '개색', '개쉐', '개세끼', '개같', '개소리', '개년', '개놈', '새끼', '색끼', '쌔끼', '섀끼', 'ㅅㄲ', 'ㄱㅅㄲ',
    '존나', '졸라', '존니', 'ㅈㄴ', '좆', '좃같', 'ㅈ같', '지랄', 'ㅈㄹ', '염병', '옘병', '엠병',
    '닥쳐', '닥치', 'ㄷㅊ', '꺼져', 'ㄲㅈ', '엿먹', '미친놈', '미친년', '미친새', '미친개', 'ㅁㅊ', '또라이', '돌아이', 'ㄸㄹㅇ',
    '애미', '애비', '느금', 'ㄴㄱㅁ', '니미', '니애미', '니애비', '엠창', '엄창', '앰창',
    '뒤져', '뒈져', '디져라', 'ㅗㅗ', '凸',
    'fuck', 'fck', 'shit', 'bitch', 'asshole', 'damn', 'wtf', 'stfu'
  ];
  // 2) 비하·혐오 (일베·혐오 커뮤니티에서 쓰는 말, 지역·성별·세대·장애·인종 비하)
  const HATE = [
    '일베', '운지', '노무노무', '노알라', '이기야', '슨상', '홍어', '전라디언', '절라디언', '경상디언', '개쌍도',
    '김치녀', '된장녀', '한남충', '한남', '메갈', '워마드', '꼴페미', '페미년', '보슬아치', '보징어',
    '틀딱', '급식충', '맘충', '진지충', '설명충', '노인충', '흉자', '퐁퐁남',
    '애자', '장애새', '정신병자', '찐따', '찐찌버거', '앰생', '엠생',
    '짱깨', '쪽바리', '깜둥', '똥남아', '흑형', '니거', 'nigger', 'nigga'
  ];
  // 3) 성적인 말
  const SEXUAL = ['섹스', 'ㅅㅅ하', '야동', '자위', '딸딸이', '꼴려', '꼴림', '앙기모띠', '기모띠', 'sex', 'porn'];
  // 4) 초등학생 유행어 중 졸업식에 어울리지 않는 말 (선생님이 알려 주신 말)
  const SLANG = ['줴제이야', '줴줴이야', '줴', '샤갈', '원더재빈', '닥터후', 'doctorwho', 'drwho'];
  // 5) 정치인 이름·별명 (졸업식 방명록에 맞지 않아서 대통령 이름은 모두 같은 기준으로 막음)
  const POLITICS = ['이승만', '윤보선', '박정희', '최규하', '전두환', '노태우', '김영삼', '김대중', '노무현', '이명박', '박근혜', '문재인', '윤석열', '이재명',
    '굥', '찢재명', '이죄명', '쥐박', '닭근혜', '문재앙', '문죄인'];   // '줴'는 보통 말에 거의 안 쓰여서 글자 자체를 막음 (줴줴·줴제 등 변형까지)
  // 한 글자만 따로 쓰면 안 되는 말 (단어 안에서는 괜찮음: 엄마·엄청 OK, '엄' 혼자는 X)
  const SOLO = ['엄'];
  const SOLO_OK_NEXT = { '엄': ['마', '빠', '청', '격', '지', '숙', '살', '두', '선'] };   // "엄 마"처럼 띄어 써도 단어가 되는 경우

  // 금지어가 들어 있어도 괜찮은 보통 말
  const ALLOW = ['시발점', '시발역', '시발택시', '새끼손가락', '새끼발가락', '새끼줄', '한남동', '한남대교', '한남역', '시바견', '씨바이크',
    '애비뉴', '운지버섯', '홍어회', '홍어삼합'];

  const CFG = (window.GUESTBOOK_CONFIG || {});
  const WORDS = SWEAR.concat(HATE, SEXUAL, SLANG, POLITICS, CFG.bannedWords || []).map(w => String(w).toLowerCase());

  // 숫자 끼운 욕(18놈, 시1발 등)은 숫자를 지우기 전에 따로 봐요
  const RAW_PATTERNS = [/(?<![0-9])18(놈|새|롬)/, /ㅗ\s*$/];

  function forms(s) {
    let t = String(s).normalize('NFC').toLowerCase();
    for (const a of ALLOW) t = t.split(a).join(' ');
    // 영어 사이에 낀 기호·숫자는 비슷한 글자로 (sh!t → shit, a$$ → ass, b1tch → bitch)
    t = t.replace(/([a-z])[!1|]([a-z])/g, '$1i$2').replace(/([a-z])[@4]([a-z])/g, '$1a$2').replace(/\$/g, 's').replace(/([a-z])0([a-z])/g, '$1o$2');
    // 글자(한글·자모·영어)와 공백만 남김 — 숫자·기호는 지움
    const kept = t.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z\s]/g, '').replace(/\s+/g, ' ').trim();
    // 한 글자짜리 토막이 이어지면 붙여 봄: "시 발" → "시발"
    const toks = kept.split(' ');
    const merged = [];
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].length === 1) {
        let run = toks[i];
        while (i + 1 < toks.length && toks[i + 1].length === 1) run += toks[++i];
        merged.push(run);
      } else merged.push(toks[i]);
    }
    // 기호를 지워서 붙은 말은 붙은 채로 봄 ("시.발" → "시발"), 띄어쓴 말끼리는 따로 봄
    return { raw: t, words: merged, joined: merged.join('') };
  }

  function soloHit(f) {
    // 기호·자음·모음을 뺀 토막이 그 한 글자(반복 포함)뿐이면 막음: "엄", "엄!!", "엄ㅋㅋ", "엄엄엄"
    const toks = f.raw.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z\s]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < toks.length; i++) {
      const core = toks[i].replace(/[ㄱ-ㅎㅏ-ㅣ]/g, '');
      for (const w of SOLO) {
        if (!core || !new RegExp('^(' + w + ')+$').test(core)) continue;
        const next = (toks[i + 1] || '').charAt(0);
        if (core === w && (SOLO_OK_NEXT[w] || []).includes(next)) continue;
        return w;
      }
    }
    return null;
  }

  function check(s) {
    const f = forms(s);
    const solo = soloHit(f); if (solo) return { bad: true, word: solo };
    for (const re of RAW_PATTERNS) if (re.test(f.raw)) return { bad: true, word: '숫자 욕' };
    for (const w of WORDS) {
      if (f.words.some(x => x.includes(w))) return { bad: true, word: w };
    }
    // 단어 경계를 넘는 경우: 앞 단어 끝 + 한 글자짜리 다음 토막 (예: "개 새끼"는 이미 잡힘, "시 발놈")
    for (let i = 0; i + 1 < f.words.length; i++) {
      const pair = f.words[i] + f.words[i + 1];
      for (const w of WORDS) if (pair.includes(w) && !f.words[i].includes(w) && !f.words[i + 1].includes(w)) {
        // 두 단어 모두 길면 우연히 이어진 것으로 보고 넘어감 (다시 발표 → "다시발표")
        const cut = pair.indexOf(w);
        if (cut + w.length <= f.words[i].length || cut >= f.words[i].length) continue;
        if (f.words[i].length >= 2 && f.words[i + 1].length >= 2 && w.length < 4) continue;   // 짧은 말은 우연히 이어진 것으로 봄 (다시 발표 → "시발" 아님), 4글자 이상은 띄어 써도 막음 (원더 재빈)
        return { bad: true, word: w };
      }
    }
    return { bad: false };
  }

  window.WordFilter = { check, isBad: s => check(s).bad, words: WORDS };
})();
