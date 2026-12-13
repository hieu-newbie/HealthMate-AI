import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateReminderDispatch } from '../notifications/schedulerLogic';
import {
  buildPromptWithConsentedContext,
  HEALTHMATE_SYSTEM_INSTRUCTION
} from '../ai/healthAssistantChat';
import { isWithinQuietHours, getVnNowParts } from '../utils/timezone';

test('Vietnam Timezone: chuyển đổi UTC sang Asia/Ho_Chi_Minh chính xác', () => {
  const parts = getVnNowParts(new Date('2026-12-13T01:00:00.000Z'));
  assert.equal(parts.dateKey, '2026-12-13');
  assert.equal(parts.timeHHmm, '08:00');
  assert.equal(parts.dayOfWeek, 0);
  assert.equal(parts.minutesOfDay, 480);
});

test('Quiet Hours: nhận diện khung giờ yên lặng qua đêm (23:30 -> 06:30)', () => {
  assert.equal(isWithinQuietHours(23 * 60 + 45, '23:30', '06:30'), true);
  assert.equal(isWithinQuietHours(2 * 60, '23:30', '06:30'), true);
  assert.equal(isWithinQuietHours(7 * 60, '23:30', '06:30'), false);
});

test('Notification Engine: đến hạn, chống gửi trùng và phát hiện bỏ lỡ', () => {
  const baseReminder = {
    id: 'rem_1',
    userId: 'user_1',
    category: 'water' as const,
    title: 'Nhắc uống nước',
    message: 'Uống 200ml nước',
    scheduleTimes: ['08:00', '10:00'],
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: true
  };

  // Đúng giờ 08:00 VN
  const due = evaluateReminderDispatch(baseReminder, new Date('2026-12-13T01:00:00.000Z'));
  assert.equal(due.length, 1);
  assert.equal(due[0].kind, 'due');
  assert.equal(due[0].dedupKey, 'rem_1_2026-12-13_08:00_due');

  // Chống gửi trùng khi đã ghi nhận lastDispatchedSlot
  const deduped = evaluateReminderDispatch(
    { ...baseReminder, lastDispatchedSlot: '2026-12-13_08:00' },
    new Date('2026-12-13T01:01:00.000Z')
  );
  assert.equal(deduped.length, 0);

  // Phát hiện lịch bị bỏ lỡ sau 30 phút
  const missed = evaluateReminderDispatch(baseReminder, new Date('2026-12-13T01:30:00.000Z'));
  assert.equal(missed.length, 1);
  assert.equal(missed[0].kind, 'missed');
  assert.equal(missed[0].dedupKey, 'rem_1_2026-12-13_08:00_missed');

  // Tôn trọng giờ yên lặng với uống nước nhưng vẫn ưu tiên gửi nhắc thuốc
  const vn2345 = new Date('2026-12-13T16:45:00.000Z');
  const quietWater = evaluateReminderDispatch(
    { ...baseReminder, scheduleTimes: ['23:45'] },
    vn2345,
    { quietHoursStart: '23:30', quietHoursEnd: '06:30' }
  );
  assert.equal(quietWater.length, 0);

  const quietMed = evaluateReminderDispatch(
    { ...baseReminder, category: 'medication' as const, scheduleTimes: ['23:45'] },
    vn2345,
    { quietHoursStart: '23:30', quietHoursEnd: '06:30' }
  );
  assert.equal(quietMed.length, 1);
});

test('Gemini AI: kiểm soát opt-in dữ liệu và guardrail an toàn y tế', () => {
  const noConsent = buildPromptWithConsentedContext('Uống bao nhiêu nước là tốt?', [], {});
  assert.equal(noConsent, 'Uống bao nhiêu nước là tốt?');

  const withConsent = buildPromptWithConsentedContext(
    'Đánh giá lượng nước',
    ['water'],
    { water: { todayMl: 1200, dailyGoalMl: 2000 } }
  );
  assert.match(withConsent, /water/);
  assert.match(withConsent, /1200/);
  assert.match(HEALTHMATE_SYSTEM_INSTRUCTION, /KHÔNG chẩn đoán bệnh/);
  assert.match(HEALTHMATE_SYSTEM_INSTRUCTION, /KHÔNG kê đơn thuốc/);
});
