# 國小402班國語科 AI 智慧互動學習網站

本專案採用「**網站程式與教材資料分離**」的固定公版架構：網站版面、動畫、互動引擎與遊戲機制只建立一次，整學期新增課程時只需提供課文 PDF、產生對應的 `data/lessonXX.json` 並更新 `data/lessons.json` 即可擴充，無須修改核心程式。

## 專案資料夾架構

```text
國語AI智慧互動教材/
├── index.html
├── README.md
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── images/
│   │   ├── mascot-lele.svg
│   │   ├── mascot-wenwen.svg
│   │   ├── mascot-qiqi.svg
│   │   ├── lesson01-theme.svg
│   │   └── lesson02-theme.svg
│   └── js/
│       ├── app.js
│       ├── lessonEngine.js
│       ├── quizEngine.js
│       ├── matchingEngine.js
│       └── progress.js
├── data/
│   ├── lessons.json
│   ├── lesson01.json
│   └── lesson02.json
├── source_pdfs/
│   └── README.txt
└── drafts/
    └── lesson_analysis/
        └── lesson_analysis_template.md
```

## 網站功能特色

- **3D Q版樂高積木 × 莫蘭迪柔和漸層設計**：支援電腦、平板（橫向/直向）與手機觸控操作，提供「減少動畫」無障礙切換。
- **首頁課程地圖與儀表板**：自動讀取 `data/lessons.json` 產生課程卡片，區分「已開放」與「待解鎖／尚未開放」課程，整合學習星星、徽章牆、學期進度、最近學習課程與錯題複習本。
- **每課固定六大學習單元**：
  1. **課文導讀**：自然段呈現、主題插畫、重要語句標示與賞析、段落導讀提示。
  2. **意義段探索**：歸納意義段、核心概念、主要內容、段落關聯與段落分類練習。
  3. **深層文意挑戰**：每課 16 題四選一選擇題（A 基礎理解、B 意義段理解、C 深層推論、D 全文統整各 4 題），採 2 次作答機會＋第一層提示＋迷思解析＋課文依據。
  4. **文義摘要配對**：支援滑鼠拖曳與平板點選配對，即時回饋與詳細解析。
  5. **綜合闖關**：結合是非題、選擇題、段落排序題等關卡，完成可獲得課程專屬勳章。
  6. **學習成果**：統計完成度、正確率、各難度層級表現、需加強的意義段與錯題紀錄，並提供不扣減原本紀錄的「重新挑戰」功能。

## 本機預覽與 GitHub Pages 部署

> ⚠️ **注意**：因網站使用 `fetch()` 讀取 `data/*.json`，請勿直接雙擊 `index.html`（`file://` 協定會被瀏覽器 CORS 阻擋），請透過 HTTP 伺服器預覽。

### 本機 HTTP 預覽

在 `國語AI智慧互動教材/` 目錄下執行任一指令：

```bash
# 使用 Python
python -m http.server 8000

# 或使用 Node.js
npx serve .
```

接著在瀏覽器開啟 `http://localhost:8000`。

### GitHub Pages 部署

1. 將 `國語AI智慧互動教材/` 內所有檔案推送到 GitHub Repository（確保所有相對路徑與檔名大小寫一致）。
2. 前往 Repository 的 **Settings → Pages**，選擇對應分支與根目錄（或 `/docs`）即可靜態部署。

## 新增課程標準流程

1. 將新課文 PDF 放入 `source_pdfs/`。
2. 依課文內容產出 `drafts/lesson_analysis/` 分析草稿（若有無法辨識的掃描或圖片文字，先列出待教師確認事項）。
3. 依統一欄位格式建立 `data/lessonXX.json`。
4. 更新 `data/lessons.json`，將該課 `status` 設為 `"available"` 並填入 `dataFile`。

## 學習進度儲存說明

本系統使用瀏覽器 `localStorage` 保存各課進度、星星、徽章與錯題紀錄，**僅保存於同一瀏覽器及裝置上，不具備跨裝置雲端同步功能**。首頁與導覽列提供「清除資料」功能，執行前會跳出確認視窗。
