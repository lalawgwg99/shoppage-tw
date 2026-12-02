# ShopPage TW — 台灣在地小店 30 秒一頁式手機官網產生器

專為台灣在地小店與代建接案打造的輕量全端專案，採用 **純 HTML5 + Tailwind CSS + 原生 ES6 + Cloudflare Pages Functions + Cloudflare D1**，行動裝置秒開且無任何第三方廣告追蹤 Cookie。

## 核心特色

- **Google Places API (New) 一鍵帶入**：後端代理查詢商家名稱、地址、電話、地圖連結、Google 評分與營業時間，API Key 絕不暴露於前端；未設定金鑰時維持流暢手動填表。
- **台灣在地消費設計**：7 大台灣常見業種主題色、台灣消費須知標籤（低消、LINE Pay、Wi-Fi 插座、全預約制等）、新台幣 `NT$` 等寬數字價目表、無封面照自動生成大字漸層招牌卡。
- **台北時間（Asia/Taipei）即時營業判定**：SSR 與前端同步判斷「營業中 · 今日至 HH:MM」、「尚未營業」、「已打烊」或「今日公休」。
- **確定性快速 Q&A**：4 顆快捷按鈕（價格、營業中、停車交通、訂位須知），嚴格依據店家填寫欄位回覆，絕不捏造資訊。
- **免帳號編輯金鑰與 90 天預約收件匣**：使用 Web Crypto API 產生 `mts_tw_...` 金鑰並以 SHA-256 雜湊儲存；支援標記已處理、匯出含 UTF-8 BOM CSV（Excel 不亂碼）與一鍵下載獨立單頁 HTML。

---

## 本機開發與測試步驟

### 1. 安裝相依套件

```bash
cd shoppage-tw
npm install
```

### 2. 建立 Cloudflare D1 資料庫並更新設定（首次部署時）

```bash
npx wrangler d1 create shoppage-tw-db
```

執行後將終端機回傳的 `database_id` 貼回 `wrangler.toml` 中的：

```toml
[[d1_databases]]
binding = "DB"
database_name = "shoppage-tw-db"
database_id = "請替換為你的實際-database-id"
```

### 3. 初始化本機 D1 資料表與 3 筆台灣範例店家

```bash
npx wrangler d1 execute shoppage-tw-db --local --file=./schema.sql
```

### 4. 啟動本機開發伺服器

```bash
npx wrangler pages dev public --d1=DB=shoppage-tw-db
```

啟動後開啟瀏覽器造訪 `http://127.0.0.1:8788`：
- 首頁：`/`（載入 3 家台灣範例店家）
- 30 秒建站精靈：`/create`（或 `/create.html`）
- 店家手機官網：`/s/lingya-roast`、`/s/muguang-hair`、`/s/kaohsiung-ac-pro`
- 店家管理後台：`/manage`（或 `/manage.html`）

> 本機範例店家測試用編輯金鑰（寫入於 `schema.sql` 種子資料）：
> - `lingya-roast`：`mts_tw_lingya202601`
> - `muguang-hair`：`mts_tw_muguang20261`
> - `kaohsiung-ac-pro`：`mts_tw_acpro2026001`

---

## 設定 Google Places API (New) 金鑰

### 本機開發（`.dev.vars`）

於 `shoppage-tw/` 根目錄建立 `.dev.vars`（已加入 `.gitignore`，切勿提交至版本控制）：

```ini
GOOGLE_PLACES_API_KEY="AIzaSy你的GooglePlacesAPIKey"
```

### 正式部署（Cloudflare Pages Dashboard）

1. 登入 **Cloudflare Dashboard** → 左側選單進入 **Workers & Pages** → 選擇你的 `shoppage-tw` Pages 專案。
2. 切換至 **Settings（設定）** → **Bindings（繫結）**，確認 D1 Database 繫結名稱為 `DB` 並指向 `shoppage-tw-db`。
3. 切換至 **Settings（設定）** → **Variables and Secrets（環境變數與機密）**。
4. 點選 **Add（新增）** → 類型選擇 **Secret（加密機密）**：
   - **Variable name**：`GOOGLE_PLACES_API_KEY`
   - **Value**：填入已啟用 **Places API (New)** 的 Google Cloud API Key
5. 儲存後於 **Deployments** 觸發重新部署即可生效。

---

## 正式環境資料庫初始化與部署

```bash
# 匯入遠端正式 D1 資料表與範例資料
npx wrangler d1 execute shoppage-tw-db --remote --file=./schema.sql

# 部署至 Cloudflare Pages
npx wrangler pages deploy public
```
