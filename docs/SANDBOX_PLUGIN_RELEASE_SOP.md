# EmDash 開源沙盒外掛 (`@plugins.fastblog.cc`) 開發、多語系影片與市集發布標準作業程序 (SOP)

本文件為 `E:\fastblog-plugins` 與 `E:\fastblog-workspace` 之永久標準作業程序（對應 `AGENTS.md` Rule 60 / `.antigravity/rules.md` Rule 61）。凡日後新開發或重大改版任何 EmDash 開源沙盒外掛（MIT License），均須嚴格按以下 **6 大階段** 一次到位交付。

---

## 階段 1：外掛架構、8 國語系 UI 與 EmDash Sandbox 規格合規

1. **零耦合與最小權限（Rule 56）**：
   - 採 MIT 授權、輕量化 BYOK 獨立架構，**嚴禁耦合**任何 FastBlog Pro 原生外掛（`newsletter-superman`、`fastblog-commerce`、`fastblog-lms`、`fastblog-i18n` 等）。
   - 若文件、設定或 UI 提及 `Publit.io` / `Publitio`，一律自然附上聯盟連結 `https://publito.com/?ref=eric-tung32`（Rule 57）。
2. **8 國語系 UI 與互動自學引導（BlockGuideKit）**：
   - 完整支援 **8 國語系**：`zh-TW`, `zh-CN`, `en`, `ja`, `ko`, `es`, `fr`, `de`（零缺鍵、零殘留單一語系硬編碼）。
   - 使用共用 `BlockGuideKit`（`buildGuideKitBlocks(...)`），提供內建導覽清單、步驟引導與零權限外部影片連結 `videoGuideUrl: "https://fastblog.cc/videos/sandbox-<slug>"`。
3. **EmDash Sandbox 與 Block Kit 技術邊界（RFC 0001 / `@emdash-cms/blocks/server`）**：
   - **打包容量硬上限**：解壓後總計 `<= 256 KB`、單檔 `<= 128 KB`、最多 `20` 個檔案、零 Node.js 內建模組。
   - **Manifest (`emdash-plugin.jsonc`)**：
     - `description` 嚴格 `<= 140 graphemes`（建議 `<= 130` 字元）。
     - `keywords` 最多 `5` 個。
     - `mcp.tools.<name>` 使用 `input:`（**禁止** `inputSchema:`），並綁定 `route: "mcp-..."`。
   - **Block Kit 契約**：
     - 外部連結：`elements.link(label, { kind: "external", url }, { appearance: "secondary" })`
     - 程式碼區塊：`blocks.code({ code })`（僅允許 `"ts" | "tsx" | "jsonc" | "bash" | "css"`，禁止 `"html"` / `"csv"`）
     - 表單：`blocks.form({ blockId, submit: { label, actionId }, fields })`（送出事件讀取 `interaction.action_id`）
     - 表格：`blocks.table({ blockId, columns, rows, pageActionId, emptyText })`
4. **本地四合一品質閘門**：
   ```powershell
   pnpm build; pnpm typecheck; pnpm test; pnpm validate; pnpm bundle
   ```

---

## 階段 2：EmDash 市集視覺資產（Icon / Banner / 4 張 UI 截圖）

> **核心鐵律**：EmDash 市集頁面 (`plugins.emdashcms.com`) **不會**渲染 `README.md` 內的圖片，僅顯示 `emdash-plugin.jsonc` 中 `release.artifacts` 宣告的 PDS Blob 媒體。所有圖片必須存放於 `packages/<slug>/images/`（**不可**放進會算入 256 KB 程式碼 tarball 的目錄），由 CLI 自動上傳至 Publisher PDS (`cdn.em-da.sh`)，完全不佔用 256 KB 程式碼配額。

1. **程式化產出品牌 Icon（256×256 PNG）與 Banner（1280×720 PNG）**：
   - 在 `E:\fastblog-plugins\scripts\generate-registry-media.mjs` 註冊新外掛之配色、圖示與標語，執行：
   ```powershell
   node E:\fastblog-plugins\scripts\generate-registry-media.mjs --only=<slug>
   ```
   - 產出：`packages/<slug>/images/icon.png` 與 `packages/<slug>/images/banner.png`。
2. **透過本機沙盒 Harness 錄製 4 張高畫質 UI 截圖（1280×800 PNG）**：
   - 在 `E:\fastblog-plugins\scripts\sandbox-harness\render-studio.mjs`（Port `4399`，記憶體內預先塞入示範資料，零正式環境風險）註冊新外掛之示範狀態與設定。
   - 在 `E:\fastblog-workspace\scripts\video-studio\run-sandbox-suite.mjs` 註冊新外掛之截圖流程（標準 4 張：`01-overview.png` 總覽／儀表板、`02-workspace.png` 表單／核心操作區、`03-guide.png` 互動教學／分頁、`04-preview.png` 前台嵌入預覽或細部設定），執行：
   ```powershell
   node E:\fastblog-workspace\scripts\video-studio\run-sandbox-suite.mjs --only=<slug> --screenshots-only
   ```
   - 每張截圖須為 PNG/JPEG/WebP 且 `<= 1 MiB`（市集允許 1–8 張）。
3. **在 `emdash-plugin.jsonc` 宣告 `release.artifacts`**：
   ```jsonc
   "release": {
     "artifacts": {
       "icon": "./images/icon.png",
       "banner": "./images/banner.png",
       "screenshots": [
         { "file": "./images/01-overview.png", "alt": "..." },
         { "file": "./images/02-workspace.png", "alt": "..." },
         { "file": "./images/03-guide.png", "alt": "..." },
         { "file": "./images/04-preview.png", "alt": "..." }
       ]
     }
   }
   ```

---

## 階段 3：EmDash 市集 5 大 CommonMark 說明文件（`sections`）

> **核心鐵律**：EmDash 市集頁面僅呈現 `sections.{description, installation, faq, security, changelog}`，**嚴格上限為每份 `<= 2,000 graphemes`（且 `<= 20,000 bytes`）**，不支援嵌入 `<video>` 或 `<iframe>`。

在 `packages/<slug>/docs/` 建立 5 份標準 CommonMark Markdown 文件，並於 `emdash-plugin.jsonc` 掛載：
```jsonc
"sections": {
  "description": { "file": "./docs/description.md" },
  "installation": { "file": "./docs/installation.md" },
  "faq": { "file": "./docs/faq.md" },
  "security": { "file": "./docs/security.md" },
  "changelog": { "file": "./docs/changelog.md" }
}
```

- **`docs/description.md`**：頂部顯眼放置教學影片連結：
  `🎬 **Watch the 8-Locale Video Tutorial:** [https://fastblog.cc/videos/sandbox-<slug>](https://fastblog.cc/videos/sandbox-<slug>)`
  接續清楚列點說明痛點、核心特色、8 國語系 UI、AI MCP 工具與開源零鎖定優勢。
- **`docs/installation.md`**：同樣附上 8 國語言影片教學連結、EmDash 安裝步驟、BYOK 金鑰／設定指引與前台嵌入代碼。
- **`docs/faq.md`**：常見問答（含支援語系、BYOK 成本、資料隱私與 MCP 用法）。
- **`docs/security.md`**：宣告零外部追蹤、最小權限清單（`capabilities` / `permissions`）、HMAC/密鑰保護與沙盒邊界。
- **`docs/changelog.md`**：版本更新紀錄。

---

## 階段 4：16:9 英文配音＋8 國語言 CC 字幕教學影片錄製與上架

使用 Playwright Video Studio 搭配本機沙盒 Harness 錄製標準 **16:9** 實戰操作影片（英文 OpenAI TTS 配音 + 8 國 WebVTT CC 字幕：`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `fr`, `de`），自動上傳 Publit.io 並同步至 `https://fastblog.cc/videos/sandbox-<slug>`：

```powershell
$env:NODE_OPTIONS='--use-system-ca'
$env:TTS_PROVIDER='openai'
node E:\fastblog-workspace\scripts\video-studio\run-sandbox-suite.mjs --only=<slug> --publish
```

**關鍵技術防呆規範**：
- `run-sandbox-suite.mjs` 入口已內建 `process.chdir("E:\\fastblog-workspace")`，確保在任何目錄執行都能正確呼叫 `template\node_modules\.bin\wrangler.cmd`。
- Publit.io `public_id` 必須剝除連字號（`videoSlug.replace(/[^a-zA-Z0-9]/g, "")`），而 `fastblog.cc` 網址 Slug 維持 `sandbox-<slug>`。
- 字幕生成採用 `generate8LocaleSubtitles({ sourceLocale: "en", ... })`，自動對齊 8 國 CC 字幕軌與影片標題／簡介。
- 上架後驗證 `https://fastblog.cc/videos/sandbox-<slug>?v=<ts>` 回傳 `HTTP 200 OK`（若先前曾存取 404 導致邊緣快取，透過 Control Plane 清除 CDN 快取）。

---

## 階段 5：雙軌發布至 EmDash Plugin Registry（`@plugins.fastblog.cc`）

> **審核分流機制注意**：
> - `emdash-plugin update-package --yes` 更新的 `sections` 文字說明與套件中繼資料通常會**立即**反映在市集頁面（`Package details: approved`）。
> - `release.artifacts`（Icon、Banner、4 張截圖）屬於版本發佈產物，須等待該版本從 `waiting for checks` 通過自動化審核轉為 **`listing-passed`** 後，才會顯示在 `https://plugins.emdashcms.com/plugins/@plugins.fastblog.cc/<slug>` 上。

### 軌道 A：一般直接發布（新外掛首次上架，或尚未啟用 OIDC 委派之舊外掛）
```powershell
cd E:\fastblog-plugins\packages\<slug>
emdash-plugin publish
emdash-plugin update-package --yes
```

### 軌道 B：Provenance OIDC 委派發布（已綁定 GitHub Actions `.github/workflows/emdash-release.yml` 之外掛）
- **前置強制檢查（Public 公開倉庫要求）**：EmDash Build Provenance Attestation 目前僅支援 **Public 公開 GitHub 倉庫**（Private／Internal 倉庫會在 `Check repository visibility` 步驟直接失敗）。Push Tag 前請務必確認 `isupermantw/fastblog-plugins` 為 **Public** 且 `git ls-files` 不含任何 `.env`／密鑰／憑證檔案。
- 直接執行 `emdash-plugin publish` 會被市集以 Provenance 保護拒絕，請改走 Git Tag 觸發發布流程：
```powershell
cd E:\fastblog-plugins
# 1. 遞增 package.json 與 emdash-plugin.jsonc 的 patch/minor 版本號並 commit
git add .
git commit -m "release(<slug>): v<version> with registry media, docs, and video guide"
git tag <slug>@<version>
$env:GIT_SSH_COMMAND='"C:/Program Files/Git/usr/bin/ssh.exe" -o BatchMode=yes'
git push ssh main
git push ssh <slug>@<version>

# 2. 更新市集 5 大 sections 文字說明
cd E:\fastblog-plugins\packages\<slug>
emdash-plugin update-package --yes
```

### 追蹤審核狀態
```powershell
emdash-plugin info plugins.fastblog.cc <slug> --version <version> --watch
```

---

## 階段 6：旗艦官網 `fastblog.cc` 強制同步（Rule 55）

每次新沙盒外掛發布完成後，**必須於同一次任務中**自動完成官網同步，絕不遺留過時數字：
1. **同步目錄 (`E:\fastblog-workspace\template\src\data\showcase-catalog.ts`)**：補齊外掛 8 語系中繼資料、權限邊界、MCP 工具、EmDash Registry URL、GitHub URL、影片連結與 `guideTranslationGroup`，確認 `SANDBOX_PLUGIN_COUNT` 自動正確加總。
2. **發布 8 國語系 E-E-A-T 教學文章 (`emdash_db_official`)**：發布繁中深度指南（`guide-<slug>`，`translation_group = 'tg_guide_<slug>'`，具作者署名、嚴格單一分類 `tg_cat_sandbox_plugins` 與單一標籤、SEO 摘要、可點擊目錄與 FAQ）並產出全部語系版本。
3. **校正官網商品描述、部署 `blog-official` 並清除受影響之 Cloudflare CDN 快取**。
