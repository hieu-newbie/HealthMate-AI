import { describe, it, expect } from 'vitest';
import {
  evaluateReminderDispatch,
  type ServerReminderDoc
} from '../notifications/schedulerLogic';
import { buildPromptWithConsentedContext, HEALTHMATE_SYSTEM_INSTRUCTION } from '../ai/healthAssistantChat';
import { isWithinQuietHours, getVnNowParts } from '../utils/timezone';

describe('Vietnam Timezone & Quiet Hours', () => {
  it('chuyển đổi chính xác UTC sang giờ Asia/Ho_Chi_Minh (UTC+7)', () => {
    // 2026-12-13T01:00:00Z == 2026-12-13 08:00 giờ VN (Chủ Nhật = 0)
    const parts = getVnNowParts(new Date('2026-12-13T01:00:00.000Z'));
    expect(parts.dateKey).toBe('2026-12-13');
    expect(parts.timeHHmm).toBe('08:00');
    expect(parts.dayOfWeek).toBe(0);
    expect(parts.minutesOfDay).toBe(480);
  });

  it('xác định chính xác khung giờ yên lặng xuyên đêm (23:30 -> 06:30)', () => {
    expect(isWithinQuietHours(23 * 60 + 45, '23:30', '06:30')).toBe(true);
    expect(isWithinQuietHours(2 * 60, '23:30', '06:30')).toBe(true);
    expect(isWithinQuietHours(7 * 60, '23:30', '06:30')).toBe(false);
  });
});

describe('Notification Scheduler Logic (dedup, missed, quiet hours)', () => {
  const baseReminder: ServerReminderDoc = {
    id: 'rem_1',
    userId: 'user_1',
    category: 'water',
    title: 'Nhắc uống nước',
    message: 'Uống 200ml nước',
    scheduleTimes: ['08:00', '10:00'],
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: true
  };

  it('phát hiện đúng lịch đến hạn và sinh dedupKey chính xác', () => {
    const vn0800 = new Date('2026-12-13T01:00:00.000Z'); // 08:00 VN
    const decisions = evaluateReminderDispatch(baseReminder, vn0800);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].kind).toBe('due');
    expect(decisions[0].dedupKey).toBe('rem_1_2026-12-13_08:00_due');
  });

  it('chống gửi trùng khi lastDispatchedSlot trùng khớp khung giờ', () => {
    const vn0801 = new Date('2026-12-13T01:01:00.000Z'); // 08:01 VN
    const decisions = evaluateReminderDispatch(
      { ...baseReminder, lastDispatchedSlot: '2026-12-13_08:00' },
      vn0801
    );
    expect(decisions).toHaveLength(0);
  });

  it('phát hiện lịch bị bỏ lỡ sau 30 phút chưa được gửi', () => {
    const vn0830 = new Date('2026-12-13T01:30:00.000Z'); // 08:30 VN
    const decisions = evaluateReminderDispatch(baseReminder, vn0830);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].kind).toBe('missed');
    expect(decisions[0].dedupKey).toBe('rem_1_2026-12-13_08:00_missed');
  });

  it('tôn trọng giờ yên lặng với uống nước nhưng ưu tiên gửi nhắc thuốc', () => {
    const vn2345 = new Date('2026-12-13T16:45:00.000Z'); // 23:45 VN
    const waterDecisions = evaluateReminderDispatch(
      { ...baseReminder, scheduleTimes: ['23:45'] },
      vn2345,
      { quietHoursStart: '23:30', quietHoursEnd: '06:30' }
    );
    expect(waterDecisions).toHaveLength(0);

    const medDecisions = evaluateReminderDispatch(
      { ...baseReminder, category: 'medication', scheduleTimes: ['23:45'] },
      vn2345,
      { quietHoursStart: '23:30', quietHoursEnd: '06:30' }
    );
    expect(medDecisions).toHaveLength(1);
  });
});

describe('Gemini AI Privacy Consent & Medical Guardrails', () => {
  it('không đính kèm dữ liệu sức khỏe khi người dùng chưa chọn danh mục nào', () => {
    const prompt = buildPromptWithConsentedContext('Uống bao nhiêu nước là tốt?', [], {});
    expect(prompt).toBe('Uống bao nhiêu nước là tốt?');
  });

  it('chỉ đính kèm đúng tóm tắt đã được người dùng cấp quyền', () => {
    const prompt = buildPromptWithConsentedContext(
      'Đánh giá lượng nước giúp tôi',
      ['water'],
      { water: { todayMl: 1200, dailyGoalMl: 2000 } }
    );
    expect(prompt).toContain('water');
    expect(prompt).toContain('1200');
    expect(HEALTHMATE_SYSTEM_INSTRUCTION).toContain('KHÔNG chẩn đoán bệnh');
    expect(HEALTHMATE_SYSTEM_INSTRUCTION).toContain('KHÔNG kê đơn thuốc');
  });
});
