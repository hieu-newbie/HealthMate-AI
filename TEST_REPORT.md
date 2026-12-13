# BÁO CÁO KIỂM THỬ — HEALTHMATE AI

Phân loại trạng thái tuân thủ nghiêm ngặt:
- **Implemented**: Đã viết mã nguồn.
- **Tested**: Đã chạy kiểm thử tự động / thủ công.
- **Verified**: Đã xác minh đạt yêu cầu thực tế sau kiểm thử.
- **Blocked**: Bị chặn bởi yếu tố bên ngoài (cần thông tin cấu hình thật / quyền người dùng).

| Hạng mục | Trạng thái | Kết quả | Ghi chú |
|---|---|---|---|
| Kiến trúc & Tài liệu (Phase 0) | Verified | Pass | Đủ tài liệu và thiết kế 13 collections |
| TypeScript Check (Frontend) | Pending | - | Chưa đến Phase 1 |
| ESLint Check | Pending | - | Chưa đến Phase 1 |
| Production Build (Vite) | Pending | - | Chưa đến Phase 1 |
| Cloud Functions TypeScript Build | Pending | - | Chưa đến Phase 4 |
| Unit Tests (Vitest - Frontend) | Pending | - | Chưa đến Phase 3 |
| Unit Tests (Cloud Functions) | Pending | - | Chưa đến Phase 4 |
| Integration Tests (Repository & Flows) | Pending | - | Chưa đến Phase 8 |
| Firestore Security Rules Verification | Pending | - | Chưa đến Phase 2 |
| Responsive UI (Browser Check) | Pending | - | Chưa đến Phase 8 |
| Live Firebase Auth / Firestore Sync | Blocked | Cần Firebase Project thật | Đã chuẩn bị sẵn cấu hình & Local fallback |
| Live FCM Background Push (Đóng tab) | Blocked | Cần Firebase Project + VAPID + Quyền trình duyệt | Đã cài đặt đầy đủ SW & Scheduler logic + Unit test |
| Live Gemini AI API Call | Blocked | Cần `GEMINI_API_KEY` trong Secret Manager | Đã xây dựng đầy đủ Backend `@google/genai` & test |
| PWA Manifest & Service Worker Build | Pending | - | Chưa đến Phase 7 |
