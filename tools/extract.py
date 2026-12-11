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

def refine_by_alpha(alpha, bxs, keeps, lo=8):
    """투명 파일로 캐릭터 영역을 다시 나눔: 각 캐릭터 몸통에서 시작해 이어진 부분을 넓혀 감.
    칸 경계를 넘어간 머리카락도 원래 주인에게 붙고, 이웃과 붙은 곳에서만 나뉨"""
    from skimage.segmentation import watershed
    H, W = alpha.shape
    markers = np.zeros((H, W), np.int32)
    for i, ((y0, x0, y1, x1), k) in enumerate(zip(bxs, keeps)):
        seed = ndi.binary_erosion(k, iterations=3)
        if seed.sum() < 50: seed = k
        markers[y0:y1, x0:x1][seed & (markers[y0:y1, x0:x1] == 0)] = i + 1
    mask = alpha > lo
    lab = watershed(np.zeros((H, W), np.uint8), markers, mask=mask)
    out_b, out_k = [], []
    for i in range(len(bxs)):
        reg = lab == i + 1
        ys, xs = np.where(reg)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        out_b.append((y0, x0, y1, x1)); out_k.append(reg[y0:y1, x0:x1])
    return out_b, out_k

def extra_blob(alpha, y_from, x_to, thr=90):
    """시트 아래쪽에 따로 있는 캐릭터 한 명 (가장 큰 덩어리)"""
    m = alpha > thr; m[:y_from] = False; m[:, x_to:] = False
    lab, n = ndi.label(m, structure=np.ones((3, 3)))
    sz = ndi.sum(m, lab, range(1, n + 1)); j = int(np.argmax(sz)) + 1
    ys, xs = np.where(lab == j)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return (y0, x0, y1, x1), (lab == j)[y0:y1, x0:x1]
