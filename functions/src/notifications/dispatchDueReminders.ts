import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import {
  evaluateReminderDispatch,
  type QuietHoursConfig,
  type ServerReminderDoc
} from './schedulerLogic';
import { VN_TIMEZONE } from '../utils/timezone';

const CATEGORY_ROUTE: Record<string, string> = {
  water: '/water',
  eye_drop: '/eye-care',
  eye_rest: '/eye-care',
  medication: '/medication',
  activity: '/activity',
  sleep: '/sleep'
};

/**
 * Chạy định kỳ mỗi phút phía máy chủ theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 * - Không phụ thuộc trình duyệt đang mở.
 * - Dùng Firestore Transaction + dedupKey chống gửi trùng tuyệt đối.
 * - Tự động dọn dẹp các FCM token không còn hợp lệ.
 */
export const dispatchDueReminders = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeZone: VN_TIMEZONE,
    region: 'asia-southeast1',
    memory: '256MiB',
    timeoutSeconds: 60
  },
  async () => {
    const db = admin.firestore();
    const messaging = admin.messaging();
    const now = new Date();

    const remindersSnap = await db
      .collection('reminders')
      .where('enabled', '==', true)
      .get();

    if (remindersSnap.empty) return;

    const settingsCache = new Map<string, QuietHoursConfig>();
    const tokensCache = new Map<string, string[]>();

    const getSettings = async (userId: string): Promise<QuietHoursConfig> => {
      if (settingsCache.has(userId)) return settingsCache.get(userId)!;
      const docSnap = await db.collection('user_settings').doc(userId).get();
      const data = docSnap.data() as QuietHoursConfig | undefined;
      const cfg: QuietHoursConfig = {
        quietHoursStart: data?.quietHoursStart,
        quietHoursEnd: data?.quietHoursEnd
      };
      settingsCache.set(userId, cfg);
      return cfg;
    };

    const getUserTokens = async (userId: string): Promise<string[]> => {
      if (tokensCache.has(userId)) return tokensCache.get(userId)!;
      const userSnap = await db.collection('users').doc(userId).get();
      const rawTokens = (userSnap.data()?.fcmTokens ?? []) as Array<{ token?: string }>;
      const list = rawTokens.map((t) => t.token).filter((t): t is string => Boolean(t));
      tokensCache.set(userId, list);
      return list;
    };

    let dispatchedCount = 0;

    for (const remDoc of remindersSnap.docs) {
      const reminder = {
        id: remDoc.id,
        ...(remDoc.data() as Omit<ServerReminderDoc, 'id'>)
      };

      const quietConfig = await getSettings(reminder.userId);
      const decisions = evaluateReminderDispatch(reminder, now, quietConfig);

      for (const decision of decisions) {
        const notifRef = db.collection('notifications').doc(decision.dedupKey);
        const remRef = db.collection('reminders').doc(reminder.id);

        // Chống gửi trùng nguyên tử bằng Transaction
        const acquired = await db.runTransaction(async (tx) => {
          const existingNotif = await tx.get(notifRef);
          if (existingNotif.exists) {
            return false;
          }

          const title =
            decision.kind === 'missed'
              ? `[Bỏ lỡ lúc ${decision.scheduledTime}] ${reminder.title}`
              : reminder.title;
          const body =
            decision.kind === 'missed'
              ? `Bạn có lịch lúc ${decision.scheduledTime} chưa được xác nhận: ${reminder.message}`
              : reminder.message;

          tx.set(notifRef, {
            id: decision.dedupKey,
            userId: reminder.userId,
            reminderId: reminder.id,
            category: reminder.category,
            title,
            body,
            scheduledSlot: decision.slot,
            status: decision.kind === 'missed' ? 'missed' : 'sent',
            dedupKey: decision.dedupKey,
            createdAt: now.toISOString()
          });

          tx.update(remRef, {
            lastDispatchedSlot: decision.slot,
            lastDispatchedAt: now.toISOString(),
            ...(decision.kind === 'missed'
              ? { missedCount: admin.firestore.FieldValue.increment(1) }
              : {})
          });

          return { title, body };
        });

        if (!acquired) continue;

        dispatchedCount++;
        const tokens = await getUserTokens(reminder.userId);
        if (tokens.length === 0) continue;

        const multicastRes = await messaging.sendEachForMulticast({
          tokens,
          notification: {
            title: acquired.title,
            body: acquired.body
          },
          data: {
            category: reminder.category,
            reminderId: reminder.id,
            dedupKey: decision.dedupKey,
            url: CATEGORY_ROUTE[reminder.category] || '/'
          },
          webpush: {
            headers: {
              Urgency: reminder.category === 'medication' ? 'high' : 'normal'
            },
            fcmOptions: {
              link: CATEGORY_ROUTE[reminder.category] || '/'
            }
          }
        });

        // Dọn token hết hạn hoặc đã hủy đăng ký
        const invalidTokens: string[] = [];
        multicastRes.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const code = resp.error?.code || '';
            if (
              code === 'messaging/registration-token-not-registered' ||
              code === 'messaging/invalid-registration-token'
            ) {
              invalidTokens.push(tokens[idx]);
            }
          }
        });

        if (invalidTokens.length > 0) {
          const userRef = db.collection('users').doc(reminder.userId);
          const userSnap = await userRef.get();
          const currentTokens = (userSnap.data()?.fcmTokens ?? []) as Array<{ token: string }>;
          const cleaned = currentTokens.filter((t) => !invalidTokens.includes(t.token));
          await userRef.update({ fcmTokens: cleaned, updatedAt: now.toISOString() });
        }
      }
    }

    // Chỉ log số lượng tổng hợp, không log dữ liệu sức khỏe nhạy cảm
    logger.info('dispatchDueReminders completed', { dispatchedCount });
  }
);
