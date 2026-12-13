import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import {
  DEFAULT_USER_SETTINGS,
  type ActivityLog,
  type AiConversation,
  type AiMessage,
  type EyeCareLog,
  type HealthJournalEntry,
  type Medication,
  type MedicationLog,
  type NotificationItem,
  type Reminder,
  type SleepLog,
  type UserHealthSnapshot,
  type UserProfile,
  type UserSettings,
  type WaterLog
} from '@/types/health';

export const COLLECTION_NAMES = [
  'users',
  'user_settings',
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

export type CollectionName = (typeof COLLECTION_NAMES)[number];

export interface HealthRepository {
  readonly mode: 'firebase' | 'local';
  subscribeSnapshot(
    userId: string,
    onData: (snapshot: UserHealthSnapshot) => void,
    onError: (error: Error) => void
  ): () => void;
  upsertProfile(profile: UserProfile): Promise<void>;
  saveSettings(settings: UserSettings): Promise<void>;
  saveItem<T extends { id: string; userId: string }>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    item: T
  ): Promise<void>;
  updateItem<T extends Record<string, unknown>>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    userId: string,
    id: string,
    patch: Partial<T>
  ): Promise<void>;
  deleteItem(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    userId: string,
    id: string
  ): Promise<void>;
  exportAllData(userId: string): Promise<UserHealthSnapshot>;
  deleteAllUserData(userId: string): Promise<void>;
}

function createEmptySnapshot(userId: string): UserHealthSnapshot {
  return {
    profile: null,
    settings: DEFAULT_USER_SETTINGS(userId),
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

// ============================================================================
// 1. CLOUD FIRESTORE REPOSITORY (ĐỒNG BỘ ĐA THIẾT BỊ THỜI GIAN THỰC)
// ============================================================================
class FirestoreHealthRepository implements HealthRepository {
  readonly mode = 'firebase' as const;

  private getDb() {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase chưa được cấu hình');
    return services.db;
  }

  subscribeSnapshot(
    userId: string,
    onData: (snapshot: UserHealthSnapshot) => void,
    onError: (error: Error) => void
  ): () => void {
    const db = this.getDb();
    let current = createEmptySnapshot(userId);
    const emit = () => onData({ ...current });

    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', userId),
        (snap) => {
          current = {
            ...current,
            profile: snap.exists() ? (snap.data() as UserProfile) : null
          };
          emit();
        },
        (err) => onError(err)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'user_settings', userId),
        (snap) => {
          current = {
            ...current,
            settings: snap.exists()
              ? { ...DEFAULT_USER_SETTINGS(userId), ...(snap.data() as UserSettings) }
              : DEFAULT_USER_SETTINGS(userId)
          };
          emit();
        },
        (err) => onError(err)
      )
    );

    const watchCollection = <T>(
      colName: Exclude<CollectionName, 'users' | 'user_settings'>,
      key: keyof UserHealthSnapshot,
      orderField: string,
      direction: 'asc' | 'desc' = 'desc'
    ) => {
      const q = query(
        collection(db, colName),
        where('userId', '==', userId),
        orderBy(orderField, direction)
      );
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
            current = { ...current, [key]: list };
            emit();
          },
          (err) => onError(err)
        )
      );
    };

    watchCollection<Reminder>('reminders', 'reminders', 'updatedAt', 'desc');
    watchCollection<WaterLog>('water_logs', 'waterLogs', 'loggedAt', 'desc');
    watchCollection<EyeCareLog>('eye_care_logs', 'eyeCareLogs', 'loggedAt', 'desc');
    watchCollection<Medication>('medications', 'medications', 'updatedAt', 'desc');
    watchCollection<MedicationLog>('medication_logs', 'medicationLogs', 'loggedAt', 'desc');
    watchCollection<ActivityLog>('activity_logs', 'activityLogs', 'loggedAt', 'desc');
    watchCollection<SleepLog>('sleep_logs', 'sleepLogs', 'dateKey', 'desc');
    watchCollection<HealthJournalEntry>('health_journal', 'healthJournal', 'loggedAt', 'desc');
    watchCollection<NotificationItem>('notifications', 'notifications', 'createdAt', 'desc');
    watchCollection<AiConversation>('ai_conversations', 'aiConversations', 'updatedAt', 'desc');
    watchCollection<AiMessage>('ai_messages', 'aiMessages', 'createdAt', 'asc');

    return () => {
      unsubs.forEach((u) => u());
    };
  }

  async upsertProfile(profile: UserProfile): Promise<void> {
    const db = this.getDb();
    await setDoc(doc(db, 'users', profile.uid), profile, { merge: true });
  }

  async saveSettings(settings: UserSettings): Promise<void> {
    const db = this.getDb();
    await setDoc(doc(db, 'user_settings', settings.userId), settings, { merge: true });
  }

  async saveItem<T extends { id: string; userId: string }>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    item: T
  ): Promise<void> {
    const db = this.getDb();
    await setDoc(doc(db, col, item.id), item, { merge: true });
  }

  async updateItem<T extends Record<string, unknown>>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    _userId: string,
    id: string,
    patch: Partial<T>
  ): Promise<void> {
    const db = this.getDb();
    await updateDoc(doc(db, col, id), patch as Record<string, unknown>);
  }

  async deleteItem(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    _userId: string,
    id: string
  ): Promise<void> {
    const db = this.getDb();
    await deleteDoc(doc(db, col, id));
  }

  async exportAllData(userId: string): Promise<UserHealthSnapshot> {
    const db = this.getDb();
    const snapshot = createEmptySnapshot(userId);
    const loadCol = async <T>(name: CollectionName) => {
      const q = query(collection(db, name), where('userId', '==', userId));
      const res = await getDocs(q);
      return res.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
    };
    const [
      reminders,
      waterLogs,
      eyeCareLogs,
      medications,
      medicationLogs,
      activityLogs,
      sleepLogs,
      healthJournal,
      notifications,
      aiConversations,
      aiMessages
    ] = await Promise.all([
      loadCol<Reminder>('reminders'),
      loadCol<WaterLog>('water_logs'),
      loadCol<EyeCareLog>('eye_care_logs'),
      loadCol<Medication>('medications'),
      loadCol<MedicationLog>('medication_logs'),
      loadCol<ActivityLog>('activity_logs'),
      loadCol<SleepLog>('sleep_logs'),
      loadCol<HealthJournalEntry>('health_journal'),
      loadCol<NotificationItem>('notifications'),
      loadCol<AiConversation>('ai_conversations'),
      loadCol<AiMessage>('ai_messages')
    ]);
    return {
      ...snapshot,
      reminders,
      waterLogs,
      eyeCareLogs,
      medications,
      medicationLogs,
      activityLogs,
      sleepLogs,
      healthJournal,
      notifications,
      aiConversations,
      aiMessages
    };
  }

  async deleteAllUserData(userId: string): Promise<void> {
    const db = this.getDb();
    const userScopedCollections: Exclude<CollectionName, 'users' | 'user_settings'>[] = [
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
    ];

    for (const colName of userScopedCollections) {
      const q = query(collection(db, colName), where('userId', '==', userId));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      if (!snap.empty) {
        await batch.commit();
      }
    }
    await deleteDoc(doc(db, 'user_settings', userId));
    await deleteDoc(doc(db, 'users', userId));
  }
}

// ============================================================================
// 2. LOCAL PERSISTENT REPOSITORY (KHI CHƯA ĐIỀN FIREBASE CONFIG TRONG .ENV)
// Lưu bền vững theo từng userId trong localStorage, KHÔNG tạo dữ liệu giả.
// ============================================================================
const LOCAL_KEY_PREFIX = 'healthmate_db_v1_';

const COLLECTION_TO_SNAPSHOT_KEY: Record<
  Exclude<CollectionName, 'users' | 'user_settings'>,
  keyof UserHealthSnapshot
> = {
  reminders: 'reminders',
  water_logs: 'waterLogs',
  eye_care_logs: 'eyeCareLogs',
  medications: 'medications',
  medication_logs: 'medicationLogs',
  activity_logs: 'activityLogs',
  sleep_logs: 'sleepLogs',
  health_journal: 'healthJournal',
  notifications: 'notifications',
  ai_conversations: 'aiConversations',
  ai_messages: 'aiMessages'
};

export class LocalHealthRepository implements HealthRepository {
  readonly mode = 'local' as const;
  private listeners = new Map<string, Set<(snap: UserHealthSnapshot) => void>>();

  private storageKey(userId: string) {
    return `${LOCAL_KEY_PREFIX}${userId}`;
  }

  private read(userId: string): UserHealthSnapshot {
    try {
      const raw = localStorage.getItem(this.storageKey(userId));
      if (!raw) return createEmptySnapshot(userId);
      const parsed = JSON.parse(raw) as Partial<UserHealthSnapshot>;
      return {
        ...createEmptySnapshot(userId),
        ...parsed,
        settings: {
          ...DEFAULT_USER_SETTINGS(userId),
          ...(parsed.settings ?? {})
        }
      };
    } catch {
      return createEmptySnapshot(userId);
    }
  }

  private write(userId: string, snapshot: UserHealthSnapshot): void {
    localStorage.setItem(this.storageKey(userId), JSON.stringify(snapshot));
    this.notify(userId, snapshot);
  }

  private notify(userId: string, snapshot: UserHealthSnapshot): void {
    const subs = this.listeners.get(userId);
    if (!subs) return;
    subs.forEach((cb) => cb({ ...snapshot }));
  }

  subscribeSnapshot(
    userId: string,
    onData: (snapshot: UserHealthSnapshot) => void
  ): () => void {
    let subs = this.listeners.get(userId);
    if (!subs) {
      subs = new Set();
      this.listeners.set(userId, subs);
    }
    subs.add(onData);
    onData(this.read(userId));

    const onStorage = (e: StorageEvent) => {
      if (e.key === this.storageKey(userId)) {
        onData(this.read(userId));
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      subs?.delete(onData);
      window.removeEventListener('storage', onStorage);
    };
  }

  async upsertProfile(profile: UserProfile): Promise<void> {
    const snap = this.read(profile.uid);
    snap.profile = profile;
    this.write(profile.uid, snap);
  }

  async saveSettings(settings: UserSettings): Promise<void> {
    const snap = this.read(settings.userId);
    snap.settings = settings;
    this.write(settings.userId, snap);
  }

  async saveItem<T extends { id: string; userId: string }>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    item: T
  ): Promise<void> {
    const snap = this.read(item.userId);
    const key = COLLECTION_TO_SNAPSHOT_KEY[col];
    const list = (snap[key] as unknown as Array<{ id: string }>).slice();
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) {
      list[idx] = item;
    } else if (col === 'ai_messages') {
      list.push(item);
    } else {
      list.unshift(item);
    }
    (snap as unknown as Record<string, unknown>)[key] = list;
    this.write(item.userId, snap);
  }

  async updateItem<T extends Record<string, unknown>>(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    userId: string,
    id: string,
    patch: Partial<T>
  ): Promise<void> {
    const snap = this.read(userId);
    const key = COLLECTION_TO_SNAPSHOT_KEY[col];
    const list = (snap[key] as unknown as Array<{ id: string }>).map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    (snap as unknown as Record<string, unknown>)[key] = list;
    this.write(userId, snap);
  }

  async deleteItem(
    col: Exclude<CollectionName, 'users' | 'user_settings'>,
    userId: string,
    id: string
  ): Promise<void> {
    const snap = this.read(userId);
    const key = COLLECTION_TO_SNAPSHOT_KEY[col];
    const list = (snap[key] as unknown as Array<{ id: string }>).filter(
      (item) => item.id !== id
    );
    (snap as unknown as Record<string, unknown>)[key] = list;
    this.write(userId, snap);
  }

  async exportAllData(userId: string): Promise<UserHealthSnapshot> {
    return this.read(userId);
  }

  async deleteAllUserData(userId: string): Promise<void> {
    localStorage.removeItem(this.storageKey(userId));
    this.notify(userId, createEmptySnapshot(userId));
  }
}

export const healthRepository: HealthRepository = isFirebaseConfigured
  ? new FirestoreHealthRepository()
  : new LocalHealthRepository();
