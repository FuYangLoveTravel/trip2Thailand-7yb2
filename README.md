# Fuka & Hannah 泰國旅遊手冊

曼谷・大城・華欣，2026/12/25～2027/01/03。

## 檔案分工

| 層 | 檔案 | 負責什麼 |
|---|---|---|
| 畫面（前端） | `index.html` | 頁面骨架：封面、各頁標題與固定說明文字 |
| | `css/style.css` | 樣式、動畫（尊重「減少動態效果」） |
| | `js/ui.js` | 把資料畫成頁面、翻頁、地圖、篩選、打勾 |
| 邏輯 | `js/logic.js` | 曼谷時間換算、現在進行到哪一站、分類、交通標籤、門票加總（純計算，不碰畫面） |
| 服務 | `js/api.js` | 資料從哪裡讀、打勾存到哪裡。之後接後端只改這個檔案 |
| 資料 | `data/trip.json` | 10 天行程、住宿、訂位、Dress code、城市 |
| | `data/places.json` | 座標、Google 地圖搜尋名稱、拍照提示、景點對應 |
| | `data/lists.json` | 行李清單、採購清單、泰語短句 |
| | `data/content.json` | 景點故事、必吃清單 |
| | `data/basemap.json` | 離線底圖（Natural Earth） |
| 工具 | `tools/check.py` | 資料檢查（日期連續、時間順序、座標、景點對應、不能放護照號碼） |
| | `tools/build_single.py` | 打包成單一 HTML 檔 |
| | `.github/workflows/check.yml` | 每次推上 GitHub 自動跑資料檢查 |
| App | `manifest.webmanifest`、`icons/`、`sw.js` | 加到主畫面、離線瀏覽 |
| 隱私 | `robots.txt` | 請搜尋引擎不要收錄 |

## 改內容

只改 `data/*.json`，畫面會自動跟著變。改完可以先跑 `python3 tools/check.py`。

## 本機預覽

```
python3 -m http.server 8000
```
打開 http://localhost:8000 ，網址加 `?now=2026-12-27T14:05` 可以模擬旅行中的某個時間。
