/* =========================================================
   world.js — 넓힌 학교 맵 (assets/school_map_wide.jpg, 16:9)
   좌표는 그림 1344×756 기준으로 적고, K배 해서 세계 좌표로 씀
   (K: 미니미와 정문·건물의 크기 비율을 예전 맵과 같게 맞춘 값)
   같은 구도의 더 큰 그림으로 바꿔도 IMG_W 만 고치면 그대로 맞음
   ========================================================= */
(function (global) {
  'use strict';
  const IMG_W = 1344, IMG_H = 756;           // 아래 좌표를 적은 그림 크기
  const K = 2200 / IMG_W;                     // 세계 가로 2200 = 예전 맵과 같은 캐릭터 비율
  const WW = Math.round(IMG_W * K), WH = Math.round(IMG_H * K);
  const S = a => a.map(v => v * K);

  // 다닐 수 있는 곳 (그림 좌표)
  const WALK = [
    [478, 345, 650, 398],    // 현관 앞 광장
    [512, 395, 606, 702],    // 꽃길 (정문까지)
    [470, 696, 1180, 714],   // 학교 앞 보도 (정문 ↔ 운동장 쪽문)
    [268, 360, 449, 612],    // 놀이터 모래밭
    [444, 356, 482, 392],    // 놀이터 ↔ 광장 (위쪽 모서리)
    [645, 350, 849, 612],    // 벚꽃 정원
    [845, 378, 908, 416],    // 정원 ↔ 운동장
    [905, 410, 1226, 575],   // 운동장 트랙
    [1058, 570, 1145, 648],  // 운동장 아래쪽
    [1070, 640, 1140, 700],  // 운동장 쪽문
    [62, 340, 150, 545]      // 왼쪽 철봉 마당 (울타리로 막혀 있어 따로 떨어진 곳: 처음 놓인 친구만 그 안에서 놀아요)
  ].map(S);
  // 피해 가는 곳
  const BLOCK = [
    [272, 362, 350, 438], [355, 368, 442, 435], [265, 448, 366, 522], [370, 470, 436, 552],  // 미끄럼틀·그네·구름사다리·정글짐
    [505, 505, 524, 560], [589, 505, 608, 560],          // 꽃 아치 기둥
    [482, 612, 507, 696], [600, 612, 625, 696],          // 정문 기둥
    [674, 430, 721, 468], [798, 493, 843, 532], [669, 525, 755, 612], [773, 580, 848, 612],  // 벤치·게시판·자전거 거치대
    [937, 452, 966, 515], [1178, 452, 1213, 515], [1012, 335, 1100, 420], [1040, 583, 1058, 622],  // 골대·스탠드·안내판
    [110, 335, 185, 383], [155, 383, 180, 428], [55, 418, 83, 463], [36, 440, 60, 522]          // 철봉·벤치
  ].map(S);
  const ROUND = [[703, 420, 14], [809, 420, 14], [775, 500, 14], [871, 703, 12]].map(S);   // 나무 기둥

  const img = new Image();
  img.decoding = 'async';
  img.src = 'assets/school_map_wide.jpg?v=2';   // 1920×1080 판 (구도는 1344판과 같아서 아래 좌표 그대로)

  const inR = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
  function walkable(x, y) {
    if (!WALK.some(r => inR(x, y, r))) return false;
    if (BLOCK.some(r => inR(x, y, r))) return false;
    for (const [cx, cy, rr] of ROUND) if ((x - cx) ** 2 + (y - cy) ** 2 < rr * rr) return false;
    return true;
  }
  function clearLine(x0, y0, x1, y1) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8));
    for (let i = 1; i <= n; i++) if (!walkable(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    return true;
  }
  const areas = WALK.map(r => (r[2] - r[0]) * (r[3] - r[1]));
  const total = areas.reduce((a, b) => a + b, 0);
  const STAGE = S([558, 470]);
  const YARD = WALK.length - 1;   // 마지막 칸 = 왼쪽 철봉 마당
  function randomSpot(skipYard) {
    for (let t = 0; t < 300; t++) {
      let p = Math.random() * total, i = 0;
      while (p > areas[i]) { p -= areas[i]; i++; }
      if (skipYard && i === YARD) continue;
      const r = WALK[i];
      const x = r[0] + Math.random() * (r[2] - r[0]), y = r[1] + 14 + Math.random() * Math.max(1, r[3] - r[1] - 14);
      if (walkable(x, y)) return [x, y];
    }
    return STAGE;
  }

  const G = S([557, 698]), B = S([672, 752, 522]);
  global.World = {
    W: WW, H: WH, image: img, walkable, clearLine, randomSpot,
    gate: { x: G[0], y: G[1] },
    stage: { x: STAGE[0], y: STAGE[1] },
    board: { x0: B[0], x1: B[1], y: B[2] },     // 지도 속 초록 게시판 (노래 음표가 올라가는 곳)
    minY: 335 * K
  };
})(window);
