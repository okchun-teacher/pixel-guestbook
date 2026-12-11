/* =========================================================
   world.js — Canva로 만든 학교 맵 (assets/school_map.jpg)
   좌표 단위: 맵 그림 1600×1284 기준
   ========================================================= */
(function (global) {
  'use strict';
  const WW = 1600, WH = 1284;
  // 다닐 수 있는 곳: 광장, 꽃길, 놀이터 모래밭, 벚꽃 정원
  const WALK = [[584.5, 450.7, 1014.1, 578.9], [690.1, 570.4, 895.8, 1284.5], [98.6, 501.4, 524.6, 1050.7], [521.1, 457.7, 591.5, 507.0], [985.9, 457.7, 1533.8, 1063.4]];
  // 피해 가는 곳: 미끄럼틀·그네·철봉·정글짐·벤치·게시판·자전거 거치대·꽃 아치 기둥
  const BLOCK = [[598.6,556.3,691.5,1035.2],[895.8,556.3,1000.0,1035.2],[88.0, 501.4, 285.2, 665.5], [299.3, 524.6, 510.6, 658.5], [81.0, 693.7, 327.5, 855.6], [334.5, 707.7, 489.4, 926.1], [1088.0, 658.5, 1200.7, 725.4], [1397.9, 792.3, 1517.6, 876.8], [1081.0, 869.7, 1285.2, 1063.4], [1341.5, 996.5, 1524.6, 1063.4], [672.5, 781.7, 707.7, 933.1], [876.8, 781.7, 912.0, 933.1]];
  const ROUND = [[1147.9, 618.3, 35.2], [1422.5, 607.0, 35.2], [1345.1, 831.0, 35.2]];   // 벚나무 기둥

  const img = new Image();
  img.decoding = 'async';
  img.src = 'assets/school_map.jpg?v=4';

  const inR = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
  function walkable(x, y) {
    if (!WALK.some(r => inR(x, y, r))) return false;
    if (BLOCK.some(r => inR(x, y, r))) return false;
    for (const [cx, cy, rr] of ROUND) if ((x - cx) ** 2 + (y - cy) ** 2 < rr * rr) return false;
    return true;
  }
  // 직선으로 걸어가도 막힌 곳을 지나지 않는지
  function clearLine(x0, y0, x1, y1) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8));
    for (let i = 1; i <= n; i++) if (!walkable(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    return true;
  }
  const areas = WALK.map(r => (r[2] - r[0]) * (r[3] - r[1]));
  const total = areas.reduce((a, b) => a + b, 0);
  function randomSpot() {
    for (let t = 0; t < 300; t++) {
      let p = Math.random() * total, i = 0;
      while (p > areas[i]) { p -= areas[i]; i++; }
      const r = WALK[i];
      const x = r[0] + Math.random() * (r[2] - r[0]), y = r[1] + 14 + Math.random() * (r[3] - r[1] - 14);
      if (walkable(x, y)) return [x, y];
    }
    return [791.5, 985.9];
  }

  global.World = {
    W: WW, H: WH, image: img, walkable, clearLine, randomSpot,
    gate: { x: 791.5, y: 1258.1 },
    stage: { x: 791.5, y: 985.9 }
  };
})(window);
