/* =========================================================
   analyze.js — 사진에서 미니미 부품 추정 (휴대폰 안에서만 실행)
   사용자가 얼굴을 한 번 탭하면, 그 주변 색을 읽어
   피부·머리색·머리 길이·앞머리·안경·상의·하의를 추정합니다.
   사진은 어디에도 전송·저장하지 않습니다.
   ========================================================= */
(function (global) {
  'use strict';
  const M = global.Minimi;

  const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

  function median(arr) {
    if (!arr.length) return null;
    const ch = i => arr.map(p => p[i]).sort((a, b) => a - b)[arr.length >> 1];
    return [ch(0), ch(1), ch(2)];
  }

  function kmeans(px, k, iters) {
    if (px.length === 0) return [];
    k = Math.min(k, px.length);
    let cents = [];
    // 밝기 순으로 고르게 초기화
    const sorted = px.slice().sort((a, b) => lum(a) - lum(b));
    for (let i = 0; i < k; i++) cents.push(sorted[Math.floor((i + 0.5) * sorted.length / k)].slice());
    let assign = new Array(px.length).fill(0);
    for (let it = 0; it < (iters || 8); it++) {
      for (let i = 0; i < px.length; i++) {
        let bi = 0, bd = 1e9;
        for (let j = 0; j < k; j++) { const d = dist(px[i], cents[j]); if (d < bd) { bd = d; bi = j; } }
        assign[i] = bi;
      }
      const sum = cents.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < px.length; i++) { const s = sum[assign[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++; }
      cents = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cents[j]);
    }
    const counts = cents.map(() => 0);
    assign.forEach(a => counts[a]++);
    return cents.map((c, i) => ({ c, n: counts[i], f: counts[i] / px.length })).sort((a, b) => b.n - a.n);
  }

  function toHex(c) { return M.rgbToHex(c[0], c[1], c[2]); }

  // 사진 색은 대체로 흐릿하므로 채도를 조금 올려서 팔레트에 맞춤
  function vivid(c, amt) {
    const [h, s, l] = M.rgbToHsl(c[0], c[1], c[2]);
    const hex = toHex(c);
    if (s < 0.12) return hex;
    const ns = Math.min(1, s * (amt || 1.25));
    // hsl -> hex
    const tmp = document.createElement('canvas').getContext('2d');
    tmp.fillStyle = `hsl(${h * 360},${ns * 100}%,${l * 100}%)`;
    return tmp.fillStyle.length === 7 ? tmp.fillStyle : hex;
  }

  /**
   * @param {HTMLCanvasElement} cv  사진이 그려진 캔버스 (긴 변 ≤ 520px 권장)
   * @param {number} tx,ty  얼굴을 탭한 위치(캔버스 좌표)
   */
  function analyze(cv, tx, ty) {
    const W = cv.width, H = cv.height;
    const data = cv.getContext('2d').getImageData(0, 0, W, H).data;
    const at = (x, y) => {
      x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y)));
      const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]];
    };
    const inImg = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    function sample(x0, y0, x1, y1, step) {
      const out = [];
      const st = step || Math.max(1, Math.round(Math.min(W, H) / 160));
      for (let y = Math.floor(y0); y <= y1; y += st) for (let x = Math.floor(x0); x <= x1; x += st) {
        if (inImg(x, y)) out.push(at(x, y));
      }
      return out;
    }
    function coverage(x0, y0, x1, y1) {
      const a = Math.max(0, Math.min(W, x1) - Math.max(0, x0)) * Math.max(0, Math.min(H, y1) - Math.max(0, y0));
      return a / Math.max(1, (x1 - x0) * (y1 - y0));
    }

    /* 1) 피부색: 탭 주변에서 '피부처럼 보이는' 픽셀의 중앙값
          (탭이 입·안경·그림자에 걸려도 버티도록 넓게 보고 걸러냄) */
    const skinLike = c => {
      const [r, g, b] = c;
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, Math.max(r, g, b));
      return y > 55 && cr >= 133 && cr <= 175 && cb >= 77 && cb <= 135 && r > b && sat < 0.62;
    };
    const r0 = Math.max(4, Math.round(Math.min(W, H) * 0.06));
    const near = [];
    const st0 = Math.max(1, Math.round(r0 / 12));
    for (let y = -r0; y <= r0; y += st0) for (let x = -r0; x <= r0; x += st0) {
      if (x * x + y * y <= r0 * r0 && inImg(tx + x, ty + y)) near.push(at(tx + x, ty + y));
    }
    const skinNear = near.filter(skinLike);
    // 그림자에 끌려 어두워지지 않도록 밝은 쪽 절반의 중앙값을 씀
    const brightHalf = arr => { const a = arr.slice().sort((p, q) => lum(q) - lum(p)); return a.slice(0, Math.max(1, Math.ceil(a.length * 0.3))); };
    let skin = skinNear.length > 6 ? median(brightHalf(skinNear)) : median(near);
    if (!skin) skin = [240, 200, 170];
    const skinLum = lum(skin);
    const isSkin = c => dist(c, skin) < 48 || (skinLike(c) && dist(c, skin) < 80);

    /* 2) 얼굴 폭: 탭한 줄 근처에서 피부가 이어지는 폭 */
    const widths = [], centers = [];
    const band = Math.max(3, Math.round(H * 0.035));
    for (let dy = -band; dy <= band; dy += Math.max(1, Math.round(band / 5))) {
      const y = ty + dy;
      let L = tx, R = tx, miss = 0;
      const maxMiss = Math.max(4, Math.round(W * 0.012));
      for (let x = tx; x >= 0; x--) { if (isSkin(at(x, y))) { L = x; miss = 0; } else if (++miss > maxMiss) break; }
      miss = 0;
      for (let x = tx; x < W; x++) { if (isSkin(at(x, y))) { R = x; miss = 0; } else if (++miss > maxMiss) break; }
      widths.push(R - L); centers.push((L + R) / 2);
    }
    widths.sort((a, b) => a - b); centers.sort((a, b) => a - b);
    let fw = widths[Math.floor(widths.length * 0.7)] || W * 0.15;
    fw = Math.max(W * 0.07, Math.min(W * 0.5, fw));
    const fh = fw * 1.3;
    let cx = centers[centers.length >> 1];
    if (Math.abs(cx - tx) > fw * 0.35) cx = tx;
    const cy = ty;
    const top = cy - fh * 0.55;      // 이마 위 머리선 근처
    const chin = cy + fh * 0.5;

    /* 3) 머리색 */
    let hairPx = sample(cx - fw * 0.42, top - fh * 0.32, cx + fw * 0.42, top + fh * 0.1)
      .concat(sample(cx - fw * 0.68, cy - fh * 0.35, cx - fw * 0.5, cy + fh * 0.05))
      .concat(sample(cx + fw * 0.5, cy - fh * 0.35, cx + fw * 0.68, cy + fh * 0.05));
    hairPx = hairPx.filter(c => !isSkin(c));
    let hair = [40, 32, 28];
    if (hairPx.length > 10) {
      const cl = kmeans(hairPx, 3, 8);
      // 넓게 차지하면서 어두운 쪽을 머리카락으로 봄
      cl.forEach(k => { k.score = k.f * (1.6 - lum(k.c) / 255); });
      cl.sort((a, b) => b.score - a.score);
      hair = cl[0].c;
    }
    const hairHex = M.nearest(toHex(hair), M.HAIR);
    const isHair = c => dist(c, hair) < 46 || (lum(hair) < 60 && lum(c) < lum(hair) + 22 && dist(c, hair) < 70);
    const frac = (px, fn) => px.length ? px.filter(fn).length / px.length : 0;

    /* 4) 머리 길이 · 앞머리 */
    const jaw = sample(cx - fw * 0.72, chin - fh * 0.25, cx - fw * 0.52, chin + fh * 0.12)
      .concat(sample(cx + fw * 0.52, chin - fh * 0.25, cx + fw * 0.72, chin + fh * 0.12));
    const shoulder = sample(cx - fw * 0.78, chin + fh * 0.25, cx - fw * 0.5, chin + fh * 1.0)
      .concat(sample(cx + fw * 0.5, chin + fh * 0.25, cx + fw * 0.78, chin + fh * 1.0));
    const temple = sample(cx - fw * 0.78, cy - fh * 0.2, cx - fw * 0.56, cy + fh * 0.1)
      .concat(sample(cx + fw * 0.56, cy - fh * 0.2, cx + fw * 0.78, cy + fh * 0.1));
    const forehead = sample(cx - fw * 0.22, top + fh * 0.06, cx + fw * 0.22, top + fh * 0.28);
    const templeHair = frac(temple, isHair), jawHair = frac(jaw, isHair), shHair = frac(shoulder, isHair), fhHair = frac(forehead, isHair);

    /* 5) 상의 */
    const chestBox = [cx - fw * 0.75, chin + fh * 0.45, cx + fw * 0.75, chin + fh * 1.7];
    let topPx = sample(...chestBox).filter(c => !isSkin(c));
    let topMain = [45, 79, 154], top2 = [255, 255, 255], jacket = false;
    if (topPx.length > 10) {
      const cl = kmeans(topPx, 3, 8);
      topMain = cl[0].c;
      const centerPx = sample(cx - fw * 0.1, chin + fh * 0.4, cx + fw * 0.1, chin + fh * 1.6).filter(c => !isSkin(c));
      const sidePx = sample(cx - fw * 0.72, chin + fh * 0.5, cx - fw * 0.38, chin + fh * 1.6)
        .concat(sample(cx + fw * 0.38, chin + fh * 0.5, cx + fw * 0.72, chin + fh * 1.6)).filter(c => !isSkin(c));
      const cC = median(centerPx), sC = median(sidePx);
      if (cC && sC && dist(cC, sC) > 70 && !skinLike(cC) && centerPx.length > 6) { jacket = true; top2 = cC; topMain = sC; }
    }
    const armPx = sample(cx - fw * 1.15, chin + fh * 1.2, cx - fw * 0.8, chin + fh * 2.2)
      .concat(sample(cx + fw * 0.8, chin + fh * 1.2, cx + fw * 1.15, chin + fh * 2.2));
    const bareArm = frac(armPx, isSkin) > 0.35;

    /* 6) 하의 · 신발 (사진에 보일 때만) */
    const legBox = [cx - fw * 0.5, chin + fh * 2.9, cx + fw * 0.5, chin + fh * 3.8];
    let bottom = null, bareLeg = false, shoes = null;
    if (coverage(...legBox) > 0.5) {
      const px = sample(...legBox).filter(c => !isSkin(c));
      if (px.length > 10) bottom = kmeans(px, 2, 6)[0].c;
      const low = sample(cx - fw * 0.45, chin + fh * 3.7, cx + fw * 0.45, chin + fh * 4.5);
      bareLeg = frac(low, isSkin) > 0.35;
    }
    const shoeBox = [cx - fw * 0.55, chin + fh * 5.0, cx + fw * 0.55, chin + fh * 5.7];
    if (coverage(...shoeBox) > 0.6) {
      const px = sample(...shoeBox);
      if (px.length > 10) shoes = kmeans(px, 3, 6)[0].c;
    }

    /* 7) 안경 */
    const eyeY0 = cy - fh * 0.22, eyeY1 = cy - fh * 0.02;
    const isDark = c => lum(c) < skinLum * 0.45;
    const bridge = sample(cx - fw * 0.06, eyeY0, cx + fw * 0.06, eyeY1, 1);
    const eyes = sample(cx - fw * 0.36, eyeY0, cx - fw * 0.1, eyeY1, 1).concat(sample(cx + fw * 0.1, eyeY0, cx + fw * 0.36, eyeY1, 1));
    const bridgeDark = frac(bridge, isDark), eyeDark = frac(eyes, isDark);
    let gl = 0;
    if (eyeDark > 0.5 && bridgeDark > 0.15) gl = 2;
    else if (bridgeDark > 0.14) gl = 1;

    /* ===== 결과 ===== */
    let length = 'short';
    if (jawHair > 0.42 && shHair > 0.38) length = 'long';
    else if (jawHair > 0.38) length = 'bob';
    // 옷이 머리색과 비슷하면(검은 머리+검은 패딩 등) 어깨 쪽은 믿을 수 없음 → 관자놀이로 판단
    const clothLikeHair = dist(topMain, hair) < 50;
    let unsure = false;
    if (clothLikeHair && length !== 'short') { length = templeHair > 0.55 ? 'bob' : 'short'; unsure = true; }
    const bangs = fhHair > 0.5;

    const tc = M.nearest(vivid(topMain), M.CLOTH);
    const t2 = M.nearest(vivid(top2), M.CLOTH);
    const look = {
      a: 0,
      // 실내 사진은 대개 얼굴이 어둡게 찍혀서 한 단계 밝게 맞춤
      sk: M.SKIN[Math.max(1, M.SKIN.indexOf(M.nearest(toHex(skin), M.SKIN)) - 1)],
      hc: hairHex,
      gl,
      ex: 0,
      ts: jacket ? 'jacket' : (bareArm ? 'tee' : 'mtm'),
      tc, t2: jacket ? t2 : '#ffffff',
      bs: bareLeg ? (length === 'short' ? 'shorts' : 'skirt') : 'pants',
      bc: bottom ? M.nearest(vivid(bottom, 1.15), M.CLOTH) : (tc === '#17181b' || tc === '#2a2c31' ? '#2a2c31' : '#3a5b8c'),
      sc: shoes ? M.nearest(toHex(shoes), M.SHOE) : '#ffffff',
      ht: '0', hk: '#d6392f', it: '0'
    };
    const debug = { templeHair, skin: toHex(skin), hair: toHex(hair), fw, fh, cx, cy, jawHair, shHair, fhHair, bridgeDark, eyeDark, length, bangs, jacket, bareArm };
    // 미니미 목록과 비교할 특징 (팔레트에 맞추기 전 실제 색)
    const features = { hair: toHex(hair), top: toHex(topMain), bottom: bottom ? toHex(bottom) : null, len: length, unsure, gl };
    return { look, length, bangs, unsure, debug, features };
  }

  // 4개 후보 만들기 — 색은 사진에서, 머리 모양은 길이·앞머리에 따라
  function candidates(res) {
    const sets = {
      long: res.bangs ? ['longbang', 'long', 'pony', 'twin'] : ['long', 'longbang', 'pony', 'bob'],
      bob: res.bangs ? ['bob', 'longbang', 'bangs', 'mushroom'] : ['bob', 'long', 'side', 'pony'],
      short: res.bangs ? ['mushroom', 'short', 'bangs', 'spiky'] : ['short', 'side', 'spiky', 'mushroom']
    };
    let list = (sets[res.length] || sets.short).slice();
    if (res.unsure) list = res.length === 'short' ? [list[0], list[1], 'bob', 'long'] : [list[0], list[1], 'short', 'mushroom'];
    return list.map((hs, i) => {
      const l = Object.assign({}, res.look, { hs });
      if (i === 3 && res.look.gl === 0 && res.debug.bridgeDark > 0.07) l.gl = 1; // 애매하면 안경 버전 하나
      if (i === 2) l.ex = 1;
      return l;
    });
  }

  global.PhotoAnalyze = { analyze, candidates };
})(window);
