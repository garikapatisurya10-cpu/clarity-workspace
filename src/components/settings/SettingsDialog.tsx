import React, { useRef } from 'react';
import { Download, FileSpreadsheet, Monitor, Moon, Sun, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTheme, type ThemeMode } from '@/components/theme/ThemeProvider';
import { useWorkspace } from '@/data/DataProvider';
import { exportBackupAsJson, exportTasksAsCsv } from '@/lib/exportUtils';
import type { BackupPayload } from '@/types/models';
import { cn } from '@/lib/utils';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const { theme, setTheme } = useTheme();
  const { exportAll, importAll } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = async () => {
    const payload = await exportAll();
    exportBackupAsJson(payload);
    toast.success('Full JSON backup downloaded');
  };

  const handleExportCsv = async () => {
    const payload = await exportAll();
    exportTasksAsCsv(payload);
    toast.success('Tasks exported to CSV (Excel-ready)');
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
      toast.success('Workspace restored from backup');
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Appearance and local data portability.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Theme */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Appearance</label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-muted/50 p-1">
              {themes.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTheme(t.value)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer',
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

          {/* Local Data & Backup */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div>
              <p className="text-xs font-medium text-foreground">Local Storage &amp; Backup</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your data is stored privately on this device (IndexedDB). Export a backup anytime
                or open tasks in Excel.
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
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportJson}
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
