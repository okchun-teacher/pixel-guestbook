/* =========================================================
   minimi.js — 싸이월드풍 도트 미니미 스프라이트 엔진
   - 부품(look)만 저장하고, 그림은 매번 이 엔진이 다시 그립니다.
   - 사진은 저장하지 않습니다.
   ========================================================= */
(function (global) {
  'use strict';

  /* ---------- 팔레트 ---------- */
  const SKIN = ['#ffe9d6', '#fcdcc2', '#f6caa6', '#ecb88f', '#d89e72', '#b67b52', '#8b5838'];
  const HAIR = ['#1c1818', '#2f2521', '#47312a', '#5f3e2b', '#7b4f31', '#9c6b3f', '#c28b56', '#e2ba7a',
                '#f3da9e', '#8c8c8c', '#dcdcdc', '#7c2e2c', '#34457f', '#c95b8d'];
  const CLOTH = ['#ffffff', '#e6e6e6', '#b9bcc2', '#7f838b', '#4b4f57', '#2a2c31', '#17181b',
                 '#1f2a4a', '#2d4f9a', '#4f7fd6', '#8fbcef', '#c9e2fb', '#1d6b6b', '#3fa7a0',
                 '#a6e3cf', '#2f6b33', '#5aa647', '#a9d66b', '#6f7a35', '#f7e48b', '#f2c43c',
                 '#e28a2b', '#f2b48a', '#d6392f', '#8e2233', '#f19fb4', '#f7cfdc', '#b9a2e0',
                 '#6a4aa8', '#6b4229', '#9c6d45', '#d8bf94', '#efe3c8', '#3a5b8c', '#5f7fae'];
  const SHOE = ['#ffffff', '#d9d9d9', '#17181b', '#5b3a26', '#9c6d45', '#d6392f', '#2d4f9a', '#f19fb4'];

  const HAIR_STYLES = [
    ['short', '짧은 머리'], ['mushroom', '덮은 머리'], ['side', '옆 가르마'], ['spiky', '삐죽 머리'],
    ['buzz', '짧게 깎은'], ['bangs', '바가지'], ['bob', '단발'], ['long', '긴 생머리'],
    ['longbang', '긴머리+앞머리'], ['pony', '포니테일'], ['twin', '양갈래'], ['bun', '똥머리'], ['curly', '뽀글 파마']
  ];
  const TOP_STYLES = [
    ['mtm', '맨투맨'], ['tee', '반팔 티'], ['raglan', '야구 티'], ['hood', '후드티'], ['jacket', '점퍼'], ['padding', '패딩'],
    ['shirt', '셔츠'], ['coat', '코트'], ['dress', '원피스']
  ];
  const BOTTOM_STYLES = [['pants', '긴바지'], ['jeans', '롤업 청바지'], ['shorts', '반바지'], ['skirt', '짧은 치마'], ['longskirt', '긴 치마']];
  const HATS = [['0', '없음'], ['cap', '야구모자'], ['beanie', '털모자'], ['grad', '학사모'], ['ribbon', '리본']];
  const GLASSES = [['0', '없음'], ['1', '안경'], ['2', '선글라스']];
  const ITEMS = [['0', '없음'], ['flower', '꽃다발'], ['diploma', '졸업장'], ['drink', '음료']];
  const EXPR = [['0', '방긋'], ['1', '활짝'], ['2', '새침']];

  const OUTLINE = '#231816';

  /* ---------- 색 유틸 ---------- */
  function hexToRgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHex(r, g, b) {
    const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  const shadeCache = new Map();
  function shade(hex, amt) {
    const key = hex + amt;
    if (shadeCache.has(key)) return shadeCache.get(key);
    const [h, s, l] = rgbToHsl(...hexToRgb(hex));
    let nl, ns = s;
    if (amt < 0) { // 어둡게
      nl = l < 0.2 ? l * 0.55 : l * (1 + amt);
      ns = Math.min(1, s * 1.08);
    } else {       // 밝게
      nl = l < 0.2 ? l + 0.16 * amt / 0.2 : l + (1 - l) * amt;
    }
    const out = rgbToHex(...hslToRgb(h, ns, Math.max(0, Math.min(1, nl))));
    shadeCache.set(key, out);
    return out;
  }
  function lab(hex) {
    let [r, g, b] = hexToRgb(hex).map(v => {
      v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92;
    });
    let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    let y = (r * 0.2126 + g * 0.7152 + b * 0.0722);
    let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function nearest(hex, pal) {
    const a = lab(hex); let best = pal[0], bd = 1e9;
    for (const p of pal) {
      const b = lab(p);
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /* ---------- 기본 look ---------- */
  const DEFAULT_LOOK = {
    a: 0, sk: SKIN[1], hs: 'short', hc: HAIR[1], gl: 0, ex: 0,
    ts: 'mtm', tc: '#2d4f9a', t2: '#ffffff',
    bs: 'pants', bc: '#2a2c31', sc: '#ffffff',
    ht: '0', hk: '#d6392f', it: '0'
  };

  const HEX = /^#[0-9a-f]{6}$/;
  const ids = list => list.map(x => x[0]);
  function sanitize(l) {
    const d = DEFAULT_LOOK, o = {};
    o.a = l && (l.a === 1 || l.a === '1') ? 1 : 0;
    for (const k of ['sk', 'hc', 'tc', 't2', 'bc', 'sc', 'hk']) {
      const v = l && typeof l[k] === 'string' ? l[k].toLowerCase() : '';
      o[k] = HEX.test(v) ? v : d[k];
    }
    const pick = (k, list) => (l && ids(list).includes(String(l[k]))) ? String(l[k]) : String(d[k]);
    o.hs = pick('hs', HAIR_STYLES); o.ts = pick('ts', TOP_STYLES); o.bs = pick('bs', BOTTOM_STYLES);
    o.ht = pick('ht', HATS); o.it = pick('it', ITEMS);
    o.gl = Number(pick('gl', GLASSES)); o.ex = Number(pick('ex', EXPR));
    return o;
  }
  function encode(look) {
    const l = sanitize(look), h = x => x.slice(1);
    return ['m1', l.a, h(l.sk), l.hs, h(l.hc), l.gl, l.ex, l.ts, h(l.tc), h(l.t2), l.bs, h(l.bc), h(l.sc), l.ht, h(l.hk), l.it].join('|');
  }
  function decode(str) {
    if (typeof str !== 'string') return sanitize({});
    const p = str.split('|');
    if (p[0] !== 'm1' || p.length < 16) return sanitize({});
    const x = v => '#' + String(v || '');
    return sanitize({
      a: p[1], sk: x(p[2]), hs: p[3], hc: x(p[4]), gl: p[5], ex: p[6], ts: p[7], tc: x(p[8]), t2: x(p[9]),
      bs: p[10], bc: x(p[11]), sc: x(p[12]), ht: p[13], hk: x(p[14]), it: p[15]
    });
  }

  /* ---------- 그리기 (v2: 큰 머리 · 결 있는 머리카락 · 색 외곽선) ---------- */
  const W = 44, CX = 22, HT = 5;
  // 두개골(얼굴) 행별 반폭: 5행부터 31행까지 — 아래쪽 볼살이 통통한 둥근 얼굴
  const SKULL_HW = [6, 9, 10, 11, 12, 12, 13, 13, 13, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 13, 13, 12, 12, 11, 9, 7];
  const HB = HT + SKULL_HW.length - 1; // 31
  const skullHW = y => (y >= HT && y <= HB) ? SKULL_HW[y - HT] : (y < HT ? Math.max(2, 6 - (HT - y) * 2) : 0);

  function geometry(adult) {
    const tw = adult ? 8 : 7;
    const T = adult ? 15 : 12;
    const L = adult ? 13 : 9;
    const torsoTop = HB + 2, torsoBot = torsoTop + T - 1;
    const legTop = torsoBot + 1, legBot = legTop + L - 1;
    const shoeTop = legBot + 1, shoeBot = shoeTop + 2;
    return { tw, T, L, torsoTop, torsoBot, legTop, legBot, shoeTop, shoeBot, H: shoeBot + 2 };
  }

  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined' && !global.document) return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }

  const R = { HAIR: 1, SKIN: 2, TOP: 3, TOP2: 4, BOT: 5, SHOE: 6, HAT: 7, EYE: 8, ITEM: 9, ARM: 10, FACE: 11, SOCK: 12, LEGSKIN: 13, GLASS: 14, MOUTH: 15, CHEEK: 16, BACKHAIR: 17, SOLE: 18 };

  // frame: 0 서기, 1 왼발, 2 오른발, 3 눈깜빡
  function render(lookIn, frame) {
    const look = sanitize(lookIn);
    frame = frame || 0;
    const G = geometry(look.a);
    const H = G.H;
    const col = new Array(W * H).fill(null);
    const reg = new Array(W * H).fill(0);
    const put = (x, y, c, r) => { if (x >= 0 && y >= 0 && x < W && y < H) { col[y * W + x] = c; reg[y * W + x] = r; } };
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : reg[y * W + x];
    const span = (y, x0, x1, c, r) => { for (let x = x0; x <= x1; x++) put(x, y, c, r); };
    const rowHW = (y, hw, c, r) => span(y, CX - hw, CX + hw - 1, c, r);
    const erase = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) { col[y * W + x] = null; reg[y * W + x] = 0; } };

    const sk = look.sk, hc = look.hc, tc = look.tc, t2 = look.t2, bc = look.bc, sc = look.sc;
    const ts = look.ts, bs = look.bs, hs = look.hs;
    const lift = frame === 1 ? 'L' : frame === 2 ? 'R' : '';
    const spec = (HAIR_FUNCS[hs] || HAIR_FUNCS.short)();
    const hatOn = look.ht === 'cap' || look.ht === 'beanie' || look.ht === 'grad';

    /* ===== 1) 뒷머리 ===== */
    if (spec.back) spec.back((y0, y1, hwFn) => { for (let y = y0; y <= y1; y++) { const hw = hwFn(y); if (hw > 0) rowHW(y, hw, hc, R.BACKHAIR); } },
      (y, x0, x1) => span(y, x0, x1, hc, R.BACKHAIR));

    /* ===== 2) 다리 · 신발 ===== */
    const skirtLike = bs === 'skirt' || bs === 'longskirt' || ts === 'dress';
    const showSkinLeg = bs === 'shorts' || skirtLike;
    const legL = [CX - G.tw + 1, CX - 2], legR = [CX + 1, CX + G.tw - 2];
    const thinL = [legL[0] + 1, legL[1]], thinR = [legR[0], legR[1] - 1];
    for (let y = G.legTop; y <= G.legBot; y++) {
      const i = y - G.legTop;
      const skin = showSkinLeg && i > 3;
      const sock = showSkinLeg && y >= G.legBot - 1;
      const c = sock ? '#f5f5f5' : skin ? sk : bc;
      const r = sock ? R.SOCK : skin ? R.LEGSKIN : R.BOT;
      const L0 = skirtLike && i > 3 ? thinL : legL, R0 = skirtLike && i > 3 ? thinR : legR;
      if (i === 0) { span(y, legL[0], legR[1], c, r); continue; }
      if (!(lift === 'L' && y >= G.legBot)) span(y, L0[0], L0[1], c, r);
      if (!(lift === 'R' && y >= G.legBot)) span(y, R0[0], R0[1], c, r);
    }
    if (bs === 'jeans' && !skirtLike) { // 밑단 롤업
      const cuff = shade(bc, 0.25);
      for (const [a, b] of [legL, legR]) { span(G.legBot - 1, a, b, cuff, R.BOT); span(G.legBot, a, b, shade(bc, 0.1), R.BOT); }
    }
    const shoe = (side, up) => {
      const y0 = G.shoeTop - up;
      const ins = side === 'L' ? [CX - G.tw + 1, CX - 2] : [CX + 1, CX + G.tw - 2];
      const out = side === 'L' ? [CX - G.tw, CX - 1] : [CX, CX + G.tw - 1];
      span(y0, ins[0], ins[1], sc, R.SHOE);
      span(y0 + 1, out[0], out[1], sc, R.SHOE);
      span(y0 + 2, out[0], out[1], mix(sc, '#ffffff', 0.55), R.SOLE);
    };
    shoe('L', lift === 'L' ? 1 : 0); shoe('R', lift === 'R' ? 1 : 0);
    if (bs === 'skirt' && ts !== 'dress') for (let i = 0; i < 6; i++) rowHW(G.legTop + i, G.tw + Math.floor(i / 2), bc, R.BOT);
    if (bs === 'longskirt' && ts !== 'dress') for (let i = 0; i <= G.L - 3; i++) rowHW(G.legTop + i, G.tw + Math.min(3, Math.floor(i / 2)), bc, R.BOT);
    if (bs === 'shorts' && !skirtLike) for (let i = 1; i <= 3; i++) { span(G.legTop + i, legL[0] - 1, legL[1], bc, R.BOT); span(G.legTop + i, legR[0], legR[1] + 1, bc, R.BOT); }

    /* ===== 3) 몸통 · 팔 ===== */
    const padding = ts === 'padding';
    const tHW = G.tw + (padding ? 1 : 0);
    const armW = padding ? 4 : 3;
    const aL = [CX - tHW - 1 - armW, CX - tHW - 2], aR = [CX + tHW + 1, CX + tHW + armW];
    span(G.torsoTop, CX - tHW - 1, CX + tHW, tc, R.TOP);
    span(G.torsoTop + 1, aL[0] + 1, aR[1] - 1, tc, R.TOP);
    const shortSleeve = ts === 'tee' || ts === 'raglan' || ts === 'dress';
    const sleeveC = ts === 'raglan' ? t2 : tc;
    if (ts === 'raglan') { put(aL[0] + 1, G.torsoTop + 1, t2, R.TOP2); put(aR[1] - 1, G.torsoTop + 1, t2, R.TOP2); put(CX - tHW - 1, G.torsoTop, t2, R.TOP2); put(CX + tHW, G.torsoTop, t2, R.TOP2); }
    const swing = lift === 'L' ? [1, 0] : lift === 'R' ? [0, 1] : [0, 0];
    for (let y = G.torsoTop + 2; y <= G.torsoBot; y++) {
      span(y, CX - tHW, CX + tHW - 1, tc, R.TOP);
      const i = y - G.torsoTop;
      const skinArm = shortSleeve && i > 4;
      const c = skinArm ? sk : sleeveC, r = skinArm ? R.SKIN : R.ARM;
      if (y <= G.torsoBot - swing[0]) span(y, aL[0], aL[1], c, r);
      if (y <= G.torsoBot - swing[1]) span(y, aR[0], aR[1], c, r);
    }
    // 소매 끝 & 손
    const hand = (a, endY) => {
      if (!shortSleeve) span(endY, a[0], a[1], shade(sleeveC, -0.18), R.ARM);
      span(endY + 1, a[0], a[1], sk, R.SKIN);
      span(endY + 2, a[0], a[1], sk, R.SKIN);
      span(endY + 3, a[0] + 1, a[1] - (armW > 3 ? 1 : 0), sk, R.SKIN);
    };
    hand(aL, G.torsoBot - swing[0]); hand(aR, G.torsoBot - swing[1]);
    // 목
    rowHW(HB + 1, 3, shade(sk, -0.14), R.SKIN);

    const tcS = shade(tc, -0.2), tcL = shade(tc, 0.18);
    const neckV = () => { span(G.torsoTop, CX - 2, CX + 1, shade(sk, -0.1), R.SKIN); span(G.torsoTop + 1, CX - 1, CX, shade(sk, -0.1), R.SKIN); };
    if (ts === 'tee' || ts === 'raglan') {
      neckV(); span(G.torsoTop, CX - 3, CX - 3, tcS, R.TOP2); span(G.torsoTop, CX + 2, CX + 2, tcS, R.TOP2);
    } else if (ts === 'mtm') {
      span(G.torsoTop, CX - 2, CX + 1, tcS, R.TOP2);
      span(G.torsoBot, CX - tHW, CX + tHW - 1, tcS, R.TOP2);
    } else if (ts === 'hood') {
      span(G.torsoTop - 1, CX - 6, CX - 3, tc, R.TOP); span(G.torsoTop - 1, CX + 2, CX + 5, tc, R.TOP);
      span(G.torsoTop, CX - 3, CX + 2, tcS, R.TOP2);
      for (const x of [CX - 2, CX + 1]) for (let k = 1; k <= 4; k++) put(x, G.torsoTop + k, '#f6f4ee', R.TOP2);
      span(G.torsoBot - 3, CX - 4, CX + 3, tcS, R.TOP2); span(G.torsoBot - 2, CX - 5, CX - 5, tcS, R.TOP2); span(G.torsoBot - 2, CX + 4, CX + 4, tcS, R.TOP2);
      span(G.torsoBot, CX - tHW, CX + tHW - 1, tcS, R.TOP2);
    } else if (ts === 'jacket') {
      for (let y = G.torsoTop; y <= G.torsoBot; y++) span(y, CX - 2, CX + 1, t2, R.TOP2);
      for (let k = 0; k < 4; k++) { put(CX - 3 - (k >> 1), G.torsoTop + k, tcL, R.TOP2); put(CX + 2 + (k >> 1), G.torsoTop + k, tcL, R.TOP2); }
      for (let y = G.torsoTop + 2; y <= G.torsoBot; y++) { put(CX - 3, y, tcS, R.TOP2); put(CX + 2, y, tcS, R.TOP2); }
      span(G.torsoBot, CX - tHW, CX - 4, tcS, R.TOP2); span(G.torsoBot, CX + 3, CX + tHW - 1, tcS, R.TOP2);
    } else if (ts === 'padding') {
      rowHW(HB + 1, 5, tc, R.TOP); rowHW(HB, 4, tc, R.TOP);
      for (let y = G.torsoTop + 3; y <= G.torsoBot; y += 4) {
        span(y, CX - tHW, CX + tHW - 1, tcS, R.TOP2); span(y, aL[0], aL[1], tcS, R.TOP2); span(y, aR[0], aR[1], tcS, R.TOP2);
        span(y - 2, CX - tHW + 1, CX - tHW + 2, tcL, R.TOP2); span(y - 2, aL[0], aL[0], tcL, R.TOP2);
      }
      for (let y = HB; y <= G.torsoBot; y++) put(CX - 1, y, tcS, R.TOP2);
    } else if (ts === 'shirt') {
      neckV();
      for (const [x, y] of [[CX - 4, G.torsoTop], [CX - 3, G.torsoTop], [CX - 2, G.torsoTop + 1], [CX - 3, G.torsoTop + 1], [CX + 3, G.torsoTop], [CX + 2, G.torsoTop], [CX + 1, G.torsoTop + 1], [CX + 2, G.torsoTop + 1]]) put(x, y, '#ffffff', R.TOP2);
      for (let y = G.torsoTop + 2; y <= G.torsoTop + 8; y++) { put(CX - 1, y, t2, R.TOP2); put(CX, y, t2, R.TOP2); }
      put(CX - 1, G.torsoTop + 9, shade(t2, -0.2), R.TOP2);
    } else if (ts === 'coat') {
      for (let i = 0; i < Math.round(G.L * 0.55); i++) span(G.legTop + i, CX - G.tw - 1, CX + G.tw, tc, R.TOP);
      const end = G.legTop + Math.round(G.L * 0.55) - 1;
      for (let y = G.torsoTop; y <= end; y++) put(CX, y, tcS, R.TOP2);
      for (let y = G.torsoTop + 4; y <= end - 1; y += 4) { put(CX - 2, y, t2, R.TOP2); put(CX + 2, y, t2, R.TOP2); }
      for (let k = 0; k < 5; k++) { put(CX - 3 - (k >> 1), G.torsoTop + k, t2, R.TOP2); put(CX + 2 + (k >> 1), G.torsoTop + k, t2, R.TOP2); }
      neckV();
    } else if (ts === 'dress') {
      neckV();
      for (let i = 0; i < 7; i++) rowHW(G.legTop + i, G.tw + 1 + Math.floor(i / 2), tc, R.TOP);
      span(G.torsoBot - 1, CX - tHW, CX + tHW - 1, t2, R.TOP2);
      for (let x = CX - G.tw - 3; x < CX + G.tw + 3; x += 3) put(x, G.legTop + 6, tcS, R.TOP2);
    }

    /* ===== 4) 얼굴 ===== */
    for (let y = HT; y <= HB; y++) rowHW(y, skullHW(y), sk, R.FACE);
    for (let y = 19; y <= 23; y++) { put(CX - 15, y, sk, R.SKIN); put(CX + 14, y, sk, R.SKIN); }
    for (let y = 20; y <= 22; y++) { put(CX - 16, y, sk, R.SKIN); put(CX + 15, y, sk, R.SKIN); }
    put(CX - 15, 21, shade(sk, -0.18), R.SKIN); put(CX + 14, 21, shade(sk, -0.18), R.SKIN);

    /* ===== 5) 앞머리 ===== */
    const hairMask = new Uint8Array(W * H);
    for (let x = 0; x < W; x++) {
      const dx = x - CX + 0.5, a = Math.abs(dx);
      const bot = spec.bottom(dx, a, x);
      if (bot < 0) continue;
      for (let y = spec.top || 3; y <= bot; y++) {
        const o = spec.out ? spec.out(y, a) : 1;
        if (a <= skullHW(y) + o) { put(x, y, hc, R.HAIR); }
      }
    }
    if (spec.extra) spec.extra(put, hc, rowHW, span, erase);
    for (let i = 0; i < W * H; i++) if (reg[i] === R.HAIR || reg[i] === R.BACKHAIR) hairMask[i] = 1;

    /* ===== 6) 눈 · 볼 · 입 ===== */
    const eyeC = '#1b1212';
    const eye = x0 => {
      if (frame === 3) { span(22, x0, x0 + 1, eyeC, R.EYE); return; }
      for (let y = 20; y <= 22; y++) span(y, x0, x0 + 1, eyeC, R.EYE);
      put(x0, 20, '#3a2c2c', R.EYE);
    };
    if (look.gl !== 2) { eye(CX - 7); eye(CX + 5); }
    const ck = '#f59a9a', ckL = '#fbbcbc';
    for (const x0 of [CX - 11, CX + 8]) { span(24, x0, x0 + 2, ck, R.CHEEK); span(25, x0, x0 + 2, ck, R.CHEEK); put(x0 + 1, 24, ckL, R.CHEEK); }
    const mC = '#6b2620', mP = '#e86a6a';
    if (look.ex === 0) { put(CX - 2, 24, mC, R.MOUTH); put(CX + 1, 24, mC, R.MOUTH); span(25, CX - 1, CX, mC, R.MOUTH); }
    else if (look.ex === 1) { span(24, CX - 1, CX, mC, R.MOUTH); span(25, CX - 1, CX, mP, R.MOUTH); span(26, CX - 1, CX, mP, R.MOUTH); put(CX - 2, 25, mC, R.MOUTH); put(CX + 1, 25, mC, R.MOUTH); }
    else { span(25, CX - 1, CX, mC, R.MOUTH); }

    /* ===== 7) 안경 ===== */
    if (look.gl === 1) {
      const fc = '#3a3030';
      const lens = x0 => {
        span(18, x0 + 1, x0 + 5, fc, R.GLASS); span(24, x0 + 1, x0 + 5, fc, R.GLASS);
        for (let y = 19; y <= 23; y++) { put(x0, y, fc, R.GLASS); put(x0 + 6, y, fc, R.GLASS); }
        put(x0 + 1, 19, '#ffffff', R.GLASS);
      };
      lens(CX - 10); lens(CX + 3);
      span(20, CX - 3, CX + 2, fc, R.GLASS);
      span(20, CX - 13, CX - 11, fc, R.GLASS); span(20, CX + 10, CX + 12, fc, R.GLASS);
    } else if (look.gl === 2) {
      const fc = '#141418';
      for (const x0 of [CX - 11, CX + 2]) {
        span(19, x0, x0 + 8, fc, R.GLASS);
        for (let y = 20; y <= 22; y++) span(y, x0, x0 + 8, fc, R.GLASS);
        span(23, x0 + 1, x0 + 7, fc, R.GLASS);
        span(20, x0 + 1, x0 + 2, '#5b6478', R.GLASS); put(x0 + 1, 21, '#3b4252', R.GLASS);
      }
      span(19, CX - 2, CX + 1, fc, R.GLASS);
      span(19, CX - 13, CX - 12, fc, R.GLASS); span(19, CX + 11, CX + 12, fc, R.GLASS);
    }

    /* ===== 8) 모자 ===== */
    const hk = look.hk;
    if (hatOn) {   // 모자 속으로 들어간 머리카락 지우기
      const cut = look.ht === 'grad' ? 12 : 12;
      for (let y = -1; y <= cut; y++) for (let x = 0; x < W; x++) if (get(x, y) === R.HAIR) erase(x, y);
    }
    if (look.ht === 'cap') {
      const cw = [7, 11, 13, 14, 15, 16, 16, 16, 16, 16, 16];   // 2~12행: 둥근 모자 윗부분
      for (let y = 2; y <= 12; y++) rowHW(y, cw[y - 2], hk, R.HAT);
      for (let y = 3; y <= 12; y++) put(CX - 1, y, shade(hk, -0.14), R.HAT);
      span(4, CX - 7, CX - 4, shade(hk, 0.3), R.HAT); span(5, CX - 10, CX - 7, shade(hk, 0.3), R.HAT); span(6, CX - 12, CX - 10, shade(hk, 0.22), R.HAT);
      put(CX - 1, 2, shade(hk, -0.25), R.HAT); put(CX, 2, shade(hk, -0.25), R.HAT);
      span(12, CX - 16, CX + 15, shade(hk, -0.12), R.HAT);
      span(13, CX - 21, CX + 15, shade(hk, -0.04), R.HAT);   // 챙: 왼쪽으로 살짝 돌린 모양
      span(14, CX - 21, CX + 13, shade(hk, -0.22), R.HAT);
      span(15, CX - 18, CX + 10, shade(hk, -0.4), R.HAT);
    } else if (look.ht === 'beanie') {
      for (let y = 2; y <= 14; y++) rowHW(y, skullHW(y) + 1, hk, R.HAT);
      rowHW(1, 8, hk, R.HAT);
      for (let x = CX - 15; x < CX + 15; x++) for (let y = 12; y <= 15; y++) put(x, y, (x % 2) ? shade(hk, -0.2) : shade(hk, 0.1), R.HAT);
      rowHW(0, 3, '#f6f2ea', R.HAT); rowHW(-1, 2, '#f6f2ea', R.HAT);
    } else if (look.ht === 'grad') {
      const bk = '#25252c';
      for (let y = 6; y <= 12; y++) rowHW(y, skullHW(y) + 1, bk, R.HAT);
      rowHW(13, 14, shade(bk, 0.15), R.HAT);
      rowHW(2, 10, bk, R.HAT); rowHW(3, 18, shade(bk, 0.22), R.HAT); rowHW(4, 20, shade(bk, 0.12), R.HAT); rowHW(5, 12, bk, R.HAT);
      span(2, CX - 1, CX, '#f2c94c', R.ITEM);
      span(3, CX + 1, CX + 14, '#f2c94c', R.ITEM);
      for (let y = 3; y <= 13; y++) put(CX + 15, y, '#f2c94c', R.ITEM);
      for (let y = 14; y <= 17; y++) span(y, CX + 14, CX + 16, y === 14 ? '#c99a2e' : '#e3b23c', R.ITEM);
    } else if (look.ht === 'ribbon') {
      const rx = CX + 6, ry = 4;
      const shape = ['.XX...XX.', 'XXXX.XXXX', 'XXXXOXXXX', 'XXXX.XXXX', '.XX...XX.'];
      shape.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') put(rx + i, ry + j, hk, R.HAT); else if (ch === 'O') put(rx + i, ry + j, shade(hk, -0.3), R.HAT); }));
      put(rx + 1, ry + 1, shade(hk, 0.35), R.HAT); put(rx + 6, ry + 1, shade(hk, 0.35), R.HAT);
    }

    /* ===== 9) 소품 ===== */
    if (look.it === 'flower') {
      const top = G.torsoTop + 3;
      const wrap = '#f7d7a8', wrapS = '#e2b47c';
      for (let i = 0; i < 9; i++) { const hw = i < 3 ? 4 : i < 6 ? 3 : 2; span(top + 4 + i, CX - hw, CX + hw - 1, i % 3 === 2 ? wrapS : wrap, R.ITEM); }
      const fl = [['#ef4a55', -5, 0], ['#ffd54a', -1, -2], ['#ffffff', 2, 0], ['#f48fb1', -3, 3], ['#ef4a55', 1, 3], ['#c7a2ff', 4, 2]];
      for (const [c, dx, dy] of fl) {
        const x = CX + dx, y = top + dy;
        span(y, x, x + 2, c, R.ITEM); span(y + 1, x, x + 2, c, R.ITEM); span(y + 2, x, x + 2, shade(c, -0.15), R.ITEM);
        put(x + 1, y + 1, '#f2b134', R.ITEM);
      }
      for (const [dx, dy] of [[-7, 3], [-6, 4], [6, 3], [7, 2], [-2, 1]]) put(CX + dx, top + dy, '#4f9a3c', R.ITEM);
      span(top + 8, CX - 2, CX + 1, '#ef4a55', R.ITEM);
      span(top + 6, aL[1] - 1, CX - 3, sk, R.SKIN); span(top + 7, aL[1] - 1, CX - 3, sk, R.SKIN);
    } else if (look.it === 'diploma') {
      const y = G.torsoBot - swing[1] + 1;
      for (let x = aR[0] - 2; x <= aR[1] + 6; x++) { put(x, y, '#f6f0dc', R.ITEM); put(x, y + 1, '#f1e8cc', R.ITEM); put(x, y + 2, '#ddd0aa', R.ITEM); }
      for (let k = 0; k < 3; k++) put(aR[1] + 6, y + k, '#c9b685', R.ITEM);
      for (let k = 0; k < 4; k++) put(aR[1] + 2, y + k, '#d6392f', R.ITEM);
    } else if (look.it === 'drink') {
      const x0 = CX - 3, y0 = G.torsoTop + 4;
      for (let i = 0; i < 9; i++) span(y0 + i, x0 + (i > 6 ? 1 : 0), x0 + 5 - (i > 6 ? 1 : 0), i < 2 ? '#f4f4f4' : '#e8473f', R.ITEM);
      span(y0 + 3, x0, x0 + 5, '#ffffff', R.ITEM);
      for (let k = 1; k <= 6; k++) put(x0 + 3 - (k > 4 ? 1 : 0), y0 - k, '#f2b134', R.ITEM);
      span(y0 + 5, aL[1] - 1, x0 - 1, sk, R.SKIN); span(y0 + 6, aL[1] - 1, x0 - 1, sk, R.SKIN);
      span(y0 + 5, x0 + 6, aR[0] + 1, sk, R.SKIN); span(y0 + 6, x0 + 6, aR[0] + 1, sk, R.SKIN);
    }

    /* ===== 10) 명암 · 머리결 ===== */
    const out = col.slice();
    const hcD = shade(hc, -0.3), hcDD = shade(hc, -0.46), hcL = shade(hc, 0.2), hcLL = shade(hc, 0.38);
    const isHair = r => r === R.HAIR || r === R.BACKHAIR;
    const bot = [];
    for (let x = 0; x < W; x++) { const dx = x - CX + 0.5; bot[x] = spec.bottom(dx, Math.abs(dx), x); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, r = reg[i];
      if (!r) continue;
      const below = get(x, y + 1), right = get(x + 1, y), left = get(x - 1, y), up = get(x, y - 1);
      if (isHair(r)) {
        let c = col[i];
        if (c !== hc) continue;               // 머리끈 등 다른 색은 그대로
        const b = bot[x] === undefined ? -1 : bot[x];
        if (!isHair(below)) c = hcDD;
        else if (!isHair(get(x, y + 2))) c = hcD;
        else if (spec.curly) {
          const k = (x + ((y >> 1) % 2) * 2) % 4;
          c = k === 0 ? hcD : (k === 2 && y % 2 === 0) ? hcL : hc;
        } else if (r === R.HAIR && b > 0 && y >= b - 5 && y < b && x % 4 === 1) c = hcD;     // 앞머리 가닥
        else if (r === R.BACKHAIR || y > 20) { if (x % 3 === 0) c = hcD; }                     // 긴 머리 결
        else if (x > CX + 9 && ((x + y) % 3 === 0 || !isHair(right))) c = hcD;                 // 오른쪽 그늘
        else if (y >= 5 && y <= 12 && x < CX + 6 && (x * 2 + y) % 9 === 0) c = hcL;           // 밝은 가닥
        if (c === hc && !isHair(left) && y > 6 && y < 30) c = hcL;
        if (r === R.BACKHAIR && c === hc) c = shade(hc, -0.12);
        out[i] = c;
        continue;
      }
      if (r === R.FACE) {
        if (isHair(up) || up === R.HAT) out[i] = shade(sk, -0.12);
        else if (right === 0 || !right || x >= CX + skullHW(y) - 2) out[i] = shade(sk, -0.07);
        if (y === HB) out[i] = shade(sk, -0.1);
        continue;
      }
      if (r === R.TOP || r === R.ARM || r === R.BOT || r === R.SHOE || r === R.HAT || r === R.TOP2) {
        if (right === 0 || below === 0) out[i] = shade(col[i], -0.2);
        else if (left === 0) out[i] = shade(col[i], 0.12);
        if (r === R.ARM && (right === 0 || right === R.TOP) && x > CX) out[i] = shade(col[i], -0.24);
        if ((r === R.TOP || r === R.ARM) && (up === R.FACE || up === R.SKIN || isHair(up))) out[i] = shade(col[i], -0.25);
      }
      if (r === R.SKIN || r === R.LEGSKIN) { if (right === 0 || below === 0) out[i] = shade(col[i], -0.12); }
    }
    // 윤기 한 줄 (왼쪽 위)
    if (!hatOn) {
      const sh = [[-11, 11], [-10, 10], [-9, 9], [-8, 9], [-5, 8], [-4, 8], [-3, 8], [1, 8], [2, 9]];
      for (const [dx, y] of sh) { const i = y * W + CX + dx; if (reg[i] === R.HAIR && out[i] !== hcDD && out[i] !== hcD) out[i] = (y === 8 || dx === -9) ? hcLL : hcL; }
    }
    // 신발 반짝
    out[(G.shoeTop - (lift === 'L' ? 1 : 0)) * W + CX - G.tw + 2] = mix(sc, '#ffffff', 0.6);

    /* ===== 11) 색 외곽선 (selout) ===== */
    const OW = W + 2, OH = H + 2;
    const fin = new Array(OW * OH).fill(null);
    const fr = new Array(OW * OH).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y * W + x]) { fin[(y + 1) * OW + x + 1] = out[y * W + x]; fr[(y + 1) * OW + x + 1] = reg[y * W + x]; }
    const ink = '#1f1513';
    const outlineOf = (c, r) => {
      if (r === R.FACE || r === R.SKIN || r === R.LEGSKIN || r === R.CHEEK) return '#5a2f22';
      return mix(shade(c, -0.55), ink, 0.55);
    };
    const res = fin.slice();
    for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
      const i = y * OW + x;
      if (fin[i]) continue;
      let best = null, br = 0;
      for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const xx = x + a, yy = y + b;
        if (xx < 0 || yy < 0 || xx >= OW || yy >= OH) continue;
        const j = yy * OW + xx;
        if (fin[j]) { best = fin[j]; br = fr[j]; if (br !== R.FACE && br !== R.SKIN) break; }
      }
      if (best) res[i] = outlineOf(best, br);
    }
    // 얼굴과 머리, 몸과 팔 사이 경계선
    const inner = (x, y) => {
      const i = y * OW + x, r = fr[i];
      if (!r) return;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => fr[(y + b) * OW + x + a] || 0);
      if (r === R.FACE && nb.some(n => n === R.SKIN) && (x < CX - 13 + 1 || x > CX + 13 + 1)) res[i] = mix(res[i], '#5a2f22', 0.35);
    };
    for (let y = 1; y < OH - 1; y++) for (let x = 1; x < OW - 1; x++) inner(x, y);

    const c = makeCanvas(OW, OH);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(OW, OH);
    for (let i = 0; i < res.length; i++) {
      const v = res[i]; if (!v) continue;
      const [r, g, b] = hexToRgb(v);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas: c, w: OW, h: OH, footY: G.shoeBot + 2, headTop: 1 };
  }

  /* ---------- 헤어 스타일 ----------
     bottom(dx,a,x): 그 열의 머리카락 마지막 행 / out(y,a): 얼굴 밖으로 부푸는 폭
     지그재그(zig)로 앞머리 끝을 뾰족한 머리 뭉치처럼 만듦 */
  const zig = (x, p, amp) => { const k = ((x % p) + p) % p; return Math.round(amp * (1 - Math.abs(k - p / 2) / (p / 2))); };
  const tufts = (put, hc, pts) => pts.forEach(([dx, y]) => put(CX + dx, y, hc, 1));
  const MESSY = [[-8, 2], [-7, 2], [-3, 2], [-2, 2], [4, 2], [5, 2], [10, 3], [11, 3], [-12, 4], [-11, 4]];
  const HAIR_FUNCS = {
    short: () => ({
      top: 3, out: y => y < 15 ? 2 : 1,
      bottom: (dx, a, x) => a < 11 ? 14 + zig(x, 4, 2) : a < 13 ? 19 : 18,
      extra: (put, hc) => tufts(put, hc, MESSY)
    }),
    mushroom: () => ({
      top: 3, out: (y, a) => (y >= 6 && y <= 22) ? 2 : 1,
      bottom: (dx, a, x) => a < 12 ? 17 + zig(x, 3, 1) : a < 15 ? 24 : 22,
      extra: (put, hc) => tufts(put, hc, [[-6, 2], [-5, 2], [5, 2], [6, 2], [0, 2], [-1, 2]])
    }),
    side: () => ({
      top: 3, out: y => y < 16 ? 2 : 1,
      bottom: (dx, a, x) => a < 11.5 ? Math.round(11 + (dx + 12) * 0.32) + zig(x, 4, 1) : a < 14 ? 20 : 18,
      extra: (put, hc) => tufts(put, hc, [[-8, 2], [-7, 2], [-3, 2], [4, 2], [5, 2], [11, 4], [12, 5]])
    }),
    spiky: () => ({
      top: 2, out: y => y < 14 ? 2 : 1,
      bottom: (dx, a, x) => a < 11 ? 14 + zig(x, 4, 3) : 18,
      extra: (put, hc) => {
        const sp = [[-10, 2, 3], [-6, 0, 4], [-2, -1, 4], [2, 0, 4], [6, 1, 3], [10, 2, 3]];
        for (const [dx, y0, h] of sp) for (let k = 0; k < h; k++) { put(CX + dx, y0 + k, hc, 1); if (k > 0) put(CX + dx + 1, y0 + k, hc, 1); if (k > 1) put(CX + dx - 1, y0 + k, hc, 1); }
      }
    }),
    buzz: () => ({ top: 4, out: () => 0, bottom: (dx, a) => a < 11 ? 9 : 14 }),
    bangs: () => ({
      top: 3, out: y => y < 18 ? 2 : 1,
      bottom: (dx, a, x) => a < 12 ? 17 + (x % 3 === 0 ? 1 : 0) : 26,
      extra: (put, hc) => tufts(put, hc, [[-1, 2], [0, 2]])
    }),
    bob: () => ({
      top: 3, out: y => y >= 14 ? 3 : 2,
      bottom: (dx, a, x) => a < 11.5 ? 17 + (x % 3 === 0 ? 1 : 0) : a < 16 ? 33 : 31,
      back: (rows) => rows(14, 33, () => 16)
    }),
    long: () => ({
      top: 3, out: y => y < 14 ? 2 : 1,
      bottom: (dx, a, x) => a < 10.5 ? Math.round(12 + (dx + 11) * 0.3) + zig(x, 4, 1) : a < 12 ? 30 + zig(x, 3, 2) : 44 + zig(x, 3, 2),
      back: (rows) => rows(14, 48, y => y > 44 ? 15 : 17)
    }),
    longbang: () => ({
      top: 3, out: y => y < 14 ? 2 : 1,
      bottom: (dx, a, x) => a < 11 ? 17 + (x % 3 === 0 ? 1 : 0) : a < 12 ? 32 : 44 + zig(x, 3, 2),
      back: (rows) => rows(14, 48, y => y > 44 ? 15 : 17)
    }),
    pony: () => ({
      top: 3, out: () => 1,
      bottom: (dx, a, x) => a < 11 ? Math.round(10 + (dx + 11) * 0.25) + zig(x, 5, 1) : 18,
      back: (rows, span) => { for (let y = 14; y <= 40; y++) { const w = y < 20 ? 4 : y < 34 ? 3 : 2; const sh = Math.round(Math.sin(y / 4) * 1); span(y, CX + 14 + sh, CX + 14 + sh + w); } },
      extra: (put) => { for (const [x, y] of [[15, 14], [16, 14], [15, 15], [16, 15]]) put(CX + x, y, '#ef4a55', 1); }
    }),
    twin: () => ({
      top: 3, out: y => y < 18 ? 2 : 1,
      bottom: (dx, a, x) => a < 11.5 ? 17 + (x % 3 === 0 ? 1 : 0) : 22,
      extra: (put, hc, rowHW, span) => {
        for (let y = 20; y <= 40; y++) {
          const w = y < 26 ? 4 : y < 36 ? 3 : 2, sh = Math.round(Math.sin(y / 3));
          span(y, CX - 17 - w + sh, CX - 17 + sh, hc, 1); span(y, CX + 16 - sh, CX + 16 + w - sh, hc, 1);
        }
        for (const x of [-20, -19, -18, -17, 16, 17, 18, 19]) { put(CX + x, 21, '#ef4a55', 1); put(CX + x, 22, '#ef4a55', 1); }
      }
    }),
    bun: () => ({
      top: 3, out: () => 1,
      bottom: (dx, a, x) => a < 10 ? 10 + zig(x, 6, 1) : a < 13 ? 17 : 15,
      extra: (put, hc, rowHW) => { rowHW(-1, 3, hc, 1); rowHW(0, 5, hc, 1); rowHW(1, 5, hc, 1); rowHW(2, 4, hc, 1); }
    }),
    curly: () => ({
      curly: true, top: 2, out: (y, a) => (y >= 4 && y <= 30) ? 3 + ((y >> 1) % 2) : 2,
      bottom: (dx, a, x) => a < 11 ? 15 + zig(x, 3, 2) : a < 17 ? 36 + zig(x, 4, 2) : 32,
      back: (rows) => rows(16, 38, y => 18 + ((y >> 1) % 2))
    })
  };

  global.Minimi = {
    render, encode, decode, sanitize, shade, nearest, hexToRgb, rgbToHex, lab, rgbToHsl,
    SKIN, HAIR, CLOTH, SHOE, HAIR_STYLES, TOP_STYLES, BOTTOM_STYLES, HATS, GLASSES, ITEMS, EXPR,
    DEFAULT_LOOK
  };
})(typeof window !== 'undefined' ? window : globalThis);
