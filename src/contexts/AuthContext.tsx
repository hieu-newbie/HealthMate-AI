import * as React from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  deleteUser
} from 'firebase/auth';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import { healthRepository } from '@/services/repository';
import { VN_TIMEZONE } from '@/lib/timezone';
import type { UserProfile } from '@/types/health';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  mode: 'firebase' | 'local';
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  deleteAccountAndData: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);
const LOCAL_AUTH_KEY = 'healthmate_local_session_v1';
const LOCAL_USERS_KEY = 'healthmate_local_accounts_v1';

interface LocalAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
}

async function simpleHash(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`hm_local_salt_${input}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(input);
}

function getLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalAccountRecord[]) : [];
  } catch {
    return [];
  }
}

function createDeviceAccount(): AuthUser {
  const randomSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    uid: `device_${randomSuffix}`,
    email: 'Hồ sơ lưu trực tiếp trên thiết bị này',
    displayName: 'Người dùng HealthMate'
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const mode = isFirebaseConfigured ? 'firebase' : 'local';

  React.useEffect(() => {
    if (mode === 'firebase') {
      const services = getFirebaseServices();
      if (!services) {
        setLoading(false);
        return;
      }
      const unsub = onAuthStateChanged(services.auth, async (fbUser) => {
        if (fbUser) {
          const authUser: AuthUser = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Người dùng',
            photoURL: fbUser.photoURL || undefined
          };
          setUser(authUser);
          const now = new Date().toISOString();
          const profile: UserProfile = {
            uid: authUser.uid,
            email: authUser.email,
            displayName: authUser.displayName,
            photoURL: authUser.photoURL,
            timezone: VN_TIMEZONE,
            fcmTokens: [],
            createdAt: now,
            updatedAt: now
          };
          await healthRepository.upsertProfile(profile).catch(() => {});
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return () => unsub();
    } else {
      // Mỗi máy tự có một tài khoản thiết bị riêng — vào thẳng ứng dụng không cần đăng nhập
      let activeUser: AuthUser | null = null;
      try {
        const raw = localStorage.getItem(LOCAL_AUTH_KEY);
        if (raw) {
          activeUser = JSON.parse(raw) as AuthUser;
        }
      } catch {
        activeUser = null;
      }

      if (!activeUser) {
        activeUser = createDeviceAccount();
        localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(activeUser));
        const now = new Date().toISOString();
        healthRepository
          .upsertProfile({
            uid: activeUser.uid,
            email: activeUser.email,
            displayName: activeUser.displayName,
            timezone: VN_TIMEZONE,
            fcmTokens: [],
            createdAt: now,
            updatedAt: now
          })
          .catch(() => {});
      }

      setUser(activeUser);
      setLoading(false);
    }
  }, [mode]);

  const loginWithEmail = React.useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (mode === 'firebase') {
        const services = getFirebaseServices()!;
        await signInWithEmailAndPassword(services.auth, normalizedEmail, password);
        return;
      }
      const accounts = getLocalAccounts();
      const found = accounts.find((a) => a.email === normalizedEmail);
      const hash = await simpleHash(password);
      if (!found || found.passwordHash !== hash) {
        throw new Error('Email hoặc mật khẩu không chính xác.');
      }
      const nextUser: AuthUser = {
        uid: found.uid,
        email: found.email,
        displayName: found.displayName
      };
      localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
    },
    [mode]
  );

  const registerWithEmail = React.useCallback(
    async (displayName: string, email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      const cleanName = displayName.trim();
      if (mode === 'firebase') {
        const services = getFirebaseServices()!;
        const cred = await createUserWithEmailAndPassword(
          services.auth,
          normalizedEmail,
          password
        );
        await updateProfile(cred.user, { displayName: cleanName });
        const now = new Date().toISOString();
        await healthRepository.upsertProfile({
          uid: cred.user.uid,
          email: normalizedEmail,
          displayName: cleanName,
          timezone: VN_TIMEZONE,
          fcmTokens: [],
          createdAt: now,
          updatedAt: now
        });
        setUser({
          uid: cred.user.uid,
          email: normalizedEmail,
          displayName: cleanName
        });
        return;
      }

      const accounts = getLocalAccounts();
      if (accounts.some((a) => a.email === normalizedEmail)) {
        throw new Error('Email này đã được đăng ký cục bộ trên trình duyệt.');
      }
      const uid = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const passwordHash = await simpleHash(password);
      accounts.push({ uid, email: normalizedEmail, displayName: cleanName, passwordHash });
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(accounts));

      const nextUser: AuthUser = { uid, email: normalizedEmail, displayName: cleanName };
      localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(nextUser));
      const now = new Date().toISOString();
      await healthRepository.upsertProfile({
        uid,
        email: normalizedEmail,
        displayName: cleanName,
        timezone: VN_TIMEZONE,
        fcmTokens: [],
        createdAt: now,
        updatedAt: now
      });
      setUser(nextUser);
    },
    [mode]
  );

  const loginWithGoogle = React.useCallback(async () => {
    if (mode !== 'firebase') {
      throw new Error(
        'Đăng nhập Google yêu cầu kết nối Firebase Authentication. Hãy cấu hình .env theo DEPLOYMENT.md hoặc dùng đăng ký Email cục bộ.'
      );
    }
    const services = getFirebaseServices()!;
    const provider = new GoogleAuthProvider();
    await signInWithPopup(services.auth, provider);
  }, [mode]);

  const logout = React.useCallback(async () => {
    if (mode === 'firebase') {
      const services = getFirebaseServices()!;
      await signOut(services.auth);
    } else {
      localStorage.removeItem(LOCAL_AUTH_KEY);
      setUser(null);
    }
  }, [mode]);

  const updateDisplayName = React.useCallback(
    async (displayName: string) => {
      if (!user) return;
      const cleanName = displayName.trim();
      if (mode === 'firebase') {
        const services = getFirebaseServices()!;
        if (services.auth.currentUser) {
          await updateProfile(services.auth.currentUser, { displayName: cleanName });
        }
      } else {
        const accounts = getLocalAccounts().map((a) =>
          a.uid === user.uid ? { ...a, displayName: cleanName } : a
        );
        localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(accounts));
        localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify({ ...user, displayName: cleanName }));
      }
      setUser((prev) => (prev ? { ...prev, displayName: cleanName } : null));
      await healthRepository.upsertProfile({
        uid: user.uid,
        email: user.email,
        displayName: cleanName,
        photoURL: user.photoURL,
        timezone: VN_TIMEZONE,
        fcmTokens: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    },
    [mode, user]
  );

  const deleteAccountAndData = React.useCallback(async () => {
    if (!user) return;
    await healthRepository.deleteAllUserData(user.uid);
    if (mode === 'firebase') {
      const services = getFirebaseServices()!;
      if (services.auth.currentUser) {
        await deleteUser(services.auth.currentUser);
      }
    } else {
      const remaining = getLocalAccounts().filter((a) => a.uid !== user.uid);
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(remaining));
      const fresh = createDeviceAccount();
      localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(fresh));
      setUser(fresh);
    }
  }, [mode, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        mode,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        updateDisplayName,
        deleteAccountAndData
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được gọi bên trong AuthProvider');
  return ctx;
}
