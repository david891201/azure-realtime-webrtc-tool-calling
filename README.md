## 專案簡介
本專案為一個基於 WebRTC 技術的即時語音互動測試服務，結合 Azure 即時 API 和 Tool Function，可讓使用者透過麥克風與模型進行自然且即時的語音對話。

---

## 核心功能
- 使用者可透過瀏覽器麥克風作為語音輸入來源
- 無需點擊發送按鈕，自動偵測語音結束並送出
- 系統將語音轉換為文字後，傳送至後端模型並獲得即時回覆
- 支援與 Tool Function 整合，使用者可外接自己的 agent 

---

## 使用技術
- **語言：** Python、JavaScript
- **架構與技術：** WebRTC、Azure API、Tool Function

---

## 測試環境
Python 3.10.2

---

## 執行方式

### 事前準備
1. 建立虛擬環境，並根據requirements.txt安裝相對應版本的套件
2. 於 config.js 填入自己的 API_KEY 和 DEPLOYMENT
3. 若想要測試自定義的 tool function，可於 tools.js 新增自己的 API endpoint 以及 傳入的 body 格式

### 啟動前端頁面
1. 使用 Python 啟動本地伺服器：
   python -m http.server 8001
2. 打開本機伺服器網址，選擇資料夾 html 進入，即可載入前端介面。

## 使用方法
1. 開啟前端頁面，允許麥克風存取。
2. 開始說話，系統會自動偵測語音並於結束後傳送。
3. 模型回覆將即時顯示在頁面上(包含音訊)。
4. 若想測試 Tool Function，例如查詢天氣，可直接說出：「查詢紐約的天氣」。若有在tools.js新增自定義的 tool function，可進一步測試該 tool 是否運作正常。

## 專案結構
```text
azure-realtime-webrtc-tool-calling/
├── html/ 
│ └── index.html # 主頁面
│ └── main.js # 處理語音輸入、WebRTC 功能、session設定（例如：對輸入聲音的敏感度等等）
│ └── tools.js # 可用的 tool function、session.update 所需的 tool function config
│ └── config.js # Azure 即時 API　所需的 API_KEY、DEPLOYMENT
│ └── main.css # 網頁樣式（如按鈕排版、文字顏色等）
```
