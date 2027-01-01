import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { hashPin, isHashedPin, verifyPin } from '@/lib/pinSecurity';

export type WorkspaceSpace = 'personal' | 'work';

export interface AppPreferences {
  userName: string;
  workProfileEnabled: boolean;
  menuBarWidgetEnabled: boolean;
  localAiEnabled: boolean;
  localLlmEndpoint: string;
  localLlmModel: string;
  globalShortcutEnabled: boolean;
  masterPin: string;
  personalPin: string;
  workPin: string;
  morningBriefsFolder: string;
}

const PREFS_KEY = 'clarity-preferences';
const SPACE_KEY = 'clarity-active-space';
const SYNC_CHANNEL = 'clarity-workspace-sync';

const DEFAULT_PREFS: AppPreferences = {
  userName: 'Surya',
  workProfileEnabled: true,
  menuBarWidgetEnabled: true,
  localAiEnabled: false,
  localLlmEndpoint: 'http://127.0.0.1:1234/v1/chat/completions',
  localLlmModel: '',
  globalShortcutEnabled: true,
  masterPin: '',
  personalPin: '',
  workPin: '',
  morningBriefsFolder: '',
};

interface PreferencesContextValue {
  preferences: AppPreferences;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  activeSpace: WorkspaceSpace;
  setActiveSpace: (space: WorkspaceSpace) => void;
  pendingSpaceSwitch: WorkspaceSpace | null;
  requestSpaceSwitch: (space: WorkspaceSpace) => void;
  confirmSpaceSwitch: (pin: string) => Promise<boolean>;
  cancelSpaceSwitch: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      userName: typeof parsed.userName === 'string' ? parsed.userName : DEFAULT_PREFS.userName,
      workProfileEnabled:
        typeof parsed.workProfileEnabled === 'boolean'
          ? parsed.workProfileEnabled
          : DEFAULT_PREFS.workProfileEnabled,
      menuBarWidgetEnabled:
        typeof parsed.menuBarWidgetEnabled === 'boolean'
          ? parsed.menuBarWidgetEnabled
          : DEFAULT_PREFS.menuBarWidgetEnabled,
      localAiEnabled:
        typeof parsed.localAiEnabled === 'boolean'
          ? parsed.localAiEnabled
          : DEFAULT_PREFS.localAiEnabled,
      localLlmEndpoint:
        typeof parsed.localLlmEndpoint === 'string' && parsed.localLlmEndpoint.trim()
          ? parsed.localLlmEndpoint
          : DEFAULT_PREFS.localLlmEndpoint,
      localLlmModel:
        typeof parsed.localLlmModel === 'string'
          ? parsed.localLlmModel
          : DEFAULT_PREFS.localLlmModel,
      globalShortcutEnabled:
        typeof parsed.globalShortcutEnabled === 'boolean'
          ? parsed.globalShortcutEnabled
          : DEFAULT_PREFS.globalShortcutEnabled,
      masterPin: typeof parsed.masterPin === 'string' ? parsed.masterPin : '',
      personalPin: typeof parsed.personalPin === 'string' ? parsed.personalPin : '',
      workPin: typeof parsed.workPin === 'string' ? parsed.workPin : '',
      morningBriefsFolder:
        typeof parsed.morningBriefsFolder === 'string' ? parsed.morningBriefsFolder : '',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadActiveSpace(workEnabled: boolean): WorkspaceSpace {
  if (!workEnabled) return 'personal';
  try {
    const raw = localStorage.getItem(SPACE_KEY);
    return raw === 'work' ? 'work' : 'personal';
  } catch {
    return 'personal';
  }
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [activeSpace, setActiveSpaceState] = useState<WorkspaceSpace>(() =>
    loadActiveSpace(loadPreferences().workProfileEnabled),
  );
  const [pendingSpaceSwitch, setPendingSpaceSwitch] = useState<WorkspaceSpace | null>(null);

  // Sync space & preferences across tabs / windows (including Tauri Menu Bar window)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFS_KEY) {
        const nextPrefs = loadPreferences();
        setPreferences(nextPrefs);
        if (!nextPrefs.workProfileEnabled) setActiveSpaceState('personal');
      }
      if (e.key === SPACE_KEY && (e.newValue === 'personal' || e.newValue === 'work')) {
        setActiveSpaceState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);

    // Re-read persisted space & prefs when the Menu Bar window regains focus
    const onFocus = () => {
      const nextPrefs = loadPreferences();
      setPreferences(nextPrefs);
      setActiveSpaceState(loadActiveSpace(nextPrefs.workProfileEnabled));
    };
    window.addEventListener('focus', onFocus);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL);
      channel.onmessage = (event) => {
        const msg = event.data as { type?: string; space?: WorkspaceSpace; prefs?: AppPreferences };
        if (msg?.type === 'space' && (msg.space === 'personal' || msg.space === 'work')) {
          setActiveSpaceState(msg.space);
        } else if (msg?.type === 'prefs' && msg.prefs) {
          setPreferences(msg.prefs);
          if (!msg.prefs.workProfileEnabled) setActiveSpaceState('personal');
        }
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      channel?.close();
    };
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next: AppPreferences = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (!next.workProfileEnabled) {
        setActiveSpaceState('personal');
        try {
          localStorage.setItem(SPACE_KEY, 'personal');
        } catch {
          // ignore
        }
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(SYNC_CHANNEL);
        ch.postMessage({ type: 'prefs', prefs: next });
        ch.close();
      }
      return next;
    });
  }, []);

  const setActiveSpace = useCallback((space: WorkspaceSpace) => {
    setActiveSpaceState(space);
    try {
      localStorage.setItem(SPACE_KEY, space);
    } catch {
      // ignore
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: 'space', space });
      ch.close();
    }
  }, []);

  const requestSpaceSwitch = useCallback(
    (target: WorkspaceSpace) => {
      if (target === activeSpace) return;
      const requiredPin =
        target === 'personal' ? preferences.personalPin.trim() : preferences.workPin.trim();
      if (!requiredPin) {
        setActiveSpace(target);
        return;
      }
      setPendingSpaceSwitch(target);
    },
    [activeSpace, preferences.personalPin, preferences.workPin, setActiveSpace],
  );

  const confirmSpaceSwitch = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!pendingSpaceSwitch) return false;
      const clean = pin.trim();
      const requiredPin =
        pendingSpaceSwitch === 'personal'
          ? preferences.personalPin.trim()
          : preferences.workPin.trim();
      const masterPin = preferences.masterPin.trim();

      const [matchesSpace, matchesMaster] = await Promise.all([
        verifyPin(clean, requiredPin),
        masterPin ? verifyPin(clean, masterPin) : Promise.resolve(false),
      ]);

      if (matchesSpace || matchesMaster) {
        // Transparently upgrade any legacy plaintext PINs to PBKDF2-SHA256 hashes
        const patch: Partial<AppPreferences> = {};
        if (requiredPin && !isHashedPin(requiredPin) && matchesSpace) {
          const hashed = await hashPin(clean);
          if (pendingSpaceSwitch === 'personal') patch.personalPin = hashed;
          else patch.workPin = hashed;
        }
        if (masterPin && !isHashedPin(masterPin) && matchesMaster) {
          patch.masterPin = await hashPin(clean);
        }
        if (Object.keys(patch).length > 0) {
          updatePreferences(patch);
        }

        const target = pendingSpaceSwitch;
        setPendingSpaceSwitch(null);
        setActiveSpace(target);
        return true;
      }
      return false;
    },
    [
      pendingSpaceSwitch,
      preferences.personalPin,
      preferences.workPin,
      preferences.masterPin,
      setActiveSpace,
      updatePreferences,
    ],
  );

  const cancelSpaceSwitch = useCallback(() => {
    setPendingSpaceSwitch(null);
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        updatePreferences,
        activeSpace: preferences.workProfileEnabled ? activeSpace : 'personal',
        setActiveSpace,
        pendingSpaceSwitch,
        requestSpaceSwitch,
        confirmSpaceSwitch,
        cancelSpaceSwitch,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}
