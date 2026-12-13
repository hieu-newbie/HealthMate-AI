import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';

const USER_SCOPED_COLLECTIONS = [
  'reminders',
  'water_logs',
  'eye_care_logs',
  'medications',
  'medication_logs',
  'activity_logs',
  'sleep_logs',
  'health_journal',
  'notifications',
  'ai_conversations',
  'ai_messages'
] as const;

export const exportUserHealthData = onCall(
  { region: 'asia-southeast1', memory: '256MiB', timeoutSeconds: 60 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Bạn cần đăng nhập để xuất dữ liệu cá nhân.');
    }

    const db = admin.firestore();
    const result: Record<string, unknown> = {};

    const [userDoc, settingsDoc] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('user_settings').doc(uid).get()
    ]);

    result.profile = userDoc.exists ? userDoc.data() : null;
    result.settings = settingsDoc.exists ? settingsDoc.data() : null;

    for (const col of USER_SCOPED_COLLECTIONS) {
      const snap = await db.collection(col).where('userId', '==', uid).get();
      result[col] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    logger.info('exportUserHealthData completed');
    return {
      exportedAt: new Date().toISOString(),
      timezone: 'Asia/Ho_Chi_Minh',
      data: result
    };
  }
);

export const deleteUserHealthData = onCall(
  { region: 'asia-southeast1', memory: '256MiB', timeoutSeconds: 120 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Bạn cần đăng nhập để xóa dữ liệu cá nhân.');
    }

    const db = admin.firestore();
    let deletedDocs = 0;

    for (const col of USER_SCOPED_COLLECTIONS) {
      const snap = await db.collection(col).where('userId', '==', uid).get();
      if (snap.empty) continue;
      // Xóa theo từng batch 400 documents để đảm bảo giới hạn Firestore 500 ops/batch
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = db.batch();
        const chunk = snap.docs.slice(i, i + 400);
        chunk.forEach((docSnap) => batch.delete(docSnap.ref));
        await batch.commit();
        deletedDocs += chunk.length;
      }
    }

    await Promise.all([
      db.collection('user_settings').doc(uid).delete(),
      db.collection('users').doc(uid).delete()
    ]);

    logger.info('deleteUserHealthData completed', { deletedDocs });
    return { ok: true, deletedDocs };
  }
);
