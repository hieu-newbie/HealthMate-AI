import { z } from 'zod';

const timeHHmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateYYYYMMDDRegex = /^\d{4}-\d{2}-\d{2}$/;

export const waterLogSchema = z.object({
  amountMl: z.coerce
    .number()
    .int('Lượng nước phải là số nguyên')
    .min(50, 'Tối thiểu 50ml mỗi lần ghi nhận')
    .max(2000, 'Tối đa 2000ml mỗi lần ghi nhận'),
  note: z.string().trim().max(200, 'Ghi chú tối đa 200 ký tự').optional()
});

export const waterGoalSchema = z.object({
  waterGoalMl: z.coerce
    .number()
    .int()
    .min(500, 'Mục tiêu tối thiểu 500ml/ngày')
    .max(6000, 'Mục tiêu tối đa 6000ml/ngày')
});

export const eyeDropScheduleSchema = z.object({
  dropName: z.string().trim().min(1, 'Vui lòng nhập tên thuốc nhỏ mắt theo đơn').max(120),
  scheduleTimes: z
    .array(z.string().regex(timeHHmmRegex, 'Định dạng giờ phải là HH:mm'))
    .min(1, 'Vui lòng chọn ít nhất 1 khung giờ nhỏ mắt'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'Chọn ít nhất 1 ngày trong tuần'),
  startDate: z.string().regex(dateYYYYMMDDRegex, 'Ngày bắt đầu không hợp lệ'),
  endDate: z
    .string()
    .regex(dateYYYYMMDDRegex, 'Ngày kết thúc không hợp lệ')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(300, 'Ghi chú tối đa 300 ký tự').optional()
});

export const medicationSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên thuốc').max(120),
  dosageNote: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập ghi chú liều dùng theo đúng đơn bác sĩ')
    .max(200),
  scheduleTimes: z
    .array(z.string().regex(timeHHmmRegex, 'Định dạng giờ phải là HH:mm'))
    .min(1, 'Vui lòng nhập ít nhất 1 khung giờ uống thuốc'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'Chọn ít nhất 1 ngày'),
  startDate: z.string().regex(dateYYYYMMDDRegex, 'Ngày bắt đầu không hợp lệ'),
  endDate: z
    .string()
    .regex(dateYYYYMMDDRegex, 'Ngày kết thúc không hợp lệ')
    .optional()
    .or(z.literal('')),
  instructions: z.string().trim().max(300).optional()
});

export const activityLogSchema = z.object({
  activityType: z.enum(['stand', 'walk', 'stretch', 'exercise']),
  durationMinutes: z.coerce
    .number()
    .int('Thời lượng phải là số nguyên')
    .min(1, 'Tối thiểu 1 phút')
    .max(360, 'Tối đa 360 phút mỗi phiên'),
  note: z.string().trim().max(250).optional()
});

export const sleepLogSchema = z.object({
  bedTime: z.string().regex(timeHHmmRegex, 'Giờ đi ngủ không hợp lệ (HH:mm)'),
  wakeTime: z.string().regex(timeHHmmRegex, 'Giờ thức dậy không hợp lệ (HH:mm)'),
  quality: z.coerce.number().int().min(1).max(5),
  dateKey: z.string().regex(dateYYYYMMDDRegex, 'Ngày không hợp lệ'),
  note: z.string().trim().max(300).optional()
});

export const healthJournalSchema = z.object({
  weightKg: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number().min(20, 'Cân nặng tối thiểu 20kg').max(300, 'Cân nặng tối đa 300kg').optional()
  ),
  mood: z.coerce.number().int().min(1).max(5),
  energy: z.coerce.number().int().min(1).max(5),
  note: z.string().trim().min(1, 'Hãy viết ngắn gọn cảm nhận sức khỏe hôm nay').max(1000)
});

export const reminderSchema = z.object({
  category: z.enum(['water', 'eye_drop', 'eye_rest', 'medication', 'activity', 'sleep']),
  title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(120),
  message: z.string().trim().min(2, 'Nội dung nhắc tối thiểu 2 ký tự').max(250),
  scheduleTimes: z
    .array(z.string().regex(timeHHmmRegex, 'Giờ không hợp lệ'))
    .min(1, 'Cần ít nhất 1 khung giờ'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'Chọn ít nhất 1 ngày'),
  startDate: z.string().regex(dateYYYYMMDDRegex).optional().or(z.literal('')),
  endDate: z.string().regex(dateYYYYMMDDRegex).optional().or(z.literal('')),
  enabled: z.boolean().default(true),
  notes: z.string().trim().max(300).optional()
});

export const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự')
});

export const registerSchema = loginSchema.extend({
  displayName: z.string().trim().min(2, 'Tên hiển thị tối thiểu 2 ký tự').max(80)
});
