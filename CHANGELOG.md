# LỊCH SỬ THAY ĐỔI — HEALTHMATE AI

## [1.0.0] - 2026-12-13 (Phase 1 → Phase 8)
### Đã thêm
- **Phase 1 (Frontend & UI/UX)**:
  - Thiết kế hệ thống Premium HealthTech (trắng, xanh ngọc `#059669`, xanh dương `#0284c7`), Light/Dark Mode, responsive Desktop Sidebar & Mobile Bottom Navigation.
  - Bộ UI components hoàn chỉnh (`Button`, `Card`, `Input`, `Select`, `Textarea`, `Badge`, `Switch`, `ProgressBar`, `Dialog`, `ConfirmDialog`, `Skeleton`, `EmptyState`, `ErrorState`, `Toast`).
- **Phase 2 (Firebase & Database)**:
  - Khai báo đầy đủ 13 collections Firestore trong `src/types/health.ts` và tầng `HealthRepository` hỗ trợ đồng bộ Firestore real-time (`onSnapshot` + `persistentLocalCache`) kèm chế độ lưu trữ cục bộ bền vững khi chưa điền `.env`.
  - Viết `firestore.rules` bảo vệ truy cập chéo 13 collections và `firestore.indexes.json`, `firebase.json`.
  - Triển khai `AuthContext` (Email/Password, Google Sign-in, cập nhật hồ sơ, xóa tài khoản) và `HealthDataContext`.
- **Phase 3 (Health Modules)**:
  - Water Tracker (`+100/200/300/500ml`, tùy chỉnh, mục tiêu, nhắc uống nước, biểu đồ 7 ngày).
  - Eye Care (lịch nhỏ mắt theo đơn bác sĩ, đánh dấu đã nhỏ/bỏ qua, bộ đếm 20-20-20 20 giây kèm nhắc chớp mắt/thư giãn).
  - Medication (danh mục thuốc theo đơn, đồng bộ nhắc nhở, đánh dấu đã uống/bỏ qua, lịch sử).
  - Activity (đứng dậy, đi bộ, giãn cơ, tập luyện, nhắc nhở, biểu đồ 7 ngày).
  - Sleep (giờ ngủ/thức xuyên đêm, chất lượng 1–5 sao, nhắc đi ngủ, biểu đồ).
  - Health Journal (cân nặng, tâm trạng, năng lượng, ghi chú, biểu đồ xu hướng).
- **Phase 4 (Notification Engine)**:
  - Cloud Function `dispatchDueReminders` (Cloud Scheduler mỗi phút, `Asia/Ho_Chi_Minh`), chống gửi trùng nguyên tử qua Firestore Transaction (`dedupKey`), xử lý lịch bỏ lỡ (`missed`), dọn token FCM hết hạn.
  - Service Worker `public/firebase-messaging-sw.js` hỗ trợ Web Push nền khi đóng tab và điều hướng click theo danh mục.
  - Trang quản lý Thông báo & Lịch nhắc kèm cảnh báo giới hạn kỹ thuật HĐH/trình duyệt.
- **Phase 5 (Gemini AI)**:
  - Cloud Function `healthAssistantChat` sử dụng `@google/genai` (`gemini-4-hydrogen`) và `GEMINI_API_KEY` qua Firebase Secret Manager.
  - Giao diện chat quản lý nhiều hội thoại, cơ chế chọn lọc chia sẻ dữ liệu Opt-in (mặc định 0/6 nhóm) và guardrail không chẩn đoán/kê đơn.
- **Phase 6 (Analytics & Dashboard)**:
  - Dashboard tổng hợp dữ liệu thực tế từ database và Trang Analytics (Hôm nay / 7 ngày / 30 ngày) với đủ 3 biểu đồ Recharts (Đường, Cột, Tròn).
- **Phase 7 (PWA)**:
  - Cấu hình `vite-plugin-pwa` tạo `manifest.webmanifest`, `sw.js`, Workbox precache và nút cài đặt PWA trên Windows/Android trong trang Cài đặt.
- **Phase 8 (Testing & Verification)**:
  - 10/10 Frontend Vitest unit & integration tests, 4/4 Cloud Functions tests, TypeScript & ESLint 0 lỗi, Vite production build thành công, kiểm chứng giao diện thực tế bằng trình duyệt (Desktop, Dark Mode, Mobile 390×844).

## [0.1.0] - 2026-12-13 (Phase 0)
- Khởi tạo kiến trúc, kế hoạch, tài liệu quản trị và Git repository cục bộ `HealthMate-AI`.
