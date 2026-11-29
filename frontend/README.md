# SOLE & STYLE — API-only handoff

從專案根目錄執行 `docker compose up --build -d --wait`，瀏覽 http://localhost:5173/。Compose 同時啟動 frontend、api、db；前端 Nginx 將 `/api/` 請求轉送到 FastAPI，因此不必另外啟動靜態伺服器。可在 `.env` 設定 `FRONTEND_PORT` 修改前端連接埠。無本機模擬資料庫，購物袋與會員編號僅存在頁面記憶體，重新整理會清除。

若要使用 Python 靜態伺服器進行前端開發，可執行 `python3 -m http.server 5173 --bind 127.0.0.1 --directory frontend`，並在載入 `api.js` 前加入 `<script>window.API_BASE = "http://localhost:8000";</script>`，讓請求直接連到後端；Docker 模式不需要此設定。

## 整合驗收
- GET /categories、/products，商品詳情與規格。
- POST /members、/members/{id}/addresses，確認回傳 member_id、address_id。
- POST /orders：member_id、address_id、shipping_fee、items (variant_id, quantity)。價格由後端計算。
- 後台重新整理，查詢會員訂單與庫存，確認交易及庫存一致。
- mock-pay 為後端測試付款，不是真實金流；測試取消、出貨、送達。
- 確認實際 response schema 與各頁面欄位一致，特別是報表與訂單詳情。

## 安全與限制
現有 API 無身分驗證。獨立管理員入口 login.html（登出返回 login.html）DBS / SoleDBS@2026! 僅為課程畫面限制，可繞過，不是安全驗證；正式部署必須由後端實作登入、角色授權及訂單所有權檢查，移除前端固定密碼。不得對外公開或輸入真實個資。未完成實際 FastAPI/PostgreSQL 整合測試。商品無圖片網址時使用 SVG 示意。

## 初始商品匯入（非 Demo）
`catalog.json` 包含 12 個自訂品牌商品，價格為 TWD、每個 SKU 初始庫存 20。圖片沿用網站 SVG 示意。後端啟動後，在本資料夾執行 `python import_catalog.py --apply`，透過既有 POST API 寫入真正資料庫。預設不寫入，必須明確加 --apply。既有同名商品跳過，不刪除或覆蓋原始 seed；若 API 回傳格式不同或 SKU 衝突，腳本會停止，請後端同學確認。未實際連線測試。請勿將匯入工具與固定管理員密碼部署至公開網站。

## V9 路由
首頁 index.html 為客戶商城；shop.html 保留相容入口；login.html 為管理員登入；admin.html 為後台。原 API 與商品匯入工具不變。
