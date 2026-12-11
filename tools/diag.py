import pickle, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from extract import load_white
D = pickle.load(open('/tmp/diag.pkl', 'rb'))
by = {}
for d in D: by.setdefault(d[0], []).append(d)
for path, L in by.items():
    how = L[0][1]
    if how == 'alpha':
        fg = np.asarray(Image.open(path).convert('RGBA'))[..., 3] > 90
    else:
        fg = np.asarray(load_white(path)).min(2) < 225
    H, W = fg.shape
    owner = np.zeros((H, W), np.int16)
    for j, (_, _, cid, oy, ox, m) in enumerate(L):
        sub = owner[oy:oy+m.shape[0], ox:ox+m.shape[1]]; mm = m[:sub.shape[0], :sub.shape[1]]
        sub[mm & (sub == 0)] = j + 1
    lab, n = ndi.label(fg, structure=np.ones((3, 3)))
    for j, (_, _, cid, oy, ox, m) in enumerate(L):
        comps = np.unique(lab[owner == j + 1]); comps = comps[comps > 0]
        if not len(comps): continue
        cm = np.isin(lab, comps)
        lost = cm & (owner == 0)
        shared = cm & (owner > 0) & (owner != j + 1)
        nl, ns = int(lost.sum()), int(shared.sum())
        if nl > 25 or ns > 25:
            ys, xs = np.where(lost | shared)
            print(cid, 'lost', nl, 'other-char', ns, 'at y', ys.min(), ys.max(), 'x', xs.min(), xs.max())
print('--- 주변에 버려진 조각 ---')
for path, L in by.items():
    how = L[0][1]
    fg = (np.asarray(Image.open(path).convert('RGBA'))[..., 3] > 90) if how == 'alpha' else (np.asarray(load_white(path)).min(2) < 225)
    owner = np.zeros(fg.shape, bool)
    for (_, _, cid, oy, ox, m) in L:
        sub = owner[oy:oy+m.shape[0], ox:ox+m.shape[1]]; sub |= m[:sub.shape[0], :sub.shape[1]]
    lab, n = ndi.label(fg & ~owner, structure=np.ones((3, 3)))
    sizes = ndi.sum(fg & ~owner, lab, range(1, n+1)); objs = ndi.find_objects(lab)
    for (_, _, cid, oy, ox, m) in L:
        ys, xs = np.where(m); y0, y1, x0, x1 = oy+ys.min(), oy+ys.max(), ox+xs.min(), ox+xs.max()
        for k in range(n):
            if sizes[k] < 40: continue
            sl = objs[k]
            if sl[0].start > y1 + 4 or sl[0].stop < y0 - 4 or sl[1].start > x1 + 4 or sl[1].stop < x0 - 4: continue
            # 캐릭터 영역과 붙어 있거나 안쪽
            print(cid, 'piece', int(sizes[k]), 'y', sl[0].start, sl[0].stop, 'x', sl[1].start, sl[1].stop)
