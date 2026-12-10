/* =========================================================
   store.js — 방명록 저장소
   - Firebase 설정이 있으면: 익명 로그인 + Firestore (여러 기기 실시간 공유)
   - 없으면: 데모 모드 (이 기기 localStorage + 가짜 친구들)
   저장 구조: guestbook/b0 … b7 문서 8개에 { [uid]: {n, m, l, t} } 로 나눠 담음
   → 접속할 때 문서 8개만 읽으므로 무료 한도(하루 읽기 횟수)를 아낄 수 있음
   ========================================================= */
(function (global) {
  'use strict';
  const BUCKETS = 8;
  const FB = '13.5.0';

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ------------------ Firebase ------------------ */
  async function firebaseStore(cfg, onChange, onError) {
    const base = `https://www.gstatic.com/firebasejs/${FB}/`;
    const [appM, authM, fsM] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
    ]);
    const app = appM.initializeApp(cfg.firebase);
    const auth = authM.getAuth(app);
    const db = fsM.getFirestore(app);
    await auth.authStateReady();
    if (!auth.currentUser) await authM.signInAnonymously(auth);

    const buckets = new Array(BUCKETS).fill(null).map(() => ({}));
    let first = new Set();
    const emit = () => {
      const list = [];
      buckets.forEach(b => {
        for (const [id, e] of Object.entries(b)) {
          if (!e || typeof e !== 'object') continue;
          const t = e.t && typeof e.t.toMillis === 'function' ? e.t.toMillis() : Date.now();
          list.push({ id, n: String(e.n || ''), m: String(e.m || ''), l: String(e.l || ''), t });
        }
      });
      list.sort((a, b) => a.t - b.t);
      onChange(list, first.size >= BUCKETS);
    };
    for (let i = 0; i < BUCKETS; i++) {
      fsM.onSnapshot(fsM.doc(db, 'guestbook', 'b' + i), snap => {
        buckets[i] = snap.exists() ? snap.data({ serverTimestamps: 'estimate' }) : {};
        first.add(i);
        emit();
      }, err => { first.add(i); onError && onError(err); emit(); });
    }
    const bucketRef = id => fsM.doc(db, 'guestbook', 'b' + (hash(id) % BUCKETS));
    const adminEmails = (cfg.adminEmails || []).map(s => String(s).toLowerCase());

    return {
      mode: 'firebase',
      myId: () => auth.currentUser && auth.currentUser.uid,
      isAdmin: () => {
        const u = auth.currentUser;
        return !!(u && u.email && adminEmails.includes(u.email.toLowerCase()));
      },
      async save(entry) {
        const id = auth.currentUser.uid;
        await fsM.setDoc(bucketRef(id), { [id]: { n: entry.n, m: entry.m, l: entry.l, t: fsM.serverTimestamp() } }, { merge: true });
      },
      async remove(id) {
        await fsM.updateDoc(bucketRef(id), { [id]: fsM.deleteField() });
      },
      async adminSignIn() {
        const provider = new authM.GoogleAuthProvider();
        try {
          await authM.linkWithPopup(auth.currentUser, provider);   // 익명 계정을 구글 계정으로 올림(내 캐릭터 유지)
        } catch (e) {
          if (e && (e.code === 'auth/credential-already-in-use' || e.code === 'auth/provider-already-linked' || e.code === 'auth/email-already-in-use')) {
            await authM.signInWithPopup(auth, provider);
          } else throw e;
        }
        return this.isAdmin();
      }
    };
  }

  /* ------------------ 데모 ------------------ */
  function demoStore(cfg, onChange) {
    const KEY = 'pixel-guestbook-demo-v1', IDKEY = 'pixel-guestbook-demo-id';
    const ls = {
      get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 미리보기 등에서는 메모리에만 */ } }
    };
    let myId = ls.get(IDKEY);
    if (!myId) { myId = 'me-' + Math.random().toString(36).slice(2, 10); ls.set(IDKEY, myId); }
    let saved = {};
    try { saved = JSON.parse(ls.get(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    const removed = new Set();

    // 가짜 친구들
    const M = global.Minimi;
    const fam = '김이박최정강조윤장임한오서신권황안송류홍';
    const given = ['민준', '서연', '도윤', '하은', '시우', '지아', '예준', '수아', '하준', '지유', '주원', '서윤', '지호', '채원', '건우', '유나', '우진', '다은', '선우', '예린', '연우', '소율', '현우', '하린'];
    const msgs = ['졸업 축하해!', '중학교 가서도 화이팅!', '6년 동안 고마웠어~', '우리 또 만나자!!', '선생님 사랑해요♥', '꽃길만 걷자 🌸', '벌써 졸업이라니ㅠㅠ', '다들 보고 싶을 거야', '축하축하 🎉', '행복한 중학생 되기!', '잊지 않을게!', '같은 반이라 즐거웠어'];
    const R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const pick = a => a[Math.floor(R() * a.length)];
    const fake = [];
    for (let i = 0; i < 46; i++) {
      const girl = R() < 0.5;
      const look = {
        a: R() < 0.12 ? 1 : 0,
        sk: pick(M.SKIN.slice(0, 4)),
        hs: girl ? pick(['long', 'longbang', 'bob', 'pony', 'twin', 'bun']) : pick(['short', 'mushroom', 'side', 'spiky', 'buzz', 'short']),
        hc: R() < 0.75 ? pick(M.HAIR.slice(0, 4)) : pick(M.HAIR.slice(4, 9)),
        gl: R() < 0.2 ? 1 : 0, ex: (R() * 3) | 0,
        ts: pick(['mtm', 'hood', 'padding', 'padding', 'jacket', 'coat', 'shirt', girl ? 'dress' : 'mtm']),
        tc: pick(M.CLOTH), t2: pick(['#ffffff', '#e6e6e6', '#f7e48b']),
        bs: girl && R() < 0.4 ? 'skirt' : 'pants', bc: pick(['#2a2c31', '#3a5b8c', '#17181b', '#7f838b', '#6b4229', '#1f2a4a']),
        sc: pick(M.SHOE), ht: R() < 0.12 ? 'grad' : R() < 0.1 ? 'beanie' : '0', hk: pick(M.CLOTH),
        it: R() < 0.15 ? 'flower' : '0'
      };
      fake.push({ id: 'demo-' + i, n: fam[(R() * fam.length) | 0] + pick(given), m: pick(msgs), l: M.encode(look), t: Date.now() - (50 - i) * 60000 });
    }
    const emit = () => {
      const list = fake.filter(e => !removed.has(e.id)).concat(Object.values(saved));
      list.sort((a, b) => a.t - b.t);
      onChange(list, true);
    };
    setTimeout(emit, 0);
    const admin = /[?&]admin\b/.test(location.search) || location.hash === '#admin';
    return {
      mode: 'demo',
      myId: () => myId,
      isAdmin: () => admin,
      async save(entry) {
        saved[myId] = { id: myId, n: entry.n, m: entry.m, l: entry.l, t: (saved[myId] && saved[myId].t) || Date.now() };
        ls.set(KEY, JSON.stringify(saved));
        emit();
      },
      async remove(id) {
        if (saved[id]) { delete saved[id]; ls.set(KEY, JSON.stringify(saved)); } else removed.add(id);
        emit();
      },
      async adminSignIn() { return true; },
      // 데모: 새 손님이 들어오는 모습 흉내
      simulateArrival() {
        const look = Object.assign({}, M.decode(pick(fake).l), { hs: pick(M.HAIR_STYLES)[0], tc: pick(M.CLOTH) });
        const id = 'demo-x' + Date.now();
        fake.push({ id, n: fam[(R() * fam.length) | 0] + pick(given), m: pick(msgs), l: M.encode(look), t: Date.now() });
        emit();
      }
    };
  }

  global.GuestStore = {
    async create(cfg, onChange, onError) {
      if (cfg && cfg.firebase && cfg.firebase.apiKey) return firebaseStore(cfg, onChange, onError);
      return demoStore(cfg, onChange);
    }
  };
})(window);
