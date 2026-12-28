/* =========================================================
   app.js — 픽셀 졸업 방명록 메인
   ========================================================= */
(function () {
  'use strict';
  const CFG = Object.assign({
    title: '픽셀 졸업 방명록', school: '', banner: '졸업을 축하합니다!',
    maxName: 8, maxMessage: 30, adminEmails: [], firebase: null
  }, window.GUESTBOOK_CONFIG || {});
  const M = window.Minimi, Wd = window.World;
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const hash = location.hash.replace('#', '');
  const SCREEN = params.has('screen') || hash === 'screen';
  const WANT_ADMIN = params.has('admin') || hash === 'admin';
  const MATCHTEST = params.has('test');   // ?test : 사진 추천 정확도 확인용 (읽은 값과 후보 8개를 보여 주고, 저장은 하지 않음)
  if (SCREEN) document.body.classList.add('screen');
  const FONT = 'Galmuri11, Galmuri9, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => performance.now();
  const len = s => Array.from(s || '').length;

  $('#title').textContent = '🎓 ' + CFG.title;
  document.title = CFG.title;

  /* ================= 캔버스 · 카메라 ================= */
  const cv = $('#stage'), ctx = cv.getContext('2d');
  let dpr = 1, CW = 0, CH = 0, Z = 4, camX = 0, camY = 0, lastZoomAt = 0;   // lastZoomAt: 확대·축소 중에는 미리 줄여 둔 그림을 새로 만들지 않음
  let zMin = 1, zMax = 10, TOP = 0, RIGHT = 0;   // RIGHT: 큰 화면 오른쪽 칸(초록 게시판·QR)이 차지하는 폭(기기 픽셀)
  const SU = 0.85;  // 캐릭터 도트 1칸 = 맵 0.85칸 (학교 맵 그림의 문·벤치 크기에 맞춤)
  // 휴대폰에서는 캐릭터 도트 1칸이 기기 픽셀 정수배가 되도록 확대 배율을 맞춤 (도트가 고르게 보이게)
  const snap = z => z;   // TOP: 위쪽 제목줄이 가리는 높이(기기 픽셀)
  let follow = null; // {c, until}

  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    if (SCREEN) dpr = Math.min(dpr, 1920 / innerWidth);   // 4K·QHD 화면에서도 1920 폭으로 그리고 늘려 보여 줌 (느린 학교 PC 대비)
    CW = Math.round(innerWidth * dpr); CH = Math.round(innerHeight * dpr);
    cv.width = CW; cv.height = CH;
    TOP = SCREEN ? 0 : Math.round(58 * dpr);   // 큰 화면은 제목줄이 하늘 위에 떠 있어서 지도가 화면 전체를 씀
    if (SCREEN) {
      // 지도는 화면 전체에 꽉 차게(16:9 맵). 노래 게시판·QR은 위쪽 양 모서리에 띄움
      document.body.style.setProperty('--board', Math.round(clamp(innerWidth * 0.19, 300, 430)) + 'px');
      document.body.style.setProperty('--qrw', Math.round(clamp(innerWidth * 0.16, 240, 380)) + 'px');
      RIGHT = 0;
      zMin = Math.min(CW / Wd.W, CH / Wd.H); zMax = zMin * 4; Z = zMin;
    } else {
      zMin = snap(Math.min(CW / Wd.W, (CH - TOP) / Wd.H) + 0.5 / SU);
      zMax = 150 * dpr / 64;                              // 가장 크게: 캐릭터 키 약 150px
      Z = clamp(62 * dpr / 64, zMin, zMax);               // 처음: 캐릭터 키가 화면에서 약 62px
    }
    clampCam();
  }
  function clampCam() {
    const vw = CW / Z, vh = CH / Z, vwL = (CW - RIGHT) / Z;
    camX = vwL >= Wd.W ? (Wd.W - vwL) / 2 : clamp(camX, 0, Wd.W - vw);
    const top = TOP / Z, vh2 = vh - top;
    camY = vh2 >= Wd.H ? (SCREEN ? Wd.H - vh : -top - (vh2 - Wd.H) / 2) : clamp(camY, -top, Wd.H - vh);   // 큰 화면이 4:3이면 지도를 아래에 붙여 위쪽 빈 곳에 게시판·QR이 오게
  }
  function centerOn(x, y) { camX = x - CW / Z / 2; camY = y - CH / Z / 2; clampCam(); }
  function setZoom(nz, fx, fy) { // fx,fy: 기기 픽셀 기준 고정점
    const wx = camX + fx / Z, wy = camY + fy / Z;
    Z = clamp(nz, zMin, zMax); lastZoomAt = performance.now();
    camX = wx - fx / Z; camY = wy - fy / Z; clampCam();
  }
  window.addEventListener('resize', resize);
  resize();
  centerOn(Wd.stage.x, Wd.stage.y - 90);   // 처음엔 현관·꽃길이 가운데 오게 (위쪽 하늘이 넓어서 맨 위에서 시작하지 않음)

  /* ================= 캐릭터 ================= */
  const spriteCache = new Map();
  const LU = 64 / 180;   // 레퍼런스 미니미: 그림 키 180px = 맵 64칸 (정문 기둥의 절반쯤)
  function sprites(l) {
    if (!spriteCache.has(l)) {
      if (window.MinimiLib && MinimiLib.isLib(l)) {
        const s = MinimiLib.sprite(MinimiLib.idOf(l));
        spriteCache.set(l, { lib: true, frames: [s.canvas], flip: s.flip, w: s.w, h: s.h, foot: s.h, u: LU * s.u });
      } else {
        const look = M.decode(l);
        const fr = [0, 1, 2, 3].map(f => M.render(look, f));
        spriteCache.set(l, { frames: fr.map(f => f.canvas), w: fr[0].w, h: fr[0].h, foot: fr[0].footY + 1, u: SU });
      }
    }
    return spriteCache.get(l);
  }
  // 꽃밭·건물 위에 서지 않도록 가장 가까운 다닐 수 있는 곳 찾기
  function nearestWalkable(x, y) {
    if (Wd.walkable(x, y)) return [x, y];
    for (let r = 6; r < 400; r += 6) {
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (Wd.walkable(nx, ny)) return [nx, ny];
      }
    }
    return [Wd.stage.x, Wd.stage.y];
  }
  // 막힌 곳을 돌아가는 길 찾기 (16칸 격자 너비우선탐색)
  const CELL = 16, GW = Math.ceil(Wd.W / CELL), GH = Math.ceil(Wd.H / CELL);
  let gridOk = null;
  function grid() {
    if (gridOk) return gridOk;
    gridOk = new Uint8Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) gridOk[gy * GW + gx] = Wd.walkable(gx * CELL + CELL / 2, gy * CELL + CELL / 2) ? 1 : 0;
    return gridOk;
  }
  function findPath(x0, y0, x1, y1) {
    if (Wd.clearLine(x0, y0, x1, y1)) return [[x1, y1]];
    const g = grid(), cell = (x, y) => Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))) + Math.max(0, Math.min(GH - 1, Math.floor(y / CELL))) * GW;
    const start = cell(x0, y0), goal = cell(x1, y1);
    const prev = new Int32Array(GW * GH).fill(-1); prev[start] = start;
    const q = [start];
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi]; if (cur === goal) break;
      const cx = cur % GW, cy = (cur / GW) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = cx + ax, ny = cy + ay; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const n = ny * GW + nx; if (prev[n] !== -1 || (!g[n] && n !== goal)) continue;
        if (ax && ay && (!g[cy * GW + nx] || !g[ny * GW + cx])) continue;   // 막힌 두 칸 사이를 대각선으로 빠져나가지 않게
        prev[n] = cur; q.push(n);
      }
    }
    if (prev[goal] === -1) return [];   // 갈 수 없는 곳이면 제자리
    const pts = [];
    for (let c = goal; c !== start; c = prev[c]) pts.push([(c % GW) * CELL + CELL / 2, ((c / GW) | 0) * CELL + CELL / 2]);
    pts.reverse(); pts[pts.length - 1] = [x1, y1];
    // 바로 보이는 점은 건너뛰어 부드럽게
    const out = []; let ax = x0, ay = y0, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !Wd.clearLine(ax, ay, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); [ax, ay] = pts[j]; i = j + 1;
    }
    return out;
  }
  let tapMark = null;
  function goTo(c, wx, wy) {
    const [x, y] = nearestWalkable(wx, wy);
    c.path = findPath(c.x, c.y, x, y);
    if (!c.path.length) { say(c, '거긴 못 가요!', 2); return; }
    [c.tx, c.ty] = c.path.shift(); c.mode = 'go'; c.bubble = null;
    tapMark = { x, y, t: now() };
  }
  const randomSpot = () => Wd.randomSpot(SCREEN);   // 큰 화면은 왼쪽 철봉 마당이 축하 목록에 가려져서 거기엔 두지 않음
  const chars = new Map();
  let myId = null, store = null, initialDone = false, pendingWelcome = false;

  function makeChar(e) {
    const [x, y] = randomSpot();
    return {
      id: e.id, n: e.n, m: e.m, l: e.l, sp: sprites(e.l), x, y, tx: x, ty: y,
      mode: 'idle', wait: rand(0, 4), wt: 0, blink: rand(1, 5), blinkOn: 0,
      bubble: null, label: null, labelPx: 0, gatherUntil: 0
    };
  }
  function pickTarget(c) {
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2), d = rand(18, 80);
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d * 0.8;
      if (Wd.walkable(x, y) && Wd.clearLine(c.x, c.y, x, y)) { c.tx = x; c.ty = y; c.mode = 'walk'; return; }
    }
    c.wait = rand(1, 3);   // 갈 곳이 마땅치 않으면 잠깐 쉬었다가 다시 고르기
  }
  function say(c, text, sec) { c.bubble = { text: String(text), until: now() + sec * 1000 }; }

  const GREET = ['환영해!', '어서 와~', '반가워!', '졸업 축하해!', '와아~', '축하축하!', '꽃길만 걷자!', '왔구나!'];
  function welcome(c, opts) {
    opts = opts || {};
    c.x = Wd.gate.x + rand(-12, 12); c.y = Wd.gate.y - 2;
    c.tx = Wd.stage.x + rand(-14, 14); c.ty = Wd.stage.y + rand(-10, 30);
    c.mode = 'arrive';
    if (opts.follow) follow = { c, until: now() + 9000 };
    if (opts.gather) {
      // 가까운 친구 14명이 둘러싸며 환영: 화단·울타리를 돌아서 걸어오고, 갈 수 없는 곳(철봉 마당)에 있는 친구는 빼기
      const others = [...chars.values()].filter(o => o !== c && o.mode !== 'held')
        .map(o => ({ o, d: (o.x - c.tx) ** 2 + (o.y - c.ty) ** 2 })).sort((a, b) => a.d - b.d).slice(0, 20);
      let k = 0;
      for (const { o } of others) {
        if (k >= 14) break;
        const a = (k / 14) * Math.PI * 2 + rand(-0.15, 0.15), r = 44 + (k % 2) * 24;
        const [gx, gy] = nearestWalkable(c.tx + Math.cos(a) * r * 1.25, c.ty + Math.sin(a) * r * 0.75);
        const path = findPath(o.x, o.y, gx, gy);
        if (!path.length) continue;
        o.path = path; [o.tx, o.ty] = o.path.shift();
        o.mode = 'gather'; o.greet = GREET[k % GREET.length]; o.gatherUntil = now() + 11000; k++;
      }
    }
  }

  /* ================= 데이터 동기화 ================= */
  function onEntries(list, ready) {
    const ids = new Set();
    for (const e of list) {
      if (!e || !e.id || !e.n || !e.l) continue;
      ids.add(e.id);
      let c = chars.get(e.id);
      if (!c) {
        c = makeChar(e); chars.set(e.id, c);
        if (e.id === myId && pendingWelcome) {
          pendingWelcome = false;
          welcome(c, { gather: true, follow: true });
          toast(`${e.n}님, 환영해요! 🎉 빈 곳을 톡 누르면 내 미니미가 걸어가요`, 5000);
        } else if (initialDone && now() < quietUntil) {
          // 잠깐 쉬었다 다시 이어 받을 때: 그사이 들어온 친구들은 조용히 자리만 잡음 (환영·알림 몰아치기 방지)
        } else if (initialDone) {
          // 큰 화면: 한꺼번에 여러 명이 와도 정신없지 않게, 둘러싸는 환영은 8초에 한 번만 (나머지는 정문에서 걸어 들어오기만)
          const calm = SCREEN && now() - lastGather < 8000;
          if (SCREEN && !calm) lastGather = now();
          welcome(c, { gather: SCREEN && !calm, follow: false });
          if (SCREEN) feedPush(e); else toast(`${e.n}님이 들어왔어요!`);
        }
      } else {
        const changed = c.l !== e.l || c.n !== e.n || c.m !== e.m;
        if (c.l !== e.l) { c.l = e.l; c.sp = sprites(e.l); burst(c.x, c.y - 20, 30); }
        if (c.n !== e.n) { c.n = e.n; c.label = null; }
        if (c.m !== e.m) { c.m = e.m; if (e.id === myId) say(c, c.m, 5); }
        if (changed && SCREEN) feedUpdate(e);
      }
    }
    for (const id of [...chars.keys()]) if (!ids.has(id)) { chars.delete(id); feedRemove(id); }
    if (ready && !initialDone && SCREEN) feedInit(list);
    if (ready) initialDone = true;
    refreshUI();
    if ($('#listSheet').classList.contains('open')) renderList();
  }

  /* ================= 큰 화면: 왼쪽 세로 '새로 온 축하' 목록 ================= */
  // 새 글은 맨 위에 한 줄씩 차례로 들어오고 잠깐만 노랗게 표시 (여러 명이 한꺼번에 와도 0.9초 간격으로 줄 서서 들어옴)
  let lastGather = 0;
  const feedQ = [];
  let feedTimer = 0;
  function feedItem(e, fresh) {
    const row = el('div', { class: 'fi' + (fresh ? ' new' : '') });
    row.dataset.id = e.id;
    const th = el('div', { class: 'fth' }); th.append(anyPreview(e.l, 0.42));
    row.append(th, el('div', { class: 'ftx' }, [el('b', { text: e.n }), el('span', { text: e.m })]));
    if (fresh) setTimeout(() => row.classList.remove('new'), 3500);
    return row;
  }
  function feedInit(list) {
    const box = $('#feedList'); if (!box) return;
    box.innerHTML = '';
    [...list].sort((p, q) => q.t - p.t).slice(0, 8).forEach(e => box.append(feedItem(e, false)));
  }
  function feedPush(e) {
    feedQ.push(e);
    if (feedTimer) return;
    const step = () => {
      const x = feedQ.shift();
      if (!x) { feedTimer = 0; return; }
      const box = $('#feedList');
      if (box) { feedRemove(x.id); box.prepend(feedItem(x, true)); while (box.children.length > 8) box.lastChild.remove(); }
      feedTimer = setTimeout(step, 900);
    };
    step();
  }
  function feedUpdate(e) {   // 고친 글은 목록 속 그 줄만 바꿔 끼움 (순서는 그대로)
    const r = document.querySelector(`#feedList .fi[data-id="${CSS.escape(e.id)}"]`);
    if (r) r.replaceWith(feedItem(e, false));
  }
  function feedRemove(id) { const r = document.querySelector(`#feedList .fi[data-id="${CSS.escape(id)}"]`); if (r) r.remove(); }

  /* ================= 효과(꽃가루) ================= */
  const parts = [];
  const notes = []; let lastNote = 0;
  const PCOL = ['#ff6b6b', '#ffd54a', '#6bb8ff', '#ff9fbe', '#8be08b', '#ffffff', '#c7a2ff'];
  function burst(x, y, n) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: rand(-40, 40), vy: rand(-70, -20), c: PCOL[i % PCOL.length], life: rand(1.2, 2.2) });
  }

  /* ================= 업데이트 ================= */
  function update(dt) {
    const t = now();
    for (const c of chars.values()) {
      c.blink -= dt;
      if (c.blink < 0) { c.blinkOn = 0.14; c.blink = rand(2.5, 6); }
      if (c.blinkOn > 0) c.blinkOn -= dt;
      if (c.mode === 'held') continue;
      if (c.mode === 'walk' || c.mode === 'gather' || c.mode === 'arrive' || c.mode === 'go') {
        const sp = c.mode === 'walk' ? 15 : c.mode === 'gather' ? 42 : c.mode === 'go' ? 60 : 56;
        const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
        if (d < 1 && (c.mode === 'go' || c.mode === 'gather') && c.path && c.path.length) { [c.tx, c.ty] = c.path.shift(); }
        else if (d < 1) {
          if (c.mode === 'go') { c.wait = 12; }
          else if (c.mode === 'arrive') { say(c, c.m, 7); burst(c.x, c.y - 30, 46); c.wait = 9; }
          else if (c.mode === 'gather') { say(c, c.greet || '환영해!', 3.8); c.wait = Math.max(1, (c.gatherUntil - t) / 1000); }
          else c.wait = rand(1.5, 6);
          c.mode = 'idle'; c.wt = 0;
        } else {
          const s = Math.min(d, sp * dt);
          c.x += dx / d * s; c.y += dy / d * s; c.wt += dt;
        }
      } else if (c.mode === 'idle') {
        c.wait -= dt;
        if (c.wait <= 0) pickTarget(c);
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += 60 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
    if (follow) {
      if (t > follow.until || !chars.has(follow.c.id)) follow = null;
      else {
        const k = Math.min(1, dt * 3);
        camX += (follow.c.x - CW / Z / 2 - camX) * k; camY += (follow.c.y - 20 - CH / Z / 2 - camY) * k; clampCam();
      }
    }
  }

  /* ================= 그리기 ================= */
  function labelFor(c, px) {
    if (c.label && c.labelPx === px && c.labelMine === (c.id === myId)) return c.label;
    const cvs = document.createElement('canvas'), g = cvs.getContext('2d');
    const mine = c.id === myId;
    g.font = `${px}px ${FONT}`;
    const tw = Math.ceil(g.measureText(c.n).width), padX = Math.round(px * 0.45), h = Math.round(px * 1.45), b = Math.max(1, Math.round(px / 11));
    const w = tw + padX * 2;
    cvs.width = w; cvs.height = h + b;
    // 이름표: 모서리를 계단처럼 깎은 작은 판 (글자에 굵은 테두리를 두르지 않아 또렷함)
    const plate = (col, y0) => { g.fillStyle = col; g.fillRect(b, y0, w - b * 2, h); g.fillRect(0, y0 + b, w, h - b * 2); };
    plate('rgba(20,14,12,.55)', b);                       // 아래로 1칸 그림자
    plate(mine ? '#ffd54a' : 'rgba(35,24,22,.82)', 0);
    g.font = `${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = mine ? '#231816' : '#ffffff'; g.fillText(c.n, w / 2, h / 2 + b * 0.5);
    c.label = cvs; c.labelPx = px; c.labelMine = mine; return cvs;
  }
  function wrap(g, text, maxW) {
    // 띄어쓰기 단위로 줄을 바꾸고(낱말 가운데서 끊지 않음), 줄 길이를 고르게 맞춤
    const greedy = mw => {
      const lines = []; let cur = '';
      for (const word of text.split(/\s+/).filter(Boolean)) {
        const t = cur ? cur + ' ' + word : word;
        if (g.measureText(t).width <= mw || !cur) {
          if (!cur && g.measureText(word).width > mw) {   // 한 낱말이 너무 길면 그때만 글자 단위로
            let part = '';
            for (const ch of Array.from(word)) { if (g.measureText(part + ch).width > mw && part) { lines.push(part); part = ch; } else part += ch; }
            cur = part;
          } else cur = t;
        } else { lines.push(cur); cur = word; }
      }
      if (cur) lines.push(cur);
      return lines;
    };
    let best = greedy(maxW);
    if (best.length > 1) {   // 같은 줄 수를 유지하는 가장 좁은 폭 → 위아래 줄 길이가 비슷해짐
      let lo = maxW * 0.45, hi = maxW;
      for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (greedy(mid).length <= best.length) hi = mid; else lo = mid; }
      best = greedy(hi);
    }
    return best.slice(0, 4);
  }
  function drawBubble(text, cx, bottom, fpx) {
    ctx.font = `${fpx}px ${FONT}`;
    const lines = wrap(ctx, text, fpx * 8.5);
    const lw = Math.max(...lines.map(l => ctx.measureText(l).width));
    const padX = Math.round(fpx * 0.75), padY = Math.round(fpx * 0.55), lh = Math.round(fpx * 1.35);
    const b = Math.max(2, Math.round(fpx * 0.17));
    const w = Math.round(lw + padX * 2), h = Math.round(lines.length * lh + padY * 2);
    let x = Math.round(clamp(cx - w / 2, 4, CW - RIGHT - w - 4)), y = Math.round(bottom - h - b * 3);
    const tailX = Math.round(clamp(cx, x + b * 4, x + w - b * 4));
    ctx.fillStyle = '#231816';
    ctx.fillRect(x + b, y, w - b * 2, h); ctx.fillRect(x, y + b, w, h - b * 2);
    ctx.fillRect(tailX - b * 2, y + h - b, b * 4, b * 2); ctx.fillRect(tailX - b, y + h + b - b, b * 2, b * 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + b * 2, y + b, w - b * 4, h - b * 2); ctx.fillRect(x + b, y + b * 2, w - b * 2, h - b * 4);
    ctx.fillRect(tailX - b, y + h - b * 2, b * 2, b * 2); ctx.fillRect(tailX - b + Math.round(b / 2), y + h - b, Math.max(1, b), b * 2);
    ctx.fillStyle = '#231816'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + padY + lh * i + lh / 2 + 1));
  }
  // 미니미 그림을 화면 크기에 맞게 한 번만 곱게 줄여 두는 보관함 (매 장면마다 151명을 다시 줄이지 않게)
  let mapCache = null;
  const scaledCache = new Map();
  function scaledSprite(src, w, h) {
    if (w < 1 || h < 1) return null;
    if (!SCREEN && performance.now() - lastZoomAt < 350) return null;   // 손가락으로 확대하는 중에는 그때그때 바로 그림
    let m = scaledCache.get(src);
    if (!m) { m = new Map(); scaledCache.set(src, m); }
    const k = w + 'x' + h;
    let cv = m.get(k);
    if (!cv) {
      if (m.size > (SCREEN ? 3 : 2)) m.clear();   // 확대 비율을 바꿔도 메모리가 쌓이지 않게
      cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, w, h); m.set(k, cv);
    }
    return cv;
  }
  function draw() {
    ctx.fillStyle = '#5fa83a'; ctx.fillRect(0, 0, CW, CH);
    const ox = Math.round(-camX * Z), oy = Math.round(-camY * Z);
    if (Wd.image.complete && Wd.image.naturalWidth) {
      const mw = Math.round(Wd.W * Z), mh = Math.round(Wd.H * Z);
      const zooming = !SCREEN && performance.now() - lastZoomAt < 350;
      if (mw * mh <= 12e6 && !(zooming && !(mapCache && mapCache.width === mw))) {   // 지도를 지금 확대 비율로 한 번만 곱게 줄여 두고, 매 장면에는 그대로 찍기 (큰 화면이 훨씬 가벼워짐)
        if (!mapCache || mapCache.width !== mw || mapCache.height !== mh || mapCache.src !== Wd.image.src) {
          mapCache = document.createElement('canvas'); mapCache.width = mw; mapCache.height = mh; mapCache.src = Wd.image.src;
          const g = mapCache.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(Wd.image, 0, 0, mw, mh);
        }
        ctx.drawImage(mapCache, ox, oy);
      } else {
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(Wd.image, ox, oy, mw, mh);
      }
    }
    ctx.imageSmoothingEnabled = false;

    // 캐릭터
    const list = [...chars.values()].sort((a, b) => a.y - b.y);
    const spriteCss = 44 * Z / dpr;
    // 도트 글꼴(Galmuri11)은 11px의 정수 배일 때 가장 또렷해서 11의 배수로만 키움
    const px11 = css => 11 * Math.max(1, Math.round(css * dpr / 11));
    const lpx = px11(SCREEN ? 22 : clamp(spriteCss * 0.23, 11, 15));
    const bpx = px11(SCREEN ? 22 : clamp(spriteCss * 0.27, 11, 17));
    const labels = [];
    const t = now();
    const bubbles = [];
    let mine = null;
    for (const c of list) {
      const sp = c.sp, u = sp.u;
      const walking = c.mode === 'walk' || c.mode === 'gather' || c.mode === 'arrive' || c.mode === 'go';
      let f = walking ? (Math.floor(c.wt * 7) % 2 ? 1 : 2) : (c.blinkOn > 0 ? 3 : 0);
      let lift = c.mode === 'held' ? 8 * SU / u : (f === 1 || f === 2) ? 1 : 0;
      let tilt = 0;
      if (sp.lib) {   // 그림 한 장짜리 미니미: 통통 튀며 좌우로 살짝 흔들며 걷기
        const ph = c.wt * 11;
        lift = c.mode === 'held' ? 18 : walking ? Math.abs(Math.sin(ph)) * 5 : 0;
        if (c.jumpAt) { const p = (t - c.jumpAt) / 520; if (p < 1) lift += Math.sin(Math.PI * p) * 26; else c.jumpAt = 0; }
        tilt = walking ? Math.sin(ph) * 0.07 : 0;
      }
      const su = u * (SCREEN ? 1.6 : 1);   // 큰 화면에서는 멀리서도 보이게 미니미를 조금 크게
      const dx = Math.round((c.x - sp.w * su / 2 - camX) * Z), dy = Math.round((c.y - (sp.foot + lift) * su - camY) * Z);
      const w = Math.round(sp.w * su * Z), h = Math.round(sp.h * su * Z);
      if (dx > CW || dy > CH + lpx * 2 || dx + w < 0 || dy + h < -bpx * 4) continue;
      const footY = Math.round((c.y - camY) * Z);
      // 발밑 그림자
      const sh = lift > 3 ? 0.7 : 1;   // 뛰어오르면 그림자가 작아짐
      ctx.fillStyle = 'rgba(28,30,24,.34)';
      ctx.beginPath(); ctx.ellipse(dx + w / 2, footY - 1, w * 0.3 * sh, Math.max(2, w * 0.085 * sh), 0, 0, Math.PI * 2); ctx.fill();
      if (sp.lib) {
        if (c.tx < c.x - 0.5 && walking) c.face = -1; else if (c.tx > c.x + 0.5 && walking) c.face = 1;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.save(); ctx.translate(dx + w / 2, dy + h); ctx.rotate(tilt);
        const srcImg = c.face === -1 ? sp.flip : sp.frames[0], pre = scaledSprite(srcImg, w, h);
        if (pre) ctx.drawImage(pre, -w / 2, -h); else ctx.drawImage(srcImg, -w / 2, -h, w, h);
        ctx.restore(); ctx.imageSmoothingEnabled = false;
      } else ctx.drawImage(sp.frames[f], dx, dy, w, h);
      labels.push([c, Math.round(dx + w / 2), footY]);   // 이름표는 모든 캐릭터를 그린 뒤에 (앞 친구에게 가려지지 않게)
      if (c.bubble) { if (t > c.bubble.until) c.bubble = null; else bubbles.push([c, dx + w / 2, dy]); }
      if (c.id === myId) mine = [dx + w / 2, dy];
    }
    // 이름표: 앞쪽(아래) 친구부터 놓고, 이미 놓인 이름표와 겹치면 생략 (말하는 친구·내 캐릭터는 항상 표시)
    labels.sort((p, q) => (q[0].id === myId) - (p[0].id === myId) || (!!q[0].bubble) - (!!p[0].bubble) || q[2] - p[2]);
    const placed = [], drawn = [];
    for (const [c, cx, fy] of labels) {
      const lb = labelFor(c, lpx), x = Math.round(cx - lb.width / 2), y = fy + Math.round(dpr * 2);
      const must = c.id === myId || c.bubble;
      if (!must && placed.some(r => x < r[2] && x + lb.width > r[0] && y < r[3] && y + lb.height > r[1])) continue;
      placed.push([x - dpr, y - dpr, x + lb.width + dpr, y + lb.height + dpr]); drawn.push([lb, x, y]);
    }
    for (let i = drawn.length - 1; i >= 0; i--) ctx.drawImage(drawn[i][0], drawn[i][1], drawn[i][2]);
    // 노래가 나오는 동안 지도 속 초록 게시판 위로 음표가 퐁퐁 (투명도 대신 색이 바뀌며 사라짐)
    if (window.Music && Music.isPlaying()) {
      if (t - lastNote > 700) { lastNote = t; notes.push({ x: rand(Wd.board.x0, Wd.board.x1), y: Wd.board.y, born: t, ch: Math.random() < .5 ? '♪' : '♫', col: (Math.random() * 3) | 0 }); }
    }
    if (notes.length) {
      const npx = px11(SCREEN ? 22 : 15);
      ctx.font = `${npx}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const COLS = [['#ffffff', '#cfd8c4'], ['#ffd54a', '#c9a23a'], ['#ff9eb8', '#c97a90']];
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i], age = (t - n.born) / 1000;
        if (age > 2.4) { notes.splice(i, 1); continue; }
        const wx = n.x + Math.round(Math.sin(age * 3 + n.x) * 4), wy = n.y - Math.floor(age * 18);
        ctx.fillStyle = COLS[n.col][age > 1.8 ? 1 : 0];
        ctx.fillText(n.ch, Math.round((wx - camX) * Z), Math.round((wy - camY) * Z));
      }
    }
    // 내 캐릭터 표시 화살표
    if (mine && !(chars.get(myId) || {}).bubble) {
      const s = Math.max(2, Math.round(Z * 0.75)), bob = Math.round(Math.sin(t / 220) * 2 * s / 2);
      const ax = Math.round(mine[0]), ay = Math.round(mine[1] - s * 6 + bob);
      ctx.fillStyle = '#231816'; for (let i = 0; i < 5; i++) ctx.fillRect(ax - (5 - i) * s, ay + i * s, (5 - i) * 2 * s, s);
      ctx.fillStyle = '#ffd54a'; for (let i = 0; i < 4; i++) ctx.fillRect(ax - (4 - i) * s + s * 0.5, ay + i * s + s * 0.3, (4 - i) * 2 * s - s, s * 0.8);
    }
    // 톡 누른 곳 표시
    if (tapMark) {
      const p = (t - tapMark.t) / 700;
      if (p > 1) tapMark = null;
      else {
        ctx.strokeStyle = `rgba(255,213,74,${1 - p})`; ctx.lineWidth = Math.max(2, 2 * dpr);
        ctx.beginPath(); ctx.ellipse((tapMark.x - camX) * Z, (tapMark.y - camY) * Z, (8 + 16 * p) * Z, (4 + 8 * p) * Z, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (const [c, x, y] of bubbles) drawBubble(c.bubble.text, x, y, bpx);
    for (const p of parts) {
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round((p.x - camX) * Z), Math.round((p.y - camY) * Z), Math.max(2, Math.round(Z * 1.5)), Math.max(2, Math.round(Z * 1.5)));
    }
  }

  let last = now();
  function loop() {
    const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    update(dt); draw();
    requestAnimationFrame(loop);
  if (params.has('debug')) window.__gb = { chars, get cam() { return { camX, camY, Z, dpr }; } };
  }
  requestAnimationFrame(loop);

  // 가끔 한마디씩
  setInterval(() => {
    if (document.hidden) return;
    const vis = [...chars.values()].filter(c => !c.bubble && c.mode !== 'held' &&
      (c.x - camX) * Z > 0 && (c.x - camX) * Z < CW && (c.y - camY) * Z > 60 * dpr && (c.y - camY) * Z < CH);
    const busy = [...chars.values()].filter(c => c.bubble).length;
    if (vis.length && busy < (SCREEN ? 4 : 2)) { const c = vis[(Math.random() * vis.length) | 0]; say(c, c.m, SCREEN ? 5.5 : 4.5); }
  }, SCREEN ? 1800 : 3200);

  /* ================= 입력(터치·드래그·확대) ================= */
  const ptrs = new Map();
  let gesture = null;
  const devPt = e => [e.clientX * dpr, e.clientY * dpr];
  function hit(px, py) {
    const wx = camX + px / Z, wy = camY + py / Z;
    const list = [...chars.values()].sort((a, b) => b.y - a.y);
    for (const c of list) {
      const sp = c.sp;
      if (wx >= c.x - sp.w * sp.u / 2 + 2 && wx <= c.x + sp.w * sp.u / 2 - 2 && wy >= c.y - sp.foot * sp.u && wy <= c.y + 2) return c;
    }
    return null;
  }
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, devPt(e));
    follow = null;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gesture = { type: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), z0: Z };
      return;
    }
    const [x, y] = devPt(e);
    const c = hit(x, y);
    if (c && c.id === myId) {
      gesture = { type: 'drag', c, sx: x, sy: y, t: now(), moved: false };
      c.mode = 'held';
    } else gesture = { type: 'pan', sx: x, sy: y, cx: camX, cy: camY, t: now(), moved: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, devPt(e));
    if (!gesture) return;
    const [x, y] = devPt(e);
    if (gesture.type === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      setZoom(gesture.z0 * d / gesture.d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    } else if (gesture.type === 'pan') {
      if (Math.hypot(x - gesture.sx, y - gesture.sy) > 8 * dpr) gesture.moved = true;
      camX = gesture.cx - (x - gesture.sx) / Z; camY = gesture.cy - (y - gesture.sy) / Z; clampCam();
    } else if (gesture.type === 'drag') {
      if (Math.hypot(x - gesture.sx, y - gesture.sy) > 6 * dpr) gesture.moved = true;
      const c = gesture.c;
      c.x = clamp(camX + x / Z, 20, Wd.W - 20); c.y = clamp(camY + y / Z + c.sp.foot * c.sp.u * 0.45, Wd.minY, Wd.H - 6);
      c.tx = c.x; c.ty = c.y;
    }
  });
  function endPtr(e) {
    ptrs.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'pinch') { if (ptrs.size === 0) gesture = null; return; }
    if (gesture.type === 'drag') {
      const c = gesture.c; c.mode = 'idle'; c.wait = 6;
      if (!Wd.walkable(c.x, c.y)) {   // 꽃밭·건물·놀이기구 위에 놓으면 가까운 길로 걸어 나옴
        [c.tx, c.ty] = nearestWalkable(c.x, c.y); c.mode = 'walk'; say(c, '앗, 여긴 못 서요!', 2.5);
      }
      if (!gesture.moved) say(c, c.m, 5);
    } else if (gesture.type === 'pan' && !gesture.moved && now() - gesture.t < 450) {
      const [x, y] = devPt(e);
      const c = hit(x, y);
      if (c) {   // 캐릭터를 누르면 폴짝 뛰며 한마디
        say(c, c.m, 5.5); c.jumpAt = now();
        if (store && store.isAdmin()) openAdminCard(c);   // 관리자: 바로 지울 수 있는 카드
        if (c.mode === 'walk') { c.mode = 'idle'; c.wait = 3; }
      } else {   // 빈 곳을 누르면 내 미니미가 그쪽으로 걸어감
        const me = myId && chars.get(myId);
        if (me && !SCREEN) goTo(me, camX + x / Z, camY + y / Z);
      }
    }
    gesture = null;
  }
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const [x, y] = devPt(e);
    setZoom(Z * (e.deltaY < 0 ? 1.15 : 0.87), x, y);
  }, { passive: false });

  /* ================= 화면 UI ================= */
  let toastTimer = 0;
  function toast(msg, ms) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms || 2800);
  }
  function refreshUI() {
    $('#count').innerHTML = '';
    $('#count').append('👥 ', Object.assign(document.createElement('b'), { textContent: String(chars.size) }), '명');
    const hasMine = myId && chars.has(myId);
    $('#bottom').style.display = (!hasMine && !SCREEN) ? 'flex' : 'none';
    $('#menuMakeLabel').textContent = hasMine ? '내 미니미 고치기' : '미니미 만들기';
    $('#menuFind').style.display = hasMine ? '' : 'none';
    $('#menuMusic').style.display = (window.Music && Music.enabled && !SCREEN) ? '' : 'none';
    const admin = store && store.isAdmin();
    $('#menuScreen').style.display = (admin || WANT_ADMIN) ? '' : 'none';
    $('#adminBadge').style.display = admin ? 'block' : 'none';
    $('#listTools').style.display = admin ? 'flex' : 'none';
    $('#menuAdmin').style.display = (store && store.mode === 'firebase' && WANT_ADMIN && !admin) ? '' : 'none';
  }
  const menu = $('#menu'), scrim = $('#scrim');
  const closeMenu = () => { menu.classList.remove('open'); scrim.classList.remove('open'); $('#fab').textContent = '☰'; document.body.classList.remove('menu-open'); };
  $('#fab').addEventListener('click', () => {
    const open = !menu.classList.contains('open');
    menu.classList.toggle('open', open); scrim.classList.toggle('open', open); $('#fab').textContent = open ? '✕' : '☰';
    document.body.classList.toggle('menu-open', open);
  });
  scrim.addEventListener('click', closeMenu);
  menu.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    closeMenu();
    const act = b.dataset.act;
    if (act === 'make') openMake();
    else if (act === 'list') openList();
    else if (act === 'music') { $('#musicSheet').classList.add('open'); Music.mount($('#sheetMusic'), { autoplay: true }); }
    else if (act === 'findme') { const c = chars.get(myId); if (c) { centerOn(c.x, c.y - 20); say(c, c.m, 5); } }
    else if (act === 'screen') { location.hash = 'screen'; location.reload(); }
    else if (act === 'admin') {
      try { const ok = await store.adminSignIn(); toast(ok ? '관리자로 로그인했어요. 캐릭터를 누르거나 목록에서 지울 수 있어요.' : '이 계정은 관리자 목록에 없어요.', 4000); }
      catch (err) { toast('로그인하지 못했어요: ' + (err && err.code || err)); }
      refreshUI();
    }
  });
  $('#makeBtn').addEventListener('click', () => openMake());
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('.sheet').classList.remove('open')));
  $('#demoBadge').addEventListener('click', () => toast('데모 모드예요. config.js에 Firebase를 넣으면 모두의 방명록이 실시간으로 모여요.', 4500));

  /* ================= 미리보기 애니메이션 ================= */
  let previews = [];
  function paint(canvas, look, scale, frame, crop) {
    const s = M.render(look, frame);
    const h = crop ? crop : s.h;
    if (canvas.width !== s.w * scale || canvas.height !== h * scale) { canvas.width = s.w * scale; canvas.height = h * scale; }
    const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(s.canvas, 0, 0, s.w, h, 0, 0, s.w * scale, h * scale);
  }
  let tick = 0;
  setInterval(() => {
    tick++;
    for (const p of previews) {
      if (!p.canvas.isConnected) continue;
      const f = p.walk ? (tick % 2 ? 1 : 2) : (tick % 14 === 0 ? 3 : 0);
      paint(p.canvas, p.look(), p.scale, f);
    }
  }, 170);
  function livePreview(scale, lookFn, walk) {
    const c = document.createElement('canvas');
    paint(c, lookFn(), scale, 0);
    previews.push({ canvas: c, look: lookFn, scale, walk });
    return c;
  }

  /* ================= 만들기 흐름 ================= */
  const mk = { step: 'start', photo: null, res: null, cands: [], sel: -1, code: null, n: '', m: '', from: 'pick' };
  const sheet = $('#makeSheet'), body = $('#mkBody'), foot = $('#mkFoot');
  function el(tag, props, kids) {
    const e = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    (kids || []).forEach(k => k && e.append(k));
    return e;
  }
  function head(title, sub) { $('#mkTitle').textContent = title; $('#mkSub').textContent = sub || ''; }

  // 레퍼런스 미니미 미리보기 (통통 튀는 애니메이션은 CSS)
  // scale: 화면 키 = 120px × scale (기기 해상도로 선명하게 그림)
  function libPreview(code, scale, hop) {
    const c = document.createElement('canvas');
    const s = MinimiLib.sprite(MinimiLib.idOf(code));
    const cssH = 120 * scale * (s.h * s.u / 180), cssW = cssH * s.w / s.h, r = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(cssW * r); c.height = Math.round(cssH * r);
    c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s.canvas, 0, 0, c.width, c.height);
    if (hop) c.className = 'hop';
    return c;
  }
  function anyPreview(code, scale) {
    return MinimiLib.isLib(code) ? libPreview(code, scale, true) : livePreview(2, () => M.decode(code), false);
  }

  function openMake() {
    const mine = myId && chars.get(myId);
    previews = [];
    if (mine) {
      mk.code = mine.l; mk.n = mine.n; mk.m = mine.m; mk.from = 'edit-existing';
      go('name');
    } else go('start');
    sheet.classList.add('open');
  }
  function go(step) {
    mk.step = step; previews = previews.filter(p => p.canvas.isConnected && false);
    body.innerHTML = ''; foot.innerHTML = ''; body.scrollTop = 0;
    if (step === 'tap') mk.revealed = false;
    ({ start: stepStart, tap: stepTap, pick: stepPick, gallery: stepGallery, name: stepName })[step]();
  }

  function stepStart() {
    head('내 미니미 만들기', '미니미를 만들고 졸업 응원 한마디를 남겨 주세요!');
    body.append(el('div', { class: 'bigchoice' }, [
      el('button', { class: 'btn', onclick: () => $('#file').click() }, [
        el('span', { class: 'ico', text: '📷' }),
        el('span', {}, [document.createTextNode('사진으로 찾기'), el('small', { text: '머리 길이·머리색·옷 색이 닮은 미니미 4명을 찾아 줘요' })])
      ]),
      el('button', { class: 'btn ghost', onclick: () => { mk.from = 'gallery'; go('gallery'); } }, [
        el('span', { class: 'ico', text: '👀' }),
        el('span', {}, [document.createTextNode('목록에서 고르기'), el('small', { text: `미니미 ${MinimiLib.META.length}명 중에서 직접 골라요` })])
      ])
    ]));
    const note = el('div', { class: 'note' });
    note.append(el('b', { text: '사진은 서버로 올라가지 않아요.' }), document.createTextNode(' 이 휴대폰 안에서 색만 읽고 바로 버려요. 방명록에는 고른 미니미 · 이름 · 한마디만 남아요.'));
    body.append(note);
  }

  $('#file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 520 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      mk.photo = c; go('tap');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('사진을 열 수 없어요. 다른 사진으로 해 볼까요?'); };
    img.src = url;
  });

  function stepTap() {
    head('얼굴을 콕!', '');
    const wrapEl = el('div', { id: 'tapWrap' });
    const view = document.createElement('canvas');
    view.id = 'tapCanvas'; view.width = mk.photo.width; view.height = mk.photo.height;
    view.getContext('2d').drawImage(mk.photo, 0, 0);
    const ring = el('div', { id: 'tapRing' });
    wrapEl.append(view, ring);
    const hint = el('div', { class: 'tapHint' });
    hint.append(el('b', { text: '내 얼굴(코 근처)' }), document.createTextNode('을 톡 눌러 주세요'));
    body.append(wrapEl, hint, el('div', { class: 'note', text: '여러 명이 함께 찍힌 사진이면 내 얼굴을 누르면 돼요. 머리와 윗옷이 함께 나온 사진일수록 잘 찾아요.' }));
    let done = false;
    view.addEventListener('pointerdown', ev => {
      if (done) return; done = true;
      const r = view.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width * view.width, y = (ev.clientY - r.top) / r.height * view.height;
      ring.style.left = (view.offsetLeft + ev.clientX - r.left) + 'px'; ring.style.top = (view.offsetTop + ev.clientY - r.top) + 'px'; ring.style.display = 'block';
      setTimeout(() => {
        try {
          mk.res = PhotoAnalyze.analyze(mk.photo, Math.round(x), Math.round(y));
          mk.cands = MinimiLib.match(mk.res.features, MATCHTEST ? 8 : 4).map(MinimiLib.code);
        } catch (err) {
          console.error(err);
          mk.cands = [0, 1, 2, 3].map(() => MinimiLib.code(MinimiLib.random()));
        }
        mk.sel = -1; mk.photo = null; // 원본 사진은 여기서 버림
        go('pick');
      }, 380);
    });
    foot.append(el('div', { class: 'row' }, [el('button', { class: 'btn ghost', text: '다른 사진', onclick: () => $('#file').click() })]));
  }

  function stepPick() {
    head('✨ 나를 닮은 미니미', '마음에 드는 미니미를 골라 주세요');
    const grid = el('div', { id: 'cands' });
    const okBtn = el('button', { class: 'btn', text: '이걸로 할래요', onclick: () => { mk.code = mk.cands[mk.sel]; mk.from = 'pick'; go('name'); } });
    okBtn.disabled = mk.sel < 0;
    mk.cands.forEach((code, i) => {
      const card = el('div', { class: 'cand' + (mk.sel === i ? ' sel' : '') });
      const load = el('div', { class: 'loading' }, [document.createTextNode('닮은 친구 찾는 중…'), el('div', { class: 'bar' }, [el('i')])]);
      card.append(load);
      grid.append(card);
      const reveal = () => {
        card.innerHTML = '';
        card.append(libPreview(code, 1.15, true));
        card.onclick = () => { mk.sel = i; grid.querySelectorAll('.cand').forEach((c, j) => c.classList.toggle('sel', j === i)); okBtn.disabled = false; };
      };
      if (mk.revealed) reveal();
      else {
        requestAnimationFrame(() => requestAnimationFrame(() => { load.querySelector('i').style.width = '100%'; }));
        setTimeout(reveal, 1100 + i * 250);
      }
    });
    mk.revealed = true;
    if (MATCHTEST && mk.res) {   // 테스트 모드: 사진에서 무엇을 읽었는지 보여 줌
      const f = mk.res.features, sw = (hex, label) => el('span', { class: 'tsw' }, [el('i', { style: 'background:' + (hex || '#0000') }), document.createTextNode(label)]);
      const LEN = { long: '긴 머리', bob: '단발', short: '짧은 머리' };
      body.append(el('div', { class: 'testbox' }, [
        el('div', { class: 'tt', text: '🔎 사진에서 읽은 것 (테스트 모드 · 사진은 이 폰 밖으로 나가지 않아요)' }),
        el('div', { class: 'trow' }, [sw(f.hair, '머리'), sw(f.top, '윗옷'), sw(f.bottom, '아래옷')]),
        el('div', { class: 'trow', text: `${LEN[f.len] || f.len}${f.unsure ? ' (확실하지 않음)' : ''} · 안경 ${f.gl ? '있음' : '없음'}` }),
        el('div', { class: 'trow', text: '위 왼쪽부터 가까운 순서예요. 몇 번째에 닮은 미니미가 있는지 봐 주세요.' })
      ]));
    }
    const more = el('div', { style: 'text-align:center;margin-top:10px' }, [el('button', {
      class: 'linkbtn', text: '👀 마음에 드는 게 없으면 전체 목록에서 고르기', onclick: () => { mk.from = 'gallery'; go('gallery'); }
    })]);
    body.append(grid, more);
    foot.append(el('div', { class: 'row' }, [
      el('button', { class: 'btn ghost', text: '다른 사진', onclick: () => { mk.revealed = false; go('start'); } }),
      MATCHTEST ? el('button', { class: 'btn', text: '다시 탭하기', onclick: () => { mk.revealed = false; go('tap'); } }) : okBtn
    ]));
  }

  let galFilter = 'all';
  function stepGallery() {
    head('👀 미니미 고르기', `${MinimiLib.META.length}명 중에서 나를 닮은 친구를 골라 주세요`);
    const FILTERS = [['all', '전체'], ['L', '긴 머리'], ['S', '짧은 머리'], ['winter', '겨울옷'], ['hat', '모자']];
    const chipsBox = el('div', { class: 'chips', style: 'margin-bottom:10px' });
    const grid = el('div', { class: 'gal' });
    const okBtn = el('button', { class: 'btn', text: '이걸로 할래요', onclick: () => { mk.from = 'gallery'; go('name'); } });
    okBtn.disabled = !(mk.code && MinimiLib.isLib(mk.code));
    const render = () => {
      grid.innerHTML = '';
      MinimiLib.META.filter(m => galFilter === 'all' || (galFilter === 'winter' ? 'cdef'.includes(m.id[0]) : galFilter === 'hat' ? m.hat : (m.len === galFilter || (galFilter === 'L' && m.len === 'M')))).forEach(m => {
        const code = MinimiLib.code(m.id);
        const b = el('button', { class: mk.code === code ? 'sel' : '' });
        b.append(libPreview(code, 1.0, false));
        b.onclick = () => { mk.code = code; grid.querySelectorAll('button').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); okBtn.disabled = false; };
        grid.append(b);
      });
    };
    FILTERS.forEach(([id, t]) => chipsBox.append(el('button', { class: galFilter === id ? 'on' : '', text: t, onclick: ev => { galFilter = id; chipsBox.querySelectorAll('button').forEach(x => x.classList.remove('on')); ev.currentTarget.classList.add('on'); render(); } })));
    render();
    body.append(chipsBox, grid);
    const editing = myId && chars.has(myId);
    foot.append(el('div', { class: 'row' }, [
      el('button', { class: 'btn ghost', text: '뒤로', onclick: () => go(editing ? 'name' : 'start') }), okBtn
    ]));
  }

  function swatches(list, cur, onPick, photoHex) {
    const box = el('div', { class: 'sw' });
    const all = photoHex && !list.includes(photoHex) ? [photoHex].concat(list) : list;
    all.forEach(hex => {
      const b = el('button', { class: (hex === cur ? 'on' : '') + (hex === photoHex ? ' photo' : ''), title: hex, onclick: () => onPick(hex) });
      b.style.background = hex;
      box.append(b);
    });
    return box;
  }
  function chips(list, cur, onPick, thumbFn) {
    const box = el('div', { class: 'chips' });
    list.forEach(([id, label]) => {
      const b = el('button', { class: String(cur) === String(id) ? 'on' : '', onclick: () => onPick(id) });
      if (thumbFn) {
        const c = document.createElement('canvas');
        paint(c, thumbFn(id), 1, 0, 36);
        b.append(c);
      }
      b.append(document.createTextNode(label));
      box.append(b);
    });
    return box;
  }
  let editTab = 'hair';
  function stepEdit() {
    head('✂️ 미니미 꾸미기', '닮은 부분을 골라 보세요');
    const pv = el('div', { id: 'preview' });
    pv.append(livePreview(2, () => mk.look, true));
    const tabs = el('div', { class: 'tabs' });
    const opts = el('div', { class: 'opt' });
    const TABS = [['hair', '머리'], ['face', '얼굴'], ['wear', '옷'], ['acc', '소품']];
    TABS.forEach(([id, t]) => tabs.append(el('button', { class: editTab === id ? 'on' : '', text: t, onclick: () => { editTab = id; tabs.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', TABS[j][0] === id)); build(); } })));
    const set = (k, v) => { mk.look = M.sanitize(Object.assign({}, mk.look, { [k]: v })); if (k === 'a') mk.age = Number(v); build(); };
    const pc = mk.photoColors || {};
    function build() {
      const L = mk.look; opts.innerHTML = '';
      const h4 = t => el('h4', { text: t });
      if (editTab === 'hair') {
        opts.append(h4('머리 모양'), chips(M.HAIR_STYLES, L.hs, v => set('hs', v), id => Object.assign({}, L, { hs: id, ht: '0' })));
        opts.append(h4('머리 색'), swatches(M.HAIR, L.hc, v => set('hc', v), pc.hc));
      } else if (editTab === 'face') {
        opts.append(h4('피부 색'), swatches(M.SKIN, L.sk, v => set('sk', v), pc.sk));
        opts.append(h4('안경'), chips(M.GLASSES, L.gl, v => set('gl', Number(v))));
        opts.append(h4('표정'), chips(M.EXPR, L.ex, v => set('ex', Number(v))));
        opts.append(h4('체형'), chips([['0', '어린이'], ['1', '어른']], L.a, v => set('a', Number(v))));
      } else if (editTab === 'wear') {
        opts.append(h4('윗옷'), chips(M.TOP_STYLES, L.ts, v => set('ts', v)));
        opts.append(h4('윗옷 색'), swatches(M.CLOTH, L.tc, v => set('tc', v), pc.tc));
        if (['jacket', 'shirt', 'coat', 'dress'].includes(L.ts)) {
          const nm = { jacket: '안에 입은 옷 색', shirt: '넥타이 색', coat: '단추·깃 색', dress: '허리띠 색' }[L.ts];
          opts.append(h4(nm), swatches(M.CLOTH, L.t2, v => set('t2', v), pc.t2));
        }
        if (L.ts !== 'dress') {
          opts.append(h4('아래옷'), chips(M.BOTTOM_STYLES, L.bs, v => set('bs', v)));
          opts.append(h4('아래옷 색'), swatches(M.CLOTH, L.bc, v => set('bc', v), pc.bc));
        }
        opts.append(h4('신발 색'), swatches(M.SHOE, L.sc, v => set('sc', v)));
      } else {
        opts.append(h4('모자 · 머리핀'), chips(M.HATS, L.ht, v => set('ht', v)));
        if (L.ht === 'cap' || L.ht === 'beanie' || L.ht === 'ribbon') opts.append(h4('색'), swatches(M.CLOTH, L.hk, v => set('hk', v)));
        opts.append(h4('손에 든 것'), chips(M.ITEMS, L.it, v => set('it', v)));
      }
    }
    build();
    body.append(pv, tabs, opts);
    foot.append(el('div', { class: 'row' }, [
      el('button', { class: 'btn ghost', text: '뒤로', onclick: () => go(mk.from === 'pick' ? 'pick' : mk.from === 'edit-existing' ? 'name' : 'start') }),
      el('button', { class: 'btn', text: '다 됐어요', onclick: () => go('name') })
    ]));
  }

  const isBad = s => window.WordFilter ? WordFilter.isBad(s) : false;

  function stepName() {
    const editing = mk.from === 'edit-existing';
    head(editing ? '내 미니미 고치기' : '📝 이름과 응원 한마디', '말풍선에 들어갈 졸업 응원 한마디를 적어 주세요');
    const pv = el('div', { id: 'preview' }); pv.append(anyPreview(mk.code, 1.1));
    const nIn = el('input', { maxlength: String(CFG.maxName * 2), placeholder: '예) 김민준', autocomplete: 'off', enterkeyhint: 'next' });
    const mIn = el('input', { maxlength: String(CFG.maxMessage * 2), placeholder: '예) 졸업 축하해! 중학교 가서도 화이팅', autocomplete: 'off', enterkeyhint: 'done' });
    nIn.value = mk.n; mIn.value = mk.m;
    const nCnt = el('span'), mCnt = el('span');
    const err = el('div', { class: 'err' });
    const upd = () => {
      mk.n = nIn.value; mk.m = mIn.value;
      nCnt.textContent = `${len(nIn.value.trim())}/${CFG.maxName}`; mCnt.textContent = `${len(mIn.value.trim())}/${CFG.maxMessage}`;
      nCnt.style.color = len(nIn.value.trim()) > CFG.maxName ? 'var(--red)' : ''; mCnt.style.color = len(mIn.value.trim()) > CFG.maxMessage ? 'var(--red)' : '';
    };
    // 적는 동안 바로 확인: 금지어가 있으면 칸이 빨개지고 고운 말 안내가 뜸 (미리 경고 문구는 두지 않음)
    const live = () => {
      const bn = isBad(nIn.value), bm = isBad(mIn.value);
      nIn.classList.toggle('bad', bn); mIn.classList.toggle('bad', bm);
      if (bn || bm) err.textContent = '고운 말로 다시 써 볼까요? 🙂';
      else if (err.textContent === '고운 말로 다시 써 볼까요? 🙂') err.textContent = '';
      submit.disabled = bn || bm;
    };
    nIn.addEventListener('input', () => { upd(); live(); }); mIn.addEventListener('input', () => { upd(); live(); }); upd();
    nIn.addEventListener('keydown', e => { if (e.key === 'Enter') mIn.focus(); });
    body.append(pv,
      el('div', { class: 'field' }, [el('label', {}, [document.createTextNode('캐릭터 이름'), nCnt]), nIn]),
      el('div', { class: 'field' }, [el('label', {}, [document.createTextNode('졸업 응원 한마디 (말풍선)'), mCnt]), mIn]),
      err,
      el('div', { style: 'text-align:center' }, [
        el('button', { class: 'linkbtn', text: '👀 다른 미니미 고르기', onclick: () => { go('gallery'); } }),
        editing ? el('button', { class: 'linkbtn', text: '📷 사진으로 다시 찾기', onclick: () => { mk.from = 'pick'; go('start'); } }) : null
      ]));
    const submit = el('button', { class: 'btn pink', text: editing ? '저장하기' : '입장하기 🎉' });
    live();
    submit.addEventListener('click', async () => {
      const n = nIn.value.trim(), m = mIn.value.trim().replace(/\s+/g, ' ');
      if (!n) { err.textContent = '이름을 적어 주세요.'; return; }
      if (len(n) > CFG.maxName) { err.textContent = `이름은 ${CFG.maxName}글자까지 쓸 수 있어요.`; return; }
      if (!m) { err.textContent = '졸업 응원 한마디를 적어 주세요.'; return; }
      if (len(m) > CFG.maxMessage) { err.textContent = `한마디는 ${CFG.maxMessage}글자까지 쓸 수 있어요.`; return; }
      if (isBad(n) || isBad(m)) { err.textContent = '고운 말로 다시 써 볼까요? 🙂'; return; }
      if (MATCHTEST) { err.textContent = '테스트 모드(?test)에서는 방명록에 저장하지 않아요.'; return; }
      err.textContent = ''; submit.disabled = true; submit.textContent = '저장 중…';
      try {
        if (!chars.has(myId)) pendingWelcome = true;
        await store.save({ n, m, l: mk.code });
        sheet.classList.remove('open');
        if (editing) { const c = chars.get(myId); if (c) { centerOn(c.x, c.y - 20); say(c, m, 5); } toast('저장했어요!'); }
      } catch (e2) {
        console.error(e2);
        pendingWelcome = false;
        submit.disabled = false; submit.textContent = editing ? '저장하기' : '입장하기 🎉';
        err.textContent = (e2 && e2.code === 'permission-denied') ? '저장이 거절됐어요. (보안 규칙을 확인해 주세요)' : '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.';
      }
    });
    foot.append(el('div', { class: 'row' }, [
      el('button', { class: 'btn ghost', text: editing ? '닫기' : '뒤로', onclick: () => editing ? sheet.classList.remove('open') : go(mk.from === 'pick' ? 'pick' : 'gallery') }),
      submit
    ]));
  }

  /* ================= 실시간 듣기 아끼기 (휴대폰) ================= */
  // 휴대폰 화면이 꺼지거나 8분 동안 안 만지면 실시간 듣기를 잠깐 멈추고, 다시 보면 바로 이어짐 (큰 화면은 항상 켜 둠)
  const IDLE_MS = 8 * 60 * 1000;
  let lastAct = Date.now(), restPaused = false, quietUntil = 0;
  const pausedChip = el('div', { id: 'pausedChip', text: '⏸ 잠깐 쉬는 중 · 화면을 누르면 다시 이어져요' });
  document.body.append(pausedChip);
  function rest(show) {
    if (!store || SCREEN || restPaused) return;
    store.pause(); restPaused = true; pausedChip.classList.toggle('on', !!show);
  }
  function wake() {
    lastAct = Date.now();
    if (!restPaused || !store) return;
    quietUntil = now() + 4000; store.resume(); restPaused = false; pausedChip.classList.remove('on');
  }
  ['pointerdown', 'keydown', 'wheel'].forEach(ev => addEventListener(ev, wake, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) rest(false); else wake(); });
  setInterval(() => { if (!document.hidden && Date.now() - lastAct > IDLE_MS) rest(true); }, 30000);

  /* ================= 관리자: 캐릭터를 눌러 바로 지우기 ================= */
  const aCard = $('#adminCard'), aKill = aCard.querySelector('.kill');
  let aTarget = null, aTimer = 0;
  function openAdminCard(c) {
    aTarget = c.id; aKill.classList.remove('armed'); aKill.textContent = '🗑 이 글 지우기';
    const who = aCard.querySelector('.who'); who.textContent = c.n;
    if (isBad(c.n) || isBad(c.m)) who.append(el('span', { class: 'warn', text: '⚠ 금지어' }));
    aCard.querySelector('.msg').textContent = '“' + c.m + '”';
    aCard.classList.add('on');
  }
  const closeAdminCard = () => { aCard.classList.remove('on'); aTarget = null; };
  aCard.querySelector('.close').addEventListener('click', closeAdminCard);
  aKill.addEventListener('click', async () => {
    if (!aTarget) return;
    if (!aKill.classList.contains('armed')) {   // 두 번 눌러야 지워짐 (실수 방지)
      aKill.classList.add('armed'); aKill.textContent = '정말 지울까요? 한 번 더!';
      clearTimeout(aTimer); aTimer = setTimeout(() => { aKill.classList.remove('armed'); aKill.textContent = '🗑 이 글 지우기'; }, 3500);
      return;
    }
    const c = chars.get(aTarget), name = c ? c.n : '';
    try { await store.remove(aTarget); toast(`'${name}' 님의 방명록을 지웠어요.`); closeAdminCard(); }
    catch (e) { toast('지우지 못했어요: ' + (e && e.code || e)); }
  });

  /* ================= 방명록 목록 ================= */
  let onlySus = false;
  $('#onlySus').addEventListener('click', ev => { onlySus = !onlySus; ev.currentTarget.classList.toggle('on', onlySus); renderList(); });
  function openList() { $('#search').value = ''; renderList(); $('#listSheet').classList.add('open'); }
  $('#search').addEventListener('input', renderList);
  function renderList() {
    const q = $('#search').value.trim();
    const box = $('#listItems'); box.innerHTML = '';
    const admin = store && store.isAdmin();
    const sus = c => isBad(c.n) || isBad(c.m);
    const list = [...chars.values()].filter(c => (!q || c.n.includes(q)) && (!(admin && onlySus) || sus(c))).reverse();
    $('#listSub').textContent = `지금까지 ${chars.size}명이 남겼어요`;
    if (!list.length) box.append(el('div', { class: 'note', text: q ? '찾는 이름이 없어요.' : '아직 아무도 없어요. 첫 번째 주인공이 되어 주세요!' }));
    for (const c of list.slice(0, 500)) {
      const cnv = document.createElement('canvas');
      const sp = c.sp, r = Math.min(3, window.devicePixelRatio || 1);
      let H2 = sp.lib ? 66 * (sp.h * sp.u) / 64 : 66, W2 = H2 * sp.w / sp.h;
      const fit = Math.min(1, 58 / W2, 68 / H2); H2 *= fit; W2 *= fit;   // 칸 크기를 똑같이 맞춰 글자 줄이 가지런하게
      cnv.width = Math.round(W2 * r); cnv.height = Math.round(H2 * r); cnv.style.width = W2 + 'px'; cnv.style.height = H2 + 'px';
      const g2 = cnv.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(sp.frames[0], 0, 0, cnv.width, cnv.height);
      const nameRow = el('div', { class: 'n', text: c.n + (c.id === myId ? ' (나)' : '') });
      if (admin && sus(c)) nameRow.append(el('span', { class: 'warn', text: '⚠ 금지어' }));
      const item = el('div', { class: 'item' }, [el('div', { class: 'thumb' }, [cnv]), el('div', { class: 't' }, [nameRow, el('div', { class: 'm', text: '“' + c.m + '”' })])]);
      item.addEventListener('click', () => { $('#listSheet').classList.remove('open'); centerOn(c.x, c.y - 20); say(c, c.m, 6); });
      if (admin) {
        item.append(el('button', {
          class: 'del', text: '지우기', onclick: async ev => {
            ev.stopPropagation();
            const btn = ev.currentTarget;
            if (btn.dataset.armed !== '1') {   // 두 번 눌러야 지워짐 (실수 방지)
              btn.dataset.armed = '1'; btn.textContent = '한 번 더!';
              setTimeout(() => { if (btn.isConnected) { btn.dataset.armed = ''; btn.textContent = '지우기'; } }, 3000);
              return;
            }
            try { await store.remove(c.id); toast(`'${c.n}' 님의 방명록을 지웠어요.`); } catch (e) { toast('지우지 못했어요: ' + (e && e.code || e)); }
          }
        }));
      }
      box.append(item);
    }
  }

  /* ================= QR (큰 화면 모드) ================= */
  function drawQR() {
    if (!SCREEN || typeof qrcode === 'undefined') return;
    const url = location.origin + location.pathname;
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    // QR은 왼쪽 위 칸 폭에 꽉 차게 (노래 게시판과 비슷한 크기)
    const p = $('#qrPanel'), cap = p.querySelector('div');
    const c = $('#qr'); c.width = c.height = 1;
    const availW = p.clientWidth - 24, availH = innerHeight * 0.42;
    const n = q.getModuleCount(), cell = Math.max(3, Math.floor(Math.min(availW, availH) / (n + 4)));
    c.width = c.height = (n + 4) * cell;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#231816';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 2) * cell, (y + 2) * cell, cell, cell);
    if (SCREEN) { const r = $('#qrPanel').getBoundingClientRect(); document.body.style.setProperty('--feedTop', Math.round(r.bottom + 12) + 'px'); }
  }

  /* ================= 시작 ================= */
  async function start() {
    await Promise.race([MinimiLib.ready, new Promise(r => setTimeout(r, 8000))]);
    const fontReady = (document.fonts ? Promise.race([document.fonts.load(`12px Galmuri11`), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => { });
    try {
      store = await GuestStore.create(CFG, onEntries, err => { console.error(err); toast('방명록을 불러오지 못했어요. Firebase 설정·보안 규칙을 확인해 주세요.', 5000); });
    } catch (e) {
      console.error(e);
      toast('서버에 연결하지 못해 데모 모드로 열었어요.', 4500);
      store = await GuestStore.create({}, onEntries);
    }
    myId = store.myId();
    if (store.mode === 'demo') $('#demoBadge').style.display = 'block';
    await fontReady;
    for (const c of chars.values()) c.label = null;
    refreshUI();
    if (SCREEN) window.addEventListener('resize', () => setTimeout(drawQR, 50));
    if (window.Music) {
      Music.init();
      const closeMusic = () => { Music.pause(); $('#musicSheet').classList.remove('open'); };
      $('#musicClose').addEventListener('click', closeMusic);
      $('#musicSheet').addEventListener('click', e => { if (e.target.id === 'musicSheet') closeMusic(); });
      if (SCREEN && Music.enabled) Music.mount($('#sideMusic'), { autoplay: true });
    }
    drawQR(); setTimeout(drawQR, 600);   // 게시판이 자리 잡은 뒤 남은 공간에 맞춰 다시 그림
    const ld = $('#loading'); ld.style.opacity = '0'; setTimeout(() => ld.remove(), 450);
    if (SCREEN && store.mode === 'demo') setInterval(() => store.simulateArrival(), params.has('burst') ? 700 : 14000);   // ?burst : 한꺼번에 몰려오는 상황 시험
    if (WANT_ADMIN && store.mode === 'firebase' && !store.isAdmin()) toast('관리자는 ☰ 메뉴 → 관리자 로그인', 4000);
  }
  start();
})();
