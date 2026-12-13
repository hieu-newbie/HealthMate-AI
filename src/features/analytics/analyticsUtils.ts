import type { Reminder, UserHealthSnapshot } from '@/types/health';
import {
  formatShortVnDate,
  getRecentVnDateKeys,
  getVnDateKey,
  getVnDayOfWeek,
  getVnTimeHHmm,
  timeToMinutes
} from '@/lib/timezone';
import { clampPercentage } from '@/lib/utils';

export type AnalyticsPeriod = 'day' | 'week' | 'month';

export interface UpcomingReminderItem {
  reminder: Reminder;
  time: string;
  isToday: boolean;
  minutesAway: number;
}

export function getUpcomingReminders(
  reminders: Reminder[],
  now: Date = new Date(),
  limit = 5
): UpcomingReminderItem[] {
  const todayKey = getVnDateKey(now);
  const todayDow = getVnDayOfWeek(now);
  const nowMinutes = timeToMinutes(getVnTimeHHmm(now));

  const items: UpcomingReminderItem[] = [];

  for (const rem of reminders) {
    if (!rem.enabled) continue;
    if (rem.startDate && todayKey < rem.startDate) continue;
    if (rem.endDate && todayKey > rem.endDate) continue;

    if (rem.daysOfWeek.includes(todayDow)) {
      for (const time of rem.scheduleTimes) {
        const target = timeToMinutes(time);
        if (target >= nowMinutes) {
          items.push({
            reminder: rem,
            time,
            isToday: true,
            minutesAway: target - nowMinutes
          });
        }
      }
    }
  }

  return items.sort((a, b) => a.minutesAway - b.minutesAway).slice(0, limit);
}

export interface TodayHealthMetrics {
  waterMl: number;
  waterGoalMl: number;
  waterPct: number;
  eyeDropsCompleted: number;
  eyeRestsCompleted: number;
  medsScheduledCount: number;
  medsTakenCount: number;
  medsPct: number;
  activityMinutes: number;
  activityGoalMinutes: number;
  activityPct: number;
  sleepMinutes: number;
  sleepGoalMinutes: number;
  sleepPct: number;
  overallCompletionPct: number;
}

export function computeTodayMetrics(
  snapshot: UserHealthSnapshot,
  now: Date = new Date()
): TodayHealthMetrics {
  const todayKey = getVnDateKey(now);
  const todayDow = getVnDayOfWeek(now);

  const waterMl = snapshot.waterLogs
    .filter((l) => l.dateKey === todayKey)
    .reduce((sum, l) => sum + l.amountMl, 0);
  const waterGoalMl = snapshot.settings.waterGoalMl || 2000;
  const waterPct = clampPercentage(waterMl, waterGoalMl);

  const eyeToday = snapshot.eyeCareLogs.filter((l) => l.dateKey === todayKey);
  const eyeDropsCompleted = eyeToday.filter(
    (l) => l.type === 'eye_drop' && l.status === 'completed'
  ).length;
  const eyeRestsCompleted = eyeToday.filter(
    (l) => l.type === 'eye_rest' && l.status === 'completed'
  ).length;

  const activeTodayMeds = snapshot.medications.filter(
    (m) =>
      m.active &&
      m.daysOfWeek.includes(todayDow) &&
      m.startDate <= todayKey &&
      (!m.endDate || m.endDate >= todayKey)
  );
  const medsScheduledCount = activeTodayMeds.reduce(
    (sum, m) => sum + m.scheduleTimes.length,
    0
  );
  const medsTakenCount = snapshot.medicationLogs.filter(
    (l) => l.dateKey === todayKey && l.status === 'taken'
  ).length;
  const medsPct =
    medsScheduledCount > 0 ? clampPercentage(medsTakenCount, medsScheduledCount) : 0;

  const activityMinutes = snapshot.activityLogs
    .filter((l) => l.dateKey === todayKey)
    .reduce((sum, l) => sum + l.durationMinutes, 0);
  const activityGoalMinutes = snapshot.settings.activityGoalMinutes || 30;
  const activityPct = clampPercentage(activityMinutes, activityGoalMinutes);

  const todaySleep = snapshot.sleepLogs.find((l) => l.dateKey === todayKey);
  const sleepMinutes = todaySleep?.durationMinutes ?? 0;
  const sleepGoalMinutes = snapshot.settings.sleepGoalMinutes || 480;
  const sleepPct = clampPercentage(sleepMinutes, sleepGoalMinutes);

  // Tính tỷ lệ hoàn thành tổng hợp dựa trên các mục tiêu đang có hoạt động/thiết lập
  const components: number[] = [waterPct, activityPct, sleepPct];
  if (medsScheduledCount > 0) components.push(medsPct);
  const overallCompletionPct = Math.round(
    components.reduce((a, b) => a + b, 0) / components.length
  );

  return {
    waterMl,
    waterGoalMl,
    waterPct,
    eyeDropsCompleted,
    eyeRestsCompleted,
    medsScheduledCount,
    medsTakenCount,
    medsPct,
    activityMinutes,
    activityGoalMinutes,
    activityPct,
    sleepMinutes,
    sleepGoalMinutes,
    sleepPct,
    overallCompletionPct
  };
}

export interface PeriodAnalyticsResult {
  daysCount: number;
  dailySeries: Array<{
    dateKey: string;
    label: string;
    waterMl: number;
    activityMinutes: number;
    sleepHours: number;
    completionPct: number;
  }>;
  pieDistribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  totals: {
    waterMl: number;
    avgWaterMl: number;
    activityMinutes: number;
    avgSleepMinutes: number;
    eyeSessions: number;
    medsTaken: number;
    medsSkipped: number;
    journalCount: number;
    completionRatePct: number;
  };
}

export function computePeriodAnalytics(
  snapshot: UserHealthSnapshot,
  period: AnalyticsPeriod,
  now: Date = new Date()
): PeriodAnalyticsResult {
  const daysCount = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const dateKeys = getRecentVnDateKeys(daysCount, now);
  const keySet = new Set(dateKeys);

  const waterGoal = snapshot.settings.waterGoalMl || 2000;
  const actGoal = snapshot.settings.activityGoalMinutes || 30;
  const sleepGoal = snapshot.settings.sleepGoalMinutes || 480;

  const dailySeries = dateKeys.map((key) => {
    const waterMl = snapshot.waterLogs
      .filter((l) => l.dateKey === key)
      .reduce((s, l) => s + l.amountMl, 0);
    const activityMinutes = snapshot.activityLogs
      .filter((l) => l.dateKey === key)
      .reduce((s, l) => s + l.durationMinutes, 0);
    const sleep = snapshot.sleepLogs.find((l) => l.dateKey === key);
    const sleepMinutes = sleep?.durationMinutes ?? 0;

    const wPct = clampPercentage(waterMl, waterGoal);
    const aPct = clampPercentage(activityMinutes, actGoal);
    const sPct = clampPercentage(sleepMinutes, sleepGoal);
    const completionPct = Math.round((wPct + aPct + sPct) / 3);

    return {
      dateKey: key,
      label: formatShortVnDate(key),
      waterMl,
      activityMinutes,
      sleepHours: Number((sleepMinutes / 60).toFixed(1)),
      completionPct
    };
  });

  const waterInPeriod = snapshot.waterLogs.filter((l) => keySet.has(l.dateKey));
  const eyeInPeriod = snapshot.eyeCareLogs.filter((l) => keySet.has(l.dateKey));
  const medInPeriod = snapshot.medicationLogs.filter((l) => keySet.has(l.dateKey));
  const actInPeriod = snapshot.activityLogs.filter((l) => keySet.has(l.dateKey));
  const sleepInPeriod = snapshot.sleepLogs.filter((l) => keySet.has(l.dateKey));
  const journalInPeriod = snapshot.healthJournal.filter((l) => keySet.has(l.dateKey));

  const totalWaterMl = waterInPeriod.reduce((s, l) => s + l.amountMl, 0);
  const totalActMin = actInPeriod.reduce((s, l) => s + l.durationMinutes, 0);
  const avgSleepMinutes =
    sleepInPeriod.length > 0
      ? Math.round(
          sleepInPeriod.reduce((s, l) => s + l.durationMinutes, 0) / sleepInPeriod.length
        )
      : 0;

  const completionRatePct =
    dailySeries.length > 0
      ? Math.round(
          dailySeries.reduce((s, d) => s + d.completionPct, 0) / dailySeries.length
        )
      : 0;

  const pieDistribution = [
    { name: 'Uống nước', value: waterInPeriod.length, color: '#0284c7' },
    { name: 'Chăm sóc mắt', value: eyeInPeriod.length, color: '#0d9488' },
    { name: 'Thuốc', value: medInPeriod.length, color: '#059669' },
    { name: 'Vận động', value: actInPeriod.length, color: '#10b981' },
    { name: 'Giấc ngủ', value: sleepInPeriod.length, color: '#6366f1' },
    { name: 'Nhật ký', value: journalInPeriod.length, color: '#0ea5e9' }
  ].filter((item) => item.value > 0);

  return {
    daysCount,
    dailySeries,
    pieDistribution,
    totals: {
      waterMl: totalWaterMl,
      avgWaterMl: Math.round(totalWaterMl / daysCount),
      activityMinutes: totalActMin,
      avgSleepMinutes,
      eyeSessions: eyeInPeriod.filter((e) => e.status === 'completed').length,
      medsTaken: medInPeriod.filter((m) => m.status === 'taken').length,
      medsSkipped: medInPeriod.filter((m) => m.status === 'skipped').length,
      journalCount: journalInPeriod.length,
      completionRatePct
    }
  };
}
