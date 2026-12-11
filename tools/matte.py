"""흰 배경 미니미를 깨끗하게 오려 내기
1) 테두리에 닿은 흰 영역 + 막힌 틈의 평평한 흰 영역 = 배경
2) 배경과 맞닿은 1~2px 가장자리는 '흰색이 섞인 정도'를 계산해 반투명으로 (흰 테두리 제거)
3) 반투명 가장자리의 색은 바로 안쪽 윤곽선 색으로 바꿈"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def matte(crop, keep=None, pockets=False):
    c = crop.astype(float)
    mn, mx = c.min(2), c.max(2)
    near_white = (mn >= 238) & (mx - mn <= 16)
    lab, n = ndi.label(near_white, structure=np.ones((3, 3)) if pockets else None)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # 막힌 틈 (팔과 몸 사이 등): 꽤 넓고 아주 평평한 흰 영역
    # 배경 흰색(253~255, 색 차이 거의 없음)이면서, 둘레가 진한 윤곽선으로 둘러싸인 영역만 배경으로 봄
    # (흰 옷 안쪽의 밝은 부분은 둘레가 밝은 그림자색이라 걸러짐)
    flat_white = (mn >= 252) & (mx - mn <= 3)
    lab2, n2 = ndi.label(flat_white & ~bg)
    lum = 0.299 * c[..., 0] + 0.587 * c[..., 1] + 0.114 * c[..., 2]
    for j in range(1, n2 + 1):
        reg = lab2 == j
        if reg.sum() < 30: continue
        ring = ndi.binary_dilation(reg, iterations=1) & ~reg
        if ring.sum() and np.median(lum[ring]) < 140: bg |= reg
    if pockets:
        # 곱슬머리 사이에 갇힌 작은 흰 틈 (흰 점처럼 남던 것): 둘레가 진한 머리색이면 배경
        pw = (mn >= 222) & (mx - mn <= 22) & ~bg
        lab3, n3 = ndi.label(pw, structure=np.ones((3, 3)))
        for j in range(1, n3 + 1):
            reg = lab3 == j
            if reg.sum() > 120: continue
            ring = ndi.binary_dilation(reg, iterations=2) & ~reg & ~bg
            if ring.sum() and np.median(lum[ring]) < 150: bg |= reg
    if keep is not None: bg |= ~keep
    fg = ~bg
    core = ndi.binary_erosion(fg, iterations=2)                  # 확실한 안쪽
    if core.sum() < 10: core = fg
    # 가장 가까운 안쪽 픽셀 색
    _, (iy, ix) = ndi.distance_transform_edt(~core, return_indices=True)
    F = c[iy, ix]
    L = lambda a: 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    band = (ndi.binary_dilation(bg, iterations=3) & fg) | (ndi.binary_dilation(fg, iterations=1) & bg)
    alpha = np.where(fg, 1.0, 0.0)
    # 흰 배경과 섞인 정도: 채널마다 (255-현재)/(255-안쪽색) 중 가장 큰 값
    dF = np.maximum(255 - F, 1); dC = np.clip(255 - c, 0, 255)
    a_est = np.clip((dC / dF).max(2), 0, 1)
    # 아주 밝은 옷(흰 패딩 등) 가장자리는 계산이 불안정하므로 원래 판정 유지
    stable = (255 - F).max(2) > 30
    alpha = np.where(band & stable, a_est, alpha)
    alpha = np.where(band & ~stable & fg, 1.0, alpha)
    rgb = np.where(band[..., None], F, c)
    alpha[alpha < 0.08] = 0
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    return out

def downscale(rgba, k):
    im = Image.fromarray(rgba, 'RGBA')
    w, h = im.size
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    return im.convert('RGBa').resize((nw, nh), Image.LANCZOS).convert('RGBA')

def matte_native(rgba, keep=None, min_a=24, speck=40, rel=0.02):
    """배경을 이미 지운(투명) 파일: 그 투명도를 그대로 쓰고, 희미한 잡티·떨어진 작은 점만 정리"""
    a = rgba.astype(float).copy()
    al = a[..., 3]
    al[al < min_a] = 0
    if keep is not None:
        al[~keep] = 0
    solid = al > 0
    lab, n = ndi.label(solid, structure=np.ones((3, 3)))
    if n > 1:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        big = sizes.max()
        for j in range(n):
            if sizes[j] < max(speck, big * rel):
                al[lab == j + 1] = 0
    if rel > 0.05:   # 진한 부분 기준으로도 한 번 더: 옅은 테두리로만 이어진 떠 있는 조각 제거
        strong = al > 100
        lab, n = ndi.label(strong, structure=np.ones((3, 3)))
        if n > 1:
            sizes = ndi.sum(strong, lab, range(1, n + 1)); big = sizes.max()
            drop = np.isin(lab, [j + 1 for j in range(n) if sizes[j] < big * 0.12])
            keepmain = ndi.binary_dilation(strong & ~drop, iterations=3)
            al[(ndi.binary_dilation(drop, iterations=3) & ~keepmain) | drop] = 0
    a[..., 3] = al
    a[al == 0, :3] = 0
    return np.clip(a, 0, 255).astype(np.uint8)

def key_sheet(rgb, key, t_bg=34, t_hole=40, band=2):
    """단색(초록 등) 배경 시트를 투명 시트로: 바깥과 이어진 배경색 + 막힌 틈의 배경색을 지우고,
    가장자리는 배경색이 섞인 정도만큼 반투명으로, 색은 바로 안쪽 색으로 바꿔 초록 테두리를 없앰"""
    c = rgb.astype(float); K = np.array(key, float)
    d = np.sqrt(((c - K) ** 2).sum(2))
    near = d < t_bg
    lab, n = ndi.label(near, structure=np.ones((3, 3)))
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    lab2, n2 = ndi.label((d < t_hole) & ~bg)
    if n2:
        sz = ndi.sum(np.ones_like(d), lab2, range(1, n2 + 1))
        bg |= np.isin(lab2, [j + 1 for j in range(n2) if sz[j] >= 3])
    # 초록이 섞인 작은 부분 (곱슬머리 사이 틈, 가장자리): 큰 초록 덩어리(초록 옷·민트 머리)는 제외
    mxc, mnc = c.max(2), c.min(2); chroma = mxc - mnc
    r_, g_, b_ = c[..., 0], c[..., 1], c[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (g_ - b_), 2 * r_ - g_ - b_)) % 360
    greenish = (hue > 50) & (hue < 170) & (chroma > 18) & (mxc > 70) & ~bg
    lab3, n3 = ndi.label(greenish, structure=np.ones((3, 3)))
    spill = np.zeros_like(greenish)
    if n3:
        sz = ndi.sum(greenish, lab3, range(1, n3 + 1))
        spill = np.isin(lab3, [j + 1 for j in range(n3) if sz[j] < 300])
    fg = ~bg
    core = ndi.binary_erosion(fg, iterations=band) & ~spill
    _, (iy, ix) = ndi.distance_transform_edt(~core, return_indices=True)
    F = c[iy, ix]
    edge = (ndi.binary_dilation(bg, iterations=band + 1) & fg) | (ndi.binary_dilation(fg, iterations=1) & bg) | spill
    FK = F - K; CK = c - K
    a_est = np.clip((CK * FK).sum(2) / np.maximum((FK ** 2).sum(2), 1), 0, 1)
    alpha = np.where(fg, 1.0, 0.0)
    alpha = np.where(edge, a_est, alpha)
    alpha[alpha < 0.08] = 0
    rgb2 = np.where(edge[..., None], F, c)
    # 배경 가까이의 어두운 초록빛 윤곽선(그림 자체에 초록이 묻은 것)은 초록기를 뺌
    r2, g2, b2 = rgb2[..., 0], rgb2[..., 1], rgb2[..., 2]
    zone = ndi.binary_dilation(bg, iterations=6) & (alpha > 0) & (rgb2.max(2) <= 95) & (g2 > np.maximum(r2, b2) + 4)
    rgb2[..., 1] = np.where(zone, np.maximum(r2, b2) + 2, g2)
    return np.dstack([np.clip(rgb2, 0, 255), alpha * 255]).astype(np.uint8)
