import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def load_white(path):
    im = Image.open(path)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im)
    return im.convert('RGB')

def runs(v, gap):
    idx = np.where(v > 0)[0]
    if not len(idx): return []
    out = []; s = idx[0]; p = idx[0]
    for i in idx[1:]:
        if i - p > gap: out.append((s, p + 1)); s = i
        p = i
    out.append((s, p + 1)); return out

def boxes(path, ymax_frac, min_h, gap_r=4, gap_c=3):
    im = load_white(path); a = np.asarray(im).astype(int)
    H, W = a.shape[:2]
    m = a.min(axis=2) < 236
    m[int(H * ymax_frac):] = False
    res = []
    for r0, r1 in runs(m.sum(axis=1), gap_r):
        if r1 - r0 < min_h: continue
        band = m[r0:r1]
        for c0, c1 in runs(band.sum(axis=0), gap_c):
            if c1 - c0 < 25: continue
            sub = m[r0:r1, c0:c1]
            ys = np.where(sub.any(axis=1))[0]
            res.append((r0 + ys[0], c0, r0 + ys[-1] + 1, c1))
    return im, res

if __name__ == '__main__':
    for path, ymf, mh in [('ref1_parts_basic.png', 0.64, 150), ('ref2_parts_full.png', 0.42, 120), ('ref3_winter_clothes.png', 0.5, 120)]:
        im, bxs = boxes(path, ymf, mh)
        print(path, len(bxs), sorted(set((b[2]-b[0])//10*10 for b in bxs)), sorted(set((b[3]-b[1])//10*10 for b in bxs)))

def grid_boxes(path, ymax_frac, ncols, min_h=120):
    """칸이 붙어 있는 시트: 줄마다 같은 폭 ncols칸으로 나눈 뒤, 칸 가운데 덩어리만 남김"""
    im = load_white(path); a = np.asarray(im).astype(int)
    H, W = a.shape[:2]
    m = a.min(axis=2) < 236
    m[int(H * ymax_frac):] = False
    res = []
    for r0, r1 in runs(m.sum(axis=1), 4):
        if r1 - r0 < min_h: continue
        cw = W / ncols
        for k in range(ncols):
            c0, c1 = int(k * cw), int((k + 1) * cw)
            sub = m[r0:r1, c0:c1]
            lab, n = ndi.label(ndi.binary_dilation(sub, iterations=1))
            if n == 0: continue
            sizes = ndi.sum(sub, lab, range(1, n + 1))
            keep = np.zeros_like(sub)
            big = np.argmax(sizes) + 1
            for j in range(1, n + 1):
                if j == big or sizes[j - 1] > sizes.max() * 0.15:
                    keep |= (lab == j) & sub
            ys, xs = np.where(keep)
            res.append((r0 + ys.min(), c0 + xs.min(), r0 + ys.max() + 1, c0 + xs.max() + 1, keep[ys.min():ys.max()+1, xs.min():xs.max()+1]))
    return im, res

def blob_boxes(path, ymax_frac, min_h=120, rel=0.25):
    """배경이 투명한(또는 흰) 시트: 줄마다 큰 덩어리 = 캐릭터 하나. 하트·음표 같은 작은 장식은 버림"""
    im = load_white(path); a = np.asarray(im).astype(int)
    H, W = a.shape[:2]
    m = a.min(axis=2) < 236
    m[int(H * ymax_frac):] = False
    res = []
    for r0, r1 in runs(m.sum(axis=1), 6):
        if r1 - r0 < min_h: continue
        band = m[r0:r1]
        lab, n = ndi.label(ndi.binary_dilation(band, iterations=2))
        sizes = ndi.sum(band, lab, range(1, n + 1))
        for j in np.argsort([ndi.find_objects(lab)[k][1].start for k in range(n)]):
            if sizes[j] < sizes.max() * rel: continue
            keep = (lab == j + 1) & band
            ys, xs = np.where(keep)
            res.append((r0 + ys.min(), xs.min(), r0 + ys.max() + 1, xs.max() + 1, keep[ys.min():ys.max()+1, xs.min():xs.max()+1]))
    return im, res
