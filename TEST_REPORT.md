# BÁO CÁO KIỂM THỬ — HEALTHMATE AI

Ngày cập nhật: **2026-12-13 (Asia/Ho_Chi_Minh)**

Quy ước trạng thái nghiêm ngặt:
- **Implemented**: Đã hoàn thiện mã nguồn.
- **Tested**: Đã chạy kiểm thử thực tế.
- **Verified**: Đã xác minh đạt yêu cầu không lỗi sau kiểm thử.
- **Blocked**: Không thể kiểm thử live do thiếu thông tin bí mật / dự án ngoài của người dùng.

## Tổng hợp kết quả kiểm thử

| Hạng mục | Trạng thái | Kết quả | Chi tiết xác minh |
|---|---|---|---|
| TypeScript Check (Frontend) | **Verified** | Pass (0 errors) | `npm run typecheck` (`tsc -b --noEmit`) |
| ESLint Check (Frontend) | **Verified** | Pass (0 errors, 0 warnings) | `npm run lint` (`eslint src`) |
| Production Build + PWA (Frontend) | **Verified** | Pass | `npm run build` sinh `dist/`, `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `firebase-messaging-sw.js` |
| TypeScript Build (Cloud Functions) | **Verified** | Pass (0 errors) | `cd functions && npm run build` (`tsc`) |
| Frontend Unit & Integration Tests | **Verified** | **10/10 Pass** | `npm test` (Vitest): Timezone VN, ngủ xuyên đêm, Zod validation, phân tách dữ liệu 2 user, Opt-in AI summary, Analytics, và luồng UI Đăng ký → Dashboard → `+200ml nước` |
| Backend Cloud Functions Unit Tests | **Verified** | **4/4 Pass** | `cd functions && npm test` (`node --test`): Timezone VN, Quiet Hours qua đêm, Scheduler đến hạn / chống trùng `dedupKey` / bỏ lỡ `missed` / ưu tiên thuốc, Gemini AI Opt-in & Guardrails |
| Firestore Security Rules (13 collections) | **Implemented / Reviewed** | Đã rà soát | Phân tách chặt `request.auth.uid == resource.data.userId`, chặn đổi owner, mặc định deny all; kiểm thử live trên Emulator bị **Blocked** do máy chưa cài Java/Firebase CLI |
| Responsive UI, Dark Mode & E2E Flow (Browser) | **Verified** | Pass (0 console errors) | Kiểm chứng trực tiếp qua trình duyệt tại `http://127.0.0.1:4173`: Đăng ký, Dashboard, `+200ml nước`, Eye Care 20-20-20, Analytics 3 biểu đồ, Gemini AI Opt-in 0/6, Notifications, Dark Mode, Mobile `390x844` không tràn ngang |
| PWA Manifest & Service Worker Build | **Verified** | Pass | `manifest.webmanifest` tiếng Việt + icons SVG + `sw.js` + `firebase-messaging-sw.js` |
| Live Firebase Auth & Multi-device Cloud Sync | **Blocked** | Cần Firebase Project thật | Cần điền cấu hình Firebase vào `.env` theo `DEPLOYMENT.md` |
| Live FCM Web Push khi đóng tab | **Blocked** | Cần Firebase Project + VAPID + HTTPS + Quyền trình duyệt | Mã nguồn Scheduler + Service Worker đã sẵn sàng & kiểm thử logic 4/4 pass; cần deploy lên Firebase Hosting HTTPS và cấp quyền trình duyệt trên thiết bị thật |
| Live Gemini API (`gemini-4-hydrogen`) | **Verified (Local Backend Proxy)** | Pass | Đã kiểm chứng gọi thực tế `gemini-4-hydrogen` qua Backend `functions/local-ai-server.mjs` (`POST /api/ai/chat`), bảo vệ khóa trong `functions/.secret.local` (được `.gitignore` bỏ qua). Khi deploy Firebase Production cần nạp qua `firebase functions:secrets:set GEMINI_API_KEY` |
