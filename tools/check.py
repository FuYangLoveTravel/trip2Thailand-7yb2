#!/usr/bin/env python3
"""資料檢查：每次推上 GitHub 會自動跑；也可以在本機執行 python3 tools/check.py"""
import json, re, sys, os
from datetime import date, timedelta
ROOT = os.path.join(os.path.dirname(__file__), "..")
def load(n): return json.load(open(os.path.join(ROOT, "data", n + ".json"), encoding="utf-8"))
trip, places, lists, content = load("trip"), load("places"), load("lists"), load("content")
err = []
def bad(m): err.append(m)

days = trip["days"]
d0 = date(*map(int, days[0]["date"].split("-")))
for i, d in enumerate(days):
    tag = "Day %d" % (i + 1)
    if d["date"] != str(d0 + timedelta(days=i)): bad(tag + " 日期不連續：" + d["date"])
    for k in ("title", "city", "items"):
        if k not in d: bad(tag + " 少了欄位 " + k)
    if d.get("city") not in trip["city"]: bad(tag + " 城市代碼不存在：%s" % d.get("city"))
    if d.get("hotel") and d["hotel"] not in trip["hotels"]: bad(tag + " 住宿代碼不存在：" + d["hotel"])
    last = -1
    for it in d.get("items", []):
        t = it.get("t", "")
        if not re.fullmatch(r"\d\d:\d\d", t): bad("%s %s 時間格式錯誤" % (tag, it.get("p"))); continue
        m = int(t[:2]) * 60 + int(t[3:]) - (60 if it.get("tz") == 8 else 0)
        if m < last: bad("%s %s %s 時間比上一站早" % (tag, t, it.get("p")))
        last = m
        if not it.get("p"): bad(tag + " " + t + " 沒有地點名稱")
        if it.get("fee") and not isinstance(it["fee"], int): bad(tag + " " + t + " 門票要是數字")
        q = it.get("q")
        if q and q in places["spotOf"]:
            sid = places["spotOf"][q][5:]
            if not any(c["id"] == sid for r in content["spots"] for c in r["spots"]): bad("景點故事不存在：" + sid)
for q, ll in places["latlng"].items():
    if not (5 <= ll[0] <= 21 and 97 <= ll[1] <= 106): bad("座標不在泰國範圍：" + q)
if len(trip["dresscode"]) != len(days): bad("Dress code 天數和行程天數不同")
for o in trip["dresscode"]:
    if not 1 <= len(o.get("dc", [])) <= 2: bad(o["d"] + " Dress code 顏色要 1～2 個")
ids = [c["id"] for r in content["spots"] for c in r["spots"]]
if len(ids) != len(set(ids)): bad("景點 id 重複")
for n in [x[0] for g in lists["shopping"] for x in g["items"]]:
    if n not in lists["shopPhoto"]: bad("採購項目沒有圖片設定：" + n)
blob = json.dumps([trip, places, lists, content], ensure_ascii=False)
if re.search(r"\b[A-Z]{1,2}\d{7,8}\b", blob): bad("疑似護照號碼，請不要放進資料")
if err:
    print("資料檢查失敗：\n- " + "\n- ".join(err)); sys.exit(1)
print("資料檢查通過：%d 天、%d 個行程點、%d 個景點" % (len(days), sum(len(d["items"]) for d in days), len(ids)))
