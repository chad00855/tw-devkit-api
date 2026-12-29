# 🇹🇼 TW DevKit API — Taiwan Developer Toolkit

[![CI](https://github.com/chad00855/tw-devkit-api/actions/workflows/ci.yml/badge.svg)](https://github.com/chad00855/tw-devkit-api/actions/workflows/ci.yml)

國際 API 處理不好的台灣規則，一個 API 全部處理：

| 功能 | 端點 |
|---|---|
| 政府辦公日曆（國定假日、補假、**補班日**），2017–2027 | `GET /v1/holidays?year=2027` |
| 單日查詢：是否為工作天 | `GET /v1/day?date=2025-02-08` |
| 區間工作天數 | `GET /v1/business-days?from=2027-02-01&to=2027-02-28` |
| 往後 / 往前推 N 個工作天 | `GET /v1/business-days/add?date=2027-02-03&n=1` |
| 統一編號驗證（含 2023 ÷5 新制） | `GET /v1/validate/tax-id?id=22099131` |
| 身分證 / 新舊式居留證驗證 | `GET /v1/validate/national-id?id=A123456789` |
| 簡轉繁（台灣用語：软件 → 軟體） | `POST /v1/convert` |

📖 文件與 SEO 頁面：https://chad00855.github.io/tw-devkit-api/
🔑 取得 API Key：RapidAPI（免費方案每月 500 次）

## 資料來源

行政院人事行政總處「[中華民國政府行政機關辦公日曆表](https://data.gov.tw/dataset/14718)」，依[政府資料開放授權條款](https://data.gov.tw/license)使用。
GitHub Actions 每月自動抓取更新（[`update-holidays.yml`](.github/workflows/update-holidays.yml)），原始 JSON 位於 [`data/holidays/`](data/holidays/)。

## 本機開發

```bash
npm install
npm test               # Vitest
npm run typecheck
npm run dev            # http://localhost:8080
npm run update-holidays
npm run build-docs     # 產生 docs/（GitHub Pages）
```

設定 `RAPIDAPI_PROXY_SECRET` 環境變數後，`/v1/*` 只接受帶有正確 `X-RapidAPI-Proxy-Secret` 標頭的請求。

## 部署

- **Cloud Run**：`Dockerfile`（`node dist/src/server.js`，監聽 `$PORT`）
- **Cloudflare Workers**：`wrangler.toml`（`src/worker.ts`）

## 隱私

身分證與統編驗證僅在記憶體中計算，不記錄、不儲存任何輸入。

## License

MIT
