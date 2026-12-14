import { describe, it, expect } from 'vitest';
import {
  calculateSleepDurationMinutes,
  getVnDateKey,
  getVnTimeHHmm,
  getRecentVnDateKeys
} from '@/lib/timezone';
import {
  waterLogSchema,
  medicationSchema,
  eyeDropScheduleSchema,
  healthJournalSchema
} from '@/lib/validation';
import { LocalHealthRepository } from '@/services/repository';
import { buildConsentedHealthSummary } from '@/services/aiClient';
import {
  computePeriodAnalytics,
  computeTodayMetrics,
  getUpcomingReminders
} from '@/features/analytics/analyticsUtils';
import { DEFAULT_USER_SETTINGS, type UserHealthSnapshot } from '@/types/health';

describe('Vietnam Timezone Utilities (Asia/Ho_Chi_Minh)', () => {
  it('chuyển đổi ngày/giờ UTC sang giờ Việt Nam chính xác kể cả khi sang ngày mới', () => {
    // 2026-12-13T18:30:00Z == 2026-12-14 01:30 giờ VN
    const d = new Date('2026-12-13T18:30:00.000Z');
    expect(getVnDateKey(d)).toBe('2026-12-14');
    expect(getVnTimeHHmm(d)).toBe('01:30');
  });

  it('tính chính xác thời lượng ngủ xuyên đêm', () => {
    expect(calculateSleepDurationMinutes('23:00', '07:00')).toBe(480);
    expect(calculateSleepDurationMinutes('22:30', '06:15')).toBe(465);
    expect(calculateSleepDurationMinutes('13:00', '14:30')).toBe(90);
  });

  it('tạo danh sách N ngày gần nhất đúng thứ tự cũ -> mới', () => {
    const keys = getRecentVnDateKeys(3, new Date('2026-12-13T05:00:00.000Z'));
    expect(keys).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
  });
});

describe('Zod Validation Schemas', () => {
  it('kiểm tra dữ liệu nước uống đúng giới hạn', () => {
    expect(waterLogSchema.safeParse({ amountMl: 250 }).success).toBe(true);
    expect(waterLogSchema.safeParse({ amountMl: 10 }).success).toBe(false);
    expect(waterLogSchema.safeParse({ amountMl: 5000 }).success).toBe(false);
  });

  it('yêu cầu nhập đầy đủ tên thuốc và liều theo đơn bác sĩ', () => {
    expect(
      medicationSchema.safeParse({
        name: 'Vitamin D3',
        dosageNote: '1 viên sau ăn sáng',
        scheduleTimes: ['08:00'],
        daysOfWeek: [1, 2, 3],
        startDate: '2026-12-13'
      }).success
    ).toBe(true);

    expect(
      medicationSchema.safeParse({
        name: 'Vitamin D3',
        dosageNote: '',
        scheduleTimes: ['08:00'],
        daysOfWeek: [1],
        startDate: '2026-12-13'
      }).success
    ).toBe(false);
  });

  it('kiểm tra định dạng giờ cho lịch nhỏ mắt và phạm vi tâm trạng nhật ký', () => {
    expect(
      eyeDropScheduleSchema.safeParse({
        dropName: 'Nước mắt nhân tạo',
        scheduleTimes: ['25:99'],
        daysOfWeek: [1],
        startDate: '2026-12-13'
      }).success
    ).toBe(false);

    expect(
      healthJournalSchema.safeParse({
        mood: 5,
        energy: 4,
        weightKg: 62.5,
        note: 'Ngủ ngon, tinh thần tốt'
      }).success
    ).toBe(true);
  });
});

describe('Repository Data Isolation & Export/Delete Integration', () => {
  it('phân tách tuyệt đối dữ liệu giữa 2 tài khoản khác nhau', async () => {
    const repo = new LocalHealthRepository();
    await repo.saveItem('water_logs', {
      id: 'w1',
      userId: 'user_a',
      amountMl: 300,
      dateKey: '2026-12-13',
      loggedAt: '2026-12-13T02:00:00.000Z'
    });
    await repo.saveItem('water_logs', {
      id: 'w2',
      userId: 'user_b',
      amountMl: 500,
      dateKey: '2026-12-13',
      loggedAt: '2026-12-13T03:00:00.000Z'
    });

    const dataA = await repo.exportAllData('user_a');
    const dataB = await repo.exportAllData('user_b');

    expect(dataA.waterLogs).toHaveLength(1);
    expect(dataA.waterLogs[0].amountMl).toBe(300);
    expect(dataB.waterLogs).toHaveLength(1);
    expect(dataB.waterLogs[0].amountMl).toBe(500);

    await repo.deleteAllUserData('user_a');
    const afterDeleteA = await repo.exportAllData('user_a');
    const afterDeleteB = await repo.exportAllData('user_b');
    expect(afterDeleteA.waterLogs).toHaveLength(0);
    expect(afterDeleteB.waterLogs).toHaveLength(1);
  });

  it('xuất JSON từ máy A và nhập sang máy B (merge & replace) chuẩn hóa userId', async () => {
    const repo = new LocalHealthRepository();
    await repo.saveItem('water_logs', {
      id: 'w_from_a',
      userId: 'device_a',
      amountMl: 400,
      dateKey: '2026-12-14',
      loggedAt: '2026-12-14T03:00:00.000Z'
    });
    await repo.saveItem('water_logs', {
      id: 'w_existing_b',
      userId: 'device_b',
      amountMl: 200,
      dateKey: '2026-12-14',
      loggedAt: '2026-12-14T02:00:00.000Z'
    });

    const exportedFromA = await repo.exportAllData('device_a');
    const importedMerge = await repo.importAllData('device_b', exportedFromA, 'merge');
    expect(importedMerge).toBe(1);

    const bAfterMerge = await repo.exportAllData('device_b');
    expect(bAfterMerge.waterLogs).toHaveLength(2);
    expect(bAfterMerge.waterLogs.every((w) => w.userId === 'device_b')).toBe(true);

    await repo.importAllData('device_b', exportedFromA, 'replace');
    const bAfterReplace = await repo.exportAllData('device_b');
    expect(bAfterReplace.waterLogs).toHaveLength(1);
    expect(bAfterReplace.waterLogs[0].id).toBe('w_from_a');
  });
});

describe('Gemini AI Opt-in Consent Summary & Analytics Engine', () => {
  const now = new Date('2026-12-13T03:00:00.000Z'); // 10:00 VN
  const todayKey = getVnDateKey(now);

  const snapshot: UserHealthSnapshot = {
    profile: null,
    settings: DEFAULT_USER_SETTINGS('u1'),
    reminders: [
      {
        id: 'r1',
        userId: 'u1',
        category: 'water',
        title: 'Uống nước trưa',
        message: 'Uống 200ml',
        scheduleTimes: ['11:30', '15:00'],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      }
    ],
    waterLogs: [
      {
        id: 'w1',
        userId: 'u1',
        amountMl: 1000,
        dateKey: todayKey,
        loggedAt: now.toISOString()
      }
    ],
    eyeCareLogs: [
      {
        id: 'e1',
        userId: 'u1',
        type: 'eye_rest',
        status: 'completed',
        durationSeconds: 20,
        dateKey: todayKey,
        loggedAt: now.toISOString()
      }
    ],
    medications: [],
    medicationLogs: [],
    activityLogs: [
      {
        id: 'a1',
        userId: 'u1',
        activityType: 'walk',
        durationMinutes: 15,
        dateKey: todayKey,
        loggedAt: now.toISOString()
      }
    ],
    sleepLogs: [
      {
        id: 's1',
        userId: 'u1',
        bedTime: '23:00',
        wakeTime: '07:00',
        durationMinutes: 480,
        quality: 4,
        dateKey: todayKey,
        loggedAt: now.toISOString()
      }
    ],
    healthJournal: [
      {
        id: 'j1',
        userId: 'u1',
        weightKg: 64,
        mood: 4,
        energy: 5,
        note: 'Cảm thấy khỏe khoắn',
        dateKey: todayKey,
        loggedAt: now.toISOString()
      }
    ],
    notifications: [],
    aiConversations: [],
    aiMessages: []
  };

  it('chỉ đưa vào summary các nhóm dữ liệu người dùng chọn chia sẻ', () => {
    expect(buildConsentedHealthSummary(snapshot, [])).toEqual({});

    const onlyWater = buildConsentedHealthSummary(snapshot, ['water']);
    expect(onlyWater).toHaveProperty('water');
    expect(onlyWater).not.toHaveProperty('journal');
    expect(onlyWater).not.toHaveProperty('sleep');
  });

  it('tính toán chính xác tiến độ hôm nay, lịch sắp tới và thống kê tuần', () => {
    const metrics = computeTodayMetrics(snapshot, now);
    expect(metrics.waterPct).toBe(50); // 1000/2000
    expect(metrics.activityPct).toBe(50); // 15/30
    expect(metrics.sleepPct).toBe(100); // 480/480
    expect(metrics.eyeRestsCompleted).toBe(1);
    expect(metrics.overallCompletionPct).toBe(67); // round((50+50+100)/3)

    const upcoming = getUpcomingReminders(snapshot.reminders, now);
    expect(upcoming).toHaveLength(2);
    expect(upcoming[0].time).toBe('11:30');

    const analytics = computePeriodAnalytics(snapshot, 'week', now);
    expect(analytics.dailySeries).toHaveLength(7);
    expect(analytics.totals.waterMl).toBe(1000);
    expect(analytics.totals.activityMinutes).toBe(15);
    expect(analytics.pieDistribution.length).toBeGreaterThan(0);
  });
});
