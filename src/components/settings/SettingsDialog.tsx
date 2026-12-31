import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Briefcase,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  KeyRound,
  Loader2,
  Lock,
  Monitor,
  Moon,
  PanelTop,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useTheme, type ThemeMode } from '@/components/theme/ThemeProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { useWorkspace } from '@/data/DataProvider';
import { workRepository } from '@/data/indexedDbRepository';
import { exportBackupAsJson, exportTasksAsCsv } from '@/lib/exportUtils';
import { detectLocalLlm, type LocalLlmStatus } from '@/lib/smartNotes';
import { pickMorningBriefsFolderNative, SUGGESTED_BRIEF_FOLDER } from '@/lib/morningBriefs';
import type { BackupPayload } from '@/types/models';
import { cn } from '@/lib/utils';

interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  downloadUrl: string | null;
  releaseUrl: string | null;
  notes: string;
}

interface TauriCore {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriCore(): TauriCore | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI__?: { core?: TauriCore } };
  return w.__TAURI__?.core ?? null;
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const { theme, setTheme } = useTheme();
  const { preferences, updatePreferences, activeSpace } = usePreferences();
  const { exportAll, importAll } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDisableWork, setConfirmDisableWork] = useState(false);
  const [confirmResetSpace, setConfirmResetSpace] = useState(false);
  const [updateState, setUpdateState] = useState<
    'idle' | 'checking' | 'up-to-date' | 'available' | 'installing'
  >('idle');
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [llmChecking, setLlmChecking] = useState(false);
  const [llmStatus, setLlmStatus] = useState<LocalLlmStatus | null>(null);
  const [pinVaultUnlocked, setPinVaultUnlocked] = useState(false);
  const [masterUnlockInput, setMasterUnlockInput] = useState('');
  const [masterUnlockError, setMasterUnlockError] = useState('');
  const [newMasterPin, setNewMasterPin] = useState('');
  const [confirmMasterPin, setConfirmMasterPin] = useState('');
  const [draftPersonalPin, setDraftPersonalPin] = useState('');
  const [draftWorkPin, setDraftWorkPin] = useState('');
  const [draftNextMasterPin, setDraftNextMasterPin] = useState('');
  const isDesktopApp = Boolean(getTauriCore());

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPinVaultUnlocked(false);
      setMasterUnlockInput('');
      setMasterUnlockError('');
      setNewMasterPin('');
      setConfirmMasterPin('');
      setDraftNextMasterPin('');
    }
    onOpenChange(nextOpen);
  };

  const handleSetupMasterPin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newMasterPin.replace(/\D/g, '');
    const conf = confirmMasterPin.replace(/\D/g, '');
    if (clean.length < 4 || clean.length > 6) {
      toast.error('Master PIN must be 4 to 6 digits');
      return;
    }
    if (clean !== conf) {
      toast.error('Master PINs do not match');
      return;
    }
    updatePreferences({ masterPin: clean });
    setDraftPersonalPin(preferences.personalPin);
    setDraftWorkPin(preferences.workPin);
    setDraftNextMasterPin('');
    setNewMasterPin('');
    setConfirmMasterPin('');
    setPinVaultUnlocked(true);
    toast.success('Master PIN set — you can now configure Space PINs');
  };

  const handleUnlockPinVault = (e: React.FormEvent) => {
    e.preventDefault();
    if (masterUnlockInput.trim() === preferences.masterPin.trim()) {
      setPinVaultUnlocked(true);
      setMasterUnlockInput('');
      setMasterUnlockError('');
      setDraftPersonalPin(preferences.personalPin);
      setDraftWorkPin(preferences.workPin);
      setDraftNextMasterPin('');
    } else {
      setMasterUnlockError('Incorrect Master PIN');
      setMasterUnlockInput('');
    }
  };

  const handleSaveSpacePins = (e: React.FormEvent) => {
    e.preventDefault();
    const pPin = draftPersonalPin.replace(/\D/g, '');
    const wPin = draftWorkPin.replace(/\D/g, '');
    const mPin = draftNextMasterPin.replace(/\D/g, '');

    if (pPin && (pPin.length < 4 || pPin.length > 6)) {
      toast.error('Personal PIN must be 4 to 6 digits (or leave blank to disable)');
      return;
    }
    if (wPin && (wPin.length < 4 || wPin.length > 6)) {
      toast.error('Work PIN must be 4 to 6 digits (or leave blank to disable)');
      return;
    }
    if (mPin && (mPin.length < 4 || mPin.length > 6)) {
      toast.error('New Master PIN must be 4 to 6 digits');
      return;
    }

    updatePreferences({
      personalPin: pPin,
      workPin: wPin,
      ...(mPin ? { masterPin: mPin } : {}),
    });
    setDraftNextMasterPin('');
    toast.success('Space PIN settings saved');
  };

  const handleClearAllPins = () => {
    updatePreferences({ masterPin: '', personalPin: '', workPin: '' });
    setPinVaultUnlocked(false);
    setDraftPersonalPin('');
    setDraftWorkPin('');
    setDraftNextMasterPin('');
    toast.success('All PIN locks removed');
  };

  const handleDetectLocalLlm = async () => {
    setLlmChecking(true);
    try {
      const status = await detectLocalLlm(preferences.localLlmEndpoint);
      setLlmStatus(status);
      if (status.available) {
        updatePreferences({
          localLlmEndpoint: status.endpoint,
          localLlmModel: status.activeModel,
        });
        toast.success(status.message);
      } else {
        toast.error(status.message);
      }
    } catch {
      toast.error('Could not check for local LLM on this laptop.');
    } finally {
      setLlmChecking(false);
    }
  };

  const handleCheckForUpdates = async () => {
    const core = getTauriCore();
    setUpdateState('checking');

    if (core) {
      try {
        const res = await core.invoke<UpdateCheckResult>('check_for_updates');
        setUpdateInfo(res);
        if (res.hasUpdate && res.downloadUrl) {
          setUpdateState('available');
          toast.success(`Clarity v${res.latestVersion} is available`);
        } else {
          setUpdateState('up-to-date');
          toast.success(`You're up to date (v${res.currentVersion})`);
        }
      } catch (err) {
        setUpdateState('idle');
        const msg = typeof err === 'string' ? err : 'Could not check for updates';
        toast.error(msg);
      }
      return;
    }

    // Web / PWA fallback: check service worker for a fresh build
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.update();
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          toast.success('Update ready — refreshing Clarity...');
          window.setTimeout(() => window.location.reload(), 600);
          return;
        }
      }
      setUpdateState('up-to-date');
      toast.success("You're on the latest web version");
    } catch {
      setUpdateState('idle');
      toast.error('Could not check for web updates');
    }
  };

  const handleInstallUpdate = async () => {
    const core = getTauriCore();
    if (!core || !updateInfo?.downloadUrl) return;
    setUpdateState('installing');
    toast.info(`Downloading Clarity v${updateInfo.latestVersion}...`);
    try {
      await core.invoke('install_update', { downloadUrl: updateInfo.downloadUrl });
    } catch (err) {
      setUpdateState('available');
      const msg = typeof err === 'string' ? err : 'Failed to install update';
      toast.error(msg);
    }
  };

  const handleToggleWorkProfile = async (checked: boolean) => {
    if (checked) {
      updatePreferences({ workProfileEnabled: true });
      toast.success('Work profile enabled');
      return;
    }
    setConfirmDisableWork(true);
  };

  const handleConfirmResetSpace = async () => {
    await importAll({
      version: 1,
      exportedAt: new Date().toISOString(),
      stages: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      milestones: [],
      events: [],
      scratchNotes: [],
    });
    try {
      const padKey = activeSpace === 'work' ? 'clarity-time-pad-work' : 'clarity-time-pad';
      localStorage.removeItem(padKey);
    } catch {
      // ignore
    }
    setConfirmResetSpace(false);
    toast.success(
      `${activeSpace === 'work' ? 'Work' : 'Personal'} workspace cleared — ready to start fresh`,
    );
  };

  const handleConfirmDisableWork = async () => {
    await workRepository.importAll({
      version: 1,
      exportedAt: new Date().toISOString(),
      stages: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      milestones: [],
      events: [],
      scratchNotes: [],
    });
    try {
      localStorage.removeItem('clarity-time-pad-work');
    } catch {
      // ignore
    }
    updatePreferences({ workProfileEnabled: false });
    setConfirmDisableWork(false);
    toast.success('Work profile disabled and Work data cleared');
  };

  const handleExportJson = async () => {
    const payload = await exportAll();
    exportBackupAsJson(payload);
    toast.success(`Full ${activeSpace} JSON backup downloaded`);
  };

  const handleExportCsv = async () => {
    const payload = await exportAll();
    exportTasksAsCsv(payload);
    toast.success(`${activeSpace === 'work' ? 'Work' : 'Personal'} tasks exported to CSV`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
        throw new Error('Invalid backup format');
      }
      await importAll(parsed);
      toast.success(`Restored into ${activeSpace} workspace`);
      onOpenChange(false);
    } catch {
      toast.error('Could not import file. Please select a valid Clarity JSON backup.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const themes: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
    { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" /> },
    { value: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Personalization, workspaces, appearance, and local backups.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Profile & Workspace Preferences */}
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <User className="h-3.5 w-3.5" />
                Display name
              </label>
              <Input
                value={preferences.userName}
                onChange={(e) => updatePreferences({ userName: e.target.value })}
                placeholder="Your name"
                className="h-9 rounded-xl"
              />
            </div>

            <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-muted/25">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
                    Work profile
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Separate isolated Work &amp; Personal spaces
                  </p>
                </div>
                <Switch
                  checked={preferences.workProfileEnabled}
                  onCheckedChange={handleToggleWorkProfile}
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <PanelTop className="h-3.5 w-3.5 text-muted-foreground" />
                    Menu Bar widget
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Show Menu Bar quick widget button in sidebar
                  </p>
                </div>
                <Switch
                  checked={preferences.menuBarWidgetEnabled}
                  onCheckedChange={(checked) => {
                    updatePreferences({ menuBarWidgetEnabled: checked });
                    toast.success(checked ? 'Menu Bar widget enabled' : 'Menu Bar widget hidden');
                  }}
                />
              </div>
            </div>
          </div>

          {/* Space PIN Lock (protected by Master PIN) */}
          {preferences.workProfileEnabled && (
            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" />
                  Space PIN Lock
                </label>
                {preferences.masterPin && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    {pinVaultUnlocked ? 'Unlocked' : 'Protected'}
                  </span>
                )}
              </div>

              {!preferences.masterPin ? (
                <form
                  onSubmit={handleSetupMasterPin}
                  className="space-y-2 rounded-xl border border-border bg-muted/25 p-3"
                >
                  <p className="text-[11px] text-muted-foreground">
                    Set a 4–6 digit <strong>Master PIN</strong> first to lock switching between
                    Personal &amp; Work spaces (App &amp; Menu Bar).
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newMasterPin}
                      onChange={(e) => setNewMasterPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Master PIN (4-6)"
                      aria-label="New Master PIN"
                      className="h-8 rounded-lg font-mono text-xs tracking-widest"
                    />
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={confirmMasterPin}
                      onChange={(e) => setConfirmMasterPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Confirm PIN"
                      aria-label="Confirm Master PIN"
                      className="h-8 rounded-lg font-mono text-xs tracking-widest"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    className="h-8 w-full rounded-lg text-xs font-semibold"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Set Master PIN
                  </Button>
                </form>
              ) : !pinVaultUnlocked ? (
                <form
                  onSubmit={handleUnlockPinVault}
                  className="space-y-2 rounded-xl border border-border bg-muted/25 p-3"
                >
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      Personal: <strong>{preferences.personalPin ? 'Locked' : 'Off'}</strong> ·
                      Work: <strong>{preferences.workPin ? 'Locked' : 'Off'}</strong>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={masterUnlockInput}
                      onChange={(e) => {
                        setMasterUnlockInput(e.target.value.replace(/\D/g, ''));
                        setMasterUnlockError('');
                      }}
                      placeholder="Enter Master PIN to edit"
                      aria-label="Enter Master PIN to unlock"
                      className="h-8 flex-1 rounded-lg font-mono text-xs tracking-widest"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      className="h-8 shrink-0 rounded-lg px-3 text-xs font-semibold"
                    >
                      Unlock
                    </Button>
                  </div>
                  {masterUnlockError && (
                    <p className="text-[11px] font-medium text-destructive">{masterUnlockError}</p>
                  )}
                </form>
              ) : (
                <form
                  onSubmit={handleSaveSpacePins}
                  className="space-y-2.5 rounded-xl border border-border bg-muted/25 p-3"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground">
                        Personal PIN
                      </label>
                      <Input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={draftPersonalPin}
                        onChange={(e) => setDraftPersonalPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="Off (4-6 digits)"
                        aria-label="Personal Space PIN"
                        className="h-8 rounded-lg font-mono text-xs tracking-widest"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground">
                        Work PIN
                      </label>
                      <Input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={draftWorkPin}
                        onChange={(e) => setDraftWorkPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="Off (4-6 digits)"
                        aria-label="Work Space PIN"
                        className="h-8 rounded-lg font-mono text-xs tracking-widest"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-semibold text-muted-foreground">
                      Change Master PIN (optional)
                    </label>
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={draftNextMasterPin}
                      onChange={(e) => setDraftNextMasterPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Leave blank to keep current Master PIN"
                      aria-label="Change Master PIN"
                      className="h-8 rounded-lg font-mono text-xs tracking-widest"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" className="h-8 flex-1 rounded-lg text-xs">
                      Save PINs
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleClearAllPins}
                      className="h-8 rounded-lg text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      Remove All
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Morning Briefs Source Folder (Work Summary — non-hardcoded, future cloud-ready) */}
          {preferences.workProfileEnabled && (
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <FolderOpen className="h-3.5 w-3.5" />
                  Summary · Morning Briefs Folder
                </label>
                {isDesktopApp && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const chosen = await pickMorningBriefsFolderNative();
                        if (chosen) {
                          updatePreferences({ morningBriefsFolder: chosen });
                          toast.success('Morning Briefs folder updated');
                        }
                      } catch {
                        toast.error('Could not open folder picker');
                      }
                    }}
                    className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
                  >
                    <FolderOpen className="h-3 w-3" />
                    Browse...
                  </Button>
                )}
              </div>
              <Input
                value={preferences.morningBriefsFolder}
                onChange={(e) => updatePreferences({ morningBriefsFolder: e.target.value })}
                placeholder={SUGGESTED_BRIEF_FOLDER}
                aria-label="Morning Briefs folder path"
                className="h-9 rounded-xl font-mono text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Read-only folder containing <code>manifest.json</code> and{' '}
                <code>morning-brief_YYYY-MM-DD.html</code> files.
              </p>
            </div>
          )}

          {/* Theme */}
          <div className="space-y-2 border-t border-border pt-4">
            <label className="text-xs font-semibold text-muted-foreground">Appearance</label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-muted/50 p-1">
              {themes.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTheme(t.value)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    theme === t.value
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Smart Notes · Local AI (Optional, OFF by default for minimal RAM) */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                  Local AI in Smart Notes
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Optional offline LLM (LM Studio / Ollama). Keep off for minimal RAM.
                </p>
              </div>
              <Switch
                checked={preferences.localAiEnabled}
                onCheckedChange={(checked) => {
                  updatePreferences({ localAiEnabled: checked });
                  setLlmStatus(null);
                  toast.success(checked ? 'Local AI enabled' : 'Local AI turned off');
                }}
              />
            </div>

            {preferences.localAiEnabled && (
              <div className="space-y-2 rounded-xl border border-border/70 bg-muted/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Local server connection
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={llmChecking}
                    onClick={handleDetectLocalLlm}
                    className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
                  >
                    {llmChecking ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : llmStatus?.available ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    {llmChecking ? 'Scanning...' : 'Detect Local LLM'}
                  </Button>
                </div>

                {llmStatus && (
                  <div
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 text-[11px]',
                      llmStatus.available
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-destructive/30 bg-destructive/10 text-destructive',
                    )}
                  >
                    {llmStatus.message}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    value={preferences.localLlmEndpoint}
                    onChange={(e) => updatePreferences({ localLlmEndpoint: e.target.value })}
                    placeholder="http://127.0.0.1:1234/v1/chat/completions"
                    className="h-8 rounded-lg text-[11px] sm:col-span-2"
                  />
                  <Input
                    value={preferences.localLlmModel}
                    onChange={(e) => updatePreferences({ localLlmModel: e.target.value })}
                    placeholder="Model (auto)"
                    className="h-8 rounded-lg text-[11px]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Local Data & Backup */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Local Storage &amp; Backup ({activeSpace === 'work' ? 'Work' : 'Personal'})
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Each workspace is stored privately on this device. Export or restore the active
                workspace anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1">
              <Button variant="outline" className="justify-start" onClick={handleExportJson}>
                <Download className="h-4 w-4 text-muted-foreground" />
                Export Full Backup (.json)
              </Button>
              <Button variant="outline" className="justify-start" onClick={handleExportCsv}>
                <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                Export Tasks for Excel (.csv)
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 text-muted-foreground" />
                Restore from Backup (.json)
              </Button>
              <Button
                variant="outline"
                className="justify-start border-destructive/30 text-destructive hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirmResetSpace(true)}
              >
                <Trash2 className="h-4 w-4" />
                Reset {activeSpace === 'work' ? 'Work' : 'Personal'} Space (Start Fresh)
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportJson}
              />
            </div>
          </div>

          {/* App Updates */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">App Updates</p>
                <p className="text-[11px] text-muted-foreground">
                  {updateState === 'available' && updateInfo
                    ? `v${updateInfo.currentVersion} → v${updateInfo.latestVersion} ready`
                    : updateState === 'up-to-date'
                      ? isDesktopApp && updateInfo
                        ? `Up to date · v${updateInfo.currentVersion}`
                        : 'Up to date'
                      : isDesktopApp
                        ? 'Update Clarity in-app without downloading DMG'
                        : 'Check for the latest web & PWA build'}
                </p>
              </div>

              {updateState === 'available' && updateInfo?.downloadUrl ? (
                <Button
                  size="sm"
                  onClick={handleInstallUpdate}
                  className="h-8 shrink-0 rounded-lg px-3 text-xs font-semibold"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                  Update &amp; Relaunch
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCheckForUpdates}
                  disabled={updateState === 'checking' || updateState === 'installing'}
                  className="h-8 shrink-0 rounded-lg px-3 text-xs font-semibold"
                >
                  {updateState === 'checking' || updateState === 'installing' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : updateState === 'up-to-date' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  {updateState === 'installing'
                    ? 'Installing...'
                    : updateState === 'checking'
                      ? 'Checking...'
                      : 'Check for Updates'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>

      {/* Confirmation Dialog when Resetting Active Profile */}
      <Dialog open={confirmResetSpace} onOpenChange={setConfirmResetSpace}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              Reset {activeSpace === 'work' ? 'Work' : 'Personal'} Space?
            </DialogTitle>
            <DialogDescription>
              This will permanently delete all tasks, habits, milestones, events, scratchbook
              notes, and Smart Notes in your{' '}
              <strong>{activeSpace === 'work' ? 'Work' : 'Personal'}</strong> profile so you can
              start clean. Your other profile will remain untouched.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmResetSpace(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmResetSpace}
            >
              Delete Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog when Disabling Work Profile */}
      <Dialog open={confirmDisableWork} onOpenChange={setConfirmDisableWork}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              Disable Work Profile?
            </DialogTitle>
            <DialogDescription>
              All tasks, habits, milestones, events, time notes, and scratchbook notes saved in
              your <strong>Work</strong> profile will be permanently deleted from this device. Your
              Personal workspace will remain untouched.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDisableWork(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDisableWork}
            >
              Delete Work Data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
