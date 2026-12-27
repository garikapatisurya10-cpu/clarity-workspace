import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Toaster } from 'sonner';
import { DataProvider, useWorkspace } from '@/data/DataProvider';
import { getRepositoryForSpace } from '@/data/indexedDbRepository';
import { ThemeProvider, useTheme } from '@/components/theme/ThemeProvider';
import { PreferencesProvider, usePreferences } from '@/components/settings/PreferencesProvider';
import { FeedbackBurstProvider } from '@/components/shared/FeedbackBurst';
import { AppShell } from '@/components/layout/AppShell';
import { HomePage } from '@/features/home/HomePage';
import { TasksPage } from '@/features/tasks/TasksPage';
import { HabitsPage } from '@/features/habits/HabitsPage';
import { MilestonesPage } from '@/features/milestones/MilestonesPage';
import { MilestoneDetailPage } from '@/features/milestones/MilestoneDetailPage';
import { EventsPage } from '@/features/events/EventsPage';
import { EventDetailPage } from '@/features/events/EventDetailPage';
import { TimeConversionPage } from '@/features/time/TimeConversionPage';
import { ScratchbookPage } from '@/features/scratchbook/ScratchbookPage';
import { MenuBarPopover } from '@/features/menubar/MenuBarPopover';
import type { AppSection } from '@/types/models';

function WorkspaceApp() {
  const { ready } = useWorkspace();
  const { resolvedTheme } = useTheme();
  const { preferences } = usePreferences();
  const [section, setSection] = useState<AppSection>('home');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [menuBarOpen, setMenuBarOpen] = useState(false);

  const navigateSection = (next: AppSection) => {
    setSection(next);
    setSelectedEventId(null);
    setSelectedMilestoneId(null);
  };

  const openEventDetail = (eventId: string) => {
    setSection('events');
    setSelectedEventId(eventId);
    setSelectedMilestoneId(null);
  };

  const openMilestoneDetail = (milestoneId: string) => {
    setSection('milestones');
    setSelectedMilestoneId(milestoneId);
    setSelectedEventId(null);
  };

  const isMenuBarRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname.endsWith('/menubar') ||
      window.location.hash.startsWith('#/menubar'));

  useEffect(() => {
    if (!isMenuBarRoute) return;
    document.documentElement.classList.add('menubar-mode');
    return () => {
      document.documentElement.classList.remove('menubar-mode');
    };
  }, [isMenuBarRoute]);

  if (!ready) {
    if (isMenuBarRoute) {
      return <div className="h-full w-full bg-transparent" />;
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-background text-xs text-muted-foreground">
        Loading workspace...
      </div>
    );
  }

  if (isMenuBarRoute) {
    return (
      <div className="h-full w-full bg-transparent px-2.5 pb-2.5 pt-0.5">
        <MenuBarPopover standalone />
        <Toaster
          position="bottom-center"
          theme={resolvedTheme}
          richColors={false}
          toastOptions={{
            className: '!rounded-xl !border !border-border !bg-card !text-foreground !shadow-lg !text-[11px]',
          }}
        />
      </div>
    );
  }

  return (
    <>
      <AppShell
        activeSection={section}
        selectedEventId={selectedEventId}
        selectedMilestoneId={selectedMilestoneId}
        onSelectSection={navigateSection}
        onSelectEvent={openEventDetail}
        onSelectMilestone={openMilestoneDetail}
        onToggleMenuBarPreview={() => setMenuBarOpen((o) => !o)}
        menuBarPreviewOpen={menuBarOpen && preferences.menuBarWidgetEnabled}
      >
        {section === 'home' && <HomePage onNavigate={navigateSection} />}
        {section === 'tasks' && <TasksPage />}
        {section === 'habits' && <HabitsPage />}
        {section === 'milestones' &&
          (selectedMilestoneId ? (
            <MilestoneDetailPage
              milestoneId={selectedMilestoneId}
              onBack={() => setSelectedMilestoneId(null)}
              onOpenEvent={openEventDetail}
            />
          ) : (
            <MilestonesPage onOpenMilestone={openMilestoneDetail} />
          ))}
        {section === 'events' &&
          (selectedEventId ? (
            <EventDetailPage
              eventId={selectedEventId}
              onBack={() => setSelectedEventId(null)}
              onOpenMilestone={openMilestoneDetail}
            />
          ) : (
            <EventsPage onOpenEvent={openEventDetail} />
          ))}
        {section === 'time' && <TimeConversionPage />}
        {section === 'scratchbook' && <ScratchbookPage />}
      </AppShell>

      {/* Floating macOS Menu Bar Widget Preview */}
      <AnimatePresence>
        {menuBarOpen && preferences.menuBarWidgetEnabled && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed right-5 top-5 z-50"
          >
            <MenuBarPopover onClose={() => setMenuBarOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{
          className: '!rounded-xl !border !border-border !bg-card !text-foreground !shadow-lg !text-xs',
        }}
      />
    </>
  );
}

function ScopedWorkspace() {
  const { activeSpace } = usePreferences();
  const repo = getRepositoryForSpace(activeSpace);

  return (
    <DataProvider repository={repo}>
      <FeedbackBurstProvider>
        <WorkspaceApp />
      </FeedbackBurstProvider>
    </DataProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <PreferencesProvider>
        <ScopedWorkspace />
      </PreferencesProvider>
    </ThemeProvider>
  );
}

export default App;
