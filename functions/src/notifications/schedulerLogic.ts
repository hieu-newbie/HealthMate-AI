import { getVnNowParts, hhmmToMinutes, isWithinQuietHours } from '../utils/timezone';

export type ReminderCategory =
  | 'water'
  | 'eye_drop'
  | 'eye_rest'
  | 'medication'
  | 'activity'
  | 'sleep';

export interface ServerReminderDoc {
  id: string;
  userId: string;
  category: ReminderCategory;
  title: string;
  message: string;
  scheduleTimes: string[];
  daysOfWeek: number[];
  startDate?: string;
  endDate?: string;
  enabled: boolean;
  lastDispatchedSlot?: string;
}

export interface QuietHoursConfig {
  quietHoursStart?: string;
  quietHoursEnd?: string;
}

export interface DispatchDecision {
  reminder: ServerReminderDoc;
  slot: string; // YYYY-MM-DD_HH:mm
  dedupKey: string;
  kind: 'due' | 'missed';
  scheduledTime: string;
}

/**
 * Đánh giá các lịch nhắc đến hạn hoặc bị bỏ lỡ theo đúng múi giờ Asia/Ho_Chi_Minh.
 * - `due`: đúng phút hiện tại (hoặc trễ tối đa 2 phút do độ trễ cold-start của Scheduler).
 * - `missed`: quá hạn từ 15 đến 120 phút trong ngày mà chưa từng được gửi cho khung giờ đó.
 * - Thuốc (`medication`) và nhỏ mắt (`eye_drop`) được ưu tiên bỏ qua chế độ giờ yên lặng.
 */
export function evaluateReminderDispatch(
  reminder: ServerReminderDoc,
  now: Date,
  quietConfig?: QuietHoursConfig
): DispatchDecision[] {
  if (!reminder.enabled || !Array.isArray(reminder.scheduleTimes) || reminder.scheduleTimes.length === 0) {
    return [];
  }

  const vn = getVnNowParts(now);

  if (!reminder.daysOfWeek.includes(vn.dayOfWeek)) {
    return [];
  }
  if (reminder.startDate && vn.dateKey < reminder.startDate) {
    return [];
  }
  if (reminder.endDate && vn.dateKey > reminder.endDate) {
    return [];
  }

  const isCriticalMedical =
    reminder.category === 'medication' || reminder.category === 'eye_drop';
  if (
    !isCriticalMedical &&
    isWithinQuietHours(vn.minutesOfDay, quietConfig?.quietHoursStart, quietConfig?.quietHoursEnd)
  ) {
    return [];
  }

  const decisions: DispatchDecision[] = [];

  for (const scheduledTime of reminder.scheduleTimes) {
    const targetMinutes = hhmmToMinutes(scheduledTime);
    if (targetMinutes < 0) continue;

    const diff = vn.minutesOfDay - targetMinutes;
    const slot = `${vn.dateKey}_${scheduledTime}`;

    if (reminder.lastDispatchedSlot === slot) {
      continue;
    }

    if (diff >= 0 && diff <= 2) {
      decisions.push({
        reminder,
        slot,
        dedupKey: `${reminder.id}_${slot}_due`,
        kind: 'due',
        scheduledTime
      });
    } else if (diff >= 15 && diff <= 120) {
      decisions.push({
        reminder,
        slot,
        dedupKey: `${reminder.id}_${slot}_missed`,
        kind: 'missed',
        scheduledTime
      });
    }
  }

  return decisions;
}
