#!/usr/bin/env python3
"""把分開的檔案打包成一個 handbook.html（給 Claude 預覽和離線備份用）
   用法：python3 tools/build_single.py 輸出路徑"""
import json, os, re, sys
ROOT = os.path.join(os.path.dirname(__file__), "..")
def rd(p): return open(os.path.join(ROOT, p), encoding="utf-8").read()
h = rd("index.html")
h = h.replace('<link rel="stylesheet" href="css/style.css">', "<style>\n" + rd("css/style.css") + "</style>")
data = {n: json.loads(rd("data/%s.json" % n)) for n in ["trip", "places", "lists", "content", "basemap"]}
import base64
for k, v in data["lists"].get("shopPhoto", {}).items():   # 商品照片內嵌成 data URI，單檔版也看得到
    for j in range(2, len(v)):   # [2] 縮圖、[3] 放大圖
        if v[j].startswith("img/"):
            v[j] = "data:image/jpeg;base64," + base64.b64encode(open(os.path.join(ROOT, v[j]), "rb").read()).decode()
# 頁面裡直接寫的圖片（例如拍照姿勢頁）也內嵌
h = re.sub(r'src="(img/[^"]+\.jpg)"', lambda m: 'src="data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(ROOT, m.group(1)), "rb").read()).decode() + '"', h)
blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
js = "<script>window.__TRIP_DATA__=" + blob + ";</script>\n"
for f in ["api", "logic", "ui"]:
    tag = '<script src="js/%s.js"></script>' % f
    assert tag in h, tag
    h = h.replace(tag, (js if f == "api" else "") + "<script>\n" + rd("js/%s.js" % f).replace("</script", "<\\/script") + "</script>")
out = sys.argv[1] if len(sys.argv) > 1 else "handbook.html"
open(out, "w", encoding="utf-8").write(h)
print("wrote", out, len(h))
