# KIẾN TRÚC HỆ THỐNG — HEALTHMATE AI

## 1. Kiến trúc tổng thể

```mermaid
flowchart LR
  subgraph Client["Frontend PWA (React + TypeScript + Vite)"]
    UI["Premium HealthTech UI\n(Tailwind + Shadcn UI + Recharts)"]
    Repo["HealthRepository Abstraction\n(Firestore Real-time / Local Fallback)"]
    SW["Service Worker\n(PWA Cache + FCM Background Push)"]
  end

  subgraph Firebase["Firebase Backend (asia-southeast1)"]
    Auth["Firebase Authentication\n(Email/Password & Google)"]
    FS["Cloud Firestore\n(13 Collections + Strict Security Rules)"]
    FCM["Firebase Cloud Messaging\n(Web Push API)"]
    CF_Sched["Cloud Function: dispatchDueReminders\n(Cloud Scheduler mỗi phút - Asia/Ho_Chi_Minh)"]
    CF_AI["Cloud Function: healthAssistantChat\n(Callable HTTPS + Auth + Consent Filter)"]
    CF_Data["Cloud Function: exportUserData / deleteUserAccount"]
  end

  subgraph AI["Google Gemini API"]
    Gemini["Gemini 4 Hydrogen (@google/genai)\nSecret Manager GEMINI_API_KEY"]
  end

  UI --> Repo
  Repo <--> Auth
  Repo <--> FS
  UI --> CF_AI
  UI --> CF_Data
  CF_AI --> FS
  CF_AI --> Gemini
  CF_Sched --> FS
  CF_Sched --> FCM
  FCM --> SW
  SW --> UI
```

## 2. Thiết kế cơ sở dữ liệu (13 Collections Cloud Firestore)

Mọi tài liệu người dùng đều gắn `userId: string` và được bảo vệ bởi Firestore Security Rules: chỉ người dùng đã xác thực với `request.auth.uid == resource.data.userId` mới có quyền đọc/ghi.

1. `users`: Hồ sơ người dùng (`uid`, `email`, `displayName`, `photoURL`, `timezone`, `createdAt`, `updatedAt`, `fcmTokens[]`).
2. `user_settings`: Thiết lập cá nhân (`userId`, `theme`, `waterGoalMl`, `sleepGoalMinutes`, `activityGoalMinutes`, `eyeRestIntervalMinutes`, `quietHoursStart`, `quietHoursEnd`, `notificationsEnabled`, `aiDataConsentDefaults`).
3. `reminders`: Lịch nhắc thống nhất cho tất cả module (`id`, `userId`, `category`: `water | eye_drop | eye_rest | medication | activity | sleep`, `title`, `message`, `scheduleTimes[]`, `daysOfWeek[]`, `intervalMinutes?`, `startDate?`, `endDate?`, `enabled`, `referenceId?`, `lastDispatchedSlot?`, `lastDispatchedAt?`, `missedCount`, `updatedAt`).
4. `water_logs`: Nhật ký uống nước (`id`, `userId`, `amountMl`, `dateKey` YYYY-MM-DD theo Asia/Ho_Chi_Minh, `loggedAt`, `note?`).
5. `eye_care_logs`: Nhật ký nhỏ mắt & nghỉ mắt 20-20-20 (`id`, `userId`, `type`: `eye_drop | eye_rest`, `dropName?`, `scheduledTime?`, `status`: `completed | skipped`, `durationSeconds?`, `dateKey`, `loggedAt`, `note?`).
6. `medications`: Danh mục thuốc do người dùng tự nhập theo đơn (`id`, `userId`, `name`, `dosageNote`, `scheduleTimes[]`, `daysOfWeek[]`, `startDate`, `endDate?`, `instructions?`, `active`, `createdAt`, `updatedAt`).
7. `medication_logs`: Lịch sử uống thuốc (`id`, `userId`, `medicationId`, `medicationName`, `dosageNote`, `scheduledTime`, `status`: `taken | skipped`, `dateKey`, `loggedAt`, `note?`).
8. `activity_logs`: Nhật ký vận động (`id`, `userId`, `activityType`: `stand | walk | stretch | exercise`, `durationMinutes`, `dateKey`, `loggedAt`, `note?`).
9. `sleep_logs`: Nhật ký giấc ngủ (`id`, `userId`, `bedTime`, `wakeTime`, `durationMinutes`, `quality`: `1..5`, `dateKey`, `loggedAt`, `note?`).
10. `health_journal`: Nhật ký sức khỏe tổng quát (`id`, `userId`, `weightKg?`, `mood`: `1..5`, `energy`: `1..5`, `note`, `dateKey`, `loggedAt`).
11. `notifications`: Lịch sử thông báo đã gửi / bị bỏ lỡ / đã đọc (`id`, `userId`, `reminderId`, `category`, `title`, `body`, `scheduledSlot`, `status`: `sent | missed | delivered | read | failed`, `dedupKey`, `createdAt`, `readAt?`).
12. `ai_conversations`: Quản lý các cuộc trò chuyện với Gemini AI (`id`, `userId`, `title`, `lastInteractionId?`, `sharedCategories[]`, `createdAt`, `updatedAt`).
13. `ai_messages`: Tin nhắn trong cuộc trò chuyện AI (`id`, `userId`, `conversationId`, `role`: `user | assistant`, `content`, `sharedContextSummary?`, `createdAt`).

## 3. Kiến trúc Notification Engine (Server-side First)
- **Không phụ thuộc tab trình duyệt mở**: Cloud Scheduler kích hoạt `dispatchDueReminders` mỗi phút.
- **Chuẩn múi giờ `Asia/Ho_Chi_Minh`**: Tính `dateKey` (YYYY-MM-DD), thứ trong tuần (`0..6`), và `HH:mm` bằng bộ chuyển đổi UTC+7 xác định.
- **Chống gửi trùng (Idempotency)**: Tạo khóa `dedupKey = "{reminderId}_{dateKey}_{HH:mm}"`. Ghi vào tài liệu `notifications/{dedupKey}` bằng Firestore Transaction (`create` nguyên tử) — nếu đã tồn tại thì bỏ qua tuyệt đối.
- **Xử lý lịch bị bỏ lỡ**: Với khung thời gian quá hạn trong vòng 15–120 phút chưa được xác nhận hoàn thành và chưa gửi nhắc bổ sung, tạo thông báo trạng thái `missed` để người dùng nắm bắt khi mở lại thiết bị.
- **Đồng bộ khi sửa lịch**: Khi người dùng cập nhật giờ nhắc hoặc tắt lịch trên bất kỳ thiết bị nào, `reminders` cập nhật tức thì qua Firestore; phiên quét phút kế tiếp đọc trực tiếp trạng thái mới nhất.
- **Minh bạch giới hạn kỹ thuật**: Hệ điều hành (Android Doze, Windows Focus Assist), trình duyệt (chặn quyền thông báo, chế độ ẩn danh, iOS yêu cầu cài đặt ra Màn hình chính), hoặc thiết bị ngoại tuyến có thể trì hoãn hoặc chặn thông báo Web Push.

## 4. Kiến trúc Gemini AI & An toàn y tế
- Gọi API **hoàn toàn từ Firebase Cloud Functions** bằng SDK `@google/genai` phiên bản mới nhất (`gemini-4-hydrogen`), API Key lưu trong Firebase Secret Manager (`defineSecret("GEMINI_API_KEY")`).
- **Quyền riêng tư theo nguyên tắc Opt-in**: Người dùng chọn rõ danh mục dữ liệu được phép đính kèm (`water`, `eye`, `medication`, `activity`, `sleep`, `journal`) cho từng yêu cầu. Backend chỉ tổng hợp bản tóm tắt ẩn danh (không gửi email/UID/ghi chú nhạy cảm ngoài phạm vi chọn).
- **An toàn y tế bắt buộc**: System instruction cố định ngăn chặn chẩn đoán bệnh, kê đơn, thay đổi liều thuốc; luôn khuyến nghị tham khảo bác sĩ với triệu chứng bất thường.
- **Hạn chế log nhạy cảm**: Chỉ log `requestId`, `categoryCount`, mã lỗi hệ thống; không log nội dung hội thoại hoặc dữ liệu sức khỏe ra Cloud Logging.

## 5. Cấu trúc thư mục dự án
```
HealthMate-AI/
├── public/
│   ├── icons/                     # Biểu tượng PWA (SVG/PNG)
│   └── firebase-messaging-sw.js   # Service Worker nhận FCM nền khi đóng tab
├── src/
│   ├── components/
│   │   ├── layout/                # Sidebar, MobileNav, AppShell, ThemeToggle
│   │   └── ui/                    # Button, Card, Dialog, Input, Skeleton, Toast, EmptyState...
│   ├── contexts/                  # AuthContext, ThemeContext, ToastContext
│   ├── features/
│   │   ├── dashboard/             # Dashboard tổng hợp dữ liệu thực tế
│   │   ├── water/                 # Water Tracker
│   │   ├── eyecare/               # Eye Drops + 20-20-20 Timer
│   │   ├── medication/            # Medication Manager
│   │   ├── activity/              # Activity Tracker
│   │   ├── sleep/                 # Sleep Tracker
│   │   ├── journal/               # Health Journal
│   │   ├── analytics/             # Analytics (Ngày/Tuần/Tháng + Recharts)
│   │   ├── assistant/             # Gemini AI Chatbot
│   │   ├── notifications/         # Quản lý lịch nhắc & Lịch sử thông báo
│   │   └── settings/              # Tài khoản, Cài đặt, Xuất/Xóa dữ liệu, PWA
│   ├── lib/                       # firebase.ts, timezone.ts, validation.ts, utils.ts
│   ├── services/                  # Repository (Firestore + Local), Messaging, AI Client
│   ├── types/                     # TypeScript models cho 13 collections
│   └── test/                      # Unit & Integration tests (Vitest)
├── functions/                     # Firebase Cloud Functions (TypeScript)
│   └── src/
│       ├── index.ts               # Entry exports
│       ├── notifications/         # Scheduler, dedup, missed handler, FCM sender
│       ├── ai/                    # Gemini AI callable function & consent aggregator
│       ├── privacy/               # Export & Delete user data
│       └── utils/                 # Timezone VN, Zod validators
├── firestore.rules                # Bảo mật phân tách dữ liệu 13 collections
├── firestore.indexes.json         # Composite indexes tối ưu truy vấn
├── firebase.json                  # Cấu hình Hosting, Firestore, Functions, Emulators
└── [Tài liệu dự án]               # PROJECT_PLAN.md, ARCHITECTURE.md, PROGRESS.md...
```
