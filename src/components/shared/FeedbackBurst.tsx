import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, HeartHandshake, Sparkles } from 'lucide-react';

export type FeedbackMode = 'task' | 'good-habit' | 'bad-habit';

export interface FeedbackEvent {
  id: number;
  mode: FeedbackMode;
  color: string;
  title: string;
  quote: string;
}

const QUOTES_BY_MODE: Record<FeedbackMode, string[]> = {
  task: [
    'Small wins compound into remarkable days.',
    'Progress over perfection — one clean step forward.',
    'Momentum is built one completed task at a time.',
    'Focus turned into finished work. Well done.',
    'Clarity in action. Keep the rhythm going.',
  ],
  'good-habit': [
    'Every repetition casts a vote for the person you are becoming.',
    'Consistency quietly builds what intensity only promises.',
    'You showed up today — that is where real mastery lives.',
    'Tiny daily disciplines create extraordinary futures.',
    'Success is the sum of small efforts repeated day in and day out.',
  ],
  'bad-habit': [
    "Don't give up — one slip never erases all the progress you've made.",
    'Awareness is the first win. Reset cleanly on the very next choice.',
    'Stumbling is not failing. Stand tall and keep moving forward.',
    'Be kind to yourself, notice the trigger, and reclaim the next hour.',
    'Every master had off days. What matters is coming right back.',
  ],
};

function pickQuote(mode: FeedbackMode): string {
  const list = QUOTES_BY_MODE[mode];
  return list[Math.floor(Math.random() * list.length)];
}

interface TriggerOptions {
  mode?: FeedbackMode;
  kind?: 'celebrate' | 'notice';
  color: string;
  label: string;
}

interface FeedbackBurstContextValue {
  triggerFeedback: (opts: TriggerOptions) => void;
}

const FeedbackBurstContext = createContext<FeedbackBurstContextValue | null>(null);

const CONFETTI_PIECES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  leftPct: 4 + ((i * 4.4) % 92),
  delay: (i % 6) * 0.06,
  duration: 1.35 + (i % 4) * 0.22,
  rotate: (i % 2 === 0 ? 1 : -1) * (240 + (i % 5) * 60),
  width: i % 3 === 0 ? 7 : 9,
  height: i % 2 === 0 ? 12 : 8,
}));

export function FeedbackBurstProvider({ children }: { children: React.ReactNode }) {
  const [event, setEvent] = useState<FeedbackEvent | null>(null);

  const triggerFeedback = useCallback(({ mode, kind, color, label }: TriggerOptions) => {
    const resolvedMode: FeedbackMode =
      mode ?? (kind === 'notice' ? 'bad-habit' : color === '#14532d' ? 'good-habit' : 'task');
    const id = Date.now() + Math.random();
    setEvent({
      id,
      mode: resolvedMode,
      color,
      title: label,
      quote: pickQuote(resolvedMode),
    });
    window.setTimeout(() => {
      setEvent((curr) => (curr?.id === id ? null : curr));
    }, 2300);
  }, []);

  return (
    <FeedbackBurstContext.Provider value={{ triggerFeedback }}>
      {children}

      <AnimatePresence>
        {event && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setEvent(null)}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-white/55 p-6 backdrop-blur-[5px] dark:bg-black/55 cursor-pointer"
          >
            {/* Falling Confetti Ribbons (Celebration modes only) */}
            {event.mode !== 'bad-habit' && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {CONFETTI_PIECES.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ y: -24, opacity: 1, rotate: 0 }}
                    animate={{ y: '105vh', opacity: [1, 1, 0], rotate: p.rotate }}
                    transition={{
                      duration: p.duration,
                      delay: p.delay,
                      ease: 'easeOut',
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: `${p.leftPct}%`,
                      width: `${p.width}px`,
                      height: `${p.height}px`,
                      borderRadius: '2px',
                      backgroundColor:
                        p.id % 3 === 0 ? '#d97706' : p.id % 4 === 0 ? '#64748b' : event.color,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Expanding Gentle Breathing Ring */}
            <motion.span
              initial={{ scale: 0.55, opacity: 0.45 }}
              animate={{ scale: 2.6, opacity: 0 }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
              className="pointer-events-none absolute h-28 w-28 rounded-full border-2"
              style={{ borderColor: event.color }}
            />

            {/* Light & Dark Adaptive Glass Spotlight Quote Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -10 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
            >
              {/* Grounded Color Top Header Band */}
              <div
                className="flex items-center justify-center gap-2 px-5 py-3.5 text-white"
                style={{ backgroundColor: event.color }}
              >
                {event.mode === 'bad-habit' ? (
                  <HeartHandshake className="h-4.5 w-4.5" />
                ) : event.mode === 'good-habit' ? (
                  <Sparkles className="h-4.5 w-4.5" />
                ) : (
                  <CheckCircle2 className="h-4.5 w-4.5" />
                )}
                <span className="font-display text-sm font-extrabold uppercase tracking-wider">
                  {event.title}
                </span>
              </div>

              {/* Quote Body (crisp in both Light and Dark mode) */}
              <div className="px-6 py-5 text-center">
                <p className="font-serif text-[17px] italic leading-relaxed text-foreground">
                  &ldquo;{event.quote}&rdquo;
                </p>
                <p className="mt-3 text-[11px] font-medium text-muted-foreground">
                  Tap anywhere to continue
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FeedbackBurstContext.Provider>
  );
}

export function useFeedbackBurst() {
  const ctx = useContext(FeedbackBurstContext);
  if (!ctx) {
    return {
      triggerFeedback: () => {},
    };
  }
  return ctx;
}
