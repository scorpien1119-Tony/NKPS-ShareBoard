# 🍌 NKPS ShareBoard

一個輕量、可愛、免登入即可掃碼使用的 **Padlet 風格課堂互動留言牆**，採用 **Nano Banana × 粉彩手帳便條風** 視覺設計，並預先準備好 **Google Cloud Run + Cloud Firestore** 部署架構。

![NKPS ShareBoard Logo](public/assets/logo-banana.png)

## ✨ 主要功能

- **多主題看板管理**：每個看板皆有獨立網址（`/b/:boardId`）與專屬 QR Code，首頁可切換與管理所有主題牆。
- **掃碼即用・學生免登入**：輸入座號／班級、暱稱與挑選可愛 Nano Banana 像素頭像即可發文與留言，裝置自動記住身份，並可編輯／刪除自己的貼文。
- **精簡版便利貼卡片**：單張圖片（支援手機拍照／相簿、拖曳、貼上，前端自動壓縮為 WebP）＋文字說明＋愛心按讚＋卡片內即時留言。
- **投影機友善 QR Code 分享**：一鍵開啟高對比大尺寸 QR Code、複製連結、下載拍立得風格 QR PNG 圖檔。
- **即時自動更新（SSE）**：學生送出貼文、留言或按讚，投影幕免重新整理立即同步顯示。
- **搜尋與排序**：支援關鍵字搜尋姓名／座號／內容／留言，並可依最新、最舊、座號或愛心數排序。
- **老師管理模式**：管理密碼保護（環境變數 `ADMIN_PIN`），支援建立／編輯／刪除看板、**置頂貼文**與**鎖定看板**（暫停新增貼文與留言）。
- **Nano Banana 視覺設計**：內建客製粉彩點陣手帳背景、香蕉貼紙吉祥物 Logo、空狀態插畫與 6 款可愛像素動物頭像。

---

## 🛠 技術架構與雙模式儲存

- **前端**：React 18 + Vite + Tailwind CSS + Lucide Icons + `qrcode`
- **後端**：Node.js 20 + Express（單容器同時供應 SPA 靜態頁面、REST API 與 SSE 即時推播）
- **雙模式儲存（`server/store.js`）**：
  - **本機開發模式（`STORAGE_MODE=local`）**：自動將資料存於 `data/db.json` 與 `data/uploads/`，零設定即可試跑。
  - **Google Cloud 正式模式（`STORAGE_MODE=firestore`）**：在 Cloud Run 上自動啟用 **Cloud Firestore**。圖片預設前端壓縮後儲存於 Firestore `media` 集合（無需額外設定 Bucket，完美相容 **Starter Tier / Antigravity Apps**）；若設定 `GCS_BUCKET`，則自動改存 Google Cloud Storage。

---

## 🚀 本機啟動方式

需要安裝 **Node.js 20+**。

```bash
npm install
npm run build
npm start
```

打開瀏覽器前往 `http://localhost:8080`。

> 預設老師管理密碼：`nkps2026`（正式部署前請務必透過環境變數 `ADMIN_PIN` 修改！）

---

## ☁️ 部署到 Google Cloud

### 方式一：透過 Google Antigravity Remote Agents（Antigravity Apps / Starter Tier）

1. 將此專案推送至 GitHub `NKPS-ShareBoard`。
2. 在 Antigravity 桌面 App、網頁版（`antigravity.google.com`）或 CLI（`agy --remote-agent`）開啟 **Remote Agents**。
3. 連接 **Google Cloud: Antigravity Apps** 插件並授權個人 Google 帳號。
4. 請代理讀取此 repo，設定 `ADMIN_PIN` 與 `SESSION_SECRET` 環境變數，一鍵部署到 `.cloud.run` 網址（支援 Cloud Run + Firestore Starter Tier）。

### 方式二：使用 `gcloud` CLI 直接部署到 Google Cloud Run

```bash
# 1. 設定你的 GCP 專案
gcloud config set project YOUR_PROJECT_ID

# 2. 啟用必要 API（首次使用）
gcloud services enable run.googleapis.com cloudbuild.googleapis.com firestore.googleapis.com

# 3. 確認 Firestore Native mode 資料庫已建立（於 GCP Console 或 CLI）
# gcloud firestore databases create --location=asia-east1

# 4. 一鍵從原始碼部署至 Cloud Run（台北機房 asia-east1）
gcloud run deploy nkps-shareboard \
  --source . \
  --region asia-east1 \
  --allow-unauthenticated \
  --set-env-vars "STORAGE_MODE=firestore,ADMIN_PIN=請改成你的老師密碼,SESSION_SECRET=請改成隨機長字串"
```

---

## ⚙️ 環境變數說明（詳見 `.env.example`）

| 變數名稱 | 預設值 | 說明 |
| --- | --- | --- |
| `PORT` | `8080` | 伺服器監聽埠號（Cloud Run 自動注入） |
| `STORAGE_MODE` | `auto` | `auto`（偵測 GCP/Cloud Run 自動啟用 Firestore）、`local`、`firestore` |
| `GCS_BUCKET` | 未設定 | 選填；設定後圖片改存 Cloud Storage Bucket |
| `ADMIN_PIN` | `nkps2026` | 老師管理模式密碼（**部署正式站務必修改**） |
| `SESSION_SECRET` | 隨機產生 | 簽署老師登入 token 的金鑰（建議設為固定隨機字串） |

---

## 📁 專案結構

```text
NKPS-ShareBoard/
├── public/assets/            # Nano Banana 視覺素材（背景、Logo、空狀態、6 款頭像）
├── server/
│   ├── index.js              # Express API + SSE + SPA 靜態伺服
│   ├── store.js              # 本機 JSON / Cloud Firestore 雙模式儲存
│   ├── sse.js                # 即時同步推播管理
│   └── auth.js               # 老師管理密碼與學生貼文編輯權杖
├── src/
│   ├── pages/                # 首頁看板總覽 (HomePage) 與互動牆 (BoardPage)
│   ├── components/           # 便利貼卡片、發文視窗、QR 分享、頭像設定等元件
│   └── lib/                  # API、圖片壓縮、本機身份工具
├── Dockerfile                # Multi-stage Cloud Run 容器建置檔
├── cloudbuild.yaml           # Cloud Build 部署流程
└── docs/
    └── deploy-cloud-run.yml.example  # GitHub Actions 部署範本（啟用時搬至 .github/workflows/）
```
