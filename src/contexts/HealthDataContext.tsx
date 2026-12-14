import * as React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { healthRepository } from '@/services/repository';
import {
  DEFAULT_USER_SETTINGS,
  type ActivityLog,
  type AiConversation,
  type AiMessage,
  type EyeCareLog,
  type FcmDeviceToken,
  type HealthJournalEntry,
  type Medication,
  type MedicationLog,
  type NotificationItem,
  type Reminder,
  type SleepLog,
  type UserHealthSnapshot,
  type UserSettings,
  type WaterLog
} from '@/types/health';
import { generateId } from '@/lib/utils';
import { getVnDateKey, calculateSleepDurationMinutes } from '@/lib/timezone';

interface HealthDataContextValue {
  data: UserHealthSnapshot;
  loading: boolean;
  error: string | null;
  storageMode: 'firebase' | 'local';
  // Settings & Profile
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  registerDeviceToken: (token: FcmDeviceToken) => Promise<void>;
  // Water
  addWaterLog: (amountMl: number, note?: string) => Promise<void>;
  deleteWaterLog: (id: string) => Promise<void>;
  // Eye Care
  addEyeCareLog: (entry: Omit<EyeCareLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => Promise<void>;
  deleteEyeCareLog: (id: string) => Promise<void>;
  // Medications
  saveMedication: (med: Omit<Medication, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Medication>;
  toggleMedicationActive: (id: string, active: boolean) => Promise<void>;
  deleteMedication: (id: string) => Promise<void>;
  logMedicationDose: (entry: Omit<MedicationLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => Promise<void>;
  // Activity
  addActivityLog: (entry: Omit<ActivityLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => Promise<void>;
  deleteActivityLog: (id: string) => Promise<void>;
  // Sleep
  addSleepLog: (entry: {
    bedTime: string;
    wakeTime: string;
    quality: 1 | 2 | 3 | 4 | 5;
    dateKey: string;
    note?: string;
  }) => Promise<void>;
  deleteSleepLog: (id: string) => Promise<void>;
  // Health Journal
  addJournalEntry: (entry: Omit<HealthJournalEntry, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => Promise<void>;
  deleteJournalEntry: (id: string) => Promise<void>;
  // Reminders & Notifications
  saveReminder: (rem: Omit<Reminder, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Reminder>;
  toggleReminder: (id: string, enabled: boolean) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  addLocalNotificationRecord: (item: Omit<NotificationItem, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  // AI Conversations
  createAiConversation: (title: string, sharedCategories: AiConversation['sharedCategories']) => Promise<AiConversation>;
  updateAiConversation: (id: string, patch: Partial<AiConversation>) => Promise<void>;
  deleteAiConversation: (id: string) => Promise<void>;
  addAiMessage: (msg: Omit<AiMessage, 'id' | 'userId' | 'createdAt'>) => Promise<AiMessage>;
  // Privacy & JSON Transfer
  exportPersonalDataJson: () => Promise<string>;
  importPersonalDataJson: (
    rawJson: string,
    strategy?: 'merge' | 'replace'
  ) => Promise<{ importedCount: number }>;
  clearAllHealthData: () => Promise<void>;
}

const HealthDataContext = React.createContext<HealthDataContextValue | null>(null);

function emptySnapshot(uid: string): UserHealthSnapshot {
  return {
    profile: null,
    settings: DEFAULT_USER_SETTINGS(uid),
    reminders: [],
    waterLogs: [],
    eyeCareLogs: [],
    medications: [],
    medicationLogs: [],
    activityLogs: [],
    sleepLogs: [],
    healthJournal: [],
    notifications: [],
    aiConversations: [],
    aiMessages: []
  };
}

export function HealthDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = React.useState<UserHealthSnapshot>(() =>
    emptySnapshot(user?.uid ?? 'guest')
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) {
      setData(emptySnapshot('guest'));
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const unsub = healthRepository.subscribeSnapshot(
      user.uid,
      (snap) => {
        setData(snap);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Không thể đồng bộ dữ liệu sức khỏe');
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  const requireUid = React.useCallback(() => {
    if (!user) throw new Error('Bạn cần đăng nhập để thực hiện thao tác này.');
    return user.uid;
  }, [user]);

  const updateSettings = React.useCallback(
    async (patch: Partial<UserSettings>) => {
      const uid = requireUid();
      const next: UserSettings = {
        ...data.settings,
        ...patch,
        id: uid,
        userId: uid,
        updatedAt: new Date().toISOString()
      };
      await healthRepository.saveSettings(next);
    },
    [data.settings, requireUid]
  );

  const registerDeviceToken = React.useCallback(
    async (tokenItem: FcmDeviceToken) => {
      const uid = requireUid();
      const existing = data.profile?.fcmTokens ?? [];
      const filtered = existing.filter((t) => t.token !== tokenItem.token);
      const now = new Date().toISOString();
      await healthRepository.upsertProfile({
        uid,
        email: data.profile?.email || user?.email || '',
        displayName: data.profile?.displayName || user?.displayName || 'Người dùng',
        photoURL: data.profile?.photoURL || user?.photoURL,
        timezone: data.profile?.timezone || 'Asia/Ho_Chi_Minh',
        fcmTokens: [...filtered, tokenItem],
        createdAt: data.profile?.createdAt || now,
        updatedAt: now
      });
    },
    [data.profile, requireUid, user]
  );

  const addWaterLog = React.useCallback(
    async (amountMl: number, note?: string) => {
      const uid = requireUid();
      const now = new Date();
      const item: WaterLog = {
        id: generateId('water'),
        userId: uid,
        amountMl,
        dateKey: getVnDateKey(now),
        loggedAt: now.toISOString(),
        note: note?.trim() || undefined
      };
      await healthRepository.saveItem('water_logs', item);
    },
    [requireUid]
  );

  const deleteWaterLog = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('water_logs', uid, id);
    },
    [requireUid]
  );

  const addEyeCareLog = React.useCallback(
    async (entry: Omit<EyeCareLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => {
      const uid = requireUid();
      const now = new Date();
      const item: EyeCareLog = {
        ...entry,
        id: generateId('eye'),
        userId: uid,
        dateKey: getVnDateKey(now),
        loggedAt: now.toISOString()
      };
      await healthRepository.saveItem('eye_care_logs', item);
    },
    [requireUid]
  );

  const deleteEyeCareLog = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('eye_care_logs', uid, id);
    },
    [requireUid]
  );

  const saveMedication = React.useCallback(
    async (
      med: Omit<Medication, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = med.id ? data.medications.find((m) => m.id === med.id) : undefined;
      const item: Medication = {
        ...med,
        id: med.id ?? generateId('med'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now
      };
      await healthRepository.saveItem('medications', item);
      return item;
    },
    [data.medications, requireUid]
  );

  const toggleMedicationActive = React.useCallback(
    async (id: string, active: boolean) => {
      const uid = requireUid();
      await healthRepository.updateItem('medications', uid, id, {
        active,
        updatedAt: new Date().toISOString()
      });
    },
    [requireUid]
  );

  const deleteMedication = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('medications', uid, id);
    },
    [requireUid]
  );

  const logMedicationDose = React.useCallback(
    async (entry: Omit<MedicationLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => {
      const uid = requireUid();
      const now = new Date();
      const item: MedicationLog = {
        ...entry,
        id: generateId('medlog'),
        userId: uid,
        dateKey: getVnDateKey(now),
        loggedAt: now.toISOString()
      };
      await healthRepository.saveItem('medication_logs', item);
    },
    [requireUid]
  );

  const addActivityLog = React.useCallback(
    async (entry: Omit<ActivityLog, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => {
      const uid = requireUid();
      const now = new Date();
      const item: ActivityLog = {
        ...entry,
        id: generateId('act'),
        userId: uid,
        dateKey: getVnDateKey(now),
        loggedAt: now.toISOString()
      };
      await healthRepository.saveItem('activity_logs', item);
    },
    [requireUid]
  );

  const deleteActivityLog = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('activity_logs', uid, id);
    },
    [requireUid]
  );

  const addSleepLog = React.useCallback(
    async (entry: {
      bedTime: string;
      wakeTime: string;
      quality: 1 | 2 | 3 | 4 | 5;
      dateKey: string;
      note?: string;
    }) => {
      const uid = requireUid();
      const durationMinutes = calculateSleepDurationMinutes(entry.bedTime, entry.wakeTime);
      const item: SleepLog = {
        id: generateId('sleep'),
        userId: uid,
        bedTime: entry.bedTime,
        wakeTime: entry.wakeTime,
        durationMinutes,
        quality: entry.quality,
        dateKey: entry.dateKey,
        loggedAt: new Date().toISOString(),
        note: entry.note?.trim() || undefined
      };
      await healthRepository.saveItem('sleep_logs', item);
    },
    [requireUid]
  );

  const deleteSleepLog = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('sleep_logs', uid, id);
    },
    [requireUid]
  );

  const addJournalEntry = React.useCallback(
    async (entry: Omit<HealthJournalEntry, 'id' | 'userId' | 'dateKey' | 'loggedAt'>) => {
      const uid = requireUid();
      const now = new Date();
      const item: HealthJournalEntry = {
        ...entry,
        id: generateId('journal'),
        userId: uid,
        dateKey: getVnDateKey(now),
        loggedAt: now.toISOString()
      };
      await healthRepository.saveItem('health_journal', item);
    },
    [requireUid]
  );

  const deleteJournalEntry = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('health_journal', uid, id);
    },
    [requireUid]
  );

  const saveReminder = React.useCallback(
    async (
      rem: Omit<Reminder, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = rem.id ? data.reminders.find((r) => r.id === rem.id) : undefined;
      const item: Reminder = {
        ...rem,
        id: rem.id ?? generateId('rem'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now
      };
      await healthRepository.saveItem('reminders', item);
      return item;
    },
    [data.reminders, requireUid]
  );

  const toggleReminder = React.useCallback(
    async (id: string, enabled: boolean) => {
      const uid = requireUid();
      await healthRepository.updateItem('reminders', uid, id, {
        enabled,
        updatedAt: new Date().toISOString()
      });
    },
    [requireUid]
  );

  const deleteReminder = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.deleteItem('reminders', uid, id);
    },
    [requireUid]
  );

  const markNotificationRead = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      await healthRepository.updateItem('notifications', uid, id, {
        status: 'read',
        readAt: new Date().toISOString()
      });
    },
    [requireUid]
  );

  const addLocalNotificationRecord = React.useCallback(
    async (item: Omit<NotificationItem, 'id' | 'userId' | 'createdAt'>) => {
      const uid = requireUid();
      const record: NotificationItem = {
        ...item,
        id: generateId('notif'),
        userId: uid,
        createdAt: new Date().toISOString()
      };
      await healthRepository.saveItem('notifications', record);
    },
    [requireUid]
  );

  const createAiConversation = React.useCallback(
    async (title: string, sharedCategories: AiConversation['sharedCategories']) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const conv: AiConversation = {
        id: generateId('conv'),
        userId: uid,
        title: title.trim() || 'Cuộc trò chuyện sức khỏe mới',
        sharedCategories,
        createdAt: now,
        updatedAt: now
      };
      await healthRepository.saveItem('ai_conversations', conv);
      return conv;
    },
    [requireUid]
  );

  const updateAiConversation = React.useCallback(
    async (id: string, patch: Partial<AiConversation>) => {
      const uid = requireUid();
      await healthRepository.updateItem('ai_conversations', uid, id, {
        ...patch,
        updatedAt: new Date().toISOString()
      });
    },
    [requireUid]
  );

  const deleteAiConversation = React.useCallback(
    async (id: string) => {
      const uid = requireUid();
      const relatedMsgs = data.aiMessages.filter((m) => m.conversationId === id);
      for (const msg of relatedMsgs) {
        await healthRepository.deleteItem('ai_messages', uid, msg.id);
      }
      await healthRepository.deleteItem('ai_conversations', uid, id);
    },
    [data.aiMessages, requireUid]
  );

  const addAiMessage = React.useCallback(
    async (msg: Omit<AiMessage, 'id' | 'userId' | 'createdAt'>) => {
      const uid = requireUid();
      const item: AiMessage = {
        ...msg,
        id: generateId('msg'),
        userId: uid,
        createdAt: new Date().toISOString()
      };
      await healthRepository.saveItem('ai_messages', item);
      await healthRepository.updateItem('ai_conversations', uid, msg.conversationId, {
        updatedAt: item.createdAt
      });
      return item;
    },
    [requireUid]
  );

  const exportPersonalDataJson = React.useCallback(async () => {
    const uid = requireUid();
    const exported = await healthRepository.exportAllData(uid);
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        timezone: 'Asia/Ho_Chi_Minh',
        app: 'HealthMate AI',
        data: exported
      },
      null,
      2
    );
  }, [requireUid]);

  const importPersonalDataJson = React.useCallback(
    async (rawJson: string, strategy: 'merge' | 'replace' = 'merge') => {
      const uid = requireUid();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson.trim());
      } catch {
        throw new Error('Mã JSON không đúng cú pháp. Vui lòng kiểm tra lại toàn bộ chuỗi JSON.');
      }

      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Dữ liệu JSON không hợp lệ.');
      }

      const container = parsed as { data?: Partial<UserHealthSnapshot> } & Partial<UserHealthSnapshot>;
      const snapshotPayload: Partial<UserHealthSnapshot> =
        container.data && typeof container.data === 'object' ? container.data : container;

      const knownKeys: Array<keyof UserHealthSnapshot> = [
        'settings',
        'reminders',
        'waterLogs',
        'eyeCareLogs',
        'medications',
        'medicationLogs',
        'activityLogs',
        'sleepLogs',
        'healthJournal',
        'notifications',
        'aiConversations',
        'aiMessages'
      ];
      const hasValidField = knownKeys.some((k) => k in snapshotPayload);
      if (!hasValidField) {
        throw new Error(
          'JSON không chứa cấu trúc dữ liệu của HealthMate AI. Hãy dùng mã xuất từ mục Xuất dữ liệu JSON.'
        );
      }

      const importedCount = await healthRepository.importAllData(uid, snapshotPayload, strategy);
      return { importedCount };
    },
    [requireUid]
  );

  const clearAllHealthData = React.useCallback(async () => {
    const uid = requireUid();
    await healthRepository.deleteAllUserData(uid);
  }, [requireUid]);

  return (
    <HealthDataContext.Provider
      value={{
        data,
        loading,
        error,
        storageMode: healthRepository.mode,
        updateSettings,
        registerDeviceToken,
        addWaterLog,
        deleteWaterLog,
        addEyeCareLog,
        deleteEyeCareLog,
        saveMedication,
        toggleMedicationActive,
        deleteMedication,
        logMedicationDose,
        addActivityLog,
        deleteActivityLog,
        addSleepLog,
        deleteSleepLog,
        addJournalEntry,
        deleteJournalEntry,
        saveReminder,
        toggleReminder,
        deleteReminder,
        markNotificationRead,
        addLocalNotificationRecord,
        createAiConversation,
        updateAiConversation,
        deleteAiConversation,
        addAiMessage,
        exportPersonalDataJson,
        importPersonalDataJson,
        clearAllHealthData
      }}
    >
      {children}
    </HealthDataContext.Provider>
  );
}

export function useHealthData() {
  const ctx = React.useContext(HealthDataContext);
  if (!ctx) throw new Error('useHealthData phải được gọi bên trong HealthDataProvider');
  return ctx;
}
