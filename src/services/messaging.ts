import { getToken, onMessage } from 'firebase/messaging';
import {
  firebaseConfig,
  firebaseVapidKey,
  getFirebaseMessagingSafe,
  isFirebaseConfigured
} from '@/lib/firebase';
import type { FcmDeviceToken } from '@/types/health';

export type BrowserNotificationSupport = {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  serviceWorkerSupported: boolean;
  pushSupported: boolean;
  isSecureContext: boolean;
  platform: 'windows' | 'android' | 'web' | 'other';
};

export function detectDevicePlatform(): 'windows' | 'android' | 'web' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('windows')) return 'windows';
  return 'web';
}

export function getNotificationDiagnostics(): BrowserNotificationSupport {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const serviceWorkerSupported =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const pushSupported = typeof window !== 'undefined' && 'PushManager' in window;
  const isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : false;

  return {
    supported,
    permission: supported ? Notification.permission : 'unsupported',
    serviceWorkerSupported,
    pushSupported,
    isSecureContext,
    platform: detectDevicePlatform()
  };
}

/**
 * Đăng ký Service Worker FCM (`firebase-messaging-sw.js`) và lấy FCM Web Push Token.
 * Trả về token thật khi Firebase + VAPID được cấu hình, hoặc null kèm lý do rõ ràng.
 */
export async function requestPushToken(): Promise<{
  ok: boolean;
  token?: FcmDeviceToken;
  reason?: string;
}> {
  const diag = getNotificationDiagnostics();
  if (!diag.supported) {
    return {
      ok: false,
      reason: 'Trình duyệt hiện tại không hỗ trợ Web Notification API.'
    };
  }
  if (!diag.isSecureContext) {
    return {
      ok: false,
      reason: 'Web Push yêu cầu môi trường HTTPS (hoặc localhost).'
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      reason:
        permission === 'denied'
          ? 'Bạn đã chặn quyền thông báo cho trang này. Hãy mở lại trong Cài đặt trang web của trình duyệt.'
          : 'Bạn chưa cấp quyền thông báo cho trình duyệt.'
    };
  }

  if (!isFirebaseConfigured || !firebaseVapidKey) {
    return {
      ok: true,
      reason:
        'Đã bật quyền thông báo trình duyệt cục bộ. Để nhận thông báo đẩy khi đóng tab (Web Push/FCM), hãy hoàn tất cấu hình Firebase và VITE_FIREBASE_VAPID_KEY.'
    };
  }

  try {
    const messaging = await getFirebaseMessagingSafe();
    if (!messaging) {
      return {
        ok: false,
        reason: 'Trình duyệt không hỗ trợ Firebase Cloud Messaging nền.'
      };
    }

    const swRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/'
    });

    // Truyền cấu hình public Firebase xuống SW để khởi tạo messaging nền
    swRegistration.active?.postMessage({
      type: 'INIT_FIREBASE_MESSAGING',
      config: firebaseConfig
    });

    const token = await getToken(messaging, {
      vapidKey: firebaseVapidKey,
      serviceWorkerRegistration: swRegistration
    });

    if (!token) {
      return {
        ok: false,
        reason: 'Không thể lấy FCM token từ trình duyệt. Vui lòng thử lại.'
      };
    }

    const platform = detectDevicePlatform();
    const deviceLabel =
      platform === 'windows'
        ? 'Trình duyệt Windows'
        : platform === 'android'
          ? 'Thiết bị Android'
          : 'Trình duyệt Web';

    return {
      ok: true,
      token: {
        token,
        deviceLabel,
        platform,
        updatedAt: new Date().toISOString()
      }
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Lỗi không xác định khi đăng ký FCM.'
    };
  }
}

export async function subscribeForegroundPush(
  onPayload: (payload: { title: string; body: string; category?: string }) => void
): Promise<() => void> {
  const messaging = await getFirebaseMessagingSafe();
  if (!messaging) return () => {};
  const unsub = onMessage(messaging, (payload) => {
    const title = payload.notification?.title || payload.data?.title || 'HealthMate AI';
    const body = payload.notification?.body || payload.data?.body || 'Bạn có lịch nhắc mới';
    onPayload({ title, body, category: payload.data?.category });
  });
  return unsub;
}

export function showLocalTestNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  new Notification(title, {
    body,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    lang: 'vi'
  });
  return true;
}
