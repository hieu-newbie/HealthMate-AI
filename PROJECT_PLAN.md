# KẾ HOẠCH DỰ ÁN — HEALTHMATE AI

## 1. Tổng quan sản phẩm
**HealthMate AI** là ứng dụng Web App / PWA chăm sóc sức khỏe cá nhân nâng cao bằng tiếng Việt, chuẩn múi giờ `Asia/Ho_Chi_Minh`, hỗ trợ đa thiết bị (Windows, Android, Desktop, Mobile) với hệ thống nhắc nhở thực tế phía máy chủ và trợ lý AI Gemini an toàn.

## 2. Lộ trình thực hiện theo Phase

| Phase | Tên Phase | Phạm vi chính | Tiêu chí hoàn thành (DoD) |
|---|---|---|---|
| **Phase 0** | Phân tích kiến trúc | Thiết kế kiến trúc hệ thống, mô hình 13 collections Firestore, kế hoạch bảo mật, tài liệu quản trị dự án, khởi tạo Git | Đủ `ARCHITECTURE.md`, `PROJECT_PLAN.md`, `PROGRESS.md`, `CHANGELOG.md`, `TEST_REPORT.md`, `DEPLOYMENT.md`, `.env.example`, `.gitignore` |
| **Phase 1** | Frontend & UI/UX | Vite + React + TypeScript + Tailwind CSS + Shadcn-style UI, hệ thống thiết kế Premium HealthTech, Light/Dark mode, Sidebar + Mobile Nav, Loading/Empty/Error/Dialog/Toast | App build sạch, TypeScript/ESLint pass, responsive Desktop/Mobile, chuyển theme mượt mà |
| **Phase 2** | Firebase & Database | Cấu hình Firebase SDK, 13 Firestore collections, Data Repository chuẩn hóa (Firebase + Local fallback khi chưa cấu hình), Firestore Security Rules, Indexes, Authentication, Xuất/Xóa dữ liệu cá nhân | Rules & Schema kiểm chứng đầy đủ, Auth hoạt động, Data isolation chặt chẽ |
| **Phase 3** | Health Modules | Water Tracker, Eye Care (Nhỏ mắt + 20-20-20 timer), Medication, Activity, Sleep, Health Journal | CRUD + Validation Zod + Thống kê riêng từng module + Lưu bền vững + Unit tests |
| **Phase 4** | Notification Engine | Firebase Cloud Functions scheduler (Asia/Ho_Chi_Minh), FCM multicast, chống gửi trùng, xử lý lịch bị bỏ lỡ, đồng bộ khi sửa lịch, `firebase-messaging-sw.js`, UI quản lý lịch & lịch sử | Cloud Functions build & test logic lập lịch/dedup/missed pass; Service Worker hợp lệ; UI quản trị đầy đủ |
| **Phase 5** | Gemini AI | Cloud Function bảo vệ `GEMINI_API_KEY` dùng `@google/genai` (`gemini-4-hydrogen`), kiểm soát quyền chia sẻ dữ liệu sức khỏe (opt-in theo danh mục), guardrails không chẩn đoán/kê đơn, giao diện chat + quản lý hội thoại | Backend function build & unit test; UI chat đầy đủ lịch sử, consent selector, disclaimer y tế |
| **Phase 6** | Analytics & Dashboard | Dashboard tổng hợp dữ liệu thực tế từ database + Trang Analytics (ngày/tuần/tháng, biểu đồ đường/cột/tròn, tỷ lệ hoàn thành, tổng kết hoạt động) | Không dùng số liệu giả; biểu đồ Recharts responsive; tính toán chính xác theo múi giờ VN |
| **Phase 7** | PWA & Đa thiết bị | Web App Manifest (tiếng Việt), SVG/PNG icons, `vite-plugin-pwa`, offline caching chiến lược an toàn, tích hợp FCM Service Worker, hướng dẫn cài đặt Windows & Android | `manifest.webmanifest` + SW build hợp lệ, cài đặt được PWA |
| **Phase 8** | Testing & Production | TypeScript strict check, ESLint, Vitest unit & integration tests (frontend + functions), Production build, Browser UI verification, cập nhật đầy đủ `TEST_REPORT.md` & `DEPLOYMENT.md` | Toàn bộ test pass, build 0 lỗi, giao diện được kiểm chứng thực tế |

## 3. Lưu ý an toàn & ranh giới
- Không tự suy đoán hay điều chỉnh liều thuốc / thuốc nhỏ mắt.
- Không chẩn đoán bệnh, kê đơn hoặc thay thế bác sĩ.
- Không tự động gửi toàn bộ dữ liệu sức khỏe đến Gemini AI nếu chưa có sự chọn lọc/đồng ý rõ ràng của người dùng.
- Không để lộ API Key hay commit `.env`.
