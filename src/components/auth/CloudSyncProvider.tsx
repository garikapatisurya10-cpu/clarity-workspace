import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabaseClient';
import { flushPendingOutbox, syncAllSpacesWithCloud, type FullSyncSummary } from '@/data/cloudSync';
import { subscribeToLocalMutations } from '@/data/cloudBackedRepository';
import {
  countPendingMutations,
  getLatestSafetySnapshot,
  getSyncMeta,
} from '@/data/syncQueueDb';
import { hashPin, isHashedPin } from '@/lib/pinSecurity';

export type CloudSyncStatus = 'local-only' | 'offline' | 'syncing' | 'synced' | 'error';

export const CLOUD_UPDATED_EVENT = 'clarity-cloud-updated';

interface CloudSyncContextValue {
  configured: boolean;
  user: User | null;
  authLoading: boolean;
  isOnline: boolean;
  status: CloudSyncStatus;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  hasSafetySnapshot: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsEmailConfirm: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<FullSyncSummary | null>;
  downloadSafetySnapshot: () => Promise<boolean>;
}

const CloudSyncContext = createContext<CloudSyncContextValue | null>(null);

async function syncPreferencesWithCloud(userId: string) {
  const client = getSupabaseClient();
  if (!client) return;

  try {
    const rawPrefs = localStorage.getItem('clarity-preferences');
    const localPrefs = rawPrefs ? (JSON.parse(rawPrefs) as Record<string, unknown>) : {};
    const localPadPersonal = localStorage.getItem('clarity-time-pad-personal') ?? '';
    const localPadWork = localStorage.getItem('clarity-time-pad-work') ?? '';

    // Ensure any legacy plaintext PINs are hashed before ever touching the cloud
    const ensureHashed = async (val: unknown): Promise<string> => {
      if (typeof val !== 'string' || !val.trim()) return '';
      return isHashedPin(val) ? val : hashPin(val);
    };

    const masterHash = await ensureHashed(localPrefs.masterPin);
    const personalHash = await ensureHashed(localPrefs.personalPin);
    const workHash = await ensureHashed(localPrefs.workPin);

    const { data: cloudRow } = await client
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!cloudRow) {
      await client.from('user_preferences').upsert({
        user_id: userId,
        user_name: typeof localPrefs.userName === 'string' ? localPrefs.userName : 'Surya',
        work_profile_enabled:
          typeof localPrefs.workProfileEnabled === 'boolean' ? localPrefs.workProfileEnabled : true,
        master_pin_hash: masterHash,
        personal_pin_hash: personalHash,
        work_pin_hash: workHash,
        time_pad_personal: localPadPersonal,
        time_pad_work: localPadWork,
        updated_at: new Date().toISOString(),
      });
      return;
    }

    // Merge non-destructively: fill missing local values from cloud, prefer cloud if present
    const nextPrefs = {
      ...localPrefs,
      userName: cloudRow.user_name || localPrefs.userName || 'Surya',
      workProfileEnabled:
        typeof cloudRow.work_profile_enabled === 'boolean'
          ? cloudRow.work_profile_enabled
          : localPrefs.workProfileEnabled ?? true,
      masterPin: cloudRow.master_pin_hash || masterHash,
      personalPin: cloudRow.personal_pin_hash || personalHash,
      workPin: cloudRow.work_pin_hash || workHash,
    };

    localStorage.setItem('clarity-preferences', JSON.stringify(nextPrefs));
    if (cloudRow.time_pad_personal && !localPadPersonal) {
      localStorage.setItem('clarity-time-pad-personal', cloudRow.time_pad_personal);
    }
    if (cloudRow.time_pad_work && !localPadWork) {
      localStorage.setItem('clarity-time-pad-work', cloudRow.time_pad_work);
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'clarity-preferences' }));
  } catch {
    // Non-fatal: preferences remain intact locally
  }
}

export function CloudSyncProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [status, setStatus] = useState<CloudSyncStatus>('local-only');
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [hasSafetySnapshot, setHasSafetySnapshot] = useState<boolean>(false);

  const syncingRef = useRef(false);
  const flushTimerRef = useRef<number | null>(null);
  const realtimeTimerRef = useRef<number | null>(null);
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refreshMetaCounts = useCallback(async () => {
    const [pending, last, snap] = await Promise.all([
      countPendingMutations(),
      getSyncMeta('last_synced_at'),
      getLatestSafetySnapshot(),
    ]);
    setPendingCount(pending);
    setLastSyncedAt(last);
    setHasSafetySnapshot(Boolean(snap));
  }, []);

  const syncNow = useCallback(async (): Promise<FullSyncSummary | null> => {
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (!client || !activeUser) {
      setStatus('local-only');
      return null;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      await refreshMetaCounts();
      return null;
    }
    if (syncingRef.current) return null;

    syncingRef.current = true;
    setStatus('syncing');
    setLastError(null);
    try {
      const summary = await syncAllSpacesWithCloud(client, activeUser.id);
      await syncPreferencesWithCloud(activeUser.id);
      await refreshMetaCounts();
      setStatus('synced');
      if (summary.changedLocally) {
        window.dispatchEvent(new CustomEvent(CLOUD_UPDATED_EVENT));
      }
      return summary;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud sync failed';
      setLastError(msg);
      setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      await refreshMetaCounts();
      return null;
    } finally {
      syncingRef.current = false;
    }
  }, [refreshMetaCounts]);

  const flushQuietly = useCallback(async () => {
    const client = getSupabaseClient();
    const activeUser = userRef.current;
    if (!client || !activeUser) {
      await refreshMetaCounts();
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      await refreshMetaCounts();
      return;
    }
    if (syncingRef.current) return;

    syncingRef.current = true;
    setStatus('syncing');
    try {
      const res = await flushPendingOutbox(client, activeUser.id);
      await refreshMetaCounts();
      setStatus(res.failed > 0 ? 'error' : 'synced');
      if (res.failed === 0) setLastError(null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Sync failed');
      setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      await refreshMetaCounts();
    } finally {
      syncingRef.current = false;
    }
  }, [refreshMetaCounts]);

  // 1. Initialize auth session + listen for auth changes
  useEffect(() => {
    void refreshMetaCounts();
    const client = getSupabaseClient();
    if (!client) {
      setAuthLoading(false);
      setStatus('local-only');
      return;
    }

    let mounted = true;
    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextUser = data.session?.user ?? null;
      setUser(nextUser);
      userRef.current = nextUser;
      setAuthLoading(false);
      if (nextUser) {
        if (navigator.onLine) {
          void syncNow();
        } else {
          setStatus('offline');
        }
      } else {
        setStatus('local-only');
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      userRef.current = nextUser;
      if (nextUser) {
        if (navigator.onLine) {
          void syncNow();
        } else {
          setStatus('offline');
        }
      } else {
        setStatus('local-only');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshMetaCounts, syncNow]);

  // 2. Listen to local IndexedDB mutations -> debounced background flush
  useEffect(() => {
    return subscribeToLocalMutations(() => {
      void countPendingMutations().then(setPendingCount);
      if (!userRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        return;
      }
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = window.setTimeout(() => {
        void flushQuietly();
      }, 900);
    });
  }, [flushQuietly]);

  // 3. Auto-sync when internet reconnects or app returns to foreground
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (userRef.current) {
        void syncNow();
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      if (userRef.current) {
        setStatus('offline');
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && userRef.current) {
        void syncNow();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [syncNow]);

  // 4. Lightweight Realtime subscription when signed in & online (zero idle polling)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !user) return;

    const channel = client
      .channel(`clarity-sync-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', filter: `user_id=eq.${user.id}` },
        () => {
          if (syncingRef.current) return;
          if (realtimeTimerRef.current) window.clearTimeout(realtimeTimerRef.current);
          realtimeTimerRef.current = window.setTimeout(() => {
            void syncNow();
          }, 500);
        },
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current) window.clearTimeout(realtimeTimerRef.current);
      void client.removeChannel(channel);
    };
  }, [user, syncNow]);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Cloud sync is not configured in this build.' };
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Cloud sync is not configured in this build.', needsEmailConfirm: false };
    if (password.length < 8) {
      return { error: 'Password must be at least 8 characters.', needsEmailConfirm: false };
    }
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message, needsEmailConfirm: false };
    return { error: null, needsEmailConfirm: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setUser(null);
    userRef.current = null;
    setStatus('local-only');
  }, []);

  const downloadSafetySnapshot = useCallback(async (): Promise<boolean> => {
    const snap = await getLatestSafetySnapshot();
    if (!snap) return false;
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clarity-pre-sync-safety-backup-${snap.createdAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }, []);

  return (
    <CloudSyncContext.Provider
      value={{
        configured: isSupabaseConfigured,
        user,
        authLoading,
        isOnline,
        status,
        pendingCount,
        lastSyncedAt,
        lastError,
        hasSafetySnapshot,
        signIn,
        signUp,
        signOut,
        syncNow,
        downloadSafetySnapshot,
      }}
    >
      {children}
    </CloudSyncContext.Provider>
  );
}

export function useCloudSync() {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) throw new Error('useCloudSync must be used inside CloudSyncProvider');
  return ctx;
}
