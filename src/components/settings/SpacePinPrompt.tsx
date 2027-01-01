import { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { isHashedPin } from '@/lib/pinSecurity';

interface SpacePinPromptProps {
  /** Renders as an in-panel glass overlay for the compact Menu Bar popover */
  inline?: boolean;
}

export function SpacePinPrompt({ inline = false }: SpacePinPromptProps) {
  const { pendingSpaceSwitch, preferences, confirmSpaceSwitch, cancelSpaceSwitch } =
    usePreferences();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const targetLabel = pendingSpaceSwitch === 'work' ? 'Work' : 'Personal';
  const storedTargetPin =
    pendingSpaceSwitch === 'work'
      ? preferences.workPin.trim()
      : preferences.personalPin.trim();
  const expectedLength = !isHashedPin(storedTargetPin) ? storedTargetPin.length : 0;

  useEffect(() => {
    if (pendingSpaceSwitch) {
      setPin('');
      setError('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [pendingSpaceSwitch]);

  const trySubmit = async (value: string) => {
    const ok = await confirmSpaceSwitch(value);
    if (ok) {
      setPin('');
      setError('');
      toast.success(`Switched to ${targetLabel} space`);
    } else {
      setError('Incorrect PIN');
      setPin('');
      inputRef.current?.focus();
    }
  };

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setPin(digits);
    setError('');
    if (expectedLength > 0 && digits.length === expectedLength) {
      void trySubmit(digits);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    void trySubmit(pin);
  };

  if (inline) {
    return (
      <AnimatePresence>
        {pendingSpaceSwitch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-black/55 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={handleSubmit}
              className="w-full max-w-[270px] space-y-3 rounded-2xl border border-border bg-card p-4 text-foreground shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground/8 text-foreground">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground">
                      Unlock {targetLabel} Space
                    </p>
                    <p className="text-[10.5px] text-muted-foreground">
                      Enter PIN to switch
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelSpaceSwitch}
                  className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                  aria-label="Cancel PIN prompt"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <Input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => handleChange(e.target.value)}
                placeholder="Enter PIN"
                aria-label={`${targetLabel} space PIN`}
                className="h-9 rounded-xl text-center font-mono text-sm tracking-[0.35em]"
              />

              {error && (
                <p className="text-center text-[11px] font-medium text-destructive">{error}</p>
              )}

              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={cancelSpaceSwitch}
                  className="h-8 flex-1 rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="h-8 flex-1 rounded-xl text-xs">
                  Unlock
                </Button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <Dialog open={Boolean(pendingSpaceSwitch)} onOpenChange={(o) => !o && cancelSpaceSwitch()}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-muted-foreground" />
            Unlock {targetLabel} Space
          </DialogTitle>
          <DialogDescription>
            Enter your {targetLabel.toLowerCase()} PIN to switch workspaces.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Enter PIN"
            aria-label={`${targetLabel} space PIN`}
            className="h-10 rounded-xl text-center font-mono text-base tracking-[0.4em]"
          />

          {error && (
            <p className="text-center text-xs font-medium text-destructive">{error}</p>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={cancelSpaceSwitch}
              className="flex-1 rounded-xl"
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1 rounded-xl">
              Unlock
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
