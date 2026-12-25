# GitHub-open

全球 GitHub 開源項目自動化分類索引、多維度篩選儀表板與每日更新／修改／刪除追蹤系統。

## 核心功能

- **全領域與科技大廠覆蓋**：每日自動掃描高星開源項目、近 30 日爆發新秀、近 7 日最活躍開源庫，以及 Google / DeepMind、Meta / PyTorch、Microsoft / GitHub、OpenAI、Anthropic、NVIDIA、Apple、AWS、Hugging Face、DeepSeek、Alibaba Qwen、ByteDance、Tencent、Vercel、Cloudflare、Supabase、HashiCorp、Apache、OWASP、Broad Institute 等主要機構官方開源專案。
- **多維度自動分類與篩選**：
  - **科目 (Subject)**：AI / LLM / ML、軟件開發 / 全端、雲端 / DevOps / 基礎設施、網絡安全 / 系統底層、科學研究 / 數據分析、設計 / 生產力 / 商業應用、遊戲 / 圖形與多媒體、區塊鏈 / Web3、教育 / 精選資源。
  - **用途 (Use Case)**：超過 26 個細分應用場景。
  - **公司 / 組織 (Company)** 與機構類型（科技大廠、AI 實驗室、雲端與基礎設施、開源基金會、科研與基金會、資安組織、商業與自動化、開源社群）。
  - **其他維度**：程式語言、開源授權條款、Stars 熱度級別、近期程式碼活躍度、每日變動狀態、存活狀態，支援卡片／資料表檢視及 CSV 匯出。
- **每隔 1 日自動掃描變更偵測**：
  - 透過 `.github/workflows/daily-scan.yml` 每日 `02:00 UTC`（香港時間 `10:00`）自動執行 [`scripts/scan-github.mjs`](scripts/scan-github.mjs)。
  - 精準比對並記錄五類狀態變更：
    - `added`（新增收錄）
    - `updated`（程式碼 Push、新版本 Release 或星數變化）
    - `modified`（描述、標籤、授權條款、官網連結、預設分支或名稱修改）
    - `archived`（專案新封存）
    - `deleted`（專案於 GitHub 返回 404／轉私密／刪除）
  - 每日自動更新 `data/catalog.json`、`data/changelog.json`、`data/summary.json` 與 [`CATALOG.md`](CATALOG.md)，並同步至線上儀表板。
- **全站 GitHub 即時搜尋 & 自訂追蹤**：
  - 內建全站 GitHub 公開專案搜尋，自動即時分類並支援一鍵加入每日追蹤名單。
  - 支援自訂新增單一 Repo、公司組織或 Topic 主題，以及個人收藏與筆記。

## 目錄結構

```text
├── .github/workflows/daily-scan.yml   # 每日自動掃描與同步排程
├── data/
│   ├── catalog.json                   # 最新完整開源分類總庫
│   ├── changelog.json                 # 每日新增 / 更新 / 修改 / 刪除變動日誌
│   └── summary.json                   # 最新一次掃描統計摘要
├── lib/
│   ├── classifier.mjs                 # 多維度自動分類器與 Diff 比對引擎
│   └── catalog-seeds.mjs              # 全領域與大廠探索查詢矩陣
├── scripts/
│   └── scan-github.mjs                # 獨立每日掃描與 Markdown 報告生成器
├── src/                               # 前端多維度篩選儀表板
├── server.js                          # 後端 API 與同步服務
└── CATALOG.md                         # 每日自動更新的分類索引總覽
```

## 本地執行

```bash
# 安裝套件
bun install

# 執行一次完整 GitHub 掃描並產出 data/ 與 CATALOG.md
npm run scan

# 建置前端並啟動服務
npm run build
npm start
```
