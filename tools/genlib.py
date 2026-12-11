import json, re
meta = json.load(open('minimi_meta.json'))
raw = [[m['id'], m['x'], m['y'], m['w'], m['h'], m['hair'], m['top'], m['bottom'], m['len'], m['gl'], m['hat'], m['u']] for m in meta]
p = '/home/claude/app/lib.js'; s = open(p).read()
s = re.sub(r"  const RAW = .*?;\n", lambda _: "  const RAW = " + json.dumps(raw, separators=(',', ':')) + ";\n", s, count=1)
open(p, 'w').write(s)
print(len(raw))
