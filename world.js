/* =========================================================
   world.js — 꽃길 학교 맵 (도트 그림, 1배율로 한 번만 그림)
   ========================================================= */
(function (global) {
  'use strict';
  const WW = 768, WH = 640, OX = 128;          // 가운데 512px 구역에 학교·꽃길, 양옆은 마당
  const PATH_L = 226, PATH_R = 286;           // 가운데 꽃길(흙길) — 아래 좌표는 모두 OX 기준
  const PLAZA = { x0: 104, y0: 112, x1: 408, y1: 166 };
  const SCHOOL = { x0: 104, y0: 14, x1: 408, y1: 112 };

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const trees = [];   // {x,y,r} 막힌 곳
  const blocks = [];  // 사각형 막힌 곳

  function build() {
    const c = document.createElement('canvas'); c.width = WW; c.height = WH;
    const g = c.getContext('2d');
    const R = rng(20270101);
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); };
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
    const disc = (cx, cy, r, col) => {
      g.fillStyle = col;
      for (let y = -r; y <= r; y++) {
        const w = Math.floor(Math.sqrt(r * r - y * y) + 0.35);
        g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
      }
    };

    /* --- 잔디 --- */
    rect(0, 0, WW, WH, '#8ccc58');
    for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
      const r = R();
      if (r < 0.05) px(x, y, '#7fc04d'); else if (r < 0.085) px(x, y, '#99d867');
    }
    for (let i = 0; i < 520; i++) {
      const x = (R() * WW) | 0, y = (R() * WH) | 0;
      px(x, y, '#6aa83e'); px(x + 2, y, '#6aa83e'); px(x + 1, y - 1, '#6aa83e'); px(x + 1, y, '#78b84a');
    }
    // 잔디 위 작은 꽃
    const tiny = ['#ffffff', '#ffe36b', '#ffb3c9'];
    for (let i = 0; i < 260; i++) {
      const x = (R() * WW) | 0, y = 120 + (R() * (WH - 120)) | 0;
      const col = tiny[(R() * tiny.length) | 0];
      px(x, y, col); px(x - 1, y, col); px(x + 1, y, col); px(x, y - 1, col); px(x, y + 1, col); px(x, y, '#f2b134');
    }

    g.save(); g.translate(OX, 0);
    /* --- 광장(돌바닥) --- */
    rect(PLAZA.x0, PLAZA.y0, PLAZA.x1 - PLAZA.x0, PLAZA.y1 - PLAZA.y0, '#e5d6ae');
    for (let y = PLAZA.y0; y < PLAZA.y1; y += 9) for (let x = PLAZA.x0 + ((y / 9) % 2 ? 0 : 6); x < PLAZA.x1; x += 12) {
      const t = R();
      rect(x + 1, y + 1, 10, 7, t < 0.3 ? '#eadcb8' : t < 0.55 ? '#dfcea4' : '#e5d6ae');
    }
    for (let y = PLAZA.y0; y < PLAZA.y1; y += 9) rect(PLAZA.x0, y, PLAZA.x1 - PLAZA.x0, 1, '#d3c196');
    rect(PLAZA.x0, PLAZA.y1, PLAZA.x1 - PLAZA.x0, 1, '#cbb68a');

    /* --- 가운데 길 --- */
    rect(PATH_L, PLAZA.y1, PATH_R - PATH_L, WH - PLAZA.y1, '#ecdcb4');
    for (let y = PLAZA.y1; y < WH; y++) for (let x = PATH_L; x < PATH_R; x++) {
      const r = R();
      if (r < 0.06) px(x, y, '#e1cda0'); else if (r < 0.08) px(x, y, '#f4e8c8');
    }
    for (let i = 0; i < 70; i++) {
      const x = PATH_L + 3 + (R() * (PATH_R - PATH_L - 6)) | 0, y = PLAZA.y1 + (R() * (WH - PLAZA.y1)) | 0;
      px(x, y, '#cdb684'); px(x + 1, y, '#d8c597');
    }
    rect(PATH_L - 1, PLAZA.y1, 1, WH - PLAZA.y1, '#d2bb88'); rect(PATH_R, PLAZA.y1, 1, WH - PLAZA.y1, '#d2bb88');

    /* --- 꽃길 화단 (길 양옆) --- */
    const flowerCols = ['#ffffff', '#ffd54a', '#ff9fbe', '#ff6b6b', '#ffffff', '#c7a2ff', '#ffffff'];
    const flower = (x, y, col) => {
      px(x, y - 1, col); px(x - 1, y, col); px(x + 1, y, col); px(x, y + 1, col);
      px(x, y, col === '#ffd54a' ? '#e8902a' : '#f2c23a');
      px(x + 1, y + 1, shadeOf(col));
    };
    function shadeOf(col) { return { '#ffffff': '#d9dde8', '#ffd54a': '#d9a52e', '#ff9fbe': '#d97498', '#ff6b6b': '#c94848', '#c7a2ff': '#9a76d6' }[col] || '#ccc'; }
    const bed = (x0, x1, y0, y1) => {
      for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) {
        disc(x + ((R() * 3) | 0), y + ((R() * 3) | 0), 2, R() < 0.5 ? '#5aa040' : '#4d9236');
      }
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) if (R() < 0.12) px(x, y, '#3f7d2c');
      for (let i = 0; i < (x1 - x0) * (y1 - y0) / 16; i++) {
        flower(x0 + 1 + (R() * (x1 - x0 - 2)) | 0, y0 + 1 + (R() * (y1 - y0 - 2)) | 0, flowerCols[(R() * flowerCols.length) | 0]);
      }
    };
    bed(PATH_L - 16, PATH_L - 1, 206, WH - 34);
    bed(PATH_R + 1, PATH_R + 16, 206, WH - 34);
    // 학교 앞 화단
    bed(SCHOOL.x0 + 4, 220, SCHOOL.y1 - 2, SCHOOL.y1 + 8);
    bed(292, SCHOOL.x1 - 4, SCHOOL.y1 - 2, SCHOOL.y1 + 8);

    /* --- 학교 건물 --- */
    const S = SCHOOL;
    rect(S.x0 - 2, S.y1 - 2, S.x1 - S.x0 + 4, 4, 'rgba(40,60,30,.25)');
    rect(S.x0, S.y0, S.x1 - S.x0, S.y1 - S.y0, '#f3e8cf');
    rect(S.x1 - 4, S.y0, 4, S.y1 - S.y0, '#e2d4b4');
    rect(S.x0, S.y0, S.x1 - S.x0, 7, '#b9a98e'); rect(S.x0, S.y0, S.x1 - S.x0, 1, '#d6c8ad'); rect(S.x0, S.y0 + 7, S.x1 - S.x0, 1, '#9e8f76');
    for (const fy of [42, 72]) { rect(S.x0, fy, S.x1 - S.x0, 3, '#e0d0ac'); rect(S.x0, fy + 3, S.x1 - S.x0, 1, '#cdbb94'); }
    const win = (x, y) => {
      rect(x, y, 16, 14, '#8b7a66');
      rect(x + 1, y + 1, 14, 12, '#a8d9f3');
      rect(x + 1, y + 1, 6, 1, '#e6f6ff'); rect(x + 1, y + 1, 1, 5, '#e6f6ff');
      rect(x + 8, y + 1, 1, 12, '#8b7a66'); rect(x + 1, y + 7, 14, 1, '#8b7a66');
      rect(x + 10, y + 9, 4, 3, '#93c6e3');
      rect(x - 1, y + 14, 18, 2, '#d8cbb0');
    };
    for (let f = 0; f < 3; f++) for (let x = S.x0 + 10; x < S.x1 - 16; x += 24) {
      if (x + 16 > 222 && x < 290) continue;
      win(x, S.y0 + 14 + f * 30);
    }
    // 가운데 탑
    rect(222, 2, 68, S.y1 - 2, '#eee0c0'); rect(286, 2, 4, S.y1 - 2, '#dccca9');
    rect(222, 2, 68, 6, '#b9a98e'); rect(222, 2, 68, 1, '#d6c8ad');
    rect(234, 0, 44, 3, '#a89a80');
    disc(256, 22, 10, '#5b4d3c'); disc(256, 22, 9, '#fbfaf2');
    for (let a = 0; a < 12; a++) px(256 + Math.round(Math.cos(a * Math.PI / 6) * 7), 22 + Math.round(Math.sin(a * Math.PI / 6) * 7), '#7a6a55');
    rect(256, 15, 1, 8, '#2c2622'); rect(256, 22, 5, 1, '#2c2622'); px(256, 22, '#d6392f');
    // 현수막
    rect(146, 50, 220, 16, '#b63229'); rect(147, 51, 218, 14, '#d9473d'); rect(147, 51, 218, 2, '#e8665c');
    for (const x of [146, 365]) { rect(x, 48, 1, 3, '#7a6a55'); }
    // 학교 이름판 + 현관
    rect(230, 76, 52, 10, '#334f78'); rect(231, 77, 50, 8, '#3d5d8c');
    rect(236, 88, 40, 24, '#6b5d4c'); rect(238, 90, 36, 22, '#7cc2e6');
    rect(255, 90, 2, 22, '#6b5d4c'); rect(238, 90, 8, 2, '#c4e8f8'); rect(258, 90, 8, 2, '#c4e8f8');
    rect(230, 112, 52, 3, '#d8cdb8'); rect(226, 115, 60, 3, '#cfc3ab');
    // 깃대
    rect(118, 0, 1, 40, '#8d8d8d'); rect(119, 1, 10, 7, '#f4f4f4'); disc(123, 4, 2, '#d6392f'); rect(122, 5, 3, 1, '#2d4f9a'); rect(122, 6, 3, 1, '#2d4f9a');

    /* --- 꽃 아치 --- */
    const archY = 196;
    for (const x of [PATH_L - 6, PATH_R + 1]) {
      rect(x, archY - 26, 5, 30, '#4f8f38');
      for (let y = archY - 26; y < archY + 4; y += 3) flower(x + 2, y + 1, flowerCols[(R() * flowerCols.length) | 0]);
    }
    for (let t = 0; t <= 60; t++) {
      const a = Math.PI * t / 60;
      const x = Math.round(256 - Math.cos(a) * 32), y = Math.round(archY - 26 - Math.sin(a) * 18);
      disc(x, y, 3, t % 2 ? '#4f8f38' : '#5aa040');
    }
    for (let t = 0; t <= 60; t += 3) {
      const a = Math.PI * t / 60;
      flower(Math.round(256 - Math.cos(a) * 32), Math.round(archY - 26 - Math.sin(a) * 18), flowerCols[(R() * flowerCols.length) | 0]);
    }

    /* --- 풍선 --- */
    const balloons = (bx, by) => {
      const cols = ['#ff6b6b', '#ffd54a', '#6bb8ff', '#ff9fbe', '#8be08b'];
      for (let i = 0; i < 5; i++) {
        const x = bx + (i - 2) * 5 + ((i % 2) ? 1 : 0), y = by - 22 - (i % 2) * 5;
        g.strokeStyle = '#ffffff'; rect(bx, y + 4, 1, by - y - 4, 'rgba(255,255,255,.8)');
        disc(x, y, 3, cols[i]); px(x - 1, y - 1, '#ffffff');
      }
      rect(bx - 2, by, 5, 3, '#8b6a4a');
    };
    balloons(PLAZA.x0 + 10, PLAZA.y1 - 4); balloons(PLAZA.x1 - 10, PLAZA.y1 - 4);
    blocks.push({ x0: OX + PLAZA.x0 + 6, y0: PLAZA.y1 - 6, x1: OX + PLAZA.x0 + 15, y1: PLAZA.y1 + 2 });
    blocks.push({ x0: OX + PLAZA.x1 - 15, y0: PLAZA.y1 - 6, x1: OX + PLAZA.x1 - 6, y1: PLAZA.y1 + 2 });

    g.restore();

    /* --- 벤치 --- */
    const bench = (x, y) => {
      rect(x, y, 26, 4, '#9c6b3f'); rect(x, y, 26, 1, '#c28b56'); rect(x, y + 4, 26, 1, '#6b4229');
      rect(x + 2, y + 5, 2, 4, '#5b3a26'); rect(x + 22, y + 5, 2, 4, '#5b3a26');
      rect(x, y - 6, 26, 3, '#a8764a'); rect(x, y - 6, 26, 1, '#c99a66');
      blocks.push({ x0: x - 2, y0: y - 4, x1: x + 28, y1: y + 9 });
    };
    bench(OX + 140, 330); bench(OX + 346, 420); bench(OX + 150, 520); bench(40, 250); bench(WW - 70, 520);

    /* --- 놀이터 (왼쪽) : 모래밭 + 미끄럼틀 + 철봉 --- */
    rect(18, 380, 96, 70, '#e9d29a'); rect(18, 380, 96, 1, '#d4b97a'); rect(18, 449, 96, 1, '#d4b97a');
    for (let i = 0; i < 160; i++) px(20 + R() * 92, 382 + R() * 66, R() < 0.5 ? '#dcc283' : '#f3e1ae');
    rect(34, 392, 18, 4, '#d6392f'); rect(34, 396, 4, 18, '#9c6b3f'); rect(48, 396, 4, 18, '#9c6b3f');
    for (let i = 0; i < 16; i++) rect(52 + i, 394 + i, 6, 3, i % 2 ? '#ffd54a' : '#f2c43c');
    rect(84, 396, 2, 22, '#7f838b'); rect(104, 396, 2, 22, '#7f838b'); rect(84, 396, 22, 2, '#b9bcc2');
    blocks.push({ x0: 30, y0: 388, x1: 76, y1: 418 }, { x0: 82, y0: 392, x1: 108, y1: 420 });

    /* --- 오른쪽 하트 화단 --- */
    const heart = (cx, cy) => {
      for (let y = -10; y <= 10; y++) for (let x = -12; x <= 12; x++) {
        const X = x / 11, Y = -y / 10 + 0.15;
        if ((X * X + Y * Y - 1) ** 3 - X * X * Y * Y * Y <= 0) px(cx + x, cy + y, R() < 0.25 ? '#ffd54a' : (R() < 0.5 ? '#ff6b8f' : '#ff9fbe'));
      }
    };
    heart(WW - 66, 300); heart(66, 560);
    blocks.push({ x0: WW - 80, y0: 288, x1: WW - 52, y1: 312 }, { x0: 52, y0: 548, x1: 80, y1: 572 });

    /* --- 나무 --- */
    const tree = (x, y, r, blossom) => {
      rect(x - 2, y + r - 6, 5, 10, '#7a4f2e'); rect(x + 1, y + r - 6, 2, 10, '#5e3b22');
      disc(x + 2, y + r + 3, r - 3, 'rgba(40,70,30,.22)');
      const c1 = blossom ? '#f6a9c4' : '#4f9a3c', c2 = blossom ? '#fbc9db' : '#67b14b', c3 = blossom ? '#e486a8' : '#3c7f2d';
      disc(x, y, r, c3); disc(x - 1, y - 1, r - 1, c1); disc(x - 3, y - 4, Math.max(2, r - 6), c2);
      for (let i = 0; i < r * 2; i++) {
        const a = R() * Math.PI * 2, d = R() * (r - 2);
        px(x + Math.cos(a) * d, y + Math.sin(a) * d, R() < 0.5 ? c2 : c3);
      }
      if (blossom) for (let i = 0; i < r; i++) { const a = R() * 6.28, d = R() * (r - 2); px(x + Math.cos(a) * d, y + Math.sin(a) * d, '#ffffff'); }
      trees.push({ x, y: y + r - 2, r: r * 0.85 });
    };
    const treeSpots = [];
    for (let y = 40; y < WH - 20; y += 46) {
      treeSpots.push([16 + (R() * 12) | 0, y + (R() * 10) | 0]);
      treeSpots.push([WW - 18 - (R() * 12) | 0, y + 18 + (R() * 10) | 0]);
    }
    for (const [x, y] of [[70, 40], [110, 80], [WW - 72, 44], [WW - 110, 86], [70, 170], [WW - 74, 190], [92, 300], [WW - 100, 400], [60, 480], [WW - 64, 600], [110, 620], [OX + 60, 60], [OX + 452, 62]]) treeSpots.push([x, y]);
    treeSpots.sort((a, b) => a[1] - b[1]);
    treeSpots.forEach(([x, y], i) => tree(x, y, 12 + ((R() * 5) | 0), i % 3 === 1));

    /* --- 교문 --- */
    for (const x of [OX + PATH_L - 18, OX + PATH_R + 8]) {
      rect(x, WH - 30, 10, 30, '#b8b2a8'); rect(x, WH - 30, 10, 2, '#d6d1c8'); rect(x + 8, WH - 30, 2, 30, '#9b958b');
      rect(x - 1, WH - 33, 12, 4, '#8f897f');
      blocks.push({ x0: x - 2, y0: WH - 34, x1: x + 12, y1: WH });
    }
    return c;
  }

  function walkable(x, y) {
    if (x < 10 || x > WW - 10 || y < 30 || y > WH - 6) return false;
    if (y < 124 && x > OX + 92 && x < OX + 420) return false;   // 학교 건물
    for (const t of trees) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r * t.r) return false; }
    for (const b of blocks) if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return false;
    return true;
  }

  global.World = {
    W: WW, H: WH, build, walkable,
    gate: { x: OX + 256, y: WH - 12 },
    stage: { x: OX + 256, y: 250 },
    banner: { x: OX + 256, y: 58, w: 218, h: 14 },
    plaque: { x: OX + 256, y: 81, w: 50, h: 8 }
  };
})(window);
