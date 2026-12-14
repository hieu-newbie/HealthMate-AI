import { httpsCallable } from 'firebase/functions';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import type { AiShareCategory, UserHealthSnapshot } from '@/types/health';
import { getRecentVnDateKeys, getVnDateKey } from '@/lib/timezone';

export interface AiChatRequestPayload {
  conversationId: string;
  message: string;
  previousInteractionId?: string;
  sharedCategories: AiShareCategory[];
  /** Bản tóm tắt dữ liệu ẩn danh chỉ bao gồm các danh mục người dùng đã chọn chia sẻ */
  consentedSummary: Record<string, unknown>;
}

export interface AiChatResponsePayload {
  reply: string;
  interactionId?: string;
  model?: string;
}

/**
 * Chỉ tổng hợp các danh mục người dùng CHỦ ĐỘNG chọn cấp quyền (Opt-in).
 * Không bao giờ gửi email, UID, mật khẩu hay dữ liệu ngoài danh mục đã chọn.
 */
export function buildConsentedHealthSummary(
  snapshot: UserHealthSnapshot,
  selectedCategories: AiShareCategory[]
): Record<string, unknown> {
  if (selectedCategories.length === 0) return {};

  const today = getVnDateKey();
  const last7Days = new Set(getRecentVnDateKeys(7));
  const summary: Record<string, unknown> = {
    period: '7 ngày gần nhất (Asia/Ho_Chi_Minh)',
    todayDate: today
  };

  if (selectedCategories.includes('water')) {
    const todayMl = snapshot.waterLogs
      .filter((l) => l.dateKey === today)
      .reduce((acc, l) => acc + l.amountMl, 0);
    const weekTotalMl = snapshot.waterLogs
      .filter((l) => last7Days.has(l.dateKey))
      .reduce((acc, l) => acc + l.amountMl, 0);
    summary.water = {
      dailyGoalMl: snapshot.settings.waterGoalMl,
      todayMl,
      last7DaysAvgMl: Math.round(weekTotalMl / 7)
    };
  }

  if (selectedCategories.includes('eye_care')) {
    const recentEye = snapshot.eyeCareLogs.filter((l) => last7Days.has(l.dateKey));
    summary.eyeCare = {
      completedDrops7d: recentEye.filter((l) => l.type === 'eye_drop' && l.status === 'completed')
        .length,
      skippedDrops7d: recentEye.filter((l) => l.type === 'eye_drop' && l.status === 'skipped')
        .length,
      completedRests7d: recentEye.filter((l) => l.type === 'eye_rest' && l.status === 'completed')
        .length
    };
  }

  if (selectedCategories.includes('medication')) {
    const recentMeds = snapshot.medicationLogs.filter((l) => last7Days.has(l.dateKey));
    summary.medication = {
      activeMedicationsCount: snapshot.medications.filter((m) => m.active).length,
      takenLogs7d: recentMeds.filter((l) => l.status === 'taken').length,
      skippedLogs7d: recentMeds.filter((l) => l.status === 'skipped').length
    };
  }

  if (selectedCategories.includes('activity')) {
    const recentAct = snapshot.activityLogs.filter((l) => last7Days.has(l.dateKey));
    const totalMin = recentAct.reduce((acc, l) => acc + l.durationMinutes, 0);
    summary.activity = {
      dailyGoalMinutes: snapshot.settings.activityGoalMinutes,
      totalMinutes7d: totalMin,
      sessions7d: recentAct.length
    };
  }

  if (selectedCategories.includes('sleep')) {
    const recentSleep = snapshot.sleepLogs.filter((l) => last7Days.has(l.dateKey));
    const avgMin =
      recentSleep.length > 0
        ? Math.round(
            recentSleep.reduce((acc, l) => acc + l.durationMinutes, 0) / recentSleep.length
          )
        : 0;
    const avgQuality =
      recentSleep.length > 0
        ? Number(
            (
              recentSleep.reduce((acc, l) => acc + l.quality, 0) / recentSleep.length
            ).toFixed(1)
          )
        : 0;
    summary.sleep = {
      goalMinutes: snapshot.settings.sleepGoalMinutes,
      loggedNights7d: recentSleep.length,
      avgDurationMinutes: avgMin,
      avgQualityOutOf5: avgQuality
    };
  }

  if (selectedCategories.includes('journal')) {
    const recentJournal = snapshot.healthJournal.filter((l) => last7Days.has(l.dateKey));
    const weights = recentJournal.map((j) => j.weightKg).filter((w): w is number => typeof w === 'number');
    summary.journal = {
      entries7d: recentJournal.length,
      avgMoodOutOf5:
        recentJournal.length > 0
          ? Number(
              (recentJournal.reduce((a, b) => a + b.mood, 0) / recentJournal.length).toFixed(1)
            )
          : null,
      avgEnergyOutOf5:
        recentJournal.length > 0
          ? Number(
              (recentJournal.reduce((a, b) => a + b.energy, 0) / recentJournal.length).toFixed(1)
            )
          : null,
      latestWeightKg: weights[0] ?? null
    };
  }

  return summary;
}

export async function checkLocalAiBackendHealth(): Promise<{
  available: boolean;
  model?: string;
}> {
  if (isFirebaseConfigured) return { available: true, model: 'gemini-4-hydrogen' };
  try {
    const res = await fetch('/api/ai/health', { method: 'GET' });
    if (!res.ok) return { available: false };
    const data = (await res.json()) as { configured?: boolean; model?: string };
    return { available: Boolean(data.configured), model: data.model };
  } catch {
    return { available: false };
  }
}

export async function sendHealthAssistantMessage(
  payload: AiChatRequestPayload
): Promise<AiChatResponsePayload> {
  if (!isFirebaseConfigured) {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = (await res.json().catch(() => ({}))) as Partial<AiChatResponsePayload> & {
      error?: string;
    };
    if (!res.ok || !body.reply) {
      throw new Error(
        body.error ||
          'Backend Gemini AI chưa sẵn sàng. Nếu đang chạy trên Vercel, hãy thêm biến môi trường GEMINI_API_KEY trong Vercel Project Settings rồi Redeploy.'
      );
    }
    return {
      reply: body.reply,
      interactionId: body.interactionId,
      model: body.model
    };
  }

  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Không thể khởi tạo kết nối Firebase Functions.');
  }

  const callable = httpsCallable<AiChatRequestPayload, AiChatResponsePayload>(
    services.functions,
    'healthAssistantChat'
  );
  const res = await callable(payload);
  return res.data;
}
