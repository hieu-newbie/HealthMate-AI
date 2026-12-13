// ============================================================================
// HEALTHMATE AI — MÔ HÌNH DỮ LIỆU 13 COLLECTIONS CLOUD FIRESTORE
// ============================================================================

export type ThemeMode = 'light' | 'dark' | 'system';

export type ReminderCategory =
  | 'water'
  | 'eye_drop'
  | 'eye_rest'
  | 'medication'
  | 'activity'
  | 'sleep';

export type AiShareCategory =
  | 'water'
  | 'eye_care'
  | 'medication'
  | 'activity'
  | 'sleep'
  | 'journal';

/** 1. Collection: users */
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  timezone: string; // Mặc định 'Asia/Ho_Chi_Minh'
  fcmTokens: FcmDeviceToken[];
  createdAt: string;
  updatedAt: string;
}

export interface FcmDeviceToken {
  token: string;
  deviceLabel: string;
  platform: 'windows' | 'android' | 'web' | 'other';
  updatedAt: string;
}

/** 2. Collection: user_settings */
export interface UserSettings {
  id: string; // == userId
  userId: string;
  theme: ThemeMode;
  waterGoalMl: number; // Mặc định 2000
  sleepGoalMinutes: number; // Mặc định 480 (8 giờ)
  activityGoalMinutes: number; // Mặc định 30 phút/ngày
  eyeRestIntervalMinutes: number; // Quy tắc 20-20-20: mặc định 20 phút
  eyeRestDurationSeconds: number; // Mặc định 20 giây
  bedTimeGoal: string; // HH:mm mặc định '23:00'
  wakeTimeGoal: string; // HH:mm mặc định '07:00'
  quietHoursStart: string; // HH:mm mặc định '23:30'
  quietHoursEnd: string; // HH:mm mặc định '06:30'
  notificationsEnabled: boolean;
  aiConsentDefaults: AiShareCategory[]; // Mặc định [] (opt-in rõ ràng)
  updatedAt: string;
}

/** 3. Collection: reminders */
export interface Reminder {
  id: string;
  userId: string;
  category: ReminderCategory;
  title: string;
  message: string;
  scheduleTimes: string[]; // Danh sách giờ dạng 'HH:mm' theo Asia/Ho_Chi_Minh
  daysOfWeek: number[]; // 0 (CN) .. 6 (T7)
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  enabled: boolean;
  referenceId?: string; // ID thuốc hoặc thuốc nhỏ mắt liên kết
  notes?: string;
  lastDispatchedSlot?: string; // 'YYYY-MM-DD_HH:mm'
  lastDispatchedAt?: string;
  missedCount?: number;
  createdAt: string;
  updatedAt: string;
}

/** 4. Collection: water_logs */
export interface WaterLog {
  id: string;
  userId: string;
  amountMl: number;
  dateKey: string; // YYYY-MM-DD (Asia/Ho_Chi_Minh)
  loggedAt: string; // ISO
  note?: string;
}

/** 5. Collection: eye_care_logs */
export type EyeCareLogType = 'eye_drop' | 'eye_rest';
export type CompletionStatus = 'completed' | 'skipped';

export interface EyeCareLog {
  id: string;
  userId: string;
  type: EyeCareLogType;
  dropName?: string; // Tên thuốc nhỏ mắt (nếu type === 'eye_drop')
  reminderId?: string;
  scheduledTime?: string; // HH:mm
  status: CompletionStatus;
  durationSeconds?: number; // Cho 20-20-20 (20s)
  dateKey: string;
  loggedAt: string;
  note?: string;
}

/** 6. Collection: medications */
export interface Medication {
  id: string;
  userId: string;
  name: string;
  dosageNote: string; // Liều dùng theo đơn bác sĩ (người dùng tự nhập)
  scheduleTimes: string[]; // ['08:00', '20:00']
  daysOfWeek: number[];
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  instructions?: string; // Ghi chú thêm (VD: sau ăn)
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 7. Collection: medication_logs */
export interface MedicationLog {
  id: string;
  userId: string;
  medicationId: string;
  medicationName: string;
  dosageNote: string;
  scheduledTime?: string;
  status: 'taken' | 'skipped';
  dateKey: string;
  loggedAt: string;
  note?: string;
}

/** 8. Collection: activity_logs */
export type ActivityType = 'stand' | 'walk' | 'stretch' | 'exercise';

export interface ActivityLog {
  id: string;
  userId: string;
  activityType: ActivityType;
  durationMinutes: number;
  dateKey: string;
  loggedAt: string;
  note?: string;
}

/** 9. Collection: sleep_logs */
export interface SleepLog {
  id: string;
  userId: string;
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  durationMinutes: number;
  quality: 1 | 2 | 3 | 4 | 5;
  dateKey: string; // Ngày thức dậy YYYY-MM-DD
  loggedAt: string;
  note?: string;
}

/** 10. Collection: health_journal */
export interface HealthJournalEntry {
  id: string;
  userId: string;
  weightKg?: number;
  mood: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  note: string;
  dateKey: string;
  loggedAt: string;
}

/** 11. Collection: notifications */
export type NotificationStatus = 'sent' | 'delivered' | 'read' | 'missed' | 'failed';

export interface NotificationItem {
  id: string;
  userId: string;
  reminderId?: string;
  category: ReminderCategory;
  title: string;
  body: string;
  scheduledSlot: string; // 'YYYY-MM-DD_HH:mm'
  status: NotificationStatus;
  dedupKey: string;
  createdAt: string;
  readAt?: string;
}

/** 12. Collection: ai_conversations */
export interface AiConversation {
  id: string;
  userId: string;
  title: string;
  lastInteractionId?: string;
  sharedCategories: AiShareCategory[];
  createdAt: string;
  updatedAt: string;
}

/** 13. Collection: ai_messages */
export interface AiMessage {
  id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sharedCategories?: AiShareCategory[];
  createdAt: string;
}

/** Bộ dữ liệu toàn phần của 1 người dùng (phục vụ dashboard, analytics và export) */
export interface UserHealthSnapshot {
  profile: UserProfile | null;
  settings: UserSettings;
  reminders: Reminder[];
  waterLogs: WaterLog[];
  eyeCareLogs: EyeCareLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  activityLogs: ActivityLog[];
  sleepLogs: SleepLog[];
  healthJournal: HealthJournalEntry[];
  notifications: NotificationItem[];
  aiConversations: AiConversation[];
  aiMessages: AiMessage[];
}

export const DEFAULT_USER_SETTINGS = (userId: string): UserSettings => ({
  id: userId,
  userId,
  theme: 'system',
  waterGoalMl: 2000,
  sleepGoalMinutes: 480,
  activityGoalMinutes: 30,
  eyeRestIntervalMinutes: 20,
  eyeRestDurationSeconds: 20,
  bedTimeGoal: '23:00',
  wakeTimeGoal: '07:00',
  quietHoursStart: '23:30',
  quietHoursEnd: '06:30',
  notificationsEnabled: false,
  aiConsentDefaults: [],
  updatedAt: new Date().toISOString()
});
