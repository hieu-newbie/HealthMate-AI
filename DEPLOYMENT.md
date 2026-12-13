# HƯỚNG DẪN TRIỂN KHAI & CẤU HÌNH — HEALTHMATE AI

Tài liệu này hướng dẫn từng bước bằng tiếng Việt để kết nối Firebase thật, cấu hình Gemini API Key an toàn và triển khai HealthMate AI lên môi trường Production (PWA trên Windows & Android).

---

## 1. Yêu cầu trước khi triển khai
- Node.js >= 20
- Tài khoản Google để tạo Firebase Project (gói miễn phí Spark cho Hosting/Auth/Firestore; lưu ý Cloud Functions + Cloud Scheduler trên Firebase yêu cầu gói Blaze pay-as-you-go — chỉ bật khi bạn chủ động đồng ý)
- Firebase CLI: `npm install -g firebase-tools`
- Gemini API Key từ Google AI Studio (`https://aistudio.google.com/apikey`)

---

## 2. Tạo và cấu hình Firebase Project
1. Truy cập [Firebase Console](https://console.firebase.google.com/) → **Add project** → đặt tên `healthmate-ai`.
2. **Bật Authentication**:
   - Vào **Build → Authentication → Get started**.
   - Bật **Email/Password** và (tuỳ chọn) **Google**.
3. **Tạo Cloud Firestore**:
   - Vào **Build → Firestore Database → Create database**.
   - Chọn khu vực **`asia-southeast1` (Singapore)** để tối ưu độ trễ tại Việt Nam.
   - Bắt đầu ở **Production mode** (rules sẽ được triển khai từ `firestore.rules`).
4. **Lấy cấu hình Web App**:
   - Vào **Project Settings → General → Your apps → Web (`</>`)**.
   - Đăng ký app `HealthMate AI Web` và sao chép các giá trị `firebaseConfig`.
5. **Tạo VAPID Key cho Web Push (FCM)**:
   - Vào **Project Settings → Cloud Messaging → Web Push certificates → Generate key pair**.
   - Sao chép khóa công khai (Public key).

---

## 3. Thiết lập biến môi trường cục bộ (KHÔNG commit `.env`)
Sao chép `.env.example` thành `.env` tại thư mục `HealthMate-AI/`:

```bash
cp .env.example .env
```

Điền đầy đủ các biến:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_VAPID_KEY`

---

## 4. Cấu hình bảo mật Gemini API Key (Backend Only)
**Tuyệt đối không đặt `GEMINI_API_KEY` vào Frontend hoặc file `.env` được commit.**

Thiết lập khóa trên Firebase Secret Manager:
```bash
firebase login
firebase use --add   # Chọn project healthmate-ai của bạn
firebase functions:secrets:set GEMINI_API_KEY
```
Nhập Gemini API Key khi hệ thống hỏi. Khóa này chỉ được nạp vào bộ nhớ của Cloud Function `healthAssistantChat` khi thực thi.

---

## 5. Triển khai Firestore Rules, Indexes, Functions và Hosting
```bash
# Cài đặt dependencies
npm install
cd functions && npm install && npm run build && cd ..

# Build ứng dụng Frontend PWA
npm run build

# Triển khai Rules & Indexes
firebase deploy --only firestore:rules,firestore:indexes

# Triển khai Cloud Functions (Notification Scheduler + Gemini AI + Privacy Export/Delete)
firebase deploy --only functions

# Triển khai Frontend lên Firebase Hosting (HTTPS bắt buộc cho PWA & Web Push)
firebase deploy --only hosting
```

---

## 6. Cài đặt PWA & Kiểm thử Thông báo nền (Đóng tab)

### Trên Windows (Chrome / Edge)
1. Mở địa chỉ HTTPS của HealthMate AI sau khi deploy.
2. Đăng nhập tài khoản → vào mục **Thông báo** → bấm **Bật thông báo trên thiết bị này** và chọn **Cho phép (Allow)** trên hộp thoại trình duyệt.
3. Nhấp biểu tượng **Cài đặt ứng dụng (Install)** ở thanh địa chỉ để cài HealthMate AI thành ứng dụng độc lập trên Windows.
4. Tạo một lịch nhắc cách thời điểm hiện tại 2 phút, sau đó **đóng hoàn toàn tab trình duyệt** (giữ tiến trình nền của Chrome/Edge hoặc ứng dụng đã cài).
5. **Lưu ý giới hạn Windows**: Nếu bật **Focus Assist / Do Not Disturb** hoặc tắt quyền thông báo của trình duyệt trong Windows Settings, thông báo sẽ bị ẩn vào Action Center.

### Trên Android (Chrome)
1. Mở địa chỉ HTTPS trên Chrome Android → chọn menu `⋮` → **Thêm vào Màn hình chính / Cài đặt ứng dụng**.
2. Cấp quyền thông báo trong ứng dụng.
3. **Lưu ý giới hạn Android**: Chế độ tiết kiệm pin (Battery Optimization / Doze mode) của một số hãng (Xiaomi, Oppo, Samsung) có thể trì hoãn thông báo nền; nên đặt chế độ pin cho Chrome/HealthMate AI là **Không hạn chế (Unrestricted)** để nhận nhắc đúng giờ.
