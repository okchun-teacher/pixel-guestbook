import numpy as np, json
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from extract import boxes, grid_boxes, blob_boxes, refine_by_alpha, extra_blob
from matte import matte, matte_native, downscale

TARGET = 180  # 기준 키(px) — 선명한 휴대폰 화면에 맞춤
# (파일, 캐릭터 영역 아래 끝 비율, 최소 키, 기호, 누끼 방식)
#  'alpha' = 선생님이 배경을 지워서 보낸 투명 파일의 투명도를 그대로 사용
#  'white' = 흰 배경에서 직접 오려 냄 (투명 파일이 없는 시트, 흰 스티커 테두리를 떼야 하는 시트)
sheets = [('ref1_parts_basic.png', 0.64, 150, 'a', 'white'), ('ref2_parts_full.png', 0.42, 120, 'b', 'alpha'),
          ('ref3_winter_clothes_t.png', 0.5, 100, 'c', 'alpha'), ('ref4_winter_more.png', 0.53, 12, 'd', 'alpha'),
          ('ref5_boys_pixel.png', 0.795, 0, 'e', 'alpha'), ('ref6_boys_illust.png', 0.795, 0, 'f', 'white'),
          ('ref7_boys_casual.png', 1.0, 0, 'g', 'alpha'), ('ref8_girls_keyed.png', 1.0, 0, 'h', 'alpha')]   # h: 초록 배경을 key_sheet로 지운 파일

def skin_like(p):
    r, g, b = p[..., 0], p[..., 1], p[..., 2]
    y = 0.299*r + 0.587*g + 0.114*b
    cb = 128 - 0.168736*r - 0.331264*g + 0.5*b
    cr = 128 + 0.5*r - 0.418688*g - 0.081312*b
    return (y > 120) & (cr > 135) & (cr < 175) & (cb > 85) & (cb < 128)

def dominant(px, k=3):
    if len(px) < 8: return None
    px = px.astype(float)
    order = np.argsort(px.sum(1)); c = px[order[np.linspace(0, len(px)-1, k).astype(int)]].copy()
    for _ in range(10):
        d = ((px[:, None, :] - c[None]) ** 2).sum(-1); lab = d.argmin(1)
        for j in range(k):
            if (lab == j).any(): c[j] = px[lab == j].mean(0)
    cnt = np.bincount(lab, minlength=k)
    return c[cnt.argmax()].round().astype(int).tolist(), cnt.max() / len(px)

items = []
DIAG = []
for path, ymf, mh, tag, how in sheets:
    native = np.asarray(Image.open(path).convert('RGBA')) if how == 'alpha' else None
    if tag in 'defgh':
        im, gb = grid_boxes(path, ymf, mh) if tag == 'd' else blob_boxes(path, ymf)
        bxs = [g[:4] for g in gb]; keeps = [g[4] for g in gb]
        if tag == 'd':   # 아래쪽 줄 왼쪽에 따로 있는 한 명 추가 (d49)
            b49, k49 = extra_blob(native[..., 3], int(native.shape[0] * 0.52), int(native.shape[1] * 0.1))
            bxs.append(b49); keeps.append(k49)
        if native is not None:   # 칸 경계에서 잘리던 머리카락 살리기
            bxs, keeps = refine_by_alpha(native[..., 3], bxs, keeps)
            refined = True
        else: refined = False
    else:
        im, bxs = boxes(path, ymf, mh); keeps = [None] * len(bxs); refined = False
    a = np.asarray(im).astype(int)
    hs = sorted(b[2]-b[0] for b in bxs); med = hs[len(hs)//2]
    k = TARGET / med
    for i, (y0, x0, y1, x1) in enumerate(bxs):
        if native is not None:      # 투명 파일: 투명도 그대로
            pad = 6
            ya, xa = max(0, y0-pad), max(0, x0-pad)
            crop = native[ya:y1+pad, xa:x1+pad]
            keep = None
            if keeps[i] is not None:
                kk0 = np.zeros(crop.shape[:2], bool)
                kk0[y0-ya:y1-ya, x0-xa:x1-xa] = ndi.binary_fill_holes(keeps[i])
                keep = kk0 if refined else ndi.binary_dilation(kk0, iterations=4)
            rgba = matte_native(crop, keep, rel=0.12 if refined else 0.02)   # 몸에서 떨어져 떠 있는 조각은 버림
        else:
            pad = 3
            if keeps[i] is not None:   # 옆 칸에서 넘어온 머리카락·장식은 지움 (캐릭터 안쪽 흰 부분은 살림)
                keeps[i] = ndi.binary_fill_holes(keeps[i])
                src = np.full_like(a, 255); src[y0:y1, x0:x1][keeps[i]] = a[y0:y1, x0:x1][keeps[i]]
            else: src = a
            crop = src[max(0, y0-pad):y1+pad, max(0, x0-pad):x1+pad]
            rgba = matte(crop, pockets=(tag == 'a'))
        oy, ox = max(0, y0-pad), max(0, x0-pad)
        DIAG.append((path, how, f'{tag}{i+1:02d}', oy, ox, rgba[..., 3] > 0))
        sp = Image.fromarray(rgba, 'RGBA')
        sp = sp.crop(sp.getbbox())
        kk = min(k, 1.0)                     # 원본보다 키우지는 않음 (흐려지지 않게) → 화면에서 키움
        small = downscale(np.asarray(sp), kk) if kk < 1 else sp
        u = round(k / kk, 4)                 # 화면에서 키울 배율
        # 특징 (원본 크기에서)
        S = np.asarray(sp).astype(int); H, W = S.shape[:2]; vis = S[..., 3] > 0; rgb = S[..., :3]
        notskin = ~skin_like(rgb); notwhite = rgb.min(2) < 235
        def region(ya, yb, xa, xb, extra=None):
            m = vis.copy(); m[:int(H*ya)] = False; m[int(H*yb):] = False; m[:, :int(W*xa)] = False; m[:, int(W*xb):] = False
            m &= notskin
            if extra is not None: m &= extra
            return rgb[m]
        hair = dominant(region(0.03, 0.30, 0.15, 0.85, notwhite))
        hair_c = np.array(hair[0]) if hair else np.array([40, 30, 30])
        side = np.concatenate([region(0.40, 0.62, 0.0, 0.2), region(0.40, 0.62, 0.8, 1.0)])
        long_frac = float((np.abs(side - hair_c).sum(1) < 70).mean()) if len(side) else 0.0
        top = dominant(region(0.50, 0.66, 0.28, 0.72))
        bottom = dominant(region(0.76, 0.86, 0.25, 0.75))
        items.append(dict(id=f'{tag}{i+1:02d}', img=small, u=u, hair=hair[0] if hair else None, long=round(long_frac, 2),
                          top=top[0] if top else None, bottom=bottom[0] if bottom else None))

# 머리 길이·안경·모자 (그림을 보고 직접 붙인 값)
TAGS_L = set("""a01 a02 b01 b03 b05 b07 b09 b11 b13 b15 b17 b19 c02 c04 c06 c08 c10 c11 c13 c15 c17 c19 c22 c24 c26 c28 c30 d01 d02 d03 d05 d06 d07 d08 d09 d10 d11 d12 d13 d14 d15 d16 d17 d18 d19 d21 d23 d24 d25 d27 d28 d30 d31 d33 d36 d37 d38 d39 d43 d46 d47 d48 h03 h06 h07 h08 h10 h11 h12""".split())
TAGS_M = set("""a03 d29 d34 d40 d42 g04 h01 h02 h04 h09""".split()); TAGS_GL = ['b12', 'e06', 'f06', 'g02', 'h04']; TAGS_HAT = ['b11', 'b14', 'c02', 'c08', 'c11', 'c14', 'c19', 'c23', 'c24', 'd11', 'd25', 'd40', 'd42', 'd46', 'd47', 'e05', 'e07', 'e08', 'f05', 'f07', 'f08', 'g01', 'g07', 'h01', 'h05', 'h12']
for it in items:
    i = it['id']; it['len'] = 'L' if i in TAGS_L else 'M' if i in TAGS_M else 'S'
    it['gl'] = 1 if i in TAGS_GL else 0; it['hat'] = 1 if i in TAGS_HAT else 0; it.pop('long', None)

# 아틀라스 묶기
pad = 2; maxw = 2048; x = y = 0; rowh = 0
for it in items:
    w, h = it['img'].size
    if x + w + pad > maxw: x = 0; y += rowh + pad; rowh = 0
    it['x'], it['y'] = x, y; x += w + pad; rowh = max(rowh, h)
AH = y + rowh
atlas = Image.new('RGBA', (maxw, AH), (0, 0, 0, 0))
for it in items: atlas.paste(it['img'], (it['x'], it['y']))
atlas.save('minimi_atlas.png', optimize=True)
meta = [{k: v for k, v in it.items() if k != 'img'} | {'w': it['img'].size[0], 'h': it['img'].size[1]} for it in items]
json.dump(meta, open('minimi_meta.json', 'w'), ensure_ascii=False)
# 확인용 시트 (번호)
cols = 16; cw, ch = 80, 150
sheet = Image.new('RGB', (cols*cw, ((len(items)+cols-1)//cols)*ch), (120, 190, 90))
d = ImageDraw.Draw(sheet)
for i, it in enumerate(items):
    cx, cy = (i % cols)*cw, (i//cols)*ch
    im2 = it['img']; sheet.paste(im2, (cx + (cw-im2.size[0])//2, cy + ch - 18 - im2.size[1]), im2)
    d.text((cx+3, cy+ch-15), f"{it['id']} {it['len']}", fill=(0, 0, 0))
    for j, key in enumerate(['hair', 'top', 'bottom']):
        if it[key]: d.rectangle([cx+3+j*10, cy+3, cx+11+j*10, cy+11], fill=tuple(it[key]), outline=(0, 0, 0))
sheet.save('check_sheet.png')
print(len(items), 'atlas', atlas.size)

import pickle; pickle.dump(DIAG, open('/tmp/diag.pkl', 'wb'))
